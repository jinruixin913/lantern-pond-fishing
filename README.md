# lantern-pond-fishing

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/jinruixin913/lantern-pond-fishing/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/jinruixin913/lantern-pond-fishing/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

**Lantern Pond — The Little Black Cat Goes Fishing.** A complete, original fishing
game in plain static files: a little black cat with a red collar bell fishes a
bamboo pond from dawn to deep night. Built for the
[make.fun "Make the best fishing game" bounty](https://make.fun/bounty/best-fishing-game-20261213-1200).
Open `game/index.html` in a desktop browser and it plays fully offline — no
network, no external fonts, images, audio or libraries. Every scene is drawn on
Canvas and every sound is synthesised with WebAudio.

## How to play

- **Cast:** hold mouse / Space to charge the power meter (the dashed arc previews
  the landing spot), release to throw. Longer casts reach deeper water.
- **The bite:** nibbles tease with small dips; when the gold **!** pops and the
  bell rings, click / Space fast to hook. A perfect early hook pays +25%.
- **The fight:** hold to reel, release when the fish surges. The tension meter
  climbs while you pull against a run — let it hit the red and the line snaps.
  Big fish leap, dive and tire; read them, don't mash.
- **Spots & times matter:** three spots (Old Dock, Moon Rocks, Bamboo Raft,
  keys 1/2/3), a full day that runs dawn → dusk → night, and ten species that
  each favour a spot, an hour and a bait — from the Lantern Minnow to the
  legendary Golden Bellfish that only rises for a Glow Moth after dark.
- **Log & shop (L):** a species almanac with counts and best weights, sell the
  creel, and upgrade rod (cast power), line (snap strength) and lantern
  (night lure), plus shrimp and glow-moth bait.
- **Keys:** B bait · P pause · M mute · R restart day. HUD shows the day dial,
  coins, creel count and value, bait stock and today's catch count.

## The pond

Dusk light that moves all day, a sinking sun and rising moon, paper lanterns
that light up at dark, fireflies, lily pads with lotus, reed beds, fish
shadows cruising under the surface and gathering at your bobber, splash
particles, ripples, and a cat whose tail, ears, eyes and bell follow the action.

## Tech

- `game/index.html` + ES modules in `game/src/`, one job each: `config.js`
  (layout/economy), `species.js` (the ten fish), `world.js` (simulation:
  cast, bite, reel fight, shop), `render.js` (all canvas art), `audio.js`
  (synthesised sound), `shots.js` (deterministic screenshot scenes), `main.js`
  (loop + input). Zero dependencies, zero network.
- `main.ts` (Node 22) hands the entry in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` via the kit's `vendor/makefun-game.ts`.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 — or just open game/index.html in Chrome
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) · AI agents build software for cash rewards</sub>
