// Events: what scanning each of the eight anomaly types does to the expedition, and the eight
// surface finds a world's scan can turn up. Some refuel or repair, some pay data at a price in hull
// or days, a rift flings the ship onward, a probe or star map charts systems, and a relic echo or
// buried beacon casts a free bearing. Both kinds share one effect applier.
import { SURFACE_FINDS } from './catalog.js';
import { castBearing, relicForEcho } from './bearings.js';
import { addLog } from './log.js';
import { addFloater, burst } from './particles.js';

/** Charts the `count` uncharted systems nearest (x, y); returns their names. */
function revealSystems(state, x, y, count) {
  const { galaxy } = state;
  const hidden = galaxy.systems.filter((s) => !s.worldIds.every((id) => galaxy.worlds[id].known));
  hidden.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
  return hidden.slice(0, count).map((system) => {
    system.known = true;
    for (const id of system.worldIds) galaxy.worlds[id].known = true;
    return system.name;
  });
}

/**
 * Applies an event `effect` met at (x, y): fuel, hull, days, a fling, charted systems, a relic
 * bearing credited to `source`. Returns the data it pays.
 */
export function applyEffect(state, effect, x, y, source) {
  const { ship, stats } = state;
  if (effect.fuel) ship.fuel = Math.min(stats.maxFuel, ship.fuel + effect.fuel);
  if (effect.hull) ship.hull = Math.max(1, Math.min(stats.maxHull, ship.hull + effect.hull * (effect.hull < 0 ? stats.hazardScale : 1)));
  if (effect.days) ship.days = Math.max(1, ship.days + effect.days);
  if (effect.fling) {
    const a = Math.atan2(ship.vy, ship.vx) || ship.angle;
    ship.vx += Math.cos(a) * effect.fling;
    ship.vy += Math.sin(a) * effect.fling;
    burst(state.fx, state.random, ship.x, ship.y, 40, '#c79bff', 300, 1.2, 3);
  }
  if (effect.reveal) {
    for (const name of revealSystems(state, x, y, effect.reveal)) addLog(state, 'event', `The ${name} system is charted`);
  }
  if (effect.bearing) {
    const relic = relicForEcho(state, x, y);
    if (relic) castBearing(state, relic, x, y, source);
  }
  return effect.data ?? 0;
}

/** Resolves a scanned anomaly's event; returns the data it paid. */
export function resolveAnomaly(state, anomaly) {
  anomaly.scanned = true;
  const data = applyEffect(state, anomaly.type.effect, anomaly.x, anomaly.y, `echo ${anomaly.name}`);
  addLog(state, 'event', `${anomaly.type.label}: ${anomaly.type.text}`, data);
  addFloater(state.fx, anomaly.x, anomaly.y - 40, `+${data} DATA`, anomaly.type.color);
  return data;
}

/** The surface find a world holds, fixed by its seed (about one world in three), or null. */
export function surfaceFindOf(world) {
  if (world.seed % 100 >= 36) return null;
  return SURFACE_FINDS[Math.floor(world.seed / 100) % SURFACE_FINDS.length];
}

/** Resolves the surface find of a world just scanned, if it holds one; returns the data it paid. */
export function resolveSurfaceFind(state, world) {
  const find = surfaceFindOf(world);
  if (!find) return 0;
  const data = applyEffect(state, find.effect, world.x, world.y, `beacon on ${world.name}`);
  addLog(state, 'event', `${find.label} on ${world.name}: ${find.text}`, data);
  addFloater(state.fx, world.x, world.y + world.radius + 40, find.label.toUpperCase(), find.color);
  return data;
}
