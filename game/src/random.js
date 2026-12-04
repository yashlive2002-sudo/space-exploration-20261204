// Seeded randomness: one small generator (mulberry32) so a seed always rebuilds the same galaxy,
// plus integer hashing for noise lattices that must not depend on call order.

/** A generator of floats in [0, 1) from a 32-bit seed, with the helpers the game uses. */
export function createRandom(seed) {
  let a = seed >>> 0;
  function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    range: (lo, hi) => lo + (hi - lo) * next(),
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (list) => list[Math.floor(next() * list.length)],
    chance: (p) => next() < p,
    shuffle(list) {
      for (let i = list.length - 1; i > 0; i -= 1) {
        const j = Math.floor(next() * (i + 1));
        const swap = list[i];
        list[i] = list[j];
        list[j] = swap;
      }
      return list;
    },
    fork: () => createRandom(Math.floor(next() * 4294967296)),
  };
}

/** A 32-bit hash of up to three lattice coordinates and a seed. */
export function hashInts(x, y, z, seed) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177) ^ Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return h >>> 0;
}

/** The same hash as a float in [0, 1). */
export function hashUnit(x, y, z, seed) {
  return hashInts(x, y, z, seed) / 4294967296;
}
