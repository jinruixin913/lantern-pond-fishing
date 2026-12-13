// The pond's ten fish: where they live, when they bite, how they fight, what they pay.
// body/fin/belly/pattern drive the canvas portrait in render.js, so every species
// reads as itself both as a shadow under the water and leaping on the line.
export const SPECIES = [
  { id: 'minnow', name: 'Lantern Minnow', rarity: 1, weight: [0.05, 0.3], price: 4, fight: 0.35,
    spots: ['dock', 'raft'], hours: [0, 1], bait: 'worm', shape: 'slim',
    body: '#e8b64c', fin: '#c98a2e', belly: '#f7e3ae', pattern: 'stripe', blurb: 'Glows faintly, like it swallowed a spark.' },
  { id: 'perch', name: 'Bamboo Perch', rarity: 1, weight: [0.3, 1.1], price: 9, fight: 0.55,
    spots: ['dock', 'rocks'], hours: [0, 0.75], bait: 'worm', shape: 'deep',
    body: '#7fae5a', fin: '#4e7d3a', belly: '#e6efc8', pattern: 'bars', blurb: 'Striped like the bamboo it hides in.' },
  { id: 'bluegill', name: 'Dusk Bluegill', rarity: 2, weight: [0.4, 1.4], price: 14, fight: 0.7,
    spots: ['dock', 'raft'], hours: [0.25, 0.9], bait: 'shrimp', shape: 'round',
    body: '#5a7fb8', fin: '#38557f', belly: '#f2c879', pattern: 'cheek', blurb: 'A round little sunset with fins.' },
  { id: 'carp', name: 'Moon Carp', rarity: 2, weight: [1.2, 4.5], price: 22, fight: 0.95,
    spots: ['rocks', 'raft'], hours: [0.4, 1], bait: 'worm', shape: 'long',
    body: '#c9ced6', fin: '#8d97a8', belly: '#f4f6f9', pattern: 'scales', blurb: 'Slow, silver, and stronger than it looks.' },
  { id: 'koi', name: 'Ember Koi', rarity: 3, weight: [1.5, 5.5], price: 45, fight: 1.15,
    spots: ['raft'], hours: [0.55, 1], bait: 'shrimp', shape: 'long',
    body: '#f3ede0', fin: '#e07840', belly: '#ffffff', pattern: 'patches', blurb: 'White silk painted with fire.' },
  { id: 'catfish', name: 'Jade Catfish', rarity: 3, weight: [2.5, 8], price: 52, fight: 1.3,
    spots: ['rocks'], hours: [0.65, 1], bait: 'shrimp', shape: 'cat',
    body: '#4e7d6b', fin: '#33544a', belly: '#cfe3d4', pattern: 'whiskers', blurb: 'All whiskers and patience, until it runs.' },
  { id: 'eel', name: 'Paper Eel', rarity: 3, weight: [0.8, 3], price: 48, fight: 1.2,
    spots: ['dock', 'rocks'], hours: [0.75, 1], bait: 'glow', shape: 'eel',
    body: '#d8d2e8', fin: '#a79cc4', belly: '#f4f1fb', pattern: 'ribbon', blurb: 'A white ribbon that ties itself in knots.' },
  { id: 'trout', name: 'Star Trout', rarity: 4, weight: [1, 4], price: 85, fight: 1.5,
    spots: ['rocks'], hours: [0.1, 0.6], bait: 'shrimp', shape: 'slim',
    body: '#6b8fae', fin: '#46617c', belly: '#f6d9d2', pattern: 'stars', blurb: 'Speckled with a whole night sky.' },
  { id: 'sturgeon', name: 'Velvet Sturgeon', rarity: 4, weight: [6, 16], price: 130, fight: 1.75,
    spots: ['rocks', 'raft'], hours: [0.7, 1], bait: 'glow', shape: 'sturgeon',
    body: '#5d5a72', fin: '#3d3a4f', belly: '#b9b4cc', pattern: 'plates', blurb: 'An old river knight in dark armour.' },
  { id: 'bellfish', name: 'Golden Bellfish', rarity: 5, weight: [0.6, 1.8], price: 260, fight: 1.6,
    spots: ['raft'], hours: [0.85, 1], bait: 'glow', shape: 'round',
    body: '#f2c53d', fin: '#d99a1f', belly: '#fff3c4', pattern: 'bell', blurb: 'It rings, very softly, when it jumps. The cat approves.' },
];

export const speciesById = (id) => SPECIES.find((s) => s.id === id);

// Pick the fish that takes the bait: spot, hour of the day and bait all matter,
// and the lantern's glow widens the night window for the rare ones.
export function rollSpecies(rng, spotId, dayFrac, baitId, rareBonus) {
  const pool = [];
  for (const s of SPECIES) {
    if (!s.spots.includes(spotId)) continue;
    const [from, to] = s.hours;
    const inHours = dayFrac >= from && dayFrac <= to;
    let w = Math.pow(0.42, s.rarity - 1) * 100;
    if (!inHours) w *= 0.04;
    if (s.bait === baitId) w *= 2.4;
    if (s.rarity >= 3) w *= 1 + rareBonus * (s.rarity - 2);
    pool.push([s, w]);
  }
  let total = pool.reduce((a, [, w]) => a + w, 0);
  let roll = rng() * total;
  for (const [s, w] of pool) { roll -= w; if (roll <= 0) return s; }
  return pool[0][0];
}

export function rollWeight(rng, species) {
  const [lo, hi] = species.weight;
  const t = Math.pow(rng(), 1.6); // most fish are modest, a few are trophies
  return +(lo + (hi - lo) * t).toFixed(2);
}

export function fishValue(species, weightKg) {
  const sizeBonus = 1 + (weightKg - species.weight[0]) / Math.max(0.1, species.weight[1] - species.weight[0]);
  return Math.max(1, Math.round(species.price * sizeBonus));
}
