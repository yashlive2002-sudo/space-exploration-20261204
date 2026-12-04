// The four hazards of open space and how they act on the ship each step: the gravity wells of
// stars (a pull you can slingshot on), stellar radiation near hot stars, asteroid belts whose
// rocks dent the hull by how fast you hit them, and ion storms that drag at the ship and blur the
// scanner. Each returns how strongly it acted, for the HUD's warnings.
import { GRAVITY } from './config.js';
import { burst, emitParticle } from './particles.js';

/** Gravity on a point from every star in reach, and the strongest single pull. */
export function gravityAt(galaxy, x, y) {
  let ax = 0;
  let ay = 0;
  let strongest = 0;
  for (const system of galaxy.systems) {
    const dx = system.x - x;
    const dy = system.y - y;
    const d2 = dx * dx + dy * dy;
    const reach = GRAVITY.reach + system.star.radius * 4;
    if (d2 > reach * reach) continue;
    const d = Math.sqrt(d2);
    const r = system.star.radius;
    const fall = Math.max(0, 1 - d / reach);
    const accel = Math.min(GRAVITY.surfaceAccel * 1.4, GRAVITY.surfaceAccel * system.star.gravity * ((r * r * 4) / Math.max(d2, r * r))) * fall;
    ax += (dx / Math.max(d, 1)) * accel;
    ay += (dy / Math.max(d, 1)) * accel;
    strongest = Math.max(strongest, accel);
  }
  return { ax, ay, strongest };
}

/** Radiation and heat near stars: hull damage per second at the ship's place. */
export function radiationAt(galaxy, x, y) {
  let dose = 0;
  for (const system of galaxy.systems) {
    const r = system.star.radius;
    const d = Math.hypot(system.x - x, system.y - y);
    const heatZone = r * 1.9;
    if (d < heatZone) dose += 26 * (1 - d / heatZone);
    if (system.star.radiation > 0) {
      const zone = r * 3.4;
      if (d < zone) dose += 9 * system.star.radiation * (1 - d / zone);
    }
  }
  return dose;
}

/** Where a belt rock is at `time`. */
export function rockPosition(system, rock, time) {
  const a = rock.angle + system.belt.speed * time;
  const r = system.belt.radius + rock.offset;
  return { x: system.x + Math.cos(a) * r, y: system.y + Math.sin(a) * r };
}

/**
 * Knocks the ship off any belt rock it touches: the hull loses by impact speed, the ship bounces.
 * Returns the damage dealt this step.
 */
export function collideBelts(state) {
  const { ship, galaxy, time } = state;
  let damage = 0;
  for (const system of galaxy.systems) {
    if (!system.belt) continue;
    const d = Math.hypot(ship.x - system.x, ship.y - system.y);
    if (Math.abs(d - system.belt.radius) > system.belt.width / 2 + 40) continue;
    state.hazards.belt = 1;
    for (const rock of system.belt.rocks) {
      if (rock.cooldown > time) continue;
      const p = rockPosition(system, rock, time);
      const dx = ship.x - p.x;
      const dy = ship.y - p.y;
      const dist = Math.hypot(dx, dy);
      const reach = rock.size + 14;
      if (dist >= reach) continue;
      const nx = dx / Math.max(dist, 0.01);
      const ny = dy / Math.max(dist, 0.01);
      const into = -(ship.vx * nx + ship.vy * ny);
      const impact = Math.max(40, into);
      damage += (3 + impact * 0.03) * state.stats.hazardScale;
      if (into > 0) {
        ship.vx += nx * into * 1.6;
        ship.vy += ny * into * 1.6;
      }
      ship.x = p.x + nx * reach;
      ship.y = p.y + ny * reach;
      rock.cooldown = time + 0.6;
      state.shake = Math.min(1, (state.shake ?? 0) + 0.35 + impact / 900);
      burst(state.fx, state.random, p.x + nx * rock.size, p.y + ny * rock.size, 18, '#ffb07a', 160, 0.9, 3);
      state.cues.push('hit');
    }
  }
  return damage;
}

/** The ion storm the ship is inside, or null. */
export function stormAt(galaxy, x, y) {
  for (const storm of galaxy.storms) {
    if (Math.hypot(storm.x - x, storm.y - y) < storm.radius) return storm;
  }
  return null;
}

/** Applies every hazard for one step; fills state.hazards with how strongly each acted. */
export function applyHazards(state, dt) {
  const { ship, galaxy, fx, random } = state;
  state.hazards = { belt: 0, radiation: 0, storm: 0, gravity: 0 };
  const dose = radiationAt(galaxy, ship.x, ship.y);
  if (dose > 0.5) {
    state.hazards.radiation = Math.min(1, dose / 20);
    ship.hull -= dose * dt * state.stats.hazardScale;
    if (random.chance(dose * dt * 0.6)) emitParticle(fx, ship.x + random.range(-18, 18), ship.y + random.range(-18, 18), 0, 0, 0.5, '#bfe6ff', 2);
  }
  ship.hull -= collideBelts(state);
  const storm = stormAt(galaxy, ship.x, ship.y);
  if (storm) {
    state.hazards.storm = 1;
    const k = 1 - 0.28 * dt;
    ship.vx *= k;
    ship.vy *= k;
    ship.hull -= 0.6 * dt * state.stats.hazardScale;
    if (random.chance(dt * 3)) emitParticle(fx, ship.x + random.range(-260, 260), ship.y + random.range(-160, 160), 0, 0, 0.25, '#e6d0ff', 3);
  }
  return storm;
}
