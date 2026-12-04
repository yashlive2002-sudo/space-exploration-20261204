// The scanner: it locks onto the nearest unscanned world, anomaly or sensed relic in range, and
// holding SPACE fills the scan, fast when the ship is held steady and crawling when it is
// drifting fast or inside an ion storm. A finished scan resolves the find: data, the field guide,
// bearings, events, relics and their perks.
import { RELIC_SENSE_RANGE, SCAN_STEADY_SPEED } from './config.js';
import { WORLD_TYPES } from './catalog.js';
import { castBearing } from './bearings.js';
import { resolveAnomaly, resolveSurfaceFind, surfaceFindOf } from './events.js';
import { addLog } from './log.js';
import { addFloater, addRing, burst } from './particles.js';
import { shipSpeed } from './ship.js';
import { computeStats } from './station.js';

/** The nearest scannable thing in range: { kind: 'world' | 'anomaly' | 'relic', ref, edge }, or null. */
export function findScanTarget(state) {
  const { ship, galaxy, stats } = state;
  let best = null;
  const consider = (kind, ref, edge) => {
    if (edge < stats.scanRange && (best === null || edge < best.edge)) best = { kind, ref, edge };
  };
  for (const world of galaxy.worlds) {
    if (world.scanned) continue;
    consider('world', world, Math.hypot(world.x - ship.x, world.y - ship.y) - world.radius);
  }
  for (const anomaly of galaxy.anomalies) {
    if (anomaly.scanned) continue;
    consider('anomaly', anomaly, Math.hypot(anomaly.x - ship.x, anomaly.y - ship.y) - 30);
  }
  for (const relic of galaxy.relics) {
    if (relic.recovered || !relic.sensed) continue;
    if (relic.id === 4 && !relic.fixed) continue;
    consider('relic', relic, Math.hypot(relic.x - ship.x, relic.y - ship.y) - 40);
  }
  return best;
}

/** How fast a scan fills right now, 0 to 1: the ship must be steady and out of storms. */
export function scanSteadiness(state) {
  const speed = shipSpeed(state.ship);
  let k = speed > SCAN_STEADY_SPEED ? 0.15 : 1 - (speed / SCAN_STEADY_SPEED) * 0.35;
  if (state.hazards.storm) k *= 0.5;
  return k;
}

/** Marks relics sensed when the ship comes near, fixed or not. */
export function senseRelics(state) {
  const { ship, galaxy, stats } = state;
  for (const relic of galaxy.relics) {
    if (relic.sensed || relic.recovered) continue;
    if (Math.hypot(relic.x - ship.x, relic.y - ship.y) < RELIC_SENSE_RANGE + stats.scanRange) {
      relic.sensed = true;
      addLog(state, 'signal', `Faint signal: ${relic.def.label} is close`);
      state.cues.push('bearing');
    }
  }
}

/** Advances the scan while SPACE is held; resolves the find when it fills. */
export function stepScanner(state, holding, dt) {
  const scan = state.scan;
  const target = findScanTarget(state);
  if (target === null || (scan.target && scan.target.ref !== target.ref)) scan.progress = 0;
  scan.target = target;
  scan.steadiness = scanSteadiness(state);
  scan.active = holding && target !== null;
  if (!scan.active) {
    scan.progress = Math.max(0, scan.progress - dt * 0.6);
    return;
  }
  scan.progress += (dt / state.stats.scanSeconds) * scan.steadiness;
  scan.pulse += dt;
  if (scan.progress >= 1) {
    scan.progress = 0;
    resolveScan(state, target);
  }
}

function pay(state, data) {
  state.carried += data;
  state.charted += data;
}

function celebrate(state, x, y, color, size) {
  burst(state.fx, state.random, x, y, 70, color, 260, 1.6, 3.5);
  addRing(state.fx, x, y, color, size * 2.6, 1.3, 4);
  addRing(state.fx, x, y, '#ffffff', size * 1.6, 0.8, 2);
}

/** Resolves a finished scan of `target`. */
export function resolveScan(state, target) {
  const { galaxy } = state;
  if (target.kind === 'world') {
    const world = target.ref;
    world.scanned = true;
    world.known = true;
    let data = world.value;
    const firstOfKind = !state.guide.includes(world.type.id);
    if (firstOfKind) {
      state.guide.push(world.type.id);
      data = Math.round(data * 1.5);
    }
    pay(state, data);
    addLog(state, 'world', `${firstOfKind ? '★ ' : ''}${world.name}: ${world.type.label}`, data);
    addFloater(state.fx, world.x, world.y - world.radius - 30, `+${data} DATA`, '#9fe3ff');
    celebrate(state, world.x, world.y, world.type.air ?? '#cfd8e6', world.radius);
    if (world.signal >= 0) castBearing(state, galaxy.relics[world.signal], world.x, world.y, world.name);
    const find = surfaceFindOf(world);
    const findData = resolveSurfaceFind(state, world);
    pay(state, findData);
    state.card = { kind: 'world', ref: world, data: data + findData, firstOfKind, find, age: 0, life: 4.2 };
    state.cues.push('discover');
    return;
  }
  if (target.kind === 'anomaly') {
    const anomaly = target.ref;
    const data = resolveAnomaly(state, anomaly);
    pay(state, data);
    celebrate(state, anomaly.x, anomaly.y, anomaly.type.color, 60);
    state.card = { kind: 'anomaly', ref: anomaly, data, age: 0, life: 3.6 };
    state.cues.push('discover');
    return;
  }
  const relic = target.ref;
  relic.recovered = true;
  relic.fixed = true;
  pay(state, relic.def.value);
  state.stats = computeStats(state.levels, galaxy.relics);
  addLog(state, 'relic', `RECOVERED the ${relic.def.label}`, relic.def.value);
  addFloater(state.fx, relic.x, relic.y - 70, `+${relic.def.value} DATA`, relic.def.color);
  celebrate(state, relic.x, relic.y, relic.def.color, 160);
  state.card = { kind: 'relic', ref: relic, data: relic.def.value, age: 0, life: 5.5 };
  state.toasts.push({ text: `${relic.def.label.toUpperCase()} RECOVERED · ${relic.def.perk}`, color: relic.def.color, age: 0, life: 5 });
  state.cues.push('relic');
  if (relic.id < 4) {
    castBearing(state, galaxy.relics[4], relic.x, relic.y, relic.def.label);
  } else {
    state.outcome = 'won';
  }
}

/** Every world type id → whether the field guide holds it, in catalogue order. */
export function fieldGuide(state) {
  return WORLD_TYPES.map((type) => ({ type, found: state.guide.includes(type.id) }));
}
