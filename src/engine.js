/**
 * Big Al's Burger Run — Pure Game Simulation Engine
 * Zero DOM dependencies so it runs identically in browser ESM and Node tests.
 */

export const LANES = 3;
export const HORIZON_RATIO = 0.37;
export const PLAYER_DEPTH = 0.85;

export const BASE_SPEED = 7.4;
export const MAX_SPEED = 16.5;

export const JUMP_VELOCITY = 840;
export const GRAVITY = 2550;
export const FAST_FALL_VELOCITY = -1020;
export const JUMP_BUFFER_TIME = 0.14;

export const COMBO_DURATION = 4.6;
export const MAGNET_DURATION = 7.0;
export const SHIELD_INVULN_DURATION = 1.15;
export const BIOME_MILES = 550;

export const OBSTACLE_SPECS = {
  cone: { clearHeight: 46, halfWidthFactor: 0.28, speedMult: 1.0 },
  rail: { clearHeight: 56, halfWidthFactor: 0.34, speedMult: 1.0 },
  tire: { clearHeight: 52, halfWidthFactor: 0.30, speedMult: 1.36 },
};

export const BIOMES = [
  {
    id: 'route66',
    name: 'ROUTE 66',
    subtitle: 'Desert Highway',
    skyTop: '#2498b8',
    skyMid: '#68cbd0',
    skyBottom: '#f7d586',
    sunColor: '#ffe066',
    sunGlow: 'rgba(255, 224, 102, 0.35)',
    mountainFar: '#b56c54',
    mountainNear: '#8f4c3d',
    groundTop: '#d79a4c',
    groundBottom: '#b97834',
    road: '#21313c',
    roadStripe: '#283b48',
    dash: '#f7d25d',
    shoulder: '#fff1cc',
    rumbleA: '#e6432e',
    rumbleB: '#fff1cc',
    propKind: 'cactus',
    stars: 0,
  },
  {
    id: 'canyon',
    name: 'SUNSET CANYON',
    subtitle: 'Red Rock Dusk',
    skyTop: '#36214e',
    skyMid: '#b94854',
    skyBottom: '#ff9d5c',
    sunColor: '#ff7043',
    sunGlow: 'rgba(255, 112, 67, 0.45)',
    mountainFar: '#7d3042',
    mountainNear: '#531e31',
    groundTop: '#9c4338',
    groundBottom: '#6f2928',
    road: '#1f2331',
    roadStripe: '#282d3e',
    dash: '#ffb84d',
    shoulder: '#ffe2bd',
    rumbleA: '#ff6b35',
    rumbleB: '#ffe2bd',
    propKind: 'mesaRock',
    stars: 0.25,
  },
  {
    id: 'neon',
    name: 'NEON HIGHWAY',
    subtitle: 'Midnight Interstate',
    skyTop: '#070b1e',
    skyMid: '#121d3d',
    skyBottom: '#2d2858',
    sunColor: '#e6f0ff',
    sunGlow: 'rgba(130, 185, 255, 0.28)',
    mountainFar: '#161b3a',
    mountainNear: '#0f132b',
    groundTop: '#161b30',
    groundBottom: '#0e1121',
    road: '#141926',
    roadStripe: '#1c2436',
    dash: '#49e5ff',
    shoulder: '#ff4fa3',
    rumbleA: '#ff4fa3',
    rumbleB: '#49e5ff',
    propKind: 'lamp',
    stars: 1,
  },
  {
    id: 'pacific',
    name: 'PACIFIC DAWN',
    subtitle: 'Coastal Sunrise',
    skyTop: '#2d5c88',
    skyMid: '#e87d89',
    skyBottom: '#ffd699',
    sunColor: '#fff0a8',
    sunGlow: 'rgba(255, 232, 148, 0.45)',
    mountainFar: '#6d5d84',
    mountainNear: '#474368',
    groundTop: '#c9a675',
    groundBottom: '#9e7f55',
    road: '#24313d',
    roadStripe: '#2d3d4b',
    dash: '#ffe066',
    shoulder: '#fff6df',
    rumbleA: '#e6432e',
    rumbleB: '#fff6df',
    propKind: 'palm',
    stars: 0.1,
  },
];

