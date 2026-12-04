// One expedition: the galaxy, the ship, the clock and the ledger, advanced one fixed step at a
// time. Each step flies the ship, applies hazards, ticks life support, runs the scanner and the
// fuel scoop, charts what the sensors reach and decides whether the expedition is lost or won.
import { SECONDS_PER_DAY } from './config.js';
import { generateGalaxy, updateOrbits } from './galaxy.js';
import { ageBearings } from './bearings.js';
import { applyHazards, gravityAt } from './hazards.js';
import { addLog, ageLog } from './log.js';
import { addFloater, createFx, emitParticle, stepFx } from './particles.js';
import { createRandom } from './random.js';
import { senseRelics, stepScanner } from './scanner.js';
import { createShip, shipSpeed, stepShip } from './ship.js';
import { canDock, computeStats, dockShip, freshLevels, launchShip } from './station.js';

/** Controls with nothing pressed. */
export const IDLE_CONTROLS = { turn: 0, thrust: false, retro: false, scan: false, scoop: false, dock: false, tow: false };

/** A new expedition for `seed`, its ship on the station's launch rail. */
export function createExpedition(seed) {
  const galaxy = generateGalaxy(seed);
  const levels = freshLevels();
  const stats = computeStats(levels, galaxy.relics);
  const state = {
    seed,
    galaxy,
    levels,
    stats,
    ship: createShip(stats),
    time: 0,
    expeditionDay: 0,
    carried: 0,
    banked: 0,
    charted: 0,
    sorties: 1,
    docked: false,
    outcome: null,
    guide: [],
    log: [],
    toasts: [],
    card: null,
    cues: [],
    fx: createFx(),
    random: createRandom(seed + 7),
    hazards: { belt: 0, radiation: 0, storm: 0, gravity: 0 },
    scan: { target: null, progress: 0, active: false, steadiness: 1, pulse: 0 },
    scoop: { target: null, active: false },
    lifeWarned: false,
  };
  addLog(state, 'dock', 'Launched from Lodestar Station. Five relics are out there.');
  // The station's own telescopes have charted the Shallows' worlds; everything past them is unknown.
  for (const system of galaxy.systems) {
    if (system.ring === 0) for (const id of system.worldIds) galaxy.worlds[id].known = true;
  }
  chartSurroundings(state);
  return state;
}

/** Puts on the chart what the ship's sensors reach: nearby systems, their worlds, anomalies. */
export function chartSurroundings(state) {
  const { ship, galaxy } = state;
  for (const system of galaxy.systems) {
    const d = Math.hypot(system.x - ship.x, system.y - ship.y);
    if (d < 7000) system.known = true;
    if (d < system.extent + 900) for (const id of system.worldIds) galaxy.worlds[id].known = true;
  }
  for (const anomaly of galaxy.anomalies) {
    if (!anomaly.known && (state.stats.revealAnomalies || Math.hypot(anomaly.x - ship.x, anomaly.y - ship.y) < 2400)) anomaly.known = true;
  }
}

/** The world whose upper air the scoop can reach, or null. */
export function scoopTarget(state) {
  const { ship, galaxy } = state;
  let best = null;
  for (const world of galaxy.worlds) {
    if (world.skimLeft <= 0) continue;
    const edge = Math.hypot(world.x - ship.x, world.y - ship.y) - world.radius;
    if (edge < 230 && (best === null || edge < best.edge)) best = { ref: world, edge };
  }
  return best;
}

function stepScoop(state, holding, dt) {
  const { ship, stats } = state;
  const target = scoopTarget(state);
  state.scoop.target = target;
  state.scoop.active = false;
  if (!holding || target === null || ship.fuel >= stats.maxFuel) return;
  const world = target.ref;
  const take = Math.min(stats.skimRate * dt, world.skimLeft, stats.maxFuel - ship.fuel);
  world.skimLeft -= take;
  ship.fuel += take;
  state.scoop.active = true;
  const a = Math.atan2(ship.y - world.y, ship.x - world.x) + state.random.range(-0.3, 0.3);
  const sx = world.x + Math.cos(a) * world.radius;
  const sy = world.y + Math.sin(a) * world.radius;
  const travel = 0.55;
  emitParticle(state.fx, sx, sy, (ship.x - sx) / travel + ship.vx, (ship.y - sy) / travel + ship.vy, travel, world.type.air ?? '#ffd39a', 2.6);
  if (world.skimLeft <= 0) addLog(state, 'world', `${world.name}'s upper air is skimmed dry`);
}

