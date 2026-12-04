// The procedural galaxy: one seed places 14 star systems in three depth rings around the home
// station, fills them with worlds and asteroid belts, scatters anomalies and ion storms through
// open space, hides five relics and picks the signal worlds whose scans cast bearings to them.
// The deeper the ring, the richer its worlds and the harsher its stars.
import { GALAXY } from './config.js';
import { ANOMALY_TYPES, RELICS, STAR_TYPES, WORLD_TYPES } from './catalog.js';
import { createRandom } from './random.js';
import { nameAnomaly, nameSystem, nameWorld } from './names.js';

const TAU = Math.PI * 2;

/** Star type weights per ring: the Deepfall burns hotter. */
const STAR_WEIGHTS = {
  shallows: [5, 3, 2, 0, 1],
  midreach: [3, 3, 3, 2, 2],
  deepfall: [1, 2, 2, 4, 3],
};

/** World type ids that form in each zone around a star. */
const ZONE_TYPES = {
  inner: ['cinder', 'hollow', 'dune', 'crystal', 'cinder', 'dune'],
  middle: ['tidewater', 'verdant', 'miasma', 'crystal', 'dune', 'tidewater', 'verdant'],
  outer: ['banded', 'ringed', 'rimeglass', 'banded', 'ringed', 'hollow'],
};