export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const mix = (a, b, t) => a + (b - a) * t;

export function projectDepth(d) {
  return Math.pow(Math.max(0, d), 1.45);
}

export function roadHalfWidth(d, width) {
  const topHalf = Math.max(22, width * 0.036);
  const bottomHalf = Math.min(460, width * 0.45);
  return mix(topHalf, bottomHalf, projectDepth(d));
}

export function laneX(lane, d, width) {
  return width / 2 + (lane - 1) * roadHalfWidth(d, width) * (2 / 3);
}

export function laneWidthAt(d, width) {
  return roadHalfWidth(d, width) * (2 / 3);
}

export function roadY(d, height) {
  return mix(height * HORIZON_RATIO, height * 1.04, projectDepth(d));
}

export function objectScale(d) {
  return mix(0.14, 1.18, Math.pow(Math.max(0, d), 1.28));
}

export function getComboMultiplier(streak) {
  if (streak >= 12) return 5;
  if (streak >= 9) return 4;
  if (streak >= 6) return 3;
  if (streak >= 3) return 2;
  return 1;
}

export function getBiomeProgress(miles) {
  const safeMiles = Math.max(0, miles);
  const total = safeMiles / BIOME_MILES;
  const idx = Math.floor(total) % BIOMES.length;
  const nextIdx = (idx + 1) % BIOMES.length;
  const frac = total - Math.floor(total);
  // Smooth blend over the last 18% of each biome stretch
  const blendStart = 0.82;
  const blend = frac > blendStart ? (frac - blendStart) / (1 - blendStart) : 0;
  return { idx, nextIdx, blend, biome: BIOMES[idx] };
}

export function createRoadsideProps(rng = Math.random) {
  const props = [];
  for (let i = 0; i < 16; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    props.push({
      d: (i / 16) + rng() * 0.04,
      side,
      offset: 1.32 + rng() * 1.15,
      variant: Math.floor(rng() * 6),
      scale: 0.82 + rng() * 0.42,
    });
  }
  return props;
}

export function createGameState({ best = 0, rng = Math.random } = {}) {
  return {
    phase: 'menu', // 'menu' | 'play' | 'paused' | 'over'
    time: 0,
    score: 0,
    miles: 0,
    burgers: 0,
    best: Math.max(0, Math.floor(best)),
    isNewRecord: false,
    speed: BASE_SPEED,
    scroll: 0,
    nextSpawn: 0.7,
    waveCount: 0,
    lastBiomeIdx: 0,
    nextMilestone: 500,
    combo: 0,
    maxCombo: 0,
    comboTimer: 0,
    shield: false,
    magnetTimer: 0,
    invulnTimer: 0,
    shakeTimer: 0,
    shakeIntensity: 0,
    hitFlash: 0,
    banner: null, // { text, subtext, timer, duration }
    al: {
      lane: 1,
      lanePos: 1, // continuous lane coordinate in [0..2]
      jump: 0,
      vy: 0,
      jumpBuffer: 0,
      fastFalling: false,
      roll: 0,
      spin: 0,
      lean: 0,
      squash: 0, // >0 stretches vertically, <0 squashes vertically
      chompTimer: 0,
      dizzy: false,
    },
    things: [],
    props: createRoadsideProps(rng),
    particles: [],
    popups: [],
  };
}

export function startRun(state, rng = Math.random) {
  state.phase = 'play';
  state.score = 0;
  state.miles = 0;
  state.burgers = 0;
  state.isNewRecord = false;
  state.speed = BASE_SPEED;
  state.scroll = 0;
  state.nextSpawn = 0.65;
  state.waveCount = 0;
  state.lastBiomeIdx = 0;
  state.nextMilestone = 500;
  state.combo = 0;
  state.maxCombo = 0;
  state.comboTimer = 0;
  state.shield = false;
  state.magnetTimer = 0;
  state.invulnTimer = 0;
  state.shakeTimer = 0;
  state.shakeIntensity = 0;
  state.hitFlash = 0;
  state.banner = {
    text: BIOMES[0].name,
    subtext: BIOMES[0].subtitle,
    timer: 2.2,
    duration: 2.2,
  };
  state.al.lane = 1;
  state.al.lanePos = 1;
  state.al.jump = 0;
  state.al.vy = 0;
  state.al.jumpBuffer = 0;
  state.al.fastFalling = false;
  state.al.lean = 0;
  state.al.squash = 0;
  state.al.chompTimer = 0;
  state.al.dizzy = false;
  state.things = [];
  state.particles = [];
  state.popups = [];
  if (!state.props || state.props.length === 0) {
    state.props = createRoadsideProps(rng);
  }
}

