/**
 * Big Al's Burger Run — Browser Entry Point & Input/DOM Controller
 */

import {
  COMBO_DURATION,
  createGameState,
  getBiomeProgress,
  getComboMultiplier,
  moveLane,
  startRun,
  stepGame,
  togglePause,
  triggerFastFall,
  triggerJump,
} from './src/engine.js';
import { createAudio } from './src/audio.js';
import { renderGame } from './src/renderer.js';

const STORAGE_BEST = 'bigAlBest';
const STORAGE_MUTED = 'bigAlMuted';

const $ = (sel) => document.querySelector(sel);

function readStorage(key, fallback) {
  try {
    const val = localStorage.getItem(key);
    return val === null ? fallback : val;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // Ignore private-mode / quota errors
  }
}

const canvas = $('#game-canvas');
const ctx = canvas.getContext('2d');

const ui = {
  hud: $('#hud'),
  score: $('#score'),
  burgers: $('#burgers'),
  best: $('#best'),
  bestCard: $('#best-card'),
  biomePill: $('#biome-pill'),
  comboPill: $('#combo-pill'),
  comboText: $('#combo-text'),
  comboFill: $('#combo-fill'),
  shieldPill: $('#shield-pill'),
  magnetPill: $('#magnet-pill'),
  magnetTime: $('#magnet-time'),
  start: $('#start'),
  menuBest: $('#menu-best'),
  menuBestVal: $('#menu-best-val'),
  over: $('#over'),
  final: $('#final'),
  finalMiles: $('#final-miles'),
  finalB: $('#finalB'),
  finalStreak: $('#final-streak'),
  record: $('#record'),
  paused: $('#paused'),
  playBtn: $('#play'),
  againBtn: $('#again'),
  pauseBtn: $('#pause'),
  resumeBtn: $('#resume'),
  muteBtn: $('#mute'),
  iconSoundOn: $('#icon-sound-on'),
  iconSoundOff: $('#icon-sound-off'),
};

const savedBest = Math.max(0, parseInt(readStorage(STORAGE_BEST, '0'), 10) || 0);
const savedMuted = readStorage(STORAGE_MUTED, 'false') === 'true';

const state = createGameState({ best: savedBest });
const audio = createAudio(savedMuted);

let width = window.innerWidth;
let height = window.innerHeight;
let lastTimestamp = performance.now();

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

window.addEventListener('resize', resize);
resize();

function syncMuteUI() {
  const muted = audio.isMuted();
  ui.iconSoundOn.classList.toggle('hide', muted);
  ui.iconSoundOff.classList.toggle('hide', !muted);
  ui.muteBtn.setAttribute('aria-pressed', String(muted));
}

function syncMenuBest() {
  if (state.best > 0) {
    ui.menuBestVal.textContent = state.best.toLocaleString();
    ui.menuBest.classList.remove('hide');
  } else {
    ui.menuBest.classList.add('hide');
  }
}

function syncHUD() {
  const displayScore = Math.floor(state.score);
  ui.score.textContent = String(displayScore).padStart(5, '0');
  ui.burgers.textContent = String(state.burgers);
  ui.best.textContent = String(state.best).padStart(5, '0');
  ui.bestCard.classList.toggle('hud-card--record', state.isNewRecord);

  const { biome } = getBiomeProgress(state.miles);
  ui.biomePill.textContent = biome.name;

  const mult = getComboMultiplier(state.combo);
  if (state.combo >= 2 && state.comboTimer > 0) {
    ui.comboPill.classList.remove('hide');
    ui.comboText.textContent = mult > 1 ? `x${mult} STREAK (${state.combo})` : `STREAK ${state.combo}`;
    ui.comboFill.style.width = `${Math.max(0, Math.min(100, (state.comboTimer / COMBO_DURATION) * 100))}%`;
  } else {
    ui.comboPill.classList.add('hide');
  }

  ui.shieldPill.classList.toggle('hide', !state.shield);

  if (state.magnetTimer > 0) {
    ui.magnetPill.classList.remove('hide');
    ui.magnetTime.textContent = `${Math.ceil(state.magnetTimer)}s`;
  } else {
    ui.magnetPill.classList.add('hide');
  }
}

function showGameOver() {
  writeStorage(STORAGE_BEST, state.best);
  ui.final.textContent = Math.floor(state.score).toLocaleString();
  ui.finalMiles.textContent = `${Math.floor(state.miles)} mi`;
  ui.finalB.textContent = String(state.burgers);
  ui.finalStreak.textContent = String(state.maxCombo);
  ui.record.classList.toggle('hide', !state.isNewRecord);
  ui.hud.classList.add('hide');
  ui.pauseBtn.classList.add('hide');
  ui.paused.classList.add('hide');
  ui.over.classList.remove('hide');
  syncMenuBest();
}

