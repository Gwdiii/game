import test from 'node:test';
import assert from 'node:assert/strict';

import {
  BIOMES,
  BIOME_MILES,
  COMBO_DURATION,
  HORIZON_RATIO,
  LANES,
  MAGNET_DURATION,
  OBSTACLE_SPECS,
  PLAYER_DEPTH,
  createGameState,
  getBiomeProgress,
  getComboMultiplier,
  laneX,
  moveLane,
  objectScale,
  roadY,
  spawnWave,
  startRun,
  stepGame,
  togglePause,
  triggerFastFall,
  triggerJump,
} from '../src/engine.js';

function makeRng(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('perspective geometry aligns road cleanly to horizon and symmetric lanes', () => {
  const W = 1280;
  const H = 720;
  assert.equal(roadY(0, H), H * HORIZON_RATIO);
  assert.ok(roadY(PLAYER_DEPTH, H) > H * 0.8 && roadY(PLAYER_DEPTH, H) < H);
  assert.equal(laneX(1, 0.5, W), W / 2);
  const leftDist = W / 2 - laneX(0, 0.85, W);
  const rightDist = laneX(2, 0.85, W) - W / 2;
  assert.ok(Math.abs(leftDist - rightDist) < 1e-9);
  assert.ok(objectScale(0.9) > objectScale(0.3));
});

test('startRun resets lane position, jump, combos, and hazards while keeping best', () => {
  const rng = makeRng(1);
  const state = createGameState({ best: 1200, rng });
  startRun(state, rng);
  state.al.lane = 0;
  state.al.lanePos = 0;
  state.al.jump = 45;
  state.combo = 7;
  state.shield = true;
  state.things.push({ kind: 'cone', lane: 1, lanePos: 1, d: 0.5 });

  startRun(state, rng);
  assert.equal(state.phase, 'play');
  assert.equal(state.al.lane, 1);
  assert.equal(state.al.lanePos, 1);
  assert.equal(state.al.jump, 0);
  assert.equal(state.combo, 0);
  assert.equal(state.shield, false);
  assert.equal(state.things.length, 0);
  assert.equal(state.best, 1200);
});

test('steering clamps to lanes 0..2 and respects pause state', () => {
  const state = createGameState();
  assert.equal(moveLane(state, -1), false); // still in menu

  startRun(state);
  assert.equal(moveLane(state, -1), true);
  assert.equal(state.al.lane, 0);
  assert.equal(moveLane(state, -1), false); // clamped at 0
  assert.equal(moveLane(state, 1), true);
  assert.equal(moveLane(state, 1), true);
  assert.equal(state.al.lane, 2);
  assert.equal(moveLane(state, 1), false); // clamped at 2

  assert.equal(togglePause(state), 'paused');
  assert.equal(moveLane(state, -1), false);
  const scoreBefore = state.score;
  stepGame(state, 0.03);
  assert.equal(state.score, scoreBefore);

  assert.equal(togglePause(state), 'play');
  assert.equal(moveLane(state, -1), true);
});

test('jump clears tallest obstacle, supports jump buffering and fast-fall slam', () => {
  const rng = makeRng(7);
  const state = createGameState({ rng });
  startRun(state, rng);
  state.nextSpawn = 999;

  assert.equal(triggerJump(state), true);
  let peak = 0;
  let landed = false;
  for (let i = 0; i < 80; i++) {
    const events = stepGame(state, 1 / 60, rng);
    peak = Math.max(peak, state.al.jump);
    if (events.includes('land')) {
      landed = true;
      break;
    }
  }
  assert.ok(landed, 'Al should land back on the road');
  assert.ok(
    peak > OBSTACLE_SPECS.rail.clearHeight + 40,
    `Jump peak (${peak.toFixed(1)}) should comfortably clear tallest rail (${OBSTACLE_SPECS.rail.clearHeight})`
  );

  // Test jump buffering near touchdown
  triggerJump(state);
  let bufferedFired = false;
  for (let i = 0; i < 90; i++) {
    if (state.al.jump > 0 && state.al.jump < 22 && state.al.vy < 0 && !bufferedFired) {
      triggerJump(state); // buffer right before landing
    }
    const events = stepGame(state, 1 / 60, rng);
    if (events.includes('jump')) {
      bufferedFired = true;
      break;
    }
  }
  assert.ok(bufferedFired, 'Buffered jump should fire immediately upon touchdown');

  // Test fast-fall slam
  state.al.jump = 95;
  state.al.vy = 100;
  assert.equal(triggerFastFall(state), true);
  let slammed = false;
  for (let i = 0; i < 30; i++) {
    const events = stepGame(state, 1 / 60, rng);
    if (events.includes('slam')) {
      slammed = true;
      break;
    }
  }
  assert.ok(slammed, 'Fast-fall should trigger slam landing quickly');
});

test('fair pattern spawner never creates unnavigable waves across 250 simulated waves', () => {
  const rng = makeRng(12345);
  const state = createGameState({ rng });
  startRun(state, rng);

  let sawTire = false;
  let sawGolden = false;

  for (let w = 0; w < 250; w++) {
    state.things = [];
    state.miles = w * 8; // spans 0..2000 miles
    const spawned = spawnWave(state, rng);
    assert.equal(spawned, true);
    assert.ok(state.things.length > 0);

    for (const o of state.things) {
      assert.ok(o.lane >= 0 && o.lane < LANES, `Invalid lane ${o.lane}`);
      if (o.kind === 'tire') sawTire = true;
      if (o.kind === 'golden') sawGolden = true;
    }

    // Check simultaneous front-row hazards: if all 3 lanes have hazards at nearly the same depth,
    // they MUST all be jumpable cones (never tall rails or mixed-speed tires).
    const hazards = state.things.filter((o) => o.kind in OBSTACLE_SPECS);
    const frontHazards = hazards.filter((o) => Math.abs(o.d - hazards[0].d) < 0.08);
    const blockedLanes = new Set(frontHazards.map((o) => o.lane));
    if (blockedLanes.size === LANES) {
      assert.ok(
        frontHazards.every((o) => o.kind === 'cone'),
        'A 3-lane obstacle wall may only consist of jumpable cones'
      );
    }
  }

  assert.ok(sawTire, 'Rolling tires should spawn once unlocked past 350 miles');
  assert.ok(sawGolden, 'Golden Double-Decker burgers should spawn periodically');
});

test('obstacle collision triggers crash on ground but clears cleanly while jumping', () => {
  const rng = makeRng(10);
  // Case 1: Jumping clears a rail
  const stateClear = createGameState({ rng });
  startRun(stateClear, rng);
  stateClear.nextSpawn = 999;
  stateClear.al.jump = 85;
  stateClear.al.vy = 200;
  stateClear.things.push({
    kind: 'rail',
    lane: 1,
    lanePos: 1,
    d: PLAYER_DEPTH - 0.02,
    arcHeight: 0,
    spin: 0,
    hit: false,
    deflected: false,
  });
  const evClear = stepGame(stateClear, 1 / 60, rng);
  assert.equal(stateClear.phase, 'play');
  assert.ok(!evClear.includes('crash'));

  // Case 2: Grounded impact crashes
  const stateHit = createGameState({ rng });
  startRun(stateHit, rng);
  stateHit.nextSpawn = 999;
  stateHit.things.push({
    kind: 'cone',
    lane: 1,
    lanePos: 1,
    d: PLAYER_DEPTH - 0.005,
    arcHeight: 0,
    spin: 0,
    hit: false,
    deflected: false,
  });
  const evHit = stepGame(stateHit, 1 / 60, rng);
  assert.equal(stateHit.phase, 'over');
  assert.equal(stateHit.al.dizzy, true);
  assert.ok(evHit.includes('crash'));
});

test('burger combos scale score, decay after timeout, and Golden Burgers grant shield & magnet', () => {
  const rng = makeRng(99);
  const state = createGameState({ rng });
  startRun(state, rng);
  state.nextSpawn = 999;

  // Eat 3 burgers in a row -> hits 2x multiplier on the 3rd burger
  assert.equal(getComboMultiplier(1), 1);
  assert.equal(getComboMultiplier(3), 2);
  assert.equal(getComboMultiplier(6), 3);
  assert.equal(getComboMultiplier(9), 4);
  assert.equal(getComboMultiplier(12), 5);

  for (let i = 0; i < 3; i++) {
    state.things.push({
      kind: 'burger',
      lane: 1,
      lanePos: 1,
      d: PLAYER_DEPTH - 0.005,
      bob: 0,
      arcHeight: 0,
      hit: false,
      deflected: false,
    });
    const ev = stepGame(state, 1 / 60, rng);
    assert.ok(ev.includes('burger'));
  }
  assert.equal(state.burgers, 3);
  assert.equal(state.combo, 3);
  assert.ok(state.score >= 400); // 100 + 100 + 200 + tiny mile delta
  assert.equal(state.isNewRecord, true);

  // Eat first Golden Burger -> grants Belly Shield
  state.things.push({
    kind: 'golden',
    lane: 1,
    lanePos: 1,
    d: PLAYER_DEPTH - 0.005,
    bob: 0,
    arcHeight: 0,
    hit: false,
    deflected: false,
  });
  const evGolden1 = stepGame(state, 1 / 60, rng);
  assert.ok(evGolden1.includes('golden'));
  assert.equal(state.shield, true);

  // Eat second Golden Burger while already shielded -> activates Burger Magnet!
  state.things.push({
    kind: 'golden',
    lane: 1,
    lanePos: 1,
    d: PLAYER_DEPTH - 0.005,
    bob: 0,
    arcHeight: 0,
    hit: false,
    deflected: false,
  });
  stepGame(state, 1 / 60, rng);
  assert.ok(state.magnetTimer > MAGNET_DURATION - 0.1);

  // Off-lane burger gets pulled toward Al while magnet is active
  const offBurger = {
    kind: 'burger',
    lane: 0,
    lanePos: 0,
    d: 0.65,
    bob: 0,
    arcHeight: 0,
    hit: false,
    deflected: false,
  };
  state.things.push(offBurger);
  stepGame(state, 0.05, rng);
  assert.ok(offBurger.lanePos > 0.2, 'Magnet should pull nearby burgers toward Al');

  // Shield absorbs an obstacle hit instead of crashing
  const hazard = {
    kind: 'rail',
    lane: 1,
    lanePos: 1,
    d: PLAYER_DEPTH - 0.005,
    arcHeight: 0,
    spin: 0,
    hit: false,
    deflected: false,
  };
  state.things.push(hazard);
  const evShield = stepGame(state, 1 / 60, rng);
  assert.ok(evShield.includes('shieldBreak'));
  assert.equal(state.phase, 'play');
  assert.equal(state.shield, false);
  assert.equal(hazard.deflected, true);
  assert.ok(state.invulnTimer > 0.5);

  // Let combo expire past COMBO_DURATION
  state.things = [];
  for (let i = 0; i < Math.ceil((COMBO_DURATION + 0.5) / 0.04); i++) {
    stepGame(state, 0.04, rng);
  }
  assert.equal(state.combo, 0);
});

test('biomes cycle across all 4 Coast-to-Coast stretches and emit transition events', () => {
  assert.equal(BIOMES.length, 4);
  assert.equal(getBiomeProgress(0).biome.id, 'route66');
  assert.equal(getBiomeProgress(BIOME_MILES + 10).biome.id, 'canyon');
  assert.equal(getBiomeProgress(BIOME_MILES * 2 + 10).biome.id, 'neon');
  assert.equal(getBiomeProgress(BIOME_MILES * 3 + 10).biome.id, 'pacific');
  assert.equal(getBiomeProgress(BIOME_MILES * 4 + 10).biome.id, 'route66');

  const rng = makeRng(21);
  const state = createGameState({ rng });
  startRun(state, rng);
  state.nextSpawn = 999;
  state.miles = BIOME_MILES - 0.05;
  const ev = stepGame(state, 0.04, rng);
  assert.ok(ev.includes('biome'));
  assert.equal(state.lastBiomeIdx, 1);
  assert.equal(state.banner?.text, BIOMES[1].name);
});

test('simulation is frame-rate independent between 60Hz and 120Hz', () => {
  const s60 = createGameState({ rng: makeRng(5) });
  const s120 = createGameState({ rng: makeRng(5) });
  startRun(s60, makeRng(5));
  startRun(s120, makeRng(5));
  s60.nextSpawn = 999;
  s120.nextSpawn = 999;
  moveLane(s60, 1);
  moveLane(s120, 1);

  for (let i = 0; i < 60; i++) stepGame(s60, 1 / 60, makeRng(i));
  for (let i = 0; i < 120; i++) stepGame(s120, 1 / 120, makeRng(i));

  assert.ok(Math.abs(s60.miles - s120.miles) < 0.05, `Miles diverged: ${s60.miles} vs ${s120.miles}`);
  assert.ok(Math.abs(s60.al.lanePos - s120.al.lanePos) < 0.01, 'Lane interpolation should match across Hz');
});
