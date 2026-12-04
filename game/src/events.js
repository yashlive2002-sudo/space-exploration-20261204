// Anomaly events: what scanning each of the eight anomaly types does to the expedition. Some
// refuel, some pay data at a price in hull or days, a rift flings the ship onward, a probe charts
// systems, and a relic echo casts a free bearing.
import { castBearing, relicForEcho } from './bearings.js';
import { addLog } from './log.js';
import { addFloater, burst } from './particles.js';

/** Resolves a scanned anomaly's event; returns the data it paid. */
export function resolveAnomaly(state, anomaly) {
  const { ship, stats, galaxy } = state;
  const effect = anomaly.type.effect;
  anomaly.scanned = true;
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
    const hidden = galaxy.systems.filter((s) => !s.worldIds.every((id) => galaxy.worlds[id].known));
    hidden.sort((a, b) => Math.hypot(a.x - anomaly.x, a.y - anomaly.y) - Math.hypot(b.x - anomaly.x, b.y - anomaly.y));
    for (const system of hidden.slice(0, effect.reveal)) {
      system.known = true;
      for (const id of system.worldIds) galaxy.worlds[id].known = true;
      addLog(state, 'event', `Probe memory charts the ${system.name} system`);
    }
  }
  if (effect.bearing) {
    const relic = relicForEcho(state, anomaly.x, anomaly.y);
    if (relic) castBearing(state, relic, anomaly.x, anomaly.y, `echo ${anomaly.name}`);
  }
  const data = effect.data ?? 0;
  addLog(state, 'event', `${anomaly.type.label}: ${anomaly.type.text}`, data);
  addFloater(state.fx, anomaly.x, anomaly.y - 40, `+${data} DATA`, anomaly.type.color);
  return data;
}
