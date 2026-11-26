// Ridge Runner — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it
// to the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, horizonY: 300 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Course length in metres, start runway to far runway. */
export const COURSE_LENGTH = 4200;

/** Valley half-width in metres: beyond this the ground rises into rock. */
export const VALLEY_HALF = 72;

/** Speeds in metres per second. */
export const PLANE = {
  maxSpeed: 64,
  cruiseSpeed: 46,
  stallSpeed: 17,
  accel: 9,
  drag: 6,
  climbRate: 16,
  maxAltitude: 190,
  turnRate: 0.4,
};

/** Fuel: percent burned per second at full throttle. */
export const FUEL = { start: 100, bushStart: 55, burn: 0.55, ringBonus: 0 };

export const DAMAGE = { scrape: 9, hardLanding: 22, mountain: 100, ground: 100 };

export const SCORE = { ring: 100, landing: 250, fuelPerPoint: 2, dashSecond: 15 };

export const MISSIONS = [
  {
    id: 'ring-run',
    key: '1',
    name: 'RING RUN',
    tag: '12 rings down the valley, then land her home',
    rings: 12,
    fuel: 100,
    timeLimit: 0,
    blurb: 'Thread every ring, mind the fuel, land on the far strip.',
  },
  {
    id: 'valley-dash',
    key: '2',
    name: 'VALLEY DASH',
    tag: '10 rings against the clock, +8s a ring',
    rings: 10,
    fuel: 100,
    timeLimit: 150,
    blurb: 'Fast and low. Rings add time; the clock never stops.',
  },
  {
    id: 'bush-pilot',
    key: '3',
    name: 'BUSH PILOT',
    tag: '8 rings on half a tank',
    rings: 8,
    fuel: 55,
    timeLimit: 0,
    blurb: 'Half a tank, no mercy. Gentle throttle wins this one.',
  },
];

export const PALETTE = {
  skyTop: '#27345f',
  skyMid: '#5d6f9e',
  horizon: '#e8a56b',
  sun: '#ffd9a0',
  mountainFar: '#6b6f9e',
  mountainNear: '#4a4a6e',
  wallLeft: '#6b675c',
  wallRight: '#5f5b50',
  ground: '#5f7a45',
  groundDark: '#4c6338',
  fieldA: '#8a9a4b',
  fieldB: '#b39b4e',
  fieldC: '#6d8a4a',
  fieldD: '#a8873f',
  river: '#4f8fb5',
  lake: '#5d9cc0',
  runway: '#3a3a40',
  runwayMark: '#e8e4d2',
  ring: '#ffc23d',
  ringNext: '#ffd94d',
  ringPassed: '#7fd08a',
  planeCream: '#f2e3c6',
  planeOrange: '#d96a2b',
  planeDark: '#23202a',
  panel: 'rgba(16, 20, 30, 0.72)',
  panelEdge: '#3d4a66',
  text: '#f2ead8',
  amber: '#ffc23d',
  cyan: '#7fd4e0',
  red: '#ff5d4d',
  green: '#7fd08a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'ridge-runner.best';
