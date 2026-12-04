// The screenshot scenes behind ?shot=…: each builds a fresh expedition from the seed and plays the
// real rules forward (scans resolved by the scanner's own code, bearings cast and crossed,
// upgrades bought at the station, the ship flown for real steps) so a frame shows what a run at
// that point truly looks like, and the same seed always gives the same frame.
import { SECONDS_PER_DAY, STEP } from './config.js';
import { IDLE_CONTROLS, createExpedition, dockAtStation, launchSortie, stepExpedition } from './expedition.js';
import { updateOrbits } from './galaxy.js';
import { resolveScan } from './scanner.js';
import { buyUpgrade } from './station.js';

/** Moves the expedition clock on by `days`, with the worlds on their orbits. */
function passDays(state, days) {
  state.expeditionDay += days;
  state.time += days * SECONDS_PER_DAY;
  updateOrbits(state.galaxy, state.time);
  // Banners and cards last seconds, so a passing day has outlived them.
  state.toasts = [];
  state.card = null;
  for (const relic of state.galaxy.relics) for (const b of relic.bearings) b.age += days * SECONDS_PER_DAY;
}

function scanWorld(state, world, days = 1.6) {
  passDays(state, days);
  resolveScan(state, { kind: 'world', ref: world });
}

function sourcesOf(state, relicId) {
  return state.galaxy.worlds.filter((w) => w.signal === relicId);
}

/** Plain worlds of the Shallows and Midreach, nearest the station first, for filler scans. */
function plainWorlds(state, ringMax) {
  const { galaxy } = state;
  return galaxy.worlds
    .filter((w) => w.signal < 0 && galaxy.systems[w.systemId].ring <= ringMax)
    .sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
}

/** Docks, banks and buys `buys` upgrade ids, then launches again. */
function visitStation(state, buys) {
  dockAtStation(state);
  for (const id of buys) buyUpgrade(state, id);
  launchSortie(state);
}

/** Plays the opening sorties: fix and recover the first relic, start on the second. */
function playOpening(state) {
  const plain = plainWorlds(state, 0);
  for (const w of plain.slice(0, 3)) scanWorld(state, w);
  const [a, b] = sourcesOf(state, 0);
  scanWorld(state, a, 2.2);
  scanWorld(state, b, 2.6);
  visitStation(state, ['scanner', 'tanks']);
  passDays(state, 3);
  resolveScan(state, { kind: 'relic', ref: state.galaxy.relics[0] });
  for (const w of plainWorlds(state, 1).filter((w) => !w.scanned).slice(0, 3)) scanWorld(state, w);
  const first = sourcesOf(state, 1)[0];
  scanWorld(state, first, 2);
  visitStation(state, ['engine', 'life']);
}

/** Flies the ship for `seconds` under `controls`, so exhaust, drift and the scan beam are real. */
function fly(state, controls, seconds) {
  for (let t = 0; t < seconds; t += STEP) stepExpedition(state, controls, STEP);
}

/**
 * The cover: the second signal world of a relic is scanned, its bearing streaks off toward the
 * crossing, the relic is fixed, and the surveyor turns and burns for it.
 */
function stageCover(state) {
  playOpening(state);
  const target = sourcesOf(state, 1).find((w) => !w.scanned);
  passDays(state, 2);
  const relic = state.galaxy.relics[target.signal];
  const system = state.galaxy.systems[target.systemId];
  const toward = Math.atan2(relic.y - target.y, relic.x - target.x);
  const away = Math.atan2(target.y - system.y, target.x - system.x);
  // On the night side of the world, leaning toward the relic.
  const off = away + Math.sign(Math.sin(toward - away)) * 0.7;
  const { ship } = state;
  ship.x = target.x + Math.cos(off) * (target.radius + 190);
  ship.y = target.y + Math.sin(off) * (target.radius + 190);
  ship.angle = toward;
  ship.vx = Math.cos(off + 1.4) * 50;
  ship.vy = Math.sin(off + 1.4) * 50;
  ship.fuel = state.stats.maxFuel * 0.62;
  ship.hull = state.stats.maxHull * 0.78;
  ship.days = state.stats.maxDays * 0.56;
  state.scan.progress = 0.8;
  fly(state, { ...IDLE_CONTROLS, scan: true }, 0.4);
  fly(state, IDLE_CONTROLS, 1.0);
  fly(state, { ...IDLE_CONTROLS, thrust: true }, 0.5);
  const camera = frameBoth(ship, target, 0.82);
  // Leave the top of the frame to the banner and the toast: the scene sits a little low.
  camera.y -= 55 / camera.zoom;
  return { state, screen: 'flight', time: 12.5, camera };
}

