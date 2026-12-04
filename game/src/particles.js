// Effects as simulation: exhaust sparks, scan glints, discovery bursts, shockwave rings and
// floating value numbers live in the world's state and advance with its steps, so a seeded run
// (and a staged screenshot) always shows the same sparks.

const MAX_PARTICLES = 1200;

/** An empty effects store. */
export function createFx() {
  return { particles: [], rings: [], floaters: [] };
}

/** Adds one particle: position, velocity, life in seconds, colour, size, and drag per second. */
export function emitParticle(fx, x, y, vx, vy, life, color, size, drag = 0) {
  if (fx.particles.length >= MAX_PARTICLES) fx.particles.shift();
  fx.particles.push({ x, y, vx, vy, life, age: 0, color, size, drag });
}

/** A round burst of `count` particles flying out from (x, y). */
export function burst(fx, random, x, y, count, color, speed, life, size = 3) {
  for (let i = 0; i < count; i += 1) {
    const a = random.next() * Math.PI * 2;
    const s = speed * random.range(0.25, 1);
    emitParticle(fx, x, y, Math.cos(a) * s, Math.sin(a) * s, life * random.range(0.5, 1), color, size * random.range(0.6, 1.4), 1.2);
  }
}

/** An expanding ring from (x, y) to `radius` over `life` seconds. */
export function addRing(fx, x, y, color, radius, life, width = 3) {
  fx.rings.push({ x, y, color, radius, life, age: 0, width });
}

/** A label that floats up from (x, y) and fades, such as "+140 DATA". */
export function addFloater(fx, x, y, text, color) {
  fx.floaters.push({ x, y, text, color, age: 0, life: 2.4 });
}

/** Advances every effect by `dt` and drops the spent ones. */
export function stepFx(fx, dt) {
  for (const p of fx.particles) {
    p.age += dt;
    const k = Math.max(0, 1 - p.drag * dt);
    p.vx *= k;
    p.vy *= k;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  fx.particles = fx.particles.filter((p) => p.age < p.life);
  for (const r of fx.rings) r.age += dt;
  fx.rings = fx.rings.filter((r) => r.age < r.life);
  for (const f of fx.floaters) {
    f.age += dt;
    f.y -= 34 * dt;
  }
  fx.floaters = fx.floaters.filter((f) => f.age < f.life);
}
