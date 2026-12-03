// The letter rack: a weighted tile bag, the 7 tiles a player holds, and the
// check that a word's letters (after its free chain letter) can be built
// from the tiles on the rack.
import { WORDS } from './words.js';

// How common each letter is in ordinary English words, out of 100 draws.
// Vowels are plentiful; rare letters (Q, Z, J, X) are scarce but do appear.
const BAG_WEIGHTS = {
  a: 9, b: 2, c: 3, d: 4, e: 11, f: 2, g: 3, h: 3, i: 8, j: 1, k: 1, l: 5,
  m: 3, n: 7, o: 7, p: 2, q: 1, r: 7, s: 7, t: 8, u: 3, v: 1, w: 2, x: 1,
  y: 2, z: 1,
};
const BAG = Object.entries(BAG_WEIGHTS).flatMap(([letter, count]) => Array(count).fill(letter));

export const RACK_SIZE = 7;

/** One random letter from the weighted bag, using `random` (a () => [0, 1) source). */
export function drawLetter(random) {
  return BAG[Math.floor(random() * BAG.length)];
}

/** Deal a fresh rack of 7 tiles. */
export function dealRack(random) {
  const rack = [];
  for (let i = 0; i < RACK_SIZE; i += 1) rack.push(drawLetter(random));
  return rack;
}

/** Replace every used tile with a fresh draw, keeping the rack at 7 tiles. */
export function refillRack(rack, usedIndexes, random) {
  return rack.map((tile, i) => (usedIndexes.includes(i) ? drawLetter(random) : tile));
}

/**
 * Which rack indexes spell `tail` (the word minus its first letter), or null
 * when the rack cannot spell it. Greedy left to right; each tile is spent once.
 */
export function rackIndexesFor(rack, tail) {
  const free = [...rack];
  const picked = [];
  for (const letter of tail) {
    const at = free.indexOf(letter);
    if (at === -1) return null;
    picked.push(at);
    free[at] = '';
  }
  return picked;
}

/** True when the rack can spell `tail`. */
export function rackCanSpell(rack, tail) {
  return rackIndexesFor(rack, tail) !== null;
}

/** A seed letter for a fresh chain: a letter with plenty of words behind it. */
export function drawSeedLetter(random) {
  const common = 'aefgilnrst';
  const letter = common[Math.floor(random() * common.length)];
  return letter;
}

/** A small deterministic random source (mulberry32) for screenshot scenes. */
export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** True when at least one listed word can follow `letter` from this rack. */
export function chainIsPossible(rack, letter) {
  return WORDS.some((word) => word[0] === letter && rackCanSpell(rack, word.slice(1)));
}
