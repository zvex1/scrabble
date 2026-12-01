// Spaced repetition (Leitner boxes) + persisted progress, stored in localStorage.
const KEY = 'cheatsheet-trainer-v1';
const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR;
// Box -> interval until the card is due again.
const INTERVALS = [0, 1 * MIN, 10 * MIN, 1 * DAY, 3 * DAY, 7 * DAY, 21 * DAY, 60 * DAY];
export const MAX_BOX = INTERVALS.length - 1;
export const MASTERED_BOX = 5; // answered correctly at a 7-day interval
const KNOWN_BOX = 4; // a new card answered correctly first time: back in ~3 days

function fresh() {
  return { cards: {}, lists: {}, days: {}, settings: {} };
}

let S = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...fresh(), ...JSON.parse(raw) };
  } catch (e) { /* storage unavailable or corrupt: start fresh */ }
  return fresh();
}

let saveTimer = null;
export function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 250);
}
export function flush() {
  clearTimeout(saveTimer);
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ }
}
addEventListener('pagehide', flush);
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });

export const state = () => S;
export const card = (id) => S.cards[id];

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Record an answer. Returns the updated card. */
export function grade(id, correct) {
  const now = Date.now();
  let c = S.cards[id];
  const isNew = !c;
  if (!c) c = S.cards[id] = { b: 0, due: 0, ok: 0, bad: 0 };
  if (correct) {
    c.b = isNew ? KNOWN_BOX : Math.min(c.b + 1, MAX_BOX);
    c.ok++;
  } else {
    c.b = 1;
    c.bad++;
  }
  // Spread cards learned together over different days so sessions don't replay as a block.
  const jitter = c.b >= 3 ? 0.75 + Math.random() * 0.5 : 1;
  c.due = now + INTERVALS[c.b] * jitter;
  c.last = now;
  const d = (S.days[today()] ||= { n: 0, ok: 0 });
  d.n++;
  if (correct) d.ok++;
  save();
  return c;
}

const any = (arr) => arr[Math.floor(Math.random() * arr.length)];
const NEW_SHARE = 0.3; // fraction of picks that are new cards even while reviews are due

/**
 * Choose the next card from candidate ids (skipping recently shown ones).
 *  - Cards due for review, in random order, mixed with ~30% new cards.
 *  - Once nothing is due: new cards at random.
 *  - Once everything has been seen: one of the cards coming due soonest (early review).
 * Returns { id, kind: 'due' | 'new' | 'early' } or null.
 */
export function pick(ids, recent = []) {
  const now = Date.now();
  const skip = new Set(recent);
  const due = [], unseen = [], seen = [];
  for (const id of ids) {
    if (skip.has(id)) continue;
    const c = S.cards[id];
    if (!c) unseen.push(id);
    else if (c.due <= now) due.push(id);
    else seen.push(id);
  }
  if (due.length && (!unseen.length || Math.random() >= NEW_SHARE)) return { id: any(due), kind: 'due' };
  if (unseen.length) return { id: any(unseen), kind: 'new' };
  if (seen.length) {
    seen.sort((a, b) => S.cards[a].due - S.cards[b].due);
    return { id: any(seen.slice(0, 10)), kind: 'early' };
  }
  // Everything is in `recent`: fall back to any candidate.
  if (ids.length) return { id: ids[Math.floor(Math.random() * ids.length)], kind: 'early' };
  return null;
}

/** Counts for a set of card ids. */
export function stats(ids) {
  const now = Date.now();
  const out = { total: 0, fresh: 0, learning: 0, mastered: 0, due: 0 };
  for (const id of ids) {
    out.total++;
    const c = S.cards[id];
    if (!c) { out.fresh++; continue; }
    if (c.b >= MASTERED_BOX) out.mastered++;
    else out.learning++;
    if (c.due <= now) out.due++;
  }
  return out;
}

/** Number of due cards whose id starts with `prefix`. */
export function dueCount(prefix) {
  const now = Date.now();
  let n = 0;
  for (const id in S.cards) if (id.startsWith(prefix) && S.cards[id].due <= now) n++;
  return n;
}

export function cardIds(prefix) {
  return Object.keys(S.cards).filter((id) => id.startsWith(prefix));
}

export function setting(mode, fallback) {
  return S.settings[mode] ?? fallback;
}
export function setSetting(mode, value) {
  S.settings[mode] = value;
  save();
}

export function listState(id) {
  return (S.lists[id] ||= { found: [], best: 0, done: false });
}

export function streak() {
  let n = 0;
  const d = new Date();
  // Today counts if practised; otherwise start from yesterday.
  const key = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  if (!S.days[key(d)]) d.setDate(d.getDate() - 1);
  while (S.days[key(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

export function exportJSON() {
  return JSON.stringify(S);
}
export function importJSON(text) {
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object' || !parsed.cards) throw new Error('Not a progress backup');
  S = { ...fresh(), ...parsed };
  flush();
}
export function resetAll() {
  S = fresh();
  flush();
}
