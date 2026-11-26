// The valley itself: where the rings hang, where the river bends, where
// the fields lie, and where the two runways sit. Everything is built once
// from a seed, so the course never changes under a pilot mid-flight.
import { COURSE_LENGTH, PALETTE, VALLEY_HALF } from './config.js';
import { createRandom, pick, range } from './random.js';

const FIELD_COLOURS = [PALETTE.fieldA, PALETTE.fieldB, PALETTE.fieldC, PALETTE.fieldD];

/** The river's centreline: a slow S-bend down the valley floor, kept
 *  clear of both strips so the water never crosses a runway. */
export function riverXAt(s) {
  const base = 26 * Math.sin(s * 0.0011) + 12 * Math.sin(s * 0.0029 + 1.7);
  const clearOfStart = Math.exp(-(((s - 80) / 160) ** 2));
  const clearOfFar = Math.exp(-(((s - 4200) / 180) ** 2));
  return base + 40 * clearOfStart + 44 * clearOfFar;
}

/** Ground height in metres at lateral x: flat in the valley, rock beyond. */
export function groundHeightAt(x) {
  const over = Math.abs(x) - VALLEY_HALF;
  if (over <= 0) return 0;
  return Math.min(over * over * 0.09, 220);
}

export function createCourse(seed, mission) {
  const random = createRandom(seed);
  const ringCount = mission.rings;

  // Rings march down the valley, alternating sides and heights so the
  // pilot has to work the stick the whole way, never just hold straight.
  const rings = [];
  let side = random() < 0.5 ? -1 : 1;
  for (let i = 0; i < ringCount; i += 1) {
    const s = 420 + (i * (COURSE_LENGTH - 900)) / Math.max(ringCount - 1, 1);
    side = i % 3 === 2 ? -side : side;
    const x = side * range(random, 8, 46) * (i === 0 ? 0.3 : 1);
    const y = range(random, 20, 82);
    rings.push({ s, x, y, r: range(random, 15, 19), passed: false, scraped: false });
  }

  // Patchwork fields: seeded rectangles on the valley floor.
  const fields = [];
  for (let i = 0; i < 46; i += 1) {
    const s0 = range(random, 60, COURSE_LENGTH - 60);
    const width = range(random, 90, 260);
    const x0 = range(random, -VALLEY_HALF + 4, VALLEY_HALF - 40);
    fields.push({
      s0,
      s1: s0 + width,
      x0,
      x1: Math.min(x0 + range(random, 26, 58), VALLEY_HALF - 2),
      colour: pick(random, FIELD_COLOURS),
    });
  }
  fields.sort((a, b) => a.s0 - b.s0);

  // One lake, wide and still, about two thirds down the valley.
  const lake = { s: COURSE_LENGTH * 0.64, x: riverXAt(COURSE_LENGTH * 0.64), r: 52 };

  // Mountain silhouettes: two ridges, far and near, drawn at the horizon.
  const ridgeFar = [];
  const ridgeNear = [];
  for (let x = -460; x <= 460; x += 38) {
    ridgeFar.push({ x, h: 60 + random() * 130 });
    ridgeNear.push({ x, h: 30 + random() * 80 });
  }

  // Scattered pines on the valley walls, for scale.
  const trees = [];
  for (let i = 0; i < 90; i += 1) {
    const s = range(random, 40, COURSE_LENGTH + 200);
    const sideSign = random() < 0.5 ? -1 : 1;
    trees.push({ s, x: sideSign * range(random, VALLEY_HALF + 2, VALLEY_HALF + 26), h: range(random, 6, 12) });
  }

  return {
    seed,
    length: COURSE_LENGTH,
    startRunway: { s0: -60, s1: 200, x: 0 },
    farRunway: { s0: COURSE_LENGTH - 60, s1: COURSE_LENGTH + 200, x: 0 },
    rings,
    fields,
    lake,
    ridgeFar,
    ridgeNear,
    trees,
  };
}
