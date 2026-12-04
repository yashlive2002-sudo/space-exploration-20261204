// Every tuning number of Lodestar Drift in one place: the fixed step, the logical screen, the
// galaxy's shape, the ship's base performance, the clock and the scanner. Other modules read these
// and never hard-code their own copies.

/** The simulation advances in fixed steps of this many seconds. */
export const STEP = 1 / 60;

/** The logical screen every renderer draws into; the canvas scales it to the window. */
export const VIEW = { width: 1280, height: 720 };

/** The galaxy: systems in three depth rings around the home station at the origin. */
export const GALAXY = {
  radius: 16500,
  rings: [
    { id: 'shallows', label: 'Shallows', inner: 2600, outer: 5600, systems: 4, valueScale: 1 },
    { id: 'midreach', label: 'Midreach', inner: 6200, outer: 10200, systems: 5, valueScale: 1.8 },
    { id: 'deepfall', label: 'Deepfall', inner: 10800, outer: 15200, systems: 5, valueScale: 3.2 },
  ],
  minSystemGap: 3300,
  anomalyCount: 22,
  stormCount: 6,
};

/** The surveyor's base performance; upgrades and relics scale these (see station.js). */
export const SHIP = {
  thrust: 190,
  turnRate: 3.4,
  maxSpeed: 620,
  fuel: 100,
  hull: 100,
  days: 60,
  burnPerSecond: 3.6,
  retroPerSecond: 2.4,
  scanRange: 340,
  scanSeconds: 1.7,
  skimPerSecond: 7,
};

/** One expedition day passes every this many seconds of flight. */
export const SECONDS_PER_DAY = 1.6;

/** Above this speed a scan crawls: the scanner needs the ship held steady. */
export const SCAN_STEADY_SPEED = 230;

/** Docking: inside this distance of the station and slower than this speed. */
export const DOCK = { range: 300, speed: 140 };

/** A relic shows a faint signal once the ship is this close, bearings or not. */
export const RELIC_SENSE_RANGE = 900;

/** Gravity of stars: acceleration at the surface, falling off with distance squared. */
export const GRAVITY = { surfaceAccel: 260, reach: 2400 };

/** The best-score key in localStorage. */
export const BEST_KEY = 'lodestar-drift-best';

/** How much the game holds, shown on the title and the HUD footer. Kept true by galaxy.js. */
export const VOLUME_LINE = '14 systems · 10 world types · 8 surface finds · 8 anomaly events · 5 hidden relics · 4 hazards · 18 upgrades';
