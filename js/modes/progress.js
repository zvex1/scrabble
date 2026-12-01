// G. Progress: spaced-repetition status for every mode, plus backup/reset.
import * as srs from '../srs.js';
import { h, toast } from '../ui.js';
import { poolIds as aIds } from './valid.js';
import { poolIds as bIds } from './hooks.js';
import { poolIds as cIds } from './stems.js';
import { poolIds as dIds } from './anagram.js';
import { poolIds as fIds } from './dumps.js';
import { CATEGORIES } from './lists.js';

const SECTIONS = [
  ['A · Valid or phony', [['2-letter words', aIds('2')], ['3-letter words', aIds('3')], ['J/Q/X/Z 4s', aIds('4')]]],
  ['B · Hooks', [['2s → 3s', bIds('2')], ['J/Q/X/Z 3s → 4s', bIds('3')]]],
  ['C · Stem + 1', [['Stem + letter anagrams', cIds('anagram', 'all')], ['Which letters', cIds('letters', 'all')]]],
  ['D · Bingo anagrams', [['Hi-prob 7s', dIds('7')], ['Hi-prob 8s', dIds('8')], ['Stem 7s', dIds('stem')]]],
  ['F · Dump the rack', [['Vowel racks', fIds('V')], ['I racks', fIds('I')], ['U racks', fIds('U')]]],
];

function bar(st) {
  const pct = (n) => (st.total ? (n / st.total) * 100 : 0) + '%';
  return h('div.stack', { title: `${st.mastered} mastered, ${st.learning} learning, ${st.fresh} new` },
    h('span.m', { style: { width: pct(st.mastered) } }),
    h('span.l', { style: { width: pct(st.learning) } }));
}

export default function mount(root) {
  const state = srs.state();
  const t = state.days[srs.today()] || { n: 0, ok: 0 };
  const allDays = Object.values(state.days);
  const lifetime = allDays.reduce((a, d) => a + d.n, 0);
  root.append(h('div.statrow',
    h('div.stat', h('b', String(t.n)), h('span', 'answered today')),
    h('div.stat', h('b', t.n ? Math.round((t.ok / t.n) * 100) + '%' : '—'), h('span', 'accuracy today')),
    h('div.stat', h('b', String(srs.streak())), h('span', 'day streak')),
    h('div.stat', h('b', String(lifetime)), h('span', 'all-time answers')),
  ));

  root.append(h('div.legend', h('span.m'), 'mastered (3+ day interval) ', h('span.l'), 'learning ', h('span.f'), 'new'));

  for (const [title, rows] of SECTIONS) {
    root.append(h('h2.section', title));
    const tbl = h('div.progtable');
    for (const [name, ids] of rows) {
      const st = srs.stats(ids);
      tbl.append(h('div.progrow',
        h('div.progname', name, h('small', `${st.mastered}/${st.total} mastered · ${st.due} due`)),
        bar(st)));
    }
    root.append(tbl);
  }

  root.append(h('h2.section', 'E · Fill in the list'));
  const tbl = h('div.progtable');
  for (const g of CATEGORIES) {
    let best = 0, total = 0, complete = 0; // overlapping lists are counted per list
    for (const c of g.items) {
      const b = srs.listState('E:' + c.id).best;
      best += b; total += c.words.length;
      if (b === c.words.length) complete++;
    }
    tbl.append(h('div.progrow',
      h('div.progname', g.group, h('small', `${complete}/${g.items.length} lists complete`)),
      bar({ total, mastered: best, learning: 0, fresh: total - best })));
  }
  root.append(tbl);

  // Backup / restore
  const box = h('textarea.backup', { rows: 4, placeholder: 'Paste a backup here to restore', spellcheck: false });
  root.append(
    h('h2.section', 'Backup'),
    h('p.hint', 'Progress is saved on this device only. Copy a backup to move it to another device or keep it safe.'),
    h('div.row',
      h('button.btn', { type: 'button', onclick: async () => {
        const data = srs.exportJSON();
        try { await navigator.clipboard.writeText(data); toast('Backup copied'); }
        catch { box.value = data; box.select(); toast('Copy the text in the box'); }
      } }, 'Copy backup'),
      h('button.btn', { type: 'button', onclick: () => {
        try { srs.importJSON(box.value.trim()); toast('Progress restored'); location.reload(); }
        catch (e) { toast('That doesn\'t look like a backup'); }
      } }, 'Restore'),
      h('button.btn.danger', { type: 'button', onclick: () => {
        if (confirm('Erase all progress on this device?')) { srs.resetAll(); location.reload(); }
      } }, 'Reset all')),
    box,
  );
  return {};
}
