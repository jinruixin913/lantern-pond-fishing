// Screenshot scenes behind ?shot=cover|bite|catch|log. Each one puts the real
// simulation into a genuine mid-game state (same state objects, same rules,
// same renderer the player sees) and freezes it, so the frame is honest and
// the same seed always gives the same picture.
import { PHASE } from './config.js';
import { speciesById } from './species.js';
import { addRipple, addSplash, newGame, startDay, step } from './world.js';

function base(seed, dayFracWanted, spotIndex) {
  const s = newGame(seed);
  startDay(s);
  s.spotIndex = spotIndex;
  s.dayTime = dayFracWanted * 240;
  s.coins = 186;
  s.gear = { rod: 1, line: 1, lantern: 1 };
  s.baitIndex = 1;
  s.log = {
    minnow: { count: 6, best: 0.28 }, perch: { count: 4, best: 1.02 },
    bluegill: { count: 3, best: 1.31 }, carp: { count: 2, best: 4.1 },
    koi: { count: 1, best: 3.8 }, trout: { count: 1, best: 2.6 },
  };
  s.totals = { caught: 17, earned: 240, bestValue: 68, bestName: 'Ember Koi' };
  s.creel = [
    { speciesId: 'perch', weight: 0.92, value: 15 },
    { speciesId: 'bluegill', weight: 1.1, value: 22 },
    { speciesId: 'minnow', weight: 0.24, value: 7 },
    { speciesId: 'carp', weight: 3.4, value: 38 },
  ];
  for (let i = 0; i < 240; i++) step(s, 1 / 60); // let shadows, ripples and light settle
  s.events.length = 0;
  s.message = ''; s.messageTimer = 0;
  return s;
}

export function shotState(name, seed = 7) {
  if (name === 'cover') {
    // Dusk at the raft: an Ember Koi leaping on a tight line, tension high.
    const s = base(seed, 0.68, 2);
    const species = speciesById('koi');
    s.phase = PHASE.REEL;
    s.hooked = { species, weight: 4.6, x: 1010, y: 430, vx: 0, leap: 0.62 };
    s.bobber = { x: 1010, y: 406, landed: true, dip: 1.6, t: 1 };
    s.distance = 320; s.distanceMax = 430; s.tension = 0.68;
    s.fishRun = 1; s.fishStamina = 0.55; s.reelHeld = true;
    s.biteQuality = 'Perfect hook!';
    addSplash(s, 1010, 400, 30); addRipple(s, 1010, 414, 1.7); addRipple(s, 940, 452, 1.1);
    s.message = 'Perfect hook! Something big is on!'; s.messageTimer = 9;
    return s;
  }
  if (name === 'bite') {
    // Golden hour at the dock: bobber down, gold ! up, shadows closing in.
    const s = base(seed, 0.52, 0);
    const species = speciesById('bluegill');
    s.phase = PHASE.BITE;
    s.hooked = { species, weight: 1.2, x: 806, y: 486, vx: 0, leap: 0 };
    s.bobber = { x: 806, y: 426, landed: true, dip: 2.2, t: 1 };
    s.biteWindowMax = 0.9; s.biteWindow = 0.62;
    addSplash(s, 806, 398, 14); addRipple(s, 806, 432, 1.6); addRipple(s, 806, 432, 0.9);
    s.message = ''; s.messageTimer = 0;
    return s;
  }
  if (name === 'catch') {
    // Night catch card: a brand-new Golden Bellfish, creel already holding fish.
    const s = base(seed, 0.9, 2);
    const species = speciesById('bellfish');
    s.log.bellfish = { count: 1, best: 1.44 };
    s.creel.push({ speciesId: 'bellfish', weight: 1.44, value: 412 });
    s.phase = PHASE.CATCH; s.catchTimer = 0.55;
    s.lastCatch = { speciesId: 'bellfish', species, weight: 1.44, value: 412, perfect: true, isNew: true };
    s.hooked = { species, weight: 1.44, x: 760, y: 420, vx: 0, leap: 0 };
    addSplash(s, 712, 398, 26); addRipple(s, 712, 412, 1.6);
    return s;
  }
  if (name === 'log') {
    // The log & shop after a good day: almanac filling in, gear to buy.
    const s = base(seed, 0.78, 1);
    s.phase = PHASE.LOG; s.returnPhase = PHASE.IDLE;
    s.coins = 214;
    return s;
  }
  // Title screen over the pond at dusk.
  const s = base(seed, 0.66, 0);
  s.phase = PHASE.TITLE;
  return s;
}
