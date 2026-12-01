// E. Fill in the list: recall every word in a category.
import { TWOS, THREES, HEAVY_LISTS, DUMPS, ALPHABET, validity } from '../lexicon.js';
import * as srs from '../srs.js';
import { h, toast, shake } from '../ui.js';

function byLen(list, min, max) { return list.filter((w) => w.length >= min && w.length <= max); }

export const CATEGORIES = [
  { group: 'Two-letter words', items: [
    { id: '2s', name: 'All 2s', words: TWOS },
    ...['A', 'E', 'H', 'M', 'O'].map((L) => ({ id: '2s-' + L, name: `2s with ${L}`, words: TWOS.filter((w) => w.includes(L)) })),
  ] },
  { group: 'Three-letter words by first letter', items: ALPHABET
    .map((L) => ({ id: '3s-' + L, name: `3s starting ${L}`, short: L, words: THREES.filter((w) => w[0] === L) }))
    .filter((c) => c.words.length) },
  { group: 'J · Q · X · Z', items: ['J', 'Q', 'X', 'Z'].flatMap((L) => {
    const list = HEAVY_LISTS[L];
    if (L === 'Q') return [{ id: 'Q', name: 'Q words (2–4)', words: list }];
    return [
      { id: L + '23', name: `${L} 2s & 3s`, words: byLen(list, 2, 3) },
      { id: L + '4', name: `${L} 4s`, words: byLen(list, 4, 4) },
    ];
  }) },
  { group: 'Dumps', items: [
    { id: 'idump', name: 'I dumps', words: DUMPS.I },
    { id: 'udump', name: 'U dumps', words: DUMPS.U },
    { id: 'vdump24', name: 'Vowel dumps (2–4)', words: byLen(DUMPS.V, 2, 4) },
    { id: 'vdump5', name: 'Vowel dumps (5)', words: byLen(DUMPS.V, 5, 5) },
  ] },
];
for (const g of CATEGORIES) for (const c of g.items) c.words = [...c.words].sort((a, b) => a.length - b.length || a.localeCompare(b));
const FIND = Object.fromEntries(CATEGORIES.flatMap((g) => g.items.map((c) => [c.id, c])));

export default function mount(root, args) {
  const cat = args[0] && FIND[args[0]];
  if (!cat) return menu(root);
  return quiz(root, cat);
}

function menu(root) {
  for (const g of CATEGORIES) {
    root.append(h('h2.section', g.group));
    const compact = g.items.some((c) => c.short);
    const grid = h('div.catgrid' + (compact ? '.compact' : ''));
    for (const c of g.items) {
      const st = srs.listState('E:' + c.id);
      const pct = Math.round((st.best / c.words.length) * 100);
      grid.append(h('a.cat' + (st.best === c.words.length ? '.complete' : ''), { href: '#/e/' + c.id },
        h('span.catname', compact ? c.short : c.name),
        h('span.catmeta', compact ? `${st.best}/${c.words.length}` : `best ${st.best}/${c.words.length}`),
        h('span.bar', h('span', { style: { width: pct + '%' } }))));
    }
    root.append(grid);
  }
  root.append(h('p.hint', 'Words you miss after "Give up" are added to Valid-or-Phony reviews, so they come back.'));
  return {};
}

function quiz(root, cat) {
  const st = srs.listState('E:' + cat.id);
  const found = new Set(st.found.filter((w) => cat.words.includes(w)));
  let gaveUp = false;
  let hints = srs.setting('E.hints', false);

  const count = h('div.kind');
  const grid = h('div.slots.listslots');
  const input = h('input.wordinput', {
    type: 'text', autocapitalize: 'characters', autocomplete: 'off', autocorrect: 'off',
    spellcheck: false, enterkeyhint: 'go', placeholder: 'Type a word', 'aria-label': 'Word',
  });
  const form = h('form.entry', { onsubmit: (e) => { e.preventDefault(); submit(); } },
    input, h('button.btn.primary', { type: 'submit' }, 'Add'));
  const hintBtn = h('button.btn', { type: 'button', onclick: () => { hints = !hints; srs.setSetting('E.hints', hints); draw(); } });
  const giveBtn = h('button.btn', { type: 'button', onclick: giveUp }, 'Give up');
  const resetBtn = h('button.btn', { type: 'button', onclick: reset }, 'Start over');

  root.append(
    h('div.card', h('h2.listtitle', cat.name), count, form, h('div.row', hintBtn, giveBtn, resetBtn)),
    grid,
  );

  function persist() {
    st.found = [...found];
    st.best = Math.max(st.best, found.size);
    srs.save();
  }

  function draw() {
    hintBtn.textContent = hints ? 'Hide first letters' : 'Show first letters';
    count.textContent = `${found.size} of ${cat.words.length}` + (found.size === cat.words.length ? ' ✓ complete!' : '') + (st.best ? ` · best ${st.best}` : '');
    grid.replaceChildren(...cat.words.map((w) => {
      if (found.has(w)) return h('span.wordchip.found', { 'data-w': w }, w);
      if (gaveUp) return h('span.wordchip.missed', w);
      return h('span.wordchip.blank', hints ? w[0] + '·'.repeat(w.length - 1) : '·'.repeat(w.length));
    }));
  }

  function submit() {
    const w = input.value.trim().toUpperCase().replace(/[^A-Z]/g, '');
    input.value = '';
    if (!w) return;
    if (found.has(w)) { toast(`${w}: already found`); return; }
    if (cat.words.includes(w)) {
      found.add(w);
      persist();
      draw();
      grid.querySelector(`[data-w="${w}"]`)?.classList.add('pop');
      if (found.size === cat.words.length) toast('List complete!');
      return;
    }
    shake(form);
    const v = validity(w);
    toast(v === true ? `${w} is valid, but not in this list` : v === false ? `${w} is a phony` : `${w} isn't on the sheet`);
  }

  function giveUp() {
    if (gaveUp) return;
    gaveUp = true;
    // Feed misses into the Valid-or-Phony spaced repetition when they belong there.
    for (const w of cat.words) {
      if (!found.has(w) && (w.length <= 3 || (w.length === 4 && /[JQXZ]/.test(w)))) srs.grade('A:' + w, false);
    }
    persist();
    draw();
  }

  function reset() {
    found.clear();
    gaveUp = false;
    st.found = [];
    srs.save();
    draw();
    input.focus();
  }

  draw();
  return {};
}

export function listTotals() {
  let found = 0, total = 0;
  for (const g of CATEGORIES) for (const c of g.items) {
    // "All 2s" overlaps the per-letter 2s lists; count every list anyway, it's only a progress bar.
    total += c.words.length;
    found += srs.listState('E:' + c.id).best;
  }
  return { found, total };
}
