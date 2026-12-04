// Lodestar Station, the home port at the galaxy's centre: docking banks the survey data the ship
// carries, refuels it, refills life support and repairs the hull; banked data buys the 18
// upgrades (six systems, three tiers each). computeStats turns upgrade levels and recovered relics
// into the numbers the ship flies by.
import { DOCK, SHIP } from './config.js';

/** Six ship systems, three tiers each: what a tier costs and what it sets. */
export const UPGRADES = [
  { id: 'tanks', label: 'Fuel Tanks', icon: 'tank', costs: [160, 420, 900], values: [135, 175, 230], unit: 'max fuel' },
  { id: 'engine', label: 'Ion Engine', icon: 'engine', costs: [200, 480, 1000], values: [235, 285, 340], unit: 'thrust' },
  { id: 'scanner', label: 'Scanner Array', icon: 'scanner', costs: [140, 380, 820], values: [430, 530, 650], unit: 'scan range' },
  { id: 'plating', label: 'Hull Plating', icon: 'plating', costs: [150, 400, 850], values: [130, 170, 220], unit: 'max hull' },
  { id: 'life', label: 'Life Support', icon: 'life', costs: [180, 440, 920], values: [80, 105, 135], unit: 'days aloft' },
  { id: 'scoop', label: 'Skimmer Scoop', icon: 'scoop', costs: [120, 340, 760], values: [12, 18, 26], unit: 'fuel/s skim' },
];

/** All upgrade levels at zero. */
export function freshLevels() {
  const levels = {};
  for (const u of UPGRADES) levels[u.id] = 0;
  return levels;
}

/** The ship's working numbers from its upgrade `levels` and the `relics` recovered so far. */
export function computeStats(levels, relics) {
  const tier = (id) => levels[id] ?? 0;
  const pick = (id, base) => (tier(id) === 0 ? base : UPGRADES.find((u) => u.id === id).values[tier(id) - 1]);
  const has = (index) => relics[index]?.recovered === true;
  const thrust = pick('engine', SHIP.thrust);
  return {
    maxFuel: pick('tanks', SHIP.fuel),
    thrust,
    maxSpeed: SHIP.maxSpeed + (thrust - SHIP.thrust) * 1.6,
    turnRate: SHIP.turnRate,
    scanRange: pick('scanner', SHIP.scanRange) * (has(0) ? 1.5 : 1),
    scanSeconds: SHIP.scanSeconds * (1 - tier('scanner') * 0.15),
    maxHull: pick('plating', SHIP.hull),
    maxDays: pick('life', SHIP.days),
    skimRate: pick('scoop', SHIP.skimPerSecond),
    fuelTrickle: has(1) ? 1.4 : 0,
    hazardScale: has(2) ? 0.4 : 1,
    revealAnomalies: has(3),
    burn: SHIP.burnPerSecond,
    retroBurn: SHIP.retroPerSecond,
  };
}

/** What the next tier of upgrade `id` costs, or null when it is maxed. */
export function nextUpgradeCost(levels, id) {
  const upgrade = UPGRADES.find((u) => u.id === id);
  const level = levels[id] ?? 0;
  return level >= upgrade.costs.length ? null : upgrade.costs[level];
}

/** Buys the next tier of upgrade `id` with banked data; true when it was bought. */
export function buyUpgrade(state, id) {
  const cost = nextUpgradeCost(state.levels, id);
  if (cost === null || state.banked < cost) return false;
  state.banked -= cost;
  state.levels[id] += 1;
  state.stats = computeStats(state.levels, state.galaxy.relics);
  // A bought tank or plating tier arrives full.
  state.ship.fuel = state.stats.maxFuel;
  state.ship.hull = state.stats.maxHull;
  state.ship.days = state.stats.maxDays;
  return true;
}

/** True when the ship is close enough and slow enough to dock. */
export function canDock(state) {
  const { ship, galaxy } = state;
  const d = Math.hypot(ship.x - galaxy.station.x, ship.y - galaxy.station.y);
  return d < DOCK.range && Math.hypot(ship.vx, ship.vy) < DOCK.speed;
}

/** Docks: banks the carried data and restores fuel, hull and life support. Returns the data banked. */
export function dockShip(state) {
  const banked = state.carried;
  state.banked += banked;
  state.carried = 0;
  state.docked = true;
  state.ship.vx = 0;
  state.ship.vy = 0;
  state.ship.fuel = state.stats.maxFuel;
  state.ship.hull = state.stats.maxHull;
  state.ship.days = state.stats.maxDays;
  state.ship.x = state.galaxy.station.x;
  state.ship.y = state.galaxy.station.y + 40;
  return banked;
}

/** Leaves the station on a new sortie, nosing out along the station's launch rail. */
export function launchShip(state) {
  state.docked = false;
  state.sorties += 1;
  const { ship } = state;
  ship.angle = -Math.PI / 2;
  ship.x = state.galaxy.station.x;
  ship.y = state.galaxy.station.y - 170;
  ship.vx = 0;
  ship.vy = -90;
}
