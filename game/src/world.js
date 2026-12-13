// The fishing simulation: casting, waiting, the bite, and the reel-in fight.
// Pure state + step functions (no canvas, no DOM) so screenshot scenes and tests
// can drive the exact same rules the player plays.
import { BAITS, DAY_SECONDS, GEAR, PHASE, SPOTS, VIEW, WATER_Y } from './config.js';
import { fishValue, rollSpecies, rollWeight, speciesById } from './species.js';

export function makeRng(seed = 1) {
  let a = seed >>> 0 || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function newGame(seed = 1) {
  const rng = makeRng(seed);
  const state = {
    rng, seed, time: 0, phase: PHASE.TITLE, paused: false,
    day: 1, dayTime: 0, coins: 30, baitIndex: 0, baitStock: { worm: Infinity, shrimp: 4, glow: 2 },
    gear: { rod: 0, line: 0, lantern: 0 }, spotIndex: 0,
    power: 0, powerDir: 1, aimX: 760,
    bobber: null,        // {x,y,vx,vy,landed,ripple}
    hooked: null,        // the fish on the line during BITE/REEL
    waitTimer: 0, nibbleTimer: 0, biteWindow: 0, biteQuality: null,
    tension: 0, distance: 0, fishStamina: 1, fishRun: 0, runTimer: 0, reelHeld: false,
    shadows: [],         // fish silhouettes cruising under the surface
    ripples: [], particles: [], floaters: [],
    creel: [],           // today's unsold catch [{speciesId, weight, value}]
    log: {},             // speciesId -> {count, best}
    totals: { caught: 0, earned: 0, bestValue: 0, bestName: '' },
    lastCatch: null, message: '', messageTimer: 0, catchTimer: 0,
    events: [],          // sound cues drained by main.js each frame
    cricketTimer: 0,
  };
  for (let i = 0; i < 7; i++) state.shadows.push(spawnShadow(state, true));
  return state;
}

export const spot = (s) => SPOTS[s.spotIndex];
export const bait = (s) => BAITS[s.baitIndex];
export const dayFrac = (s) => Math.min(1, s.dayTime / DAY_SECONDS);
export const rodPower = (s) => GEAR[0].levels[s.gear.rod].power;
export const lineStrength = (s) => GEAR[1].levels[s.gear.line].strength;
export const lanternGlow = (s) => GEAR[2].levels[s.gear.lantern].glow;
export const creelValue = (s) => s.creel.reduce((a, f) => a + f.value, 0);

function spawnShadow(s, anywhere = false) {
  const species = rollSpecies(s.rng, spot(s).id, dayFrac(s), bait(s).id, bait(s).rare);
  return {
    speciesId: species.id,
    x: anywhere ? 420 + s.rng() * 800 : (s.rng() < 0.5 ? 380 : 1260),
    y: WATER_Y + 46 + s.rng() * 240,
    dir: s.rng() < 0.5 ? -1 : 1,
    speed: 14 + s.rng() * 30,
    size: 0.55 + s.rng() * 0.9,
    phase: s.rng() * Math.PI * 2,
    curious: 0,
  };
}

function say(s, text, seconds = 2.6) { s.message = text; s.messageTimer = seconds; }
function emit(s, name, arg) { s.events.push([name, arg]); }
export function addRipple(s, x, y, strength = 1) { s.ripples.push({ x, y, r: 4, strength, age: 0 }); }
export function addSplash(s, x, y, count = 16, colour = '#dff3ff') {
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (s.rng() - 0.5) * 1.7;
    const v = 60 + s.rng() * 190;
    s.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + s.rng() * 0.5, age: 0, colour, size: 1.6 + s.rng() * 2.6 });
  }
}
function floater(s, x, y, text, colour = '#ffe9a8') { s.floaters.push({ x, y, text, colour, age: 0 }); }

// ---- player actions -------------------------------------------------------

export function startDay(s) {
  s.phase = PHASE.IDLE; s.dayTime = 0; s.bobber = null; s.hooked = null;
  say(s, `Day ${s.day} — the pond is waking up. Hold to charge a cast.`, 3.4);
}

export function moveSpot(s, index) {
  if (![PHASE.IDLE, PHASE.TITLE].includes(s.phase)) return;
  s.spotIndex = Math.max(0, Math.min(SPOTS.length - 1, index));
  emit(s, 'ui');
  say(s, `${spot(s).name} · ${spot(s).depth}`, 1.8);
}

