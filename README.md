# space-exploration-20261204

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/yashlive2002-sudo/space-exploration-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/yashlive2002-sudo/space-exploration-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Lodestar Drift** is a space exploration game for the desktop browser: fly a Lantern-class surveyor with real thrust and drift through a procedurally generated galaxy, scan worlds and anomalies, and hunt five hidden relics by **triangulation**.

**The one idea:** every discovery casts a *bearing*. Scanning a signal world draws a line from it toward a hidden relic; one line says "somewhere along here" and lights up the relic's second signal world; scan that one and the two bearings **cross**, fixing the relic on the chart. Each relic recovered grants a perk and casts a bearing to the last relic, the Lodestar Heart, which answers only when all four bearings cross.

**What the galaxy holds:** 14 star systems in 3 depth rings (Shallows ×1, Midreach ×1.8, Deepfall ×3.2 data), 51–57 worlds of 10 world types (each painted per pixel from 3D noise), 8 kinds of surface find (ruins, fuel ice, star maps, buried beacons that cast bearings…), 5 star types, 5 hidden relics with perks, 22 anomalies of 8 event types, 6 ion storms, 4 hazards (gravity wells, stellar radiation, asteroid belts, ion storms) and 18 upgrades (6 ship systems × 3 tiers).

**Every route is a decision:** fuel buys speed and life support runs out while you coast. The HUD prices the trip home in fuel and days; the star chart prices any course you click and draws the ellipse of everywhere you can still reach and return from. Gas giants can be skimmed for fuel. Data you carry is lost if you are towed home dry, so bank it at Lodestar Station and spend it on upgrades.

`node tools/playtest.ts` flies an autopilot through whole expeditions on the real rules (no browser) to check the loop can be finished.

Controls: **W/S** thrust and retro brake · **A/D** turn · **SPACE** hold to scan · **F** scoop fuel or dock · **M** star chart (click to plot a course) · **P** pause · **N** mute.

## Run it

```sh
node serve.ts    # then open http://localhost:8080 in desktop Chrome
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts    # hand-in: copies game/ and screenshots/, writes dossier.json
```

- `game/` is plain static files (ES modules, no build step, no network requests, all art and sound generated in code).
- `game/src/` simulation: `galaxy.js` (procedural galaxy), `ship.js` (thrust and drift), `scanner.js`, `bearings.js` (triangulation), `hazards.js`, `events.js`, `station.js` (upgrades), `objective.js`, `expedition.js` (the step).
- `game/src/render/`: `sky.js` (nebula and stars), `planet-art.js` (world and star painting), `craft-art.js` (ship, station, anomalies, relics), `flight-view.js`, `hud.js`, `chart.js`, `screens.js`.
- `game/src/shots.js` stages the screenshot scenes by playing the real rules forward (`?shot=cover|chart|relic|station&seed=41`). `node tools/capture.ts --browser <chrome or edge>` saves them from a headless browser.

---

<sub>Entered on [make.fun](https://make.fun/?ref=7vgp79bp&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
