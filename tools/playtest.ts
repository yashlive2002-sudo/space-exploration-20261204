// A headless playtest of Lodestar Drift's rules (Node 22+, no browser): an autopilot flies real
// expeditions through game/src's simulation, choosing targets the way a careful player would
// (scan the nearest charted world, chase fixed relics, turn home when fuel or days run short,
// dock, buy the cheapest upgrade, launch again), and reports what each run achieved. It checks
// that the loop can be finished and shows how hard fuel and days press on a route.
//
//   node tools/playtest.ts [--seeds 1,7,41] [--minutes 40]
import { SECONDS_PER_DAY, STEP } from '../game/src/config.js';
import { IDLE_CONTROLS, createExpedition, stepExpedition } from '../game/src/expedition.js';
import { UPGRADES, buyUpgrade, launchShip, nextUpgradeCost } from '../game/src/station.js';
import { estimateTrip } from '../game/src/ship.js';

const args = process.argv.slice(2);
const flag = (name: string, fallback: string) => {
  const i = args.indexOf(name);
  return i === -1 ? fallback : args[i + 1];
};
const seeds = flag('--seeds', '1,7,41,99').split(',').map(Number);
const minutes = Number(flag('--minutes', '40'));

type Point = { x: number; y: number };

function wrapAngle(a: number) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/** Controls that steer the ship to arrive at `target` nearly stopped, `standoff` units short of it. */
function steer(state: any, target: Point, standoff: number) {
  const { ship, stats } = state;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.max(0, Math.hypot(dx, dy) - standoff);
  const cruise = Math.min(stats.maxSpeed * 0.8, Math.sqrt(2 * stats.thrust * 0.6 * dist));
  const want = { x: (dx / (Math.hypot(dx, dy) || 1)) * cruise, y: (dy / (Math.hypot(dx, dy) || 1)) * cruise };
  const ex = want.x - ship.vx;
  const ey = want.y - ship.vy;
  const err = Math.hypot(ex, ey);
  const diff = wrapAngle(Math.atan2(ey, ex) - ship.angle);
  return {
    ...IDLE_CONTROLS,
    turn: Math.abs(diff) < 0.05 ? 0 : Math.sign(diff),
    thrust: err > 25 && Math.abs(diff) < 0.35,
    retro: err > 25 && Math.abs(diff) > 2.4,
  };
}

/** What the autopilot goes for next. */
function chooseTarget(state: any): { kind: string; ref: any } {
  const { ship, galaxy, stats } = state;
  const home = estimateTrip(ship, stats, 0, 0, SECONDS_PER_DAY);
  if (ship.fuel < home.fuel + 14 || ship.days < home.days + 6 || ship.hull < stats.maxHull * 0.3 || state.carried > 1500) return { kind: 'home', ref: galaxy.station };
  const fixed = galaxy.relics.find((r: any) => r.fixed && !r.recovered);
  if (fixed) return { kind: 'relic', ref: fixed };
  const near = (list: any[]) => list.sort((a, b) => Math.hypot(a.x - ship.x, a.y - ship.y) - Math.hypot(b.x - ship.x, b.y - ship.y))[0];
  const hinted = near(galaxy.worlds.filter((w: any) => w.signalHint && !w.scanned));
  if (hinted) return { kind: 'world', ref: hinted };
  const world = near(galaxy.worlds.filter((w: any) => w.known && !w.scanned));
  if (world) return { kind: 'world', ref: world };
  const system = near(galaxy.systems.filter((s: any) => s.worldIds.some((id: number) => !galaxy.worlds[id].scanned)));
  if (system) return { kind: 'system', ref: system };
  return { kind: 'home', ref: galaxy.station };
}

function runExpedition(seed: number) {
  const state = createExpedition(seed);
  const steps = Math.round((minutes * 60) / STEP);
  let docks = 0;
  let tows = 0;
  let fuelLowest = Infinity;
  const damage: Record<string, number> = {};
  let target = chooseTarget(state);
  for (let i = 0; i < steps && state.outcome === null; i += 1) {
    if (state.docked) {
      docks += 1;
      for (;;) {
        const cheapest = UPGRADES.map((u) => ({ id: u.id, cost: nextUpgradeCost(state.levels, u.id) })).filter((u) => u.cost !== null && u.cost <= state.banked).sort((a, b) => a.cost! - b.cost!)[0];
        if (!cheapest || !buyUpgrade(state, cheapest.id)) break;
      }
      launchShip(state);
      target = chooseTarget(state);
    }
    if (i % 30 === 0) target = chooseTarget(state);
    const ref = target.ref;
    const standoff = target.kind === 'world' ? ref.radius + state.stats.scanRange * 0.5 : target.kind === 'system' ? ref.extent * 0.6 : target.kind === 'relic' ? 120 : 60;
    const controls = steer(state, ref, standoff);
    const edge = Math.hypot(ref.x - state.ship.x, ref.y - state.ship.y) - (ref.radius ?? 0);
    if (target.kind !== 'home' && edge < state.stats.scanRange) controls.scan = true;
    if (target.kind === 'home') controls.dock = true;
    if (state.ship.fuel < 0.5 && !state.docked) {
      controls.tow = true;
      tows += 1;
    }
    controls.scoop = state.ship.fuel < state.stats.maxFuel * 0.5;
    const hullBefore = state.ship.hull;
    stepExpedition(state, controls, STEP);
    const lost = hullBefore - state.ship.hull;
    if (lost > 0 && !state.docked) {
      const cause = state.ship.days <= 0 ? 'lifeSupport' : state.hazards.belt ? 'belt' : state.hazards.radiation ? 'radiation' : state.hazards.storm ? 'storm' : 'event';
      damage[cause] = (damage[cause] ?? 0) + lost;
    }
    fuelLowest = Math.min(fuelLowest, state.ship.fuel);
  }
  const g = state.galaxy;
  return {
    seed,
    outcome: state.outcome ?? 'running',
    day: Math.floor(state.expeditionDay) + 1,
    sorties: state.sorties,
    docks,
    tows,
    worlds: `${g.worlds.filter((w: any) => w.scanned).length}/${g.worlds.length}`,
    anomalies: g.anomalies.filter((a: any) => a.scanned).length,
    relics: g.relics.map((r: any) => (r.recovered ? 'R' : r.fixed ? 'F' : String(r.bearings.length))).join(''),
    guide: state.guide.length,
    charted: state.charted,
    upgrades: Object.values(state.levels).reduce((a: number, b: any) => a + b, 0),
    hull: Math.round(state.ship.hull),
    fuelLowest: Math.round(fuelLowest),
    lastLog: state.log.slice(0, 4).map((e: any) => `D${e.day} ${e.text}`),
    damage: Object.fromEntries(Object.entries(damage).map(([k, v]) => [k, Math.round(v as number)])),
  };
}

for (const seed of seeds) console.log(JSON.stringify(runExpedition(seed)));
