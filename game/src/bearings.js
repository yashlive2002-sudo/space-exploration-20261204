// The game's one big idea: triangulation. A signal world's scan (or a relic echo, or a recovered
// relic) casts a bearing, a line from where it was taken toward a hidden relic. One bearing says
// "somewhere along here" and points at the second signal world; two bearings cross at the relic
// and fix it on the chart. Every find changes where the next one is.
import { addLog } from './log.js';
import { addRing } from './particles.js';

/** How far past the relic a bearing line is drawn, as a share of the distance to it. */
const OVERSHOOT = 1.45;

/** Casts a bearing toward `relic` from (x, y), credited to `source`. Returns 'fixed' when it crossed another. */
export function castBearing(state, relic, x, y, source) {
  if (relic.recovered || relic.fixed) return null;
  if (relic.bearings.some((b) => Math.hypot(b.x - x, b.y - y) < 600)) return null;
  const angle = Math.atan2(relic.y - y, relic.x - x);
  relic.bearings.push({ x, y, angle, length: Math.hypot(relic.x - x, relic.y - y) * OVERSHOOT, source, age: 0 });
  state.cues.push('bearing');
  if (relic.bearings.length === 1) {
    addLog(state, 'signal', `Bearing on ${relic.def.label} from ${source}`);
    hintSecondSource(state, relic);
    return 'cast';
  }
  // The Heart answers only the full chorus: every other relic's bearing, crossed.
  if (relic.id === 4 && relic.bearings.length < 4) {
    addLog(state, 'signal', `Heart bearing ${relic.bearings.length}/4 from ${source}`);
    return 'cast';
  }
  relic.fixed = true;
  const crossing = { x: relic.x, y: relic.y };
  addRing(state.fx, crossing.x, crossing.y, relic.def.color, 900, 2.2, 5);
  addLog(state, 'relic', `FIX! Bearings cross: ${relic.def.label} pinned`);
  state.toasts.push({ text: `BEARINGS CROSS · ${relic.def.label.toUpperCase()} FIXED`, color: relic.def.color, age: 0, life: 4.5 });
  state.cues.push('fix');
  return 'fixed';
}

/** After a first bearing, the relic's other signal world answers: its system goes on the chart, marked. */
function hintSecondSource(state, relic) {
  const { galaxy } = state;
  for (const world of galaxy.worlds) {
    if (world.signal !== relic.id || world.scanned) continue;
    world.signalHint = true;
    world.known = true;
    const system = galaxy.systems[world.systemId];
    if (!system.known) system.known = true;
    addLog(state, 'signal', `A 2nd signal answers from ${world.name}`);
    return;
  }
}

/** The relic an echo should point to: the nearest one not yet fixed (the Heart only once the others are found). */
export function relicForEcho(state, x, y) {
  const open = state.galaxy.relics.filter((r) => !r.fixed && !r.recovered && (r.id < 4 || state.galaxy.relics.slice(0, 4).every((o) => o.recovered)));
  open.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
  return open[0] ?? null;
}

/** The far end of a bearing line. */
export function bearingEnd(bearing) {
  return { x: bearing.x + Math.cos(bearing.angle) * bearing.length, y: bearing.y + Math.sin(bearing.angle) * bearing.length };
}

/** Every bearing of every unrecovered relic, with its relic, for the renderers. */
export function liveBearings(galaxy) {
  const list = [];
  for (const relic of galaxy.relics) {
    if (relic.recovered) continue;
    for (const bearing of relic.bearings) list.push({ relic, bearing });
  }
  return list;
}

/** Ages bearing lines so a new one can draw itself out across the sky. */
export function ageBearings(galaxy, dt) {
  for (const relic of galaxy.relics) for (const b of relic.bearings) b.age += dt;
}