export function togglePause(state) {
  if (state.phase === 'play') {
    state.phase = 'paused';
    return 'paused';
  }
  if (state.phase === 'paused') {
    state.phase = 'play';
    return 'play';
  }
  return state.phase;
}

export function moveLane(state, delta) {
  if (state.phase !== 'play') return false;
  const next = clamp(state.al.lane + delta, 0, LANES - 1);
  if (next === state.al.lane) return false;
  state.al.lane = next;
  return true;
}

export function triggerJump(state) {
  if (state.phase !== 'play') return false;
  if (state.al.jump <= 0) {
    state.al.vy = JUMP_VELOCITY;
    state.al.jump = 0.01;
    state.al.jumpBuffer = 0;
    state.al.fastFalling = false;
    state.al.squash = 0.18;
    return true;
  }
  // Buffer jump slightly before landing
  state.al.jumpBuffer = JUMP_BUFFER_TIME;
  return false;
}

export function triggerFastFall(state) {
  if (state.phase !== 'play') return false;
  if (state.al.jump > 8 && !state.al.fastFalling) {
    state.al.vy = Math.min(state.al.vy, FAST_FALL_VELOCITY);
    state.al.fastFalling = true;
    return true;
  }
  return false;
}

function addBurgerLine(things, lane, count, startD, spacing, rng, { goldenAt = -1, arcPeak = 0 } = {}) {
  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0.5;
    const arcHeight = arcPeak > 0 ? Math.sin(t * Math.PI) * arcPeak : 0;
    const kind = i === goldenAt ? 'golden' : 'burger';
    things.push({
      kind,
      lane,
      lanePos: lane,
      d: startD - i * spacing,
      bob: rng() * Math.PI * 2,
      arcHeight,
      spin: 0,
      hit: false,
      deflected: false,
    });
  }
}

function addObstacle(things, kind, lane, d) {
  things.push({
    kind,
    lane,
    lanePos: lane,
    d,
    bob: 0,
    arcHeight: 0,
    spin: 0,
    hit: false,
    deflected: false,
    vx: 0,
    vy: 0,
  });
}

/**
 * Guaranteed-fair wave spawner.
 * Every pattern leaves at least one safe path (open lane or jumpable cone line)
 * and prevents overlapping objects at the horizon.
 */