function emitExhaust(state) {
  const { ship, fx, random } = state;
  const back = ship.angle + Math.PI;
  if (ship.thrusting) {
    for (let i = 0; i < 3; i += 1) {
      const spread = random.range(-0.22, 0.22);
      const speed = random.range(220, 380);
      const ox = ship.x + Math.cos(back) * 20 + Math.cos(back + Math.PI / 2) * random.range(-5, 5);
      const oy = ship.y + Math.sin(back) * 20 + Math.sin(back + Math.PI / 2) * random.range(-5, 5);
      emitParticle(fx, ox, oy, ship.vx + Math.cos(back + spread) * speed, ship.vy + Math.sin(back + spread) * speed, random.range(0.35, 0.7), random.chance(0.3) ? '#fff1c4' : '#ffa53a', random.range(2, 4.5), 1.5);
    }
  }
  if (ship.retro) {
    for (const side of [-1, 1]) {
      const a = ship.angle + side * 0.9;
      emitParticle(fx, ship.x + Math.cos(a) * 12, ship.y + Math.sin(a) * 12, ship.vx + Math.cos(a) * 140, ship.vy + Math.sin(a) * 140, 0.3, '#bfe9ff', 2, 2);
    }
  }
}

function stepClock(state, dt) {
  const { ship } = state;
  const days = dt / SECONDS_PER_DAY;
  state.expeditionDay += days;
  ship.days = Math.max(0, ship.days - days);
  if (ship.days <= 0) {
    ship.hull -= 3.5 * dt;
    if (!state.lifeWarned) {
      state.lifeWarned = true;
      addLog(state, 'warn', 'Life support exhausted: the hull is failing');
      state.toasts.push({ text: 'LIFE SUPPORT EXHAUSTED · RETURN HOME', color: '#ff8f7a', age: 0, life: 4 });
    }
  } else state.lifeWarned = false;
  if (state.stats.fuelTrickle > 0 && !ship.thrusting && !ship.retro) ship.fuel = Math.min(state.stats.maxFuel, ship.fuel + state.stats.fuelTrickle * dt);
}

/** Docks at Lodestar Station and logs it; returns the data banked. */
export function dockAtStation(state) {
  const banked = dockShip(state);
  addLog(state, 'dock', `Docked at Lodestar Station: banked ${banked} data`);
  addFloater(state.fx, state.ship.x, state.ship.y - 60, `BANKED ${banked}`, '#a6ffcf');
  state.cues.push('dock');
  return banked;
}

/** Launches the next sortie from the station and logs it. */
export function launchSortie(state) {
  launchShip(state);
  addLog(state, 'dock', `Sortie ${state.sorties} launched`);
}

/** A tow home when the tanks are dry: the carried data is lost and ten days are spent. */
export function callTow(state) {
  if (state.ship.fuel > 0.5 || state.docked) return false;
  const lost = state.carried;
  state.carried = 0;
  state.expeditionDay += 10;
  addLog(state, 'warn', `Towed home on dry tanks: ${lost} data lost`);
  dockShip(state);
  state.cues.push('dock');
  return true;
}

/** Advances the expedition one step under `controls`. */
export function stepExpedition(state, controls, dt) {
  state.cues = [];
  if (state.outcome !== null) {
    stepFx(state.fx, dt);
    return;
  }
  state.time += dt;
  updateOrbits(state.galaxy, state.time);
  stepFx(state.fx, dt);
  ageLog(state, dt);
  ageBearings(state.galaxy, dt);
  state.shake = Math.max(0, (state.shake ?? 0) - dt * 2.2);
  for (const toast of state.toasts) toast.age += dt;
  state.toasts = state.toasts.filter((t) => t.age < t.life);
  if (state.card) {
    state.card.age += dt;
    if (state.card.age > state.card.life) state.card = null;
  }
  if (state.docked) return;

  const { ship } = state;
  const gravity = gravityAt(state.galaxy, ship.x, ship.y);
  stepShip(ship, controls, state.stats, gravity.ax, gravity.ay, dt);
  emitExhaust(state);
  applyHazards(state, dt);
  state.hazards.gravity = gravity.strongest > 40 ? Math.min(1, gravity.strongest / 200) : 0;
  stepClock(state, dt);
  chartSurroundings(state);
  senseRelics(state);
  stepScanner(state, controls.scan, dt);
  stepScoop(state, controls.scoop, dt);

  if (controls.dock && canDock(state)) {
    dockAtStation(state);
    return;
  }
  if (controls.tow) callTow(state);
  if (ship.hull <= 0) {
    ship.hull = 0;
    state.outcome = 'lost';
    addLog(state, 'warn', 'The surveyor broke apart');
    state.cues.push('lost');
  }
}

/** The day of the expedition shown on the HUD, counting from 1. */
export function currentDay(state) {
  return Math.floor(state.expeditionDay) + 1;
}

/** True when the ship is moving faster than a scan tolerates. */
export function tooFastToScan(state) {
  return state.scan.steadiness < 0.3 && shipSpeed(state.ship) > 0;
}
