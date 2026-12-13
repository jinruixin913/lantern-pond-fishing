// Every sound is synthesised with WebAudio: no files, no network.
// A soft pond ambience (water hush + crickets that thicken after dark) sits under
// cast whooshes, plips, the bite bell and a little catch arpeggio.
let ctx = null;
let master = null;
let muted = false;
let ambience = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  startAmbience();
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}
export const isMuted = () => muted;

function tone(freq, dur, { type = 'sine', gain = 0.2, slideTo = null, delay = 0 } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noise(dur, { gain = 0.15, from = 1200, to = 300, delay = 0 } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.Q.value = 0.8;
  filter.frequency.setValueAtTime(from, t0);
  filter.frequency.exponentialRampToValueAtTime(Math.max(60, to), t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + dur * 0.25);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

function startAmbience() {
  // Looping filtered noise = water lapping the dock; a slow LFO breathes it.
  const len = ctx.sampleRate * 3;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const white = Math.random() * 2 - 1; last = (last + 0.02 * white) / 1.02; data[i] = last * 3.2; }
  const src = ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
  const g = ctx.createGain(); g.gain.value = 0.05;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.11;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.022;
  lfo.connect(lfoGain).connect(g.gain);
  src.connect(filter).connect(g).connect(master);
  src.start(); lfo.start();
  ambience = { gain: g };
}

// Crickets: called by the game clock once the light fades.
export function cricket(nightFrac) {
  if (!ctx || nightFrac <= 0.05) return;
  const base = 4200 + Math.random() * 600;
  for (let i = 0; i < 3; i++) tone(base, 0.05, { gain: 0.012 * nightFrac, delay: i * 0.09 });
}

export const sfx = {
  cast() { noise(0.45, { gain: 0.10, from: 500, to: 2400 }); },
  splash(big = false) { noise(big ? 0.5 : 0.28, { gain: big ? 0.22 : 0.12, from: 1600, to: 350 }); tone(320, 0.18, { gain: 0.05, slideTo: 140 }); },
  plip() { tone(760, 0.12, { gain: 0.10, slideTo: 380 }); },
  bite() { tone(1568, 0.35, { gain: 0.16 }); tone(2093, 0.4, { gain: 0.10, delay: 0.07 }); noise(0.2, { gain: 0.10, from: 1800, to: 500 }); },
  hook() { noise(0.25, { gain: 0.14, from: 900, to: 2600 }); tone(520, 0.16, { type: 'triangle', gain: 0.12, slideTo: 880 }); },
  reelClick() { tone(1900, 0.03, { type: 'square', gain: 0.018 }); },
  strain() { tone(140, 0.2, { type: 'sawtooth', gain: 0.035, slideTo: 190 }); },
  snap() { noise(0.16, { gain: 0.2, from: 3000, to: 700 }); tone(1100, 0.3, { gain: 0.08, slideTo: 240 }); },
  escape() { noise(0.4, { gain: 0.12, from: 1400, to: 300 }); tone(660, 0.3, { gain: 0.07, slideTo: 330 }); },
  catchFish(rarity = 1) {
    const scale = [523, 659, 784, 1047, 1319, 1568];
    const notes = 3 + Math.min(3, rarity);
    for (let i = 0; i < notes; i++) tone(scale[i], 0.34, { type: 'triangle', gain: 0.14, delay: i * 0.09 });
    noise(0.5, { gain: 0.16, from: 1500, to: 400 });
  },
  coin() { tone(1320, 0.12, { gain: 0.10 }); tone(1760, 0.22, { gain: 0.10, delay: 0.07 }); },
  buy() { tone(880, 0.14, { type: 'triangle', gain: 0.12 }); tone(1175, 0.24, { type: 'triangle', gain: 0.12, delay: 0.08 }); },
  ui() { tone(740, 0.07, { gain: 0.05 }); },
  dayEnd() { [392, 494, 587, 784].forEach((f, i) => tone(f, 0.5, { type: 'triangle', gain: 0.11, delay: i * 0.16 })); },
};