/** A camera that keeps both the ship and a world inside the screen's clear middle, between the HUD panels. */
function frameBoth(ship, world, zoom) {
  const reach = world.radius * 1.4;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const left = Math.min(ship.x, world.x - reach);
  const right = Math.max(ship.x, world.x + reach);
  const top = Math.min(ship.y, world.y - reach);
  const bottom = Math.max(ship.y, world.y + reach);
  return {
    x: clamp((left + right) / 2, right - 290 / zoom, left + 290 / zoom),
    y: clamp((top + bottom) / 2, bottom - 230 / zoom, top + 140 / zoom),
    zoom,
  };
}

/** The chart: later in the voyage, two relics found, a third fixed, a course plotted to it. */
function stageChart(state) {
  playOpening(state);
  const [, second] = sourcesOf(state, 1);
  scanWorld(state, second, 2.5);
  passDays(state, 2);
  resolveScan(state, { kind: 'relic', ref: state.galaxy.relics[1] });
  for (const w of plainWorlds(state, 1).filter((w) => !w.scanned).slice(0, 5)) scanWorld(state, w, 1.2);
  const [c, d] = sourcesOf(state, 2);
  scanWorld(state, c, 2.4);
  scanWorld(state, d, 2.4);
  const third = sourcesOf(state, 3)[0];
  scanWorld(state, third, 2);
  for (const anomaly of state.galaxy.anomalies.filter((a) => Math.hypot(a.x, a.y) < 9000).slice(0, 4)) {
    passDays(state, 1);
    anomaly.known = true;
    resolveScan(state, { kind: 'anomaly', ref: anomaly });
  }
  for (const s of state.galaxy.systems) if (s.ring < 2) s.known = true;
  const { ship } = state;
  const relic = state.galaxy.relics[2];
  ship.x = relic.x * 0.45;
  ship.y = relic.y * 0.45;
  ship.angle = Math.atan2(relic.y - ship.y, relic.x - ship.x);
  ship.vx = Math.cos(ship.angle) * 380;
  ship.vy = Math.sin(ship.angle) * 380;
  ship.days = 17;
  state.waypoint = { x: relic.x, y: relic.y };
  return { state, screen: 'chart', time: 8 };
}

/** The relic moment: bearings crossed, the ship arrives and the scan completes. */
function stageRelic(state) {
  playOpening(state);
  const [, second] = sourcesOf(state, 1);
  scanWorld(state, second, 2.5);
  passDays(state, 3);
  const relic = state.galaxy.relics[1];
  const { ship } = state;
  ship.x = relic.x - 150;
  ship.y = relic.y + 90;
  ship.angle = Math.atan2(relic.y - ship.y, relic.x - ship.x) - 0.4;
  ship.vx = 30;
  ship.vy = -18;
  relic.sensed = true;
  state.scan.progress = 0.9;
  fly(state, { ...IDLE_CONTROLS, scan: true }, 0.75);
  return { state, screen: 'flight', time: 20 };
}

/** The station: docked after a rich sortie, with data to spend. */
function stageStation(state) {
  playOpening(state);
  for (const w of plainWorlds(state, 2).filter((w) => !w.scanned).slice(0, 3)) scanWorld(state, w, 1.4);
  const anomaly = state.galaxy.anomalies.filter((a) => !a.scanned).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0];
  passDays(state, 1.5);
  resolveScan(state, { kind: 'anomaly', ref: anomaly });
  scanWorld(state, sourcesOf(state, 1)[1], 2);
  passDays(state, 3);
  const carried = state.carried;
  dockAtStation(state);
  buyUpgrade(state, 'scoop');
  return { state, screen: 'station', time: 5, lastBanked: carried };
}

/** Stages the named scene for `seed`; returns { state, screen, time }. */
export function stageShot(name, seed) {
  const state = createExpedition(seed);
  switch (name) {
    case 'cover':
      return stageCover(state);
    case 'chart':
      return stageChart(state);
    case 'relic':
      return stageRelic(state);
    case 'station':
      return stageStation(state);
    default:
      return { state, screen: 'title', time: 3 };
  }
}
