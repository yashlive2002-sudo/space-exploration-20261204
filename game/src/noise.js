// Value noise in two and three dimensions with fractal sums: the nebula, planet surfaces, gas
// bands and asteroid outlines are all painted from these.
import { hashUnit } from './random.js';

function fade(t) {
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** Smooth 2D value noise in [0, 1). */
export function noise2(x, y, seed) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = fade(x - ix);
  const fy = fade(y - iy);
  const a = hashUnit(ix, iy, 0, seed);
  const b = hashUnit(ix + 1, iy, 0, seed);
  const c = hashUnit(ix, iy + 1, 0, seed);
  const d = hashUnit(ix + 1, iy + 1, 0, seed);
  return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
}

/** Smooth 3D value noise in [0, 1). */
export function noise3(x, y, z, seed) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = fade(x - ix);
  const fy = fade(y - iy);
  const fz = fade(z - iz);
  const c000 = hashUnit(ix, iy, iz, seed);
  const c100 = hashUnit(ix + 1, iy, iz, seed);
  const c010 = hashUnit(ix, iy + 1, iz, seed);
  const c110 = hashUnit(ix + 1, iy + 1, iz, seed);
  const c001 = hashUnit(ix, iy, iz + 1, seed);
  const c101 = hashUnit(ix + 1, iy, iz + 1, seed);
  const c011 = hashUnit(ix, iy + 1, iz + 1, seed);
  const c111 = hashUnit(ix + 1, iy + 1, iz + 1, seed);
  const x00 = lerp(c000, c100, fx);
  const x10 = lerp(c010, c110, fx);
  const x01 = lerp(c001, c101, fx);
  const x11 = lerp(c011, c111, fx);
  return lerp(lerp(x00, x10, fy), lerp(x01, x11, fy), fz);
}

/** Fractal 2D noise: `octaves` layers, each twice the frequency and half the weight. */
export function fbm2(x, y, seed, octaves = 5) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let o = 0; o < octaves; o += 1) {
    sum += amp * noise2(x * freq, y * freq, seed + o * 101);
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;
}

/** Fractal 3D noise, as fbm2. */
export function fbm3(x, y, z, seed, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let o = 0; o < octaves; o += 1) {
    sum += amp * noise3(x * freq, y * freq, z * freq, seed + o * 131);
    norm += amp;
    amp *= 0.5;
    freq *= 2.07;
  }
  return sum / norm;
}

/** Ridged 3D noise in [0, 1]: sharp crests where plain noise crosses its middle (lava cracks, crystal veins). */
export function ridge3(x, y, z, seed, octaves = 3) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let o = 0; o < octaves; o += 1) {
    const n = 1 - Math.abs(noise3(x * freq, y * freq, z * freq, seed + o * 71) * 2 - 1);
    sum += amp * n * n;
    norm += amp;
    amp *= 0.5;
    freq *= 2.1;
  }
  return sum / norm;
}
