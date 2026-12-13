// Lantern Pond entry point: canvas scaling, the fixed-step loop, keyboard and
// mouse input, and draining the simulation's sound cues into WebAudio.
import { PHASE, STEP, VIEW } from './config.js';
import { cricket, ensureAudio, isMuted, setMuted, sfx } from './audio.js';
import { LOG_BUTTONS, draw } from './render.js';
import { shotState } from './shots.js';
import {
  beginCharge, buyBait, buyGear, cycleBait, moveSpot, newGame, nextDay,
  pressAction, releaseAction, releaseCast, sellCreel, startDay, step, toggleLog,
} from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed')) || 7;

let state = shot ? shotState(shot, seed) : newGame((Math.random() * 1e9) | 0);
let scale = 1, offsetX = 0, offsetY = 0;

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
  offsetX = (canvas.width - VIEW.width * scale) / 2;
  offsetY = (canvas.height - VIEW.height * scale) / 2;
}
addEventListener('resize', resize);
resize();

function drainEvents() {
  for (const [name, arg] of state.events) {
    if (name === 'cricket') cricket(arg);
    else if (name === 'splash') sfx.splash();
    else if (sfx[name]) sfx[name](arg);
  }
  state.events.length = 0;
}

let last = performance.now(), accumulator = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!shot) {
    accumulator += dt;
    while (accumulator >= STEP) { step(state, STEP); accumulator -= STEP; }
    drainEvents();
  } else {
    state.time += dt; // screenshot scenes stay alive (water, lanterns, tail) but frozen in play
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0d1526';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  ctx.beginPath(); ctx.rect(0, 0, VIEW.width, VIEW.height); ctx.clip();
  draw(ctx, state);
  if (status && state.message && status.textContent !== state.message) status.textContent = state.message;
}
requestAnimationFrame(frame);

// ---- input -----------------------------------------------------------------

function toGame(event) {
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * (canvas.width / rect.width);
  const py = (event.clientY - rect.top) * (canvas.height / rect.height);
  return { x: (px - offsetX) / scale, y: (py - offsetY) / scale };
}

let holding = false;
function press() {
  ensureAudio();
  if (state.phase === PHASE.TITLE) { startDay(state); return; }
  if (state.phase === PHASE.DAYEND) { nextDay(state); return; }
  if (state.phase === PHASE.LOG) return;
  holding = true;
  if (state.phase === PHASE.IDLE) beginCharge(state);
  else pressAction(state);
}
function release() {
  if (!holding) return;
  holding = false;
  if (state.phase === PHASE.CHARGE) releaseCast(state);
  releaseAction(state);
}

canvas.addEventListener('pointerdown', (event) => {
  const p = toGame(event);
  if (state.phase === PHASE.LOG) {
    ensureAudio();
    const hit = LOG_BUTTONS.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
    if (hit) {
      if (hit.id === 'sell') sellCreel(state);
      else if (hit.id.startsWith('bait:')) buyBait(state, hit.id.slice(5));
      else if (hit.id.startsWith('gear:')) buyGear(state, hit.id.slice(5));
      drainEvents();
    }
    return;
  }
  canvas.setPointerCapture(event.pointerId);
  press();
});
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

const keys = new Set();
addEventListener('keydown', (event) => {
  if (event.repeat) return;
  const key = event.key.toLowerCase();
  keys.add(key);
  ensureAudio();
  if (key === ' ' || key === 'enter') {
    event.preventDefault();
    if (state.phase === PHASE.DAYEND && key === 'enter') { nextDay(state); return; }
    press();
  } else if (key === '1' || key === '2' || key === '3') moveSpot(state, Number(key) - 1);
  else if (key === 'a' || key === 'arrowleft') moveSpot(state, state.spotIndex - 1);
  else if (key === 'd' || key === 'arrowright') moveSpot(state, state.spotIndex + 1);
  else if (key === 'b') cycleBait(state);
  else if (key === 'l' || key === 'tab') { event.preventDefault(); toggleLog(state); }
  else if (key === 'escape') {
    if (state.phase === PHASE.LOG) toggleLog(state);
    else state.paused = !state.paused;
  } else if (key === 'p') state.paused = !state.paused;
  else if (key === 'm') { setMuted(!isMuted()); state.message = isMuted() ? 'Sound off' : 'Sound on'; state.messageTimer = 1.4; }
  else if (key === 'r' && state.phase !== PHASE.TITLE) {
    const keep = { coins: state.coins, gear: state.gear, log: state.log, totals: state.totals, day: state.day, baitStock: state.baitStock };
    state = newGame((Math.random() * 1e9) | 0);
    Object.assign(state, keep);
    startDay(state);
  }
  drainEvents();
});
addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  keys.delete(key);
  if (key === ' ' || key === 'enter') release();
});