export function spawnWave(state, rng = Math.random) {
  // Never spawn on top of something still near the horizon
  const tooClose = state.things.some((o) => !o.deflected && o.d < 0.12);
  if (tooClose) return false;

  state.waveCount += 1;
  const pickLane = () => Math.floor(rng() * LANES);
  const otherLanes = (lane) => [0, 1, 2].filter((l) => l !== lane);
  const canSpawnGolden = state.waveCount >= 4 && state.waveCount % 7 === 0;
  const unlockTires = state.miles >= 350;
  const unlockAdvanced = state.miles >= 650;

  const roll = rng();

  if (roll < 0.24) {
    // Pattern 1: Burger highway run (optionally ending in Golden Burger)
    const lane = pickLane();
    const count = 3 + Math.floor(rng() * 3);
    addBurgerLine(state.things, lane, count, -0.02, 0.085, rng, {
      goldenAt: canSpawnGolden ? count - 1 : -1,
    });
  } else if (roll < 0.48) {
    // Pattern 2: Single hazard + burger line in safe lane
    const hazardLane = pickLane();
    const safeOptions = otherLanes(hazardLane);
    const burgerLane = safeOptions[Math.floor(rng() * safeOptions.length)];
    const kind = rng() < 0.56 ? 'cone' : 'rail';
    addObstacle(state.things, kind, hazardLane, -0.02);
    addBurgerLine(state.things, burgerLane, 3, -0.04, 0.085, rng, {
      goldenAt: canSpawnGolden ? 1 : -1,
    });
  } else if (roll < 0.66) {
    // Pattern 3: Jump arc! Burgers float over a jumpable cone/rail
    const lane = pickLane();
    const kind = rng() < 0.65 ? 'cone' : 'rail';
    addObstacle(state.things, kind, lane, -0.08);
    addBurgerLine(state.things, lane, 3, -0.02, 0.06, rng, {
      goldenAt: canSpawnGolden ? 1 : -1,
      arcPeak: 82,
    });
  } else if (roll < 0.84) {
    // Pattern 4: Double lane block — 1 guaranteed open lane (with reward burgers)
    const openLane = pickLane();
    const blocked = otherLanes(openLane);
    const kindA = rng() < 0.5 ? 'cone' : 'rail';
    const kindB = rng() < 0.5 ? 'cone' : 'rail';
    addObstacle(state.things, kindA, blocked[0], -0.02);
    addObstacle(state.things, kindB, blocked[1], -0.02);
    if (rng() < 0.7 || canSpawnGolden) {
      addBurgerLine(state.things, openLane, 2, -0.03, 0.085, rng, {
        goldenAt: canSpawnGolden ? 1 : -1,
      });
    }
  } else if (unlockTires && roll < 0.94) {
    // Pattern 5: Rolling Tire hazard + optional static hazard in another lane (always 1 open lane)
    const tireLane = pickLane();
    const others = otherLanes(tireLane);
    addObstacle(state.things, 'tire', tireLane, -0.06);
    if (rng() < 0.55) {
      const staticLane = others[0];
      const safeLane = others[1];
      addObstacle(state.things, 'cone', staticLane, -0.02);
      if (canSpawnGolden) {
        addBurgerLine(state.things, safeLane, 1, -0.04, 0.08, rng, { goldenAt: 0 });
      }
    }
  } else if (unlockAdvanced) {
    // Pattern 6: Full-width jumpable cone line with aerial reward!
    const rewardLane = pickLane();
    for (let l = 0; l < LANES; l++) {
      addObstacle(state.things, 'cone', l, -0.04);
    }
    addBurgerLine(state.things, rewardLane, 3, 0.01, 0.055, rng, {
      goldenAt: canSpawnGolden ? 1 : -1,
      arcPeak: 88,
    });
  } else {
    // Fallback early-game slalom
    const laneA = pickLane();
    const others = otherLanes(laneA);
    const laneB = others[Math.floor(rng() * others.length)];
    addObstacle(state.things, 'cone', laneA, -0.02);
    addObstacle(state.things, 'cone', laneB, -0.24);
    addBurgerLine(state.things, laneB, 2, -0.02, 0.08, rng);
  }

  return true;
}

function spawnParticles(state, { kind, lanePos, d, yOffset = 0, count = 12, colors }, rng) {
  for (let i = 0; i < count; i++) {
    const angle = rng() * Math.PI * 2;
    const speed = 70 + rng() * 210;
    state.particles.push({
      kind,
      lanePos,
      d,
      xOff: 0,
      yOff: yOffset,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 110,
      size: 4 + rng() * 5,
      color: colors[Math.floor(rng() * colors.length)],
      life: 0.45 + rng() * 0.35,
      maxLife: 0.8,
    });
  }
}

function spawnPopup(state, { text, subtext = '', lanePos, d, yOffset = 50, color = '#ffd34f', scale = 1 }) {
  state.popups.push({
    text,
    subtext,
    lanePos,
    d,
    yOff: yOffset,
    color,
    scale,
    life: 0.95,
    maxLife: 0.95,
  });
}

function showBanner(state, text, subtext, duration = 2.4) {
  state.banner = { text, subtext, timer: duration, duration };
}

/**
 * Advance the game simulation by `dt` seconds.
 * Returns an array of semantic event strings (for SFX/UI notifications).
 */
