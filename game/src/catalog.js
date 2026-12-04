// The surveyor's field guide: every kind of world, star, anomaly, relic and hazard the galaxy can
// hold, with the numbers the rules use and the colours the painters use. Pure data, no behaviour.

/**
 * Ten world types. `value` is the survey data a scan pays in the Shallows (deeper rings multiply
 * it), `skim` the fuel a ship can scoop from its upper air, `zone` where around a star it forms.
 * `ramp` is the surface colour ramp, low ground to high; `air` the atmosphere's glow.
 */
export const WORLD_TYPES = [
  { id: 'cinder', label: 'Cinder world', value: 70, skim: 0, zone: 'inner', style: 'lava', ramp: ['#1a0b08', '#3d1610', '#7a2a12', '#d9561c', '#ffb347'], air: '#ff7a3a', trait: 'Molten seams' },
  { id: 'hollow', label: 'Hollow moon', value: 35, skim: 0, zone: 'inner', style: 'barren', ramp: ['#2a2a30', '#4a4850', '#6e6a70', '#9a958f', '#c9c2b5'], air: null, trait: 'Cratered, airless' },
  { id: 'dune', label: 'Dune world', value: 55, skim: 0, zone: 'inner', style: 'desert', ramp: ['#5c3a1e', '#8f5a2a', '#c4874a', '#e2b06e', '#f6dca0'], air: '#f2c27a', trait: 'Glass storms' },
  { id: 'crystal', label: 'Crystal world', value: 140, skim: 0, zone: 'any', style: 'crystal', ramp: ['#1b1440', '#3a2a7a', '#6b4fd0', '#a98cff', '#e9e0ff'], air: '#b9a2ff', trait: 'Singing lattices' },
  { id: 'tidewater', label: 'Tidewater world', value: 95, skim: 0, zone: 'middle', style: 'ocean', ramp: ['#06213f', '#0b3b6b', '#1a6a9a', '#3fa7b5', '#d8efe0'], air: '#7fd6ff', trait: 'Global ocean' },
  { id: 'verdant', label: 'Verdant world', value: 125, skim: 0, zone: 'middle', style: 'jungle', ramp: ['#0b2a3a', '#14523a', '#2f8a3c', '#8dbb4a', '#e8e3a0'], air: '#9fffc8', trait: 'Living canopy' },
  { id: 'miasma', label: 'Miasma world', value: 80, skim: 0, zone: 'middle', style: 'toxic', ramp: ['#1d2a0a', '#3b4f10', '#7a8c1a', '#c7d13a', '#f3f7a0'], air: '#d7ff5a', trait: 'Acid fog' },
  { id: 'rimeglass', label: 'Rimeglass world', value: 60, skim: 30, zone: 'outer', style: 'ice', ramp: ['#2b4a6a', '#5f8fb5', '#a9d4ec', '#e4f6ff', '#ffffff'], air: '#cdeeff', trait: 'Frozen, scoopable vapour' },
  { id: 'banded', label: 'Banded giant', value: 45, skim: 80, zone: 'outer', style: 'gas', ramp: ['#5a2f1f', '#9a5a32', '#d79a5a', '#f1d3a0', '#fff1d6'], air: '#ffd39a', trait: 'Fuel-rich upper air' },
  { id: 'ringed', label: 'Ringed giant', value: 85, skim: 60, zone: 'outer', style: 'gas', ramp: ['#1e2a4a', '#35507f', '#5f86b8', '#a4c3e0', '#eef6ff'], air: '#a8d2ff', trait: 'Rings, fuel-rich air' },
];

/** Five kinds of star. `radiation` hurts a hull that strays inside `radius * 3.2`. */
export const STAR_TYPES = [
  { id: 'amber', label: 'Amber dwarf', color: '#ffd27a', core: '#fff4d6', radius: 95, gravity: 1, radiation: 0 },
  { id: 'ember', label: 'Red ember', color: '#ff7a5a', core: '#ffd0b8', radius: 75, gravity: 0.7, radiation: 0 },
  { id: 'pearl', label: 'Pearl star', color: '#f4f1ff', core: '#ffffff', radius: 110, gravity: 1.15, radiation: 0.2 },
  { id: 'azure', label: 'Azure giant', color: '#8ec8ff', core: '#eaf6ff', radius: 160, gravity: 1.6, radiation: 1 },
  { id: 'twin', label: 'Twin suns', color: '#ffc6e8', core: '#fff0fa', radius: 85, gravity: 1.4, radiation: 0.4 },
];