export function cycleBait(s) {
  if (![PHASE.IDLE, PHASE.TITLE].includes(s.phase)) return;
  for (let i = 1; i <= BAITS.length; i++) {
    const next = (s.baitIndex + i) % BAITS.length;
    if (s.baitStock[BAITS[next].id] > 0) { s.baitIndex = next; break; }
  }
  emit(s, 'ui');
  say(s, `Bait: ${bait(s).name} — ${bait(s).note}`, 2);
}

export function beginCharge(s) {
  if (s.phase === PHASE.TITLE) { startDay(s); return; }
  if (s.phase !== PHASE.IDLE) return;
  if (s.baitStock[bait(s).id] <= 0) { say(s, `No ${bait(s).name} left — press B or open the log (L) to shop.`); return; }
  s.phase = PHASE.CHARGE; s.power = 0; s.powerDir = 1;
}

export function releaseCast(s) {
  if (s.phase !== PHASE.CHARGE) return;
  const sp = spot(s);
  const reach = (sp.castMin + (sp.castMax - sp.castMin) * s.power) * (0.82 + 0.18 * rodPower(s));
  const targetX = Math.min(VIEW.width - 36, sp.x + reach * 0.72);
  const fromX = sp.x + 64, fromY = sp.deckY - 118;
  const flight = 0.85 + s.power * 0.45;
  s.bobber = {
    x: fromX, y: fromY, t: 0, flight, fromX, fromY,
    targetX, targetY: WATER_Y + 26 + s.power * 150 + s.rng() * 40,
    landed: false, dip: 0,
  };
  if (s.baitStock[bait(s).id] !== Infinity) s.baitStock[bait(s).id] -= 1;
  s.phase = PHASE.CAST;
  emit(s, 'cast');
}

// The one button does everything contextual: hook on the bite, reel while held.
export function pressAction(s) {
  if (s.phase === PHASE.BITE) hookFish(s);
  else if (s.phase === PHASE.REEL) s.reelHeld = true;
  else if (s.phase === PHASE.CATCH && s.catchTimer > 0.7) dismissCatch(s);
}
export function releaseAction(s) { s.reelHeld = false; }

function hookFish(s) {
  const frac = 1 - s.biteWindow / s.biteWindowMax;
  s.biteQuality = frac < 0.35 ? 'Perfect hook!' : frac < 0.75 ? 'Hooked!' : 'Just in time!';
  s.phase = PHASE.REEL;
  s.distance = Math.max(120, s.bobber.x - spot(s).x - 40);
  s.distanceMax = s.distance;
  s.tension = 0.25; s.fishStamina = 1; s.fishRun = 0; s.runTimer = 0.6;
  emit(s, 'hook');
  addSplash(s, s.bobber.x, WATER_Y + 6, 22);
  say(s, `${s.biteQuality} Something ${s.hooked.species.rarity >= 4 ? 'big' : 'lively'} is on!`, 2);
}

function loseFish(s, why) {
  emit(s, why === 'snap' ? 'snap' : 'escape');
  if (s.bobber) { addSplash(s, s.bobber.x, WATER_Y + 4, 18); addRipple(s, s.bobber.x, WATER_Y + 10, 1.4); }
  say(s, why === 'snap' ? 'The line snapped! Ease off when it runs.' : 'It shook the hook and slipped away…', 2.8);
  s.hooked = null; s.bobber = null; s.reelHeld = false; s.phase = PHASE.IDLE;
}

function landFish(s) {
  const species = s.hooked.species;
  const weight = s.hooked.weight;
  let value = fishValue(species, weight);
  if (s.biteQuality === 'Perfect hook!') value = Math.round(value * 1.25);
  const record = { speciesId: species.id, weight, value, perfect: s.biteQuality === 'Perfect hook!' };
  s.creel.push(record);
  const entry = s.log[species.id] ?? { count: 0, best: 0 };
  entry.count += 1; entry.best = Math.max(entry.best, weight);
  s.log[species.id] = entry;
  s.totals.caught += 1;
  if (value > s.totals.bestValue) { s.totals.bestValue = value; s.totals.bestName = species.name; }
  s.lastCatch = { ...record, species, isNew: entry.count === 1 };
  s.phase = PHASE.CATCH; s.catchTimer = 0; s.reelHeld = false;
  emit(s, 'catchFish', species.rarity);
  addSplash(s, spot(s).x + 90, WATER_Y + 2, 34);
  addRipple(s, spot(s).x + 90, WATER_Y + 12, 1.8);
  floater(s, spot(s).x + 120, WATER_Y - 120, `+${value} coins`, '#ffd968');
}

function dismissCatch(s) {
  s.hooked = null; s.bobber = null; s.lastCatch = null;
  s.phase = dayFrac(s) >= 1 ? PHASE.DAYEND : PHASE.IDLE;
  if (s.phase === PHASE.DAYEND) emit(s, 'dayEnd');
}

