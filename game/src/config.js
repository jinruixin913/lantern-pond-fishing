// Lantern Pond — shared layout, timing and economy constants for every module.
export const VIEW = { width: 1280, height: 720 };
export const WATER_Y = 392;            // the waterline; everything below is pond
export const DAY_SECONDS = 240;        // one fishing day, dawn to deep night
export const STEP = 1 / 120;           // fixed simulation step

// Three fishing spots along the bank. Each favours different fish and depths.
export const SPOTS = [
  { id: 'dock', name: 'Old Dock', x: 238, deckY: 404, depth: 'shallow reeds', castMin: 470, castMax: 900 },
  { id: 'rocks', name: 'Moon Rocks', x: 430, deckY: 392, depth: 'deep channel', castMin: 640, castMax: 1120 },
  { id: 'raft', name: 'Bamboo Raft', x: 620, deckY: 414, depth: 'lantern shallows', castMin: 820, castMax: 1220 },
];

export const BAITS = [
  { id: 'worm', name: 'Garden Worm', cost: 0, lure: 1.0, rare: 0.0, note: 'honest and free' },
  { id: 'shrimp', name: 'River Shrimp', cost: 6, lure: 1.35, rare: 0.10, note: 'perch and trout love it' },
  { id: 'glow', name: 'Glow Moth', cost: 14, lure: 1.15, rare: 0.30, note: 'calls the night fish up' },
];

// Shop gear: three short ladders that visibly change the cast and the fight.
export const GEAR = [
  { id: 'rod', name: 'Rod', levels: [
    { name: 'Bamboo Twig', cost: 0, power: 1.0 },
    { name: 'River Cane', cost: 60, power: 1.22 },
    { name: 'Moonwood Rod', cost: 160, power: 1.45 },
  ] },
  { id: 'line', name: 'Line', levels: [
    { name: 'Cotton Thread', cost: 0, strength: 1.0 },
    { name: 'Silk Line', cost: 50, strength: 1.3 },
    { name: 'Starlight Line', cost: 140, strength: 1.65 },
  ] },
  { id: 'lantern', name: 'Lantern', levels: [
    { name: 'Paper Lantern', cost: 0, glow: 1.0 },
    { name: 'Brass Lantern', cost: 45, glow: 1.5 },
    { name: 'Firefly Jar', cost: 120, glow: 2.1 },
  ] },
];

export const PHASE = {
  TITLE: 'title', IDLE: 'idle', CHARGE: 'charge', CAST: 'cast', WAIT: 'wait',
  BITE: 'bite', REEL: 'reel', CATCH: 'catch', LOG: 'log', DAYEND: 'dayend',
};
