// The next goal, chosen fresh every frame from the expedition's state: survive first (hull, life
// support, fuel), then chase what the last discovery opened up (a relic fix, a second signal
// world), then chart deeper. The HUD shows it as a line and a compass arrow.
import { SECONDS_PER_DAY } from './config.js';
import { estimateTrip } from './ship.js';

function nearest(list, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const item of list) {
    const d = Math.hypot(item.x - x, item.y - y);
    if (d < bestD) {
      best = item;
      bestD = d;
    }
  }
  return best;
}

/** The current goal: { text, target: { x, y, label } | null, tone: 'warn' | 'relic' | 'plain' }. */
export function currentObjective(state) {
  const { ship, galaxy, stats } = state;
  const station = { x: galaxy.station.x, y: galaxy.station.y, label: 'Lodestar Station' };
  if (state.docked) return { text: 'Docked: buy upgrades, then launch', target: null, tone: 'plain' };
  const home = estimateTrip(ship, stats, station.x, station.y, SECONDS_PER_DAY);
  if (ship.hull < stats.maxHull * 0.25) return { text: 'Hull critical: limp home to Lodestar Station', target: station, tone: 'warn' };
  if (ship.days < home.days + 4 && home.dist > 600) return { text: `Life support low: turn for home now (~${Math.ceil(home.days)} d away)`, target: station, tone: 'warn' };
  if (ship.fuel < 12) {
    const giant = nearest(galaxy.worlds.filter((w) => w.known && w.skimLeft > 0), ship.x, ship.y);
    if (giant) return { text: `Fuel low: skim ${giant.name} [F], or tow home [R] when dry`, target: { x: giant.x, y: giant.y, label: giant.name }, tone: 'warn' };
    return { text: 'Fuel low: coast home, or call a tow [R] when dry', target: station, tone: 'warn' };
  }
  const fixed = galaxy.relics.find((r) => r.fixed && !r.recovered);
  if (fixed) return { text: `Bearings crossed: recover the ${fixed.def.label}`, target: { x: fixed.x, y: fixed.y, label: fixed.def.label }, tone: 'relic' };
  const hinted = galaxy.worlds.find((w) => w.signalHint && !w.scanned);
  if (hinted) return { text: `Scan ${hinted.name} to cross the ${galaxy.relics[hinted.signal].def.label} bearing`, target: { x: hinted.x, y: hinted.y, label: hinted.name }, tone: 'relic' };
  if (state.carried >= 700 && home.dist > 600) return { text: `${state.carried} data aboard: bank it at the station before it is lost`, target: station, tone: 'plain' };
  const unscanned = galaxy.worlds.filter((w) => w.known && !w.scanned);
  if (state.guide.length === 0) {
    const first = nearest(unscanned, ship.x, ship.y);
    if (first) return { text: `Fly to ${first.name} and hold SPACE to scan it`, target: { x: first.x, y: first.y, label: first.name }, tone: 'plain' };
  }
  const recovered = galaxy.relics.filter((r) => r.recovered).length;
  const signalWorld = nearest(unscanned.filter((w) => w.signal >= 0 || w.signalHint), ship.x, ship.y);
  if (signalWorld) return { text: `Signal world ${signalWorld.name}: its scan casts a relic bearing`, target: { x: signalWorld.x, y: signalWorld.y, label: signalWorld.name }, tone: 'relic' };
  const target = nearest(unscanned, ship.x, ship.y);
  if (target) return { text: `Chart deeper: ${target.name} (${recovered}/5 relics found)`, target: { x: target.x, y: target.y, label: target.name }, tone: 'plain' };
  const unknown = nearest(galaxy.systems.filter((s) => !s.worldIds.every((id) => galaxy.worlds[id].scanned)), ship.x, ship.y);
  if (unknown) return { text: `Uncharted: the ${unknown.name} system`, target: { x: unknown.x, y: unknown.y, label: unknown.name }, tone: 'plain' };
  return { text: 'Every world charted. Find the last relics.', target: null, tone: 'plain' };
}