// ---- shop & log -----------------------------------------------------------

export function sellCreel(s) {
  const value = creelValue(s);
  if (value <= 0) return 0;
  s.coins += value; s.totals.earned += value; s.creel = [];
  emit(s, 'coin');
  return value;
}

export function buyBait(s, baitId) {
  const b = BAITS.find((x) => x.id === baitId);
  if (!b || b.cost === 0 || s.coins < b.cost) return false;
  s.coins -= b.cost; s.baitStock[baitId] += 3;
  emit(s, 'buy');
  return true;
}

export function buyGear(s, gearId) {
  const gear = GEAR.find((g) => g.id === gearId);
  const level = s.gear[gearId];
  if (!gear || level >= gear.levels.length - 1) return false;
  const next = gear.levels[level + 1];
  if (s.coins < next.cost) return false;
  s.coins -= next.cost; s.gear[gearId] += 1;
  emit(s, 'buy');
  return true;
}

export function toggleLog(s) {
  if (s.phase === PHASE.LOG) { s.phase = s.returnPhase ?? PHASE.IDLE; }
  else if ([PHASE.IDLE, PHASE.TITLE, PHASE.DAYEND].includes(s.phase)) {
    s.returnPhase = s.phase; s.phase = PHASE.LOG; emit(s, 'ui');
  }
}

export function nextDay(s) {
  sellCreel(s);
  s.day += 1;
  startDay(s);
}

// ---- simulation step ------------------------------------------------------

export function step(s, dt) {
  if (s.paused) return;
  s.time += dt;
  if (s.messageTimer > 0) s.messageTimer -= dt;
  for (const r of s.ripples) { r.age += dt; r.r += 46 * dt * r.strength; }
  s.ripples = s.ripples.filter((r) => r.age < 1.6);
  for (const p of s.particles) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt; }
  s.particles = s.particles.filter((p) => p.age < p.life);
  for (const f of s.floaters) { f.age += dt; f.y -= 34 * dt; }
  s.floaters = s.floaters.filter((f) => f.age < 1.8);

  const fishing = ![PHASE.TITLE, PHASE.LOG, PHASE.DAYEND].includes(s.phase);
  if (fishing && dayFrac(s) < 1) s.dayTime += dt;
  const night = Math.max(0, (dayFrac(s) - 0.62) / 0.38);
  s.cricketTimer -= dt;
  if (night > 0 && s.cricketTimer <= 0) { emit(s, 'cricket', night); s.cricketTimer = 0.7 + s.rng() * 1.6; }

  stepShadows(s, dt);

  switch (s.phase) {
    case PHASE.CHARGE: {
      s.power += s.powerDir * dt * 1.15;
      if (s.power >= 1) { s.power = 1; s.powerDir = -1; }
      if (s.power <= 0) { s.power = 0; s.powerDir = 1; }
      break;
    }
    case PHASE.CAST: {
      const b = s.bobber;
      b.t += dt / b.flight;
      const t = Math.min(1, b.t);
      b.x = b.fromX + (b.targetX - b.fromX) * t;
      b.y = b.fromY + (b.targetY - b.fromY) * t - Math.sin(t * Math.PI) * (150 + s.power * 90);
      if (t >= 1 && !b.landed) {
        b.landed = true; b.y = b.targetY;
        emit(s, 'splash');
        addSplash(s, b.x, WATER_Y + 8, 14);
        addRipple(s, b.x, b.y + 4, 1.2);
        s.phase = PHASE.WAIT;
        const lure = bait(s).lure * (0.8 + lanternGlow(s) * 0.2);
        s.waitTimer = (3.4 + s.rng() * 8.5) / lure;
        s.nibbleTimer = s.waitTimer * (0.35 + s.rng() * 0.3);
      }
      break;
    }
    case PHASE.WAIT: {
      const b = s.bobber;
      b.dip = Math.max(0, b.dip - dt * 3);
      s.waitTimer -= dt; s.nibbleTimer -= dt;
      if (s.nibbleTimer <= 0 && s.waitTimer > 0.4) {
        b.dip = 1; emit(s, 'plip');
        addRipple(s, b.x, b.y + 2, 0.7);
        s.nibbleTimer = 0.7 + s.rng() * 1.6;
        say(s, '…a nibble. Wait for the real bite.', 1.4);
      }
      if (s.waitTimer <= 0) {
        const species = rollSpecies(s.rng, spot(s).id, dayFrac(s), bait(s).id, bait(s).rare + (lanternGlow(s) - 1) * 0.08);
        s.hooked = { species, weight: rollWeight(s.rng, species), x: b.x, y: b.y + 26, vx: 0, leap: 0 };
        s.biteWindowMax = Math.max(0.55, 1.05 - species.rarity * 0.09);
        s.biteWindow = s.biteWindowMax;
        s.phase = PHASE.BITE;
        b.dip = 2.2;
        emit(s, 'bite');
        addSplash(s, b.x, WATER_Y + 6, 12);
        addRipple(s, b.x, b.y + 2, 1.5);
      }
      break;
    }
    case PHASE.BITE: {
      s.biteWindow -= dt;
      if (s.bobber) s.bobber.dip = 2.2;
      if (s.biteWindow <= 0) loseFish(s, 'escape');
      break;
    }
    case PHASE.REEL: stepReel(s, dt); break;
    case PHASE.CATCH: {
      s.catchTimer += dt;
      if (s.catchTimer > 6) dismissCatch(s);
      break;
    }
    case PHASE.IDLE: {
      if (dayFrac(s) >= 1) { s.phase = PHASE.DAYEND; emit(s, 'dayEnd'); }
      break;
    }
    default: break;
  }
}