function weightedIndex(random, weights) {
  const total = weights.reduce((sum, w) => sum + w, 0);
  let roll = random.next() * total;
  for (let i = 0; i < weights.length; i += 1) {
    roll -= weights[i];
    if (roll < 0) return i;
  }
  return weights.length - 1;
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Where a world is at `time` seconds: on its circular orbit around its system's star. */
export function worldPosition(world, system, time) {
  const angle = world.phase + world.orbitSpeed * time;
  return { x: system.x + Math.cos(angle) * world.orbit, y: system.y + Math.sin(angle) * world.orbit };
}

/** Moves every world to where it is at `time`. */
export function updateOrbits(galaxy, time) {
  for (const world of galaxy.worlds) {
    const system = galaxy.systems[world.systemId];
    const angle = world.phase + world.orbitSpeed * time;
    world.x = system.x + Math.cos(angle) * world.orbit;
    world.y = system.y + Math.sin(angle) * world.orbit;
  }
}

function placeSystems(random, names) {
  const systems = [];
  GALAXY.rings.forEach((ring, ringIndex) => {
    const offset = random.next() * TAU;
    for (let k = 0; k < ring.systems; k += 1) {
      let x = 0;
      let y = 0;
      for (let tries = 0; tries < 400; tries += 1) {
        const angle = offset + ((k + random.range(0.1, 0.9)) / ring.systems) * TAU;
        const r = random.range(ring.inner, ring.outer);
        x = Math.cos(angle) * r;
        y = Math.sin(angle) * r;
        if (systems.every((s) => distance(s.x, s.y, x, y) >= GALAXY.minSystemGap)) break;
      }
      const star = STAR_TYPES[weightedIndex(random, STAR_WEIGHTS[ring.id])];
      systems.push({
        id: systems.length,
        name: nameSystem(random, names),
        x,
        y,
        ring: ringIndex,
        star,
        worldIds: [],
        belt: null,
        seed: Math.floor(random.next() * 1e9),
        known: ringIndex === 0,
      });
    }
  });
  return systems;
}

function fillSystem(random, system, worlds) {
  const ring = GALAXY.rings[system.ring];
  const count = system.ring === 0 ? random.int(3, 4) : random.int(3, 5);
  let orbit = system.star.radius + random.range(360, 460);
  for (let i = 0; i < count; i += 1) {
    const zone = i === 0 ? 'inner' : i >= count - 1 && count > 3 ? 'outer' : i === 1 ? 'middle' : random.pick(['middle', 'outer']);
    const typeId = random.pick(ZONE_TYPES[zone]);
    const type = WORLD_TYPES.find((t) => t.id === typeId);
    const giant = type.style === 'gas';
    const radius = giant ? random.range(105, 150) : random.range(42, 82);
    const value = Math.round((type.value * ring.valueScale * random.range(0.85, 1.2)) / 5) * 5;
    const world = {
      id: worlds.length,
      systemId: system.id,
      name: nameWorld(system.name, i),
      type,
      orbit,
      phase: random.next() * TAU,
      orbitSpeed: (random.chance(0.5) ? 1 : -1) * random.range(0.004, 0.01) * (900 / orbit),
      radius,
      value,
      skimLeft: type.skim,
      ringed: type.id === 'ringed' || (giant && random.chance(0.25)),
      tilt: random.range(-0.5, 0.5),
      seed: Math.floor(random.next() * 1e9),
      signal: -1,
      scanned: false,
      known: false,
      x: 0,
      y: 0,
    };
    worlds.push(world);
    system.worldIds.push(world.id);
    orbit += radius * 2 + random.range(260, 380);
    const beltChance = [0.2, 0.45, 0.7][system.ring];
    if (system.belt === null && i < count - 1 && i > 0 && random.chance(beltChance)) {
      system.belt = { radius: orbit + 40, width: 150, rocks: [] };
      const rockCount = Math.floor((TAU * system.belt.radius) / 70);
      for (let r = 0; r < rockCount; r += 1) {
        system.belt.rocks.push({
          angle: (r / rockCount) * TAU + random.range(-0.02, 0.02),
          offset: random.range(-system.belt.width / 2, system.belt.width / 2),
          size: random.range(7, 22),
          spin: random.range(-1.5, 1.5),
          seed: Math.floor(random.next() * 1e6),
        });
      }
      system.belt.speed = random.range(0.01, 0.02) * (random.chance(0.5) ? 1 : -1);
      orbit += 340;
    }
  }
  system.extent = orbit;
}

/** Makes sure every one of the ten world types exists at least once, so the field guide can be completed. */
function ensureEveryType(random, worlds) {
  for (const type of WORLD_TYPES) {
    if (worlds.some((w) => w.type === type)) continue;
    const counts = new Map();
    for (const w of worlds) counts.set(w.type, (counts.get(w.type) ?? 0) + 1);
    const donor = random.shuffle(worlds.filter((w) => counts.get(w.type) > 2 && (w.type.style === 'gas') === (type.style === 'gas')))[0];
    if (donor) {
      donor.type = type;
      donor.skimLeft = type.skim;
      donor.ringed = type.id === 'ringed';
    }
  }
}

function placeRelics(random, systems) {
  const bands = [
    [6400, 7800],
    [8200, 9800],
    [10900, 12600],
    [12600, 14600],
    [15400, 16100],
  ];
  const relics = [];
  const start = random.next() * TAU;
  bands.forEach((band, index) => {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 500; tries += 1) {
      const angle = start + index * 2.3 + random.range(-0.5, 0.5);
      const r = random.range(band[0], band[1]);
      x = Math.cos(angle) * r;
      y = Math.sin(angle) * r;
      const clearOfSystems = systems.every((s) => distance(s.x, s.y, x, y) > s.extent + 900);
      const clearOfRelics = relics.every((o) => distance(o.x, o.y, x, y) > 3200);
      if (clearOfSystems && clearOfRelics) break;
    }
    relics.push({ id: index, def: RELICS[index], x, y, bearings: [], fixed: false, sensed: false, recovered: false });
  });
  return relics;
}

/** Bearing quality of two sources seen from a relic: best when they cross near a right angle. */
function crossingQuality(relic, a, b) {
  const angleA = Math.atan2(a.y - relic.y, a.x - relic.x);
  const angleB = Math.atan2(b.y - relic.y, b.x - relic.x);
  return Math.abs(Math.sin(angleA - angleB));
}