function handleStart() {
  audio.unlock();
  startRun(state);
  ui.start.classList.add('hide');
  ui.over.classList.add('hide');
  ui.paused.classList.add('hide');
  ui.hud.classList.remove('hide');
  ui.pauseBtn.classList.remove('hide');
  syncHUD();
  lastTimestamp = performance.now();
  // Blur buttons so pressing Space to jump never re-activates a focused button
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
}

function handlePauseToggle() {
  const next = togglePause(state);
  if (next === 'paused') {
    ui.paused.classList.remove('hide');
  } else if (next === 'play') {
    ui.paused.classList.add('hide');
    lastTimestamp = performance.now();
  }
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
}

function handleEvents(events) {
  for (const ev of events) {
    if (ev === 'burger') audio.burger(state.combo);
    else if (ev === 'golden') audio.golden();
    else if (ev === 'jump') audio.jump();
    else if (ev === 'land') audio.land();
    else if (ev === 'slam') audio.slam();
    else if (ev === 'shieldBreak') audio.shieldBreak();
    else if (ev === 'biome' || ev === 'milestone') audio.milestone();
    else if (ev === 'crash') {
      audio.crash();
      showGameOver();
    }
  }
}

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastTimestamp) / 1000));
  lastTimestamp = now;

  const events = stepGame(state, dt);
  if (events.length > 0) handleEvents(events);

  if (state.phase === 'play') {
    syncHUD();
  }

  renderGame(ctx, state, width, height);
  requestAnimationFrame(frame);
}

// === Keyboard Controls ===
window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();

  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(key)) {
    e.preventDefault();
  }

  if (e.repeat) return;

  if (key === 'm') {
    audio.toggleMuted();
    writeStorage(STORAGE_MUTED, audio.isMuted());
    syncMuteUI();
    return;
  }

  if (key === 'p' || key === 'escape') {
    if (state.phase === 'play' || state.phase === 'paused') {
      handlePauseToggle();
    }
    return;
  }

  if (state.phase === 'menu' || state.phase === 'over') {
    if (key === ' ' || key === 'enter') {
      handleStart();
    }
    return;
  }

  if (state.phase === 'paused') {
    if (key === 'enter' || key === ' ') {
      handlePauseToggle();
    }
    return;
  }

  audio.unlock();

  if (key === 'arrowleft' || key === 'a') {
    if (moveLane(state, -1)) audio.lane();
  } else if (key === 'arrowright' || key === 'd') {
    if (moveLane(state, 1)) audio.lane();
  } else if (key === 'arrowup' || key === 'w' || key === ' ') {
    if (triggerJump(state)) audio.jump();
  } else if (key === 'arrowdown' || key === 's') {
    triggerFastFall(state);
  }
});

// === Pointer / Touch Controls ===
let touchStart = null;

canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  touchStart = { x: e.clientX, y: e.clientY };
});

canvas.addEventListener('pointerup', (e) => {
  if (!touchStart) return;
  const dx = e.clientX - touchStart.x;
  const dy = e.clientY - touchStart.y;
  touchStart = null;

  if (state.phase === 'paused') {
    handlePauseToggle();
    return;
  }
  if (state.phase !== 'play') return;

  const absX = Math.abs(dx);
  const absY = Math.abs(dy);

  if (absX > 36 && absX > absY) {
    if (moveLane(state, dx > 0 ? 1 : -1)) audio.lane();
  } else if (dy > 44 && absY > absX) {
    triggerFastFall(state);
  } else {
    if (triggerJump(state)) audio.jump();
  }
});

canvas.addEventListener('pointercancel', () => {
  touchStart = null;
});

// Auto-pause if player switches tabs mid-run
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.phase === 'play') {
    handlePauseToggle();
  }
});

// === Button Wiring ===
ui.playBtn.addEventListener('click', handleStart);
ui.againBtn.addEventListener('click', handleStart);
ui.pauseBtn.addEventListener('click', handlePauseToggle);
ui.resumeBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  handlePauseToggle();
});
ui.paused.addEventListener('click', () => {
  if (state.phase === 'paused') handlePauseToggle();
});
ui.muteBtn.addEventListener('click', () => {
  audio.toggleMuted();
  writeStorage(STORAGE_MUTED, audio.isMuted());
  syncMuteUI();
  ui.muteBtn.blur();
});

syncMuteUI();
syncMenuBest();

// Expose read-only inspection helper for browser verification
window.__BIG_AL__ = {
  getState: () => state,
};

requestAnimationFrame(frame);