export function stepGame(state, rawDt, rng = Math.random) {
  const dt = clamp(rawDt || 0, 0, 0.05);
  const events = [];

  if (state.phase === 'paused') {
    return events;
  }

  state.time += dt;

  // Idle / menu attract mode: road rolls smoothly and Al cruises gently
  if (state.phase === 'menu') {
    const cruise = 4.6;
    state.scroll = (state.scroll + dt * cruise * 0.14) % 1;
    state.al.roll += dt * cruise * 0.88;
    state.al.lanePos = 1 + Math.sin(state.time * 0.65) * 0.06;
    state.al.lean = Math.cos(state.time * 0.65) * 0.03;
    for (const prop of state.props) {
      prop.d += dt * cruise * 0.042;
      if (prop.d > 1.15) {
        prop.d -= 1.2;
        prop.offset = 1.32 + rng() * 1.15;
        prop.variant = Math.floor(rng() * 6);
      }
    }
    return events;
  }

  // Decay visual timers even on game over so crash particles/shake finish smoothly
  if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - dt);
  if (state.hitFlash > 0) state.hitFlash = Math.max(0, state.hitFlash - dt * 2.6);
  if (state.banner) {
    state.banner.timer -= dt;
    if (state.banner.timer <= 0) state.banner = null;
  }

  // Update particles & popups (frame-rate independent!)
  for (const p of state.particles) {
    p.xOff += p.vx * dt;
    p.yOff += p.vy * dt;
    p.vy += 680 * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  for (const pop of state.popups) {
    pop.yOff -= 68 * dt;
    pop.life -= dt;
  }
  state.popups = state.popups.filter((pop) => pop.life > 0);

  if (state.phase !== 'play') {
    // Keep deflected obstacles flying off screen during crash aftermath
    for (const o of state.things) {
      if (o.deflected) {
        o.lanePos += o.vx * dt;
        o.arcHeight += o.vy * dt;
        o.vy -= 900 * dt;
        o.spin += 14 * dt;
      }
    }
    return events;
  }

  // Speed & distance progression
  state.speed = Math.min(MAX_SPEED, BASE_SPEED + state.miles / 260);
  const deltaMiles = dt * state.speed * 2.4;
  state.miles += deltaMiles;
  state.score += deltaMiles;
  state.scroll = (state.scroll + dt * state.speed * 0.145) % 1;

  // Live best tracking
  if (Math.floor(state.score) > state.best) {
    state.best = Math.floor(state.score);
    state.isNewRecord = true;
  }

  // Biome transition & distance milestone checks
  const biomeState = getBiomeProgress(state.miles);
  if (biomeState.idx !== state.lastBiomeIdx) {
    state.lastBiomeIdx = biomeState.idx;
    showBanner(state, biomeState.biome.name, biomeState.biome.subtitle, 2.6);
    events.push('biome');
  } else if (state.miles >= state.nextMilestone) {
    showBanner(state, `${state.nextMilestone} MILES!`, 'KEEP ROLLING, AL!', 2.0);
    state.nextMilestone += 500;
    events.push('milestone');
  }

  // Timers
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) {
      state.combo = 0;
      state.comboTimer = 0;
    }
  }
  if (state.magnetTimer > 0) state.magnetTimer = Math.max(0, state.magnetTimer - dt);
  if (state.invulnTimer > 0) state.invulnTimer = Math.max(0, state.invulnTimer - dt);
  if (state.al.chompTimer > 0) state.al.chompTimer = Math.max(0, state.al.chompTimer - dt);
  if (state.al.jumpBuffer > 0) state.al.jumpBuffer = Math.max(0, state.al.jumpBuffer - dt);

  // Smooth, frame-rate-independent lane movement & lean
  const prevLanePos = state.al.lanePos;
  const follow = 1 - Math.exp(-17 * dt);
  state.al.lanePos = mix(state.al.lanePos, state.al.lane, follow);
  const laneVel = dt > 0 ? (state.al.lanePos - prevLanePos) / dt : 0;
  const targetLean = clamp(laneVel * 0.055, -0.32, 0.32);
  state.al.lean = mix(state.al.lean, targetLean, 1 - Math.exp(-16 * dt));
  state.al.roll += dt * state.speed * 0.95;
  state.al.spin += (state.al.lanePos - prevLanePos) * 2.4;

  // Squash & stretch recovery
  state.al.squash = mix(state.al.squash, 0, 1 - Math.exp(-14 * dt));

  // Jump physics + landing + buffered jump
  if (state.al.jump > 0) {
    state.al.jump += state.al.vy * dt;
    state.al.vy -= GRAVITY * dt;
    if (state.al.jump <= 0) {
      const wasSlam = state.al.fastFalling;
      state.al.jump = 0;
      state.al.vy = 0;
      state.al.fastFalling = false;
      state.al.squash = wasSlam ? -0.26 : -0.15;
      spawnParticles(
        state,
        {
          kind: 'dust',
          lanePos: state.al.lanePos,
          d: PLAYER_DEPTH,
          yOffset: 0,
          count: wasSlam ? 14 : 7,
          colors: ['#fff1cc', '#e8c488', '#ffd34f'],
        },
        rng
      );
      if (wasSlam) {
        state.shakeTimer = 0.12;
        state.shakeIntensity = 5;
        events.push('slam');
      } else {
        events.push('land');
      }
      // Execute buffered jump immediately on touchdown!
      if (state.al.jumpBuffer > 0) {
        triggerJump(state);
        events.push('jump');
      }
    }
  }

  // Rolling trail dust when on the ground
  if (state.al.jump === 0 && rng() < dt * 16) {
    state.particles.push({
      kind: 'dust',
      lanePos: state.al.lanePos + (rng() - 0.5) * 0.12,
      d: PLAYER_DEPTH + 0.02,
      xOff: 0,
      yOff: -2,
      vx: (rng() - 0.5) * 40,
      vy: -25 - rng() * 35,
      size: 3 + rng() * 3.5,
      color: state.magnetTimer > 0 ? '#ffe066' : 'rgba(255, 241, 204, 0.7)',
      life: 0.25 + rng() * 0.18,
      maxLife: 0.43,
    });
  }

  // Roadside props scroll
  for (const prop of state.props) {
    prop.d += dt * state.speed * 0.044;
    if (prop.d > 1.16) {
      prop.d -= 1.22;
      prop.offset = 1.3 + rng() * 1.18;
      prop.variant = Math.floor(rng() * 6);
      prop.scale = 0.82 + rng() * 0.42;
    }
  }

  // Wave spawning
  state.nextSpawn -= dt;
  if (state.nextSpawn <= 0) {
    spawnWave(state, rng);
    const minInterval = Math.max(0.58, 1.18 - (state.speed - BASE_SPEED) * 0.048);
    state.nextSpawn = minInterval + rng() * 0.34;
  }

  // Update objects & check collisions around PLAYER_DEPTH
  for (const o of state.things) {
    if (o.deflected) {
      o.lanePos += o.vx * dt;
      o.arcHeight += o.vy * dt;
      o.vy -= 920 * dt;
      o.spin += 14 * dt;
      o.d += dt * 0.12;
      continue;
    }

    const spec = OBSTACLE_SPECS[o.kind];
    const speedMult = spec ? spec.speedMult : 1.0;
    o.d += dt * state.speed * 0.044 * speedMult;

    if (o.kind === 'tire') {
      o.spin += dt * state.speed * 1.6;
    }

    const isCollectible = o.kind === 'burger' || o.kind === 'golden';

    // Magnet pull for nearby burgers!
    if (isCollectible && state.magnetTimer > 0 && o.d > 0.42 && o.d < PLAYER_DEPTH + 0.08) {
      const pull = 1 - Math.exp(-9.5 * dt);
      o.lanePos = mix(o.lanePos, state.al.lanePos, pull);
      o.arcHeight = mix(o.arcHeight, state.al.jump, pull * 0.7);
    }

    if (o.hit) continue;

    // Depth hit window centered squarely on PLAYER_DEPTH (0.85)
    const depthDiff = Math.abs(o.d - PLAYER_DEPTH);
    const laneDiff = Math.abs(state.al.lanePos - o.lanePos);

    if (isCollectible) {
      const verticalDiff = Math.abs(state.al.jump - o.arcHeight);
      const collectDepth = state.magnetTimer > 0 ? 0.095 : 0.072;
      const collectLane = state.magnetTimer > 0 ? 0.56 : 0.44;
      if (depthDiff < collectDepth && laneDiff < collectLane && verticalDiff < 82) {
        o.hit = true;
        state.burgers += 1;
        state.combo += 1;
        if (state.combo > state.maxCombo) state.maxCombo = state.combo;
        state.comboTimer = COMBO_DURATION;
        state.al.chompTimer = 0.34;

        const mult = getComboMultiplier(state.combo);
        const isGolden = o.kind === 'golden';
        const points = (isGolden ? 300 : 100) * mult;
        state.score += points;

        if (Math.floor(state.score) > state.best) {
          state.best = Math.floor(state.score);
          state.isNewRecord = true;
        }

        spawnParticles(
          state,
          {
            kind: 'spark',
            lanePos: o.lanePos,
            d: o.d,
            yOffset: -o.arcHeight - 24,
            count: isGolden ? 22 : 14,
            colors: isGolden
              ? ['#fff6a9', '#ffd34f', '#ff9f1c', '#ffffff']
              : ['#ffc84a', '#e6432e', '#6dc449', '#fff1cc'],
          },
          rng
        );

        if (isGolden) {
          if (!state.shield) {
            state.shield = true;
            spawnPopup(state, {
              text: `+${points}`,
              subtext: 'BELLY SHIELD!',
              lanePos: o.lanePos,
              d: o.d,
              yOffset: -o.arcHeight - 58,
              color: '#fff08a',
              scale: 1.25,
            });
          } else {
            state.magnetTimer = MAGNET_DURATION;
            spawnPopup(state, {
              text: `+${points}`,
              subtext: 'BURGER MAGNET!',
              lanePos: o.lanePos,
              d: o.d,
              yOffset: -o.arcHeight - 58,
              color: '#5cf2ff',
              scale: 1.25,
            });
          }
          events.push('golden');
        } else {
          spawnPopup(state, {
            text: `+${points}`,
            subtext: mult > 1 ? `x${mult} STREAK` : '',
            lanePos: o.lanePos,
            d: o.d,
            yOffset: -o.arcHeight - 46,
            color: mult >= 3 ? '#ffdf59' : '#fff1cc',
            scale: mult >= 3 ? 1.12 : 1.0,
          });
          events.push('burger');
        }
      }
    } else if (spec) {
      // Obstacle collision check
      if (depthDiff < 0.048 && laneDiff < spec.halfWidthFactor) {
        if (state.al.jump < spec.clearHeight) {
          if (state.invulnTimer > 0) {
            // Grace invulnerability right after shield save
            continue;
          }
          if (state.shield) {
            // Belly Shield absorbs the hit and launches the obstacle away!
            state.shield = false;
            state.invulnTimer = SHIELD_INVULN_DURATION;
            state.shakeTimer = 0.28;
            state.shakeIntensity = 12;
            state.hitFlash = 0.65;
            o.deflected = true;
            o.vx = (o.lanePos >= state.al.lanePos ? 1 : -1) * (3.2 + rng() * 1.4);
            o.vy = 520;
            spawnParticles(
              state,
              {
                kind: 'spark',
                lanePos: o.lanePos,
                d: o.d,
                yOffset: -24,
                count: 24,
                colors: ['#ffe066', '#ffffff', '#ff7a1a'],
              },
              rng
            );
            spawnPopup(state, {
              text: 'SHIELD SAVE!',
              lanePos: state.al.lanePos,
              d: PLAYER_DEPTH,
              yOffset: -86,
              color: '#ffe066',
              scale: 1.3,
            });
            events.push('shieldBreak');
          } else {
            // Game Over
            o.hit = true;
            state.phase = 'over';
            state.al.dizzy = true;
            state.shakeTimer = 0.42;
            state.shakeIntensity = 16;
            state.hitFlash = 0.9;
            spawnParticles(
              state,
              {
                kind: 'spark',
                lanePos: state.al.lanePos,
                d: PLAYER_DEPTH,
                yOffset: -30,
                count: 28,
                colors: ['#e6432e', '#ffd34f', '#fff1cc', '#ff7a1a'],
              },
              rng
            );
            events.push('crash');
            break;
          }
        }
      }
    }
  }

  state.things = state.things.filter((o) => {
    if (o.hit) return false;
    if (o.deflected) return o.arcHeight > -220 && o.d < 1.5;
    return o.d < 1.16;
  });

  return events;
}
