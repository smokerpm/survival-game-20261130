// Seeded random numbers (mulberry32), so a seed always grows the same world
// and the same staged screenshot. No Math.random anywhere in the game.

/** Make a random function from a 32-bit seed. */
export function createRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random integer from min to max, inclusive. */
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

/** Pick one item from a list. */
export function randomPick(random, list) {
  return list[Math.floor(random() * list.length)];
}

/** A random point inside a rectangle, with a margin from its edges. */
export function randomPoint(random, x, y, width, height, margin) {
  return {
    x: x + margin + random() * (width - margin * 2),
    y: y + margin + random() * (height - margin * 2),
  };
}
