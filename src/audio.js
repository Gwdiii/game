/**
 * Big Al's Burger Run — Procedural Web Audio SFX Engine
 * Lightweight zero-asset synthesizer with graceful fallback and mute toggle.
 */

export function createAudio(initialMuted = false) {
  let ctx = null;
  let muted = Boolean(initialMuted);

  function ensureContext() {
    if (muted || typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) {
      try {
        ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone({
    type = 'sine',
    freq = 440,
    endFreq = freq,
    duration = 0.12,
    gain = 0.12,
    delay = 0,
  }) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const amp = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + Math.min(0.015, duration * 0.25));
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(amp);
    amp.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function noiseBurst({ duration = 0.14, gain = 0.12, cutoff = 900, delay = 0 }) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + delay;
    const frames = Math.max(1, Math.floor(c.sampleRate * duration));
    const buffer = c.createBuffer(1, frames, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    }
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, now);
    const amp = c.createGain();
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(amp);
    amp.connect(c.destination);
    src.start(now);
  }

  return {
    isMuted() {
      return muted;
    },
    setMuted(next) {
      muted = Boolean(next);
      return muted;
    },
    toggleMuted() {
      muted = !muted;
      if (!muted) ensureContext();
      return muted;
    },
    unlock() {
      ensureContext();
    },
    lane() {
      tone({ type: 'triangle', freq: 240, endFreq: 390, duration: 0.075, gain: 0.08 });
    },
    jump() {
      tone({ type: 'sine', freq: 230, endFreq: 560, duration: 0.14, gain: 0.13 });
      tone({ type: 'triangle', freq: 340, endFreq: 680, duration: 0.09, gain: 0.06, delay: 0.03 });
    },
    land() {
      tone({ type: 'sine', freq: 130, endFreq: 62, duration: 0.08, gain: 0.1 });
    },
    slam() {
      tone({ type: 'triangle', freq: 180, endFreq: 55, duration: 0.14, gain: 0.15 });
      noiseBurst({ duration: 0.09, gain: 0.08, cutoff: 450 });
    },
    burger(combo = 1) {
      const step = Math.min(combo, 12);
      const base = 420 * Math.pow(1.065, step - 1);
      tone({ type: 'triangle', freq: base, endFreq: base * 1.25, duration: 0.09, gain: 0.12 });
      tone({ type: 'sine', freq: base * 1.5, endFreq: base * 1.65, duration: 0.11, gain: 0.09, delay: 0.045 });
    },
    golden() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        tone({ type: 'triangle', freq: n, endFreq: n * 1.03, duration: 0.14, gain: 0.12, delay: idx * 0.055 });
      });
    },
    shieldBreak() {
      tone({ type: 'sawtooth', freq: 520, endFreq: 210, duration: 0.22, gain: 0.11 });
      tone({ type: 'sine', freq: 780, endFreq: 340, duration: 0.18, gain: 0.1, delay: 0.04 });
      noiseBurst({ duration: 0.16, gain: 0.12, cutoff: 1400 });
    },
    milestone() {
      tone({ type: 'triangle', freq: 587.33, duration: 0.11, gain: 0.1, delay: 0 });
      tone({ type: 'triangle', freq: 880, duration: 0.18, gain: 0.11, delay: 0.09 });
    },
    crash() {
      noiseBurst({ duration: 0.28, gain: 0.18, cutoff: 700 });
      tone({ type: 'sawtooth', freq: 210, endFreq: 68, duration: 0.36, gain: 0.14 });
      tone({ type: 'triangle', freq: 145, endFreq: 52, duration: 0.42, gain: 0.11, delay: 0.08 });
    },
  };
}
