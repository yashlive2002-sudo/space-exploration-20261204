// The Lantern-class surveyor's flight: Newtonian thrust and drift. Turning is instant control,
// but speed only changes by burning fuel (main engine forward, retro jets against the drift), so
// every burn is spent fuel and every coast is spent days.

/** A fresh ship at the station's launch rail. */
export function createShip(stats) {
  return {
    x: 0,
    y: -170,
    vx: 0,
    vy: -60,
    angle: -Math.PI / 2,
    fuel: stats.maxFuel,
    hull: stats.maxHull,
    days: stats.maxDays,
    thrusting: false,
    retro: false,
    turning: 0,
    flicker: 0,
  };
}

/** Speed in units per second. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/**
 * Advances the ship one step under `controls` ({ turn, thrust, retro }) with the ship's `stats`
 * and an outside acceleration (gravity) `ax, ay`. Returns the fuel burned this step.
 */
export function stepShip(ship, controls, stats, ax, ay, dt) {
  ship.turning = controls.turn;
  ship.angle += controls.turn * stats.turnRate * dt;
  let burned = 0;
  ship.thrusting = controls.thrust && ship.fuel > 0;
  if (ship.thrusting) {
    ship.vx += Math.cos(ship.angle) * stats.thrust * dt;
    ship.vy += Math.sin(ship.angle) * stats.thrust * dt;
    burned += stats.burn * dt;
  }
  const speed = shipSpeed(ship);
  ship.retro = controls.retro && ship.fuel > 0 && speed > 4;
  if (ship.retro) {
    const brake = Math.min(speed, stats.thrust * 0.85 * dt);
    ship.vx -= (ship.vx / speed) * brake;
    ship.vy -= (ship.vy / speed) * brake;
    burned += stats.retroBurn * dt;
  }
  ship.vx += ax * dt;
  ship.vy += ay * dt;
  const after = shipSpeed(ship);
  if (after > stats.maxSpeed) {
    // Past the drive's rated speed the field shear bleeds the excess off, softly.
    const k = 1 - Math.min(1, ((after - stats.maxSpeed) / after) * 4 * dt);
    ship.vx *= k;
    ship.vy *= k;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.fuel = Math.max(0, ship.fuel - burned);
  ship.flicker += dt;
  return burned;
}

/**
 * Rough cost of the trip from the ship to (x, y) at cruise speed: the fuel for one burn up to
 * cruise and one burn down, and the days spent coasting between.
 */
export function estimateTrip(ship, stats, x, y, secondsPerDay) {
  const dist = Math.hypot(x - ship.x, y - ship.y);
  const cruise = stats.maxSpeed * 0.8;
  const burnSeconds = cruise / stats.thrust;
  const fuel = Math.min(2, (dist / (cruise * burnSeconds)) * 2) * burnSeconds * stats.burn;
  const days = (dist / cruise + burnSeconds) / secondsPerDay;
  return { dist, fuel, days };
}
