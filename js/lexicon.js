// Derived word structures built from the Cheat Sheet lists.
import { LISTS } from './data.js';

export const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);
export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export const TILE_POINTS = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1, M: 3,
  N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10,
};
export const TILE_COUNTS = {
  A: 9, B: 2, C: 2, D: 4, E: 12, F: 2, G: 3, H: 2, I: 9, J: 1, K: 1, L: 4, M: 2,
  N: 6, O: 8, P: 2, Q: 1, R: 6, S: 4, T: 6, U: 4, V: 2, W: 2, X: 1, Y: 2, Z: 1,
};

export const TWOS = LISTS.two;
export const THREES = LISTS.three;
export const TWO = new Set(TWOS);
export const THREE = new Set(THREES);

export const HEAVY_LETTERS = ['J', 'Q', 'X', 'Z'];
export const HEAVY_LISTS = { J: LISTS.j, Q: LISTS.q, X: LISTS.x, Z: LISTS.z };
export const isHeavy = (w) => /[JQXZ]/.test(w);
export const HEAVY4_LIST = [...new Set([...LISTS.j, ...LISTS.q, ...LISTS.x, ...LISTS.z])]
  .filter((w) => w.length === 4).sort();
export const HEAVY4 = new Set(HEAVY4_LIST);
export const HEAVY3_LIST = THREES.filter(isHeavy);

export const HI7 = LISTS.hi7;
export const HI8 = LISTS.hi8;
export const DUMPS = { I: LISTS.idump, U: LISTS.udump, V: LISTS.vdump };

export const STEMS = ['TISANE', 'SATIRE', 'RETINA'];

/** The letter that `word` has beyond `stem` (word = stem + 1 letter, anagrammed). */
export function extraLetter(stem, word) {
  const counts = {};
  for (const c of stem) counts[c] = (counts[c] || 0) + 1;
  for (const c of word) {
    if (counts[c]) counts[c]--;
    else return c;
  }
  return null;
}

/** STEM_MAP.TISANE.G = ['EASTING', 'EATINGS', ...] */
export const STEM_MAP = {};
for (const stem of STEMS) {
  STEM_MAP[stem] = {};
  for (const w of LISTS[stem]) {
    const L = extraLetter(stem, w);
    (STEM_MAP[stem][L] ||= []).push(w);
  }
  for (const L in STEM_MAP[stem]) STEM_MAP[stem][L].sort();
}
export const STEM_WORDS = [...new Set(STEMS.flatMap((s) => LISTS[s]))].sort();

export const ALL = new Set(Object.values(LISTS).flat());
export const ALL_LIST = [...ALL];

export const alphagram = (w) => [...w].sort().join('');

/** Map alphagram -> sheet words with those letters (only 7s and 8s, for anagram racks). */
export const ANAGRAMS = new Map();
for (const w of ALL) {
  if (w.length < 7) continue;
  const a = alphagram(w);
  if (!ANAGRAMS.has(a)) ANAGRAMS.set(a, []);
  ANAGRAMS.get(a).push(w);
}
for (const list of ANAGRAMS.values()) list.sort();

/**
 * Whether the sheet can rule on a word:
 *   true  = valid (it's on the sheet)
 *   false = definitely invalid (the sheet's list for that shape is complete)
 *   null  = unknown (the sheet doesn't cover it)
 * Complete lists: all 2s, all 3s, and all 4-letter words containing J, Q, X or Z.
 */
export function validity(w) {
  if (ALL.has(w)) return true;
  if (w.length === 2 || w.length === 3) return false;
  if (w.length === 4 && isHeavy(w)) return false;
  return null;
}

/** Hooks: letters that can go in front of / behind `word` to make a word in `targetSet`. */
export function hooksOf(word, targetSet) {
  const front = ALPHABET.filter((L) => targetSet.has(L + word));
  const back = ALPHABET.filter((L) => targetSet.has(word + L));
  return { front, back };
}

/** Valid words of the same length (in complete lists) that differ by exactly one letter. */
export function neighbours(w) {
  const pool = w.length === 2 ? TWOS : w.length === 3 ? THREES : w.length === 4 ? HEAVY4_LIST : [];
  return pool.filter((v) => {
    let diff = 0;
    for (let i = 0; i < w.length; i++) if (v[i] !== w[i]) diff++;
    return diff === 1;
  });
}

// ---- randomness helpers ----
export const randInt = (n) => Math.floor(Math.random() * n);
export const pickOne = (arr) => arr[randInt(arr.length)];
export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const BAG_V = [], BAG_C = [];
for (const [L, n] of Object.entries(TILE_COUNTS)) {
  for (let i = 0; i < n; i++) (VOWELS.has(L) ? BAG_V : BAG_C).push(L);
}
/** A random letter weighted by tile frequency. kind: 'v' | 'c' | undefined (any). */
export function bagLetter(kind) {
  if (kind === 'v') return pickOne(BAG_V);
  if (kind === 'c') return pickOne(BAG_C);
  return Math.random() < BAG_V.length / (BAG_V.length + BAG_C.length) ? pickOne(BAG_V) : pickOne(BAG_C);
}

// Letter pairs seen in real words (anywhere / at the start / at the end), to keep fakes plausible.
const PAIRS = new Set(), START = new Set(), END = new Set();
for (const w of ALL) {
  for (let i = 0; i < w.length - 1; i++) PAIRS.add(w.slice(i, i + 2));
  START.add(w.slice(0, 2));
  END.add(w.slice(-2));
}
function plausible(w) {
  if (!START.has(w.slice(0, 2)) || !END.has(w.slice(-2))) return false;
  for (let i = 0; i < w.length - 1; i++) if (!PAIRS.has(w.slice(i, i + 2))) return false;
  return true;
}

/**
 * Make a believable phony of the given pool ('2' | '3' | '4') that the sheet proves is invalid.
 * Strategies: swap one letter for another of the same kind, or (for 3s) a fake hook on a real 2.
 */
export function makePhony(pool) {
  const words = pool === '2' ? TWOS : pool === '3' ? THREES : HEAVY4_LIST;
  for (let tries = 0; tries < 300; tries++) {
    let w;
    if (pool === '3' && Math.random() < 0.45) {
      const base = pickOne(TWOS);
      const L = bagLetter();
      w = Math.random() < 0.5 ? L + base : base + L;
    } else {
      const base = pickOne(words);
      const pos = randInt(base.length);
      const ch = base[pos];
      if (pool === '4' && HEAVY_LETTERS.includes(ch) && base.replace(/[^JQXZ]/g, '').length === 1) continue;
      const L = bagLetter(VOWELS.has(ch) ? 'v' : 'c');
      if (L === ch) continue;
      w = base.slice(0, pos) + L + base.slice(pos + 1);
    }
    if (validity(w) === false && (tries > 200 || plausible(w))) return w;
  }
  return null;
}

/** Can `word` be formed from the multiset of letters `rack`? */
export function formable(word, rack) {
  const counts = {};
  for (const c of rack) counts[c] = (counts[c] || 0) + 1;
  for (const c of word) {
    if (!counts[c]) return false;
    counts[c]--;
  }
  return true;
}
