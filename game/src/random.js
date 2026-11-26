// A small seeded random number generator: the same seed gives the same
// course, which is what makes the screenshot scenes repeatable and the
// daily valley the same for every pilot who flies it.
export function createRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** A value in [min, max) from the seeded generator. */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** Pick one entry from a list with the seeded generator. */
export function pick(random, list) {
  return list[Math.floor(random() * list.length)];
}
