// Names for the places of the chart, made from syllables so each seed charts its own sky: star
// systems get a two- or three-part name, worlds the system's name and a numeral, anomalies a
// surveyor's catalogue tag.

const OPENINGS = ['Vel', 'Or', 'Thes', 'Ka', 'Ish', 'Mor', 'Sel', 'Quen', 'Ara', 'Bry', 'Cael', 'Dun', 'Eph', 'Hal', 'Lyr', 'Nim', 'Pell', 'Rhu', 'Sab', 'Tor', 'Ulv', 'Wyn', 'Zar', 'Ost'];
const MIDDLES = ['a', 'e', 'i', 'o', 'u', 'ae', 'io', 'y', 'ar', 'en', 'or', 'il'];
const ENDINGS = ['ris', 'nar', 'dun', 'vos', 'thea', 'mir', 'lix', 'sca', 'tor', 'wen', 'ryn', 'gal', 'kesh', 'phi', 'dra', 'lume', 'mos', 'zet'];
const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const CATALOGUE = ['LD', 'KX', 'VR', 'HQ', 'TS', 'ZM'];

/** A star system's name, never one already in `taken` (a Set it adds to). */
export function nameSystem(random, taken) {
  for (let tries = 0; tries < 40; tries += 1) {
    const parts = random.chance(0.35)
      ? [random.pick(OPENINGS), random.pick(MIDDLES), random.pick(ENDINGS)]
      : [random.pick(OPENINGS), random.pick(ENDINGS)];
    const name = parts.join('');
    if (!taken.has(name)) {
      taken.add(name);
      return name;
    }
  }
  const fallback = `${random.pick(OPENINGS)}-${taken.size}`;
  taken.add(fallback);
  return fallback;
}

/** A world's name: its system's name and its place from the star as a numeral. */
export function nameWorld(systemName, index) {
  return `${systemName} ${NUMERALS[index] ?? String(index + 1)}`;
}

/** A catalogue tag for an anomaly in open space, such as "KX-417". */
export function nameAnomaly(random) {
  return `${random.pick(CATALOGUE)}-${random.int(100, 999)}`;
}