/**
 * Eight anomaly events, met in open space and resolved by a scan. Each `effect` names what
 * events.js applies; the numbers are its sizes.
 */
export const ANOMALY_TYPES = [
  { id: 'derelict', label: 'Derelict hulk', glyph: 'hulk', color: '#ffb46b', effect: { fuel: 35, data: 40 }, text: 'Salvaged its tanks: +35 fuel' },
  { id: 'cache', label: 'Drifting cache', glyph: 'cache', color: '#ffe08a', effect: { data: 130 }, text: 'Recovered old survey cores' },
  { id: 'comet', label: 'Ice comet', glyph: 'comet', color: '#bff0ff', effect: { fuel: 25, data: 70 }, text: 'Scooped its tail: +25 fuel' },
  { id: 'beacon', label: 'Distress beacon', glyph: 'beacon', color: '#ff7a8a', effect: { days: -4, data: 220, hull: 15 }, text: 'Rescued a lost pod: -4 days' },
  { id: 'rift', label: 'Gravity rift', glyph: 'rift', color: '#c79bff', effect: { fling: 520, data: 90 }, text: 'Flung onward at speed' },
  { id: 'probe', label: 'Silent probe', glyph: 'probe', color: '#9fffd8', effect: { reveal: 2, data: 50 }, text: 'Its memory charts 2 systems' },
  { id: 'swarm', label: 'Glass swarm', glyph: 'swarm', color: '#ff9bd2', effect: { hull: -22, data: 190 }, text: 'Glass shredded the hull: -22' },
  { id: 'echo', label: 'Relic echo', glyph: 'echo', color: '#ffd36b', effect: { bearing: 1, data: 60 }, text: 'An echo casts a relic bearing' },
];

/**
 * Eight surface finds a world's scan can turn up beside its survey data (about one world in three
 * holds one, fixed by the world's seed). Some pay, some repair or refuel, one charts a system and
 * one is a buried beacon that casts a relic bearing, so a find can change the next move.
 */
export const SURFACE_FINDS = [
  { id: 'ruins', label: 'Ancient ruins', color: '#ffd9a0', effect: { data: 120 }, text: '+120 data' },
  { id: 'fuelice', label: 'Fuel ice', color: '#bff0ff', effect: { fuel: 30 }, text: 'tanks +30 fuel' },
  { id: 'wreck', label: 'Wreck field', color: '#ffb46b', effect: { hull: 25 }, text: 'salvaged +25 hull' },
  { id: 'starmap', label: 'Star map', color: '#9fffd8', effect: { reveal: 1 }, text: 'charts a far system' },
  { id: 'lifesigns', label: 'Life signs', color: '#9bffb0', effect: { data: 220 }, text: '+220 data' },
  { id: 'geode', label: 'Crystal geode', color: '#c9b0ff', effect: { data: 90 }, text: '+90 data' },
  { id: 'beacon', label: 'Buried beacon', color: '#ffd36b', effect: { bearing: 1 }, text: 'casts a relic bearing' },
  { id: 'squall', label: 'Ion squall', color: '#ff8f7a', effect: { hull: -12, data: 60 }, text: '-12 hull, +60 data' },
];

/**
 * Five hidden relics. The first four are fixed by two bearings from signal worlds; each one
 * recovered casts a bearing to the fifth, the Lodestar Heart, and grants its `perk`.
 */
export const RELICS = [
  { id: 'lens', label: 'Tidewing Lens', perk: 'Scanner range +50%', color: '#7fe6ff', value: 600 },
  { id: 'cell', label: 'Coldfire Cell', perk: 'Fuel trickles back while coasting', color: '#9bffb0', value: 750 },
  { id: 'keel', label: 'Quiet Keel', perk: 'Hazard damage -60%', color: '#ffb0f0', value: 900 },
  { id: 'compass', label: 'Hollow Compass', perk: 'Every anomaly shows on the chart', color: '#ffe17a', value: 1100 },
  { id: 'heart', label: 'Lodestar Heart', perk: 'The expedition is complete', color: '#fff3c4', value: 3000 },
];

/** The four hazards, as the HUD names them when one is acting on the ship. */
export const HAZARDS = {
  belt: { label: 'ASTEROID BELT', color: '#ffb07a' },
  radiation: { label: 'STELLAR RADIATION', color: '#9fd8ff' },
  storm: { label: 'ION STORM', color: '#c9a2ff' },
  gravity: { label: 'GRAVITY WELL', color: '#ffe08a' },
};