function stepShadows(s, dt) {
  const bobberX = s.bobber?.landed ? s.bobber.x : null;
  for (const f of s.shadows) {
    f.phase += dt * (2 + f.speed * 0.05);
    let vx = f.dir * f.speed;
    if (bobberX !== null && [PHASE.WAIT, PHASE.BITE].includes(s.phase)) {
      const dx = bobberX - f.x;
      if (Math.abs(dx) < 340) { vx = Math.sign(dx) * f.speed * 1.7; f.curious = 1; }
    }
    f.x += vx * dt;
    f.y += Math.sin(f.phase) * 7 * dt;
    f.y = Math.max(WATER_Y + 34, Math.min(VIEW.height - 36, f.y));
    if (f.x < 350) f.dir = 1;
    if (f.x > 1252) f.dir = -1;
  }
  // Keep the pond stocked; fresh shadows drift in as others wander off.
  while (s.shadows.length < 7) s.shadows.push(spawnShadow(s));
}

function stepReel(s, dt) {
  const fish = s.hooked;
  const fight = fish.species.fight * (0.65 + fish.weight / Math.max(1, fish.species.weight[1]));
  s.runTimer -= dt;
  if (s.runTimer <= 0) {
    // The fish surges, rests, or dives — read it, don't just hold.
    const roll = s.rng();
    s.fishRun = roll < 0.42 ? 1 : roll < 0.72 ? 0.25 : -0.35;
    s.runTimer = 0.7 + s.rng() * 1.1;
    if (s.fishRun === 1) { addSplash(s, fish.x, WATER_Y + 6, 10); emit(s, 'splash'); }
  }
  const running = s.fishRun * fight * (0.35 + s.fishStamina * 0.85);
  if (s.reelHeld) {
    const pull = 118 * rodPower(s) * (1.15 - fight * 0.22);
    s.distance -= (pull - running * 78) * dt;
    s.tension += dt * (0.09 + Math.max(0, running) * 0.85) / lineStrength(s);
    s.fishStamina -= dt * 0.055 * (1 + Math.max(0, running));
    if (s.rng() < dt * 9) emit(s, 'reelClick');
    if (s.tension > 0.78 && s.rng() < dt * 3) emit(s, 'strain');
  } else {
    s.distance += Math.max(0, running) * 46 * dt - 6 * dt;
    s.tension -= dt * 0.55;
    s.fishStamina = Math.min(1, s.fishStamina + dt * 0.02);
  }
  s.tension = Math.max(0, Math.min(1.15, s.tension));
  s.fishStamina = Math.max(0.08, s.fishStamina);
  s.distance = Math.min(s.distanceMax + 160, s.distance);
  fish.x = spot(s).x + 70 + Math.max(0, s.distance);
  fish.y = WATER_Y + 30 + Math.sin(s.time * 3.1) * 16 + (s.fishRun < 0 ? 34 : 0);
  fish.leap = Math.max(0, fish.leap - dt * 1.4);
  if (s.fishRun === 1 && s.rng() < dt * 0.55) { fish.leap = 1; addSplash(s, fish.x, WATER_Y + 4, 16); }
  if (s.bobber) { s.bobber.x = fish.x; s.bobber.y = WATER_Y + 14; }
  if (s.rng() < dt * 2.2) addRipple(s, fish.x, WATER_Y + 16, 0.9);

  if (s.tension >= 1) { loseFish(s, 'snap'); return; }
  if (s.distance <= 26) landFish(s);
}

export { speciesById };