function assignSignals(random, systems, worlds, relics) {
  for (const relic of relics.slice(0, 4)) {
    const relicRing = Math.hypot(relic.x, relic.y);
    let pool = worlds.filter((w) => {
      const s = systems[w.systemId];
      return w.signal === -1 && Math.hypot(s.x, s.y) < relicRing + 1500 && distance(s.x, s.y, relic.x, relic.y) < 9500;
    });
    if (pool.length < 2) pool = worlds.filter((w) => w.signal === -1);
    let best = null;
    let bestScore = -Infinity;
    for (let i = 0; i < pool.length; i += 1) {
      for (let j = i + 1; j < pool.length; j += 1) {
        const a = pool[i];
        const b = pool[j];
        if (a.systemId === b.systemId) continue;
        const sa = systems[a.systemId];
        const sb = systems[b.systemId];
        const reach = distance(sa.x, sa.y, relic.x, relic.y) + distance(sb.x, sb.y, relic.x, relic.y);
        const score = crossingQuality(relic, sa, sb) * 3 - reach / 9000 + random.next() * 0.2;
        if (score > bestScore) {
          bestScore = score;
          best = [a, b];
        }
      }
    }
    if (best) for (const w of best) w.signal = relic.id;
  }
}

function placeAnomalies(random, systems) {
  const anomalies = [];
  const kinds = [];
  for (let i = 0; i < GALAXY.anomalyCount; i += 1) kinds.push(ANOMALY_TYPES[i % ANOMALY_TYPES.length]);
  random.shuffle(kinds);
  for (const type of kinds) {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 300; tries += 1) {
      const angle = random.next() * TAU;
      const r = random.range(1900, 15600);
      x = Math.cos(angle) * r;
      y = Math.sin(angle) * r;
      const clear = systems.every((s) => distance(s.x, s.y, x, y) > s.extent + 250) && anomalies.every((a) => distance(a.x, a.y, x, y) > 1300);
      if (clear) break;
    }
    anomalies.push({ id: anomalies.length, type, name: nameAnomaly(random), x, y, scanned: false, known: false, spin: random.next() * TAU });
  }
  return anomalies;
}

function placeStorms(random, systems) {
  const storms = [];
  for (let i = 0; i < GALAXY.stormCount; i += 1) {
    let x = 0;
    let y = 0;
    const radius = random.range(1000, 1600);
    for (let tries = 0; tries < 300; tries += 1) {
      const angle = random.next() * TAU;
      const r = random.range(5200, 15000);
      x = Math.cos(angle) * r;
      y = Math.sin(angle) * r;
      if (systems.every((s) => distance(s.x, s.y, x, y) > s.extent * 0.6 + radius) && storms.every((o) => distance(o.x, o.y, x, y) > o.radius + radius + 600)) break;
    }
    storms.push({ id: i, x, y, radius, seed: Math.floor(random.next() * 1e6) });
  }
  return storms;
}

/** Builds the whole galaxy for `seed`. The same seed always gives the same galaxy. */
export function generateGalaxy(seed) {
  const random = createRandom(seed ^ 0x5eed);
  const names = new Set();
  const systems = placeSystems(random, names);
  const worlds = [];
  for (const system of systems) fillSystem(random, system, worlds);
  ensureEveryType(random, worlds);
  const relics = placeRelics(random, systems);
  assignSignals(random, systems, worlds, relics);
  const anomalies = placeAnomalies(random, systems);
  const storms = placeStorms(random, systems);
  const galaxy = { seed, systems, worlds, relics, anomalies, storms, station: { x: 0, y: 0, radius: 120 } };
  updateOrbits(galaxy, 0);
  return galaxy;
}

/** Which depth ring a point lies in (0 Shallows, 1 Midreach, 2 Deepfall). */
export function ringAt(x, y) {
  const r = Math.hypot(x, y);
  if (r < (GALAXY.rings[0].outer + GALAXY.rings[1].inner) / 2) return 0;
  if (r < (GALAXY.rings[1].outer + GALAXY.rings[2].inner) / 2) return 1;
  return 2;
}
