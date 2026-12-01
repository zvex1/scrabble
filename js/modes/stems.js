// C. Stem + 1: anagram TISANE/SATIRE/RETINA + a letter, or name the letters that work.
import { STEMS, STEM_MAP, ALL } from '../lexicon.js';
import * as srs from '../srs.js';
import { h, tileWord, chips, letterGrid, rackBuilder, toast } from '../ui.js';

const TYPES = [['anagram', 'Find the bingos'], ['letters', 'Which letters?']];
const STEM_OPTS = [['all', 'All stems'], ...STEMS.map((s) => [s, s])];

export function poolIds(type, stem) {
  const stems = stem === 'all' ? STEMS : [stem];
  if (type === 'letters') return stems.map((s) => `C:${s}?`);
  return stems.flatMap((s) => Object.keys(STEM_MAP[s]).map((L) => `C:${s}+${L}`));
}

export default function mount(root) {
  let type = srs.setting('C.type', 'anagram');
  let stem = srs.setting('C.stem', 'all');
  const recent = [];
  const tally = { ok: 0, bad: 0 };
  const area = h('div');
  const score = h('div.score');
  let keyHandler = null;

  root.append(
    chips(TYPES, type, (v) => { type = v; srs.setSetting('C.type', v); next(); }),
    chips(STEM_OPTS, stem, (v) => { stem = v; srs.setSetting('C.stem', v); next(); }),
    area,
    score,
    h('p.hint', 'TISANE, SATIRE and RETINA are the three most useful 6-letter stems. Keep them on your rack and almost any 7th tile makes a bingo.'),
  );

  function drawScore() {
    const st = srs.stats(poolIds(type, stem));
    score.textContent = `Session ${tally.ok}✓ ${tally.bad}✕ · ${st.mastered}/${st.total} mastered · ${st.due} due`;
  }

  function next() {
    const choice = srs.pick(poolIds(type, stem), recent);
    recent.push(choice.id);
    if (recent.length > 4) recent.shift();
    const m = choice.id.match(/^C:([A-Z]+)(\+([A-Z])|\?)$/);
    const s = m[1];
    if (m[3]) anagram(choice, s, m[3]);
    else letters(choice, s);
    drawScore();
  }

  function anagram(choice, s, L) {
    const answers = STEM_MAP[s][L];
    const found = new Set();
    let done = false;
    const slots = h('div.slots');
    const status = h('div.kind');
    const actions = h('div.row');
    function drawSlots() {
      slots.replaceChildren(...answers.map((w) => found.has(w) || done
        ? h('span.wordchip' + (found.has(w) ? '.found' : '.missed'), w)
        : h('span.wordchip.blank', '·······')));
      status.textContent = `${found.size} of ${answers.length} found`;
    }
    const rb = rackBuilder([...s, L], {
      autoLen: 7,
      onSubmit(word) {
        if (done) return;
        if (found.has(word)) { toast(`${word}: already found`); return; }
        if (answers.includes(word)) {
          found.add(word);
          rb.flash('ok');
          drawSlots();
          if (found.size === answers.length) finish(true);
        } else {
          rb.shakeIt();
          toast(ALL.has(word) ? `${word} is on the sheet but not under this letter` : `${word} isn't one of this stem's bingos`);
        }
      },
    });
    function finish(allFound) {
      if (done) return;
      done = true;
      srs.grade(choice.id, allFound);
      tally[allFound ? 'ok' : 'bad']++;
      rb.setDisabled(true);
      drawSlots();
      actions.replaceChildren(h('button.btn.primary.wide', { type: 'button', onclick: next }, 'Next →'));
      status.textContent = allFound ? `✓ All ${answers.length} found` : `${found.size} of ${answers.length}. Missed words in red`;
      drawScore();
    }
    actions.append(h('button.btn.wide', { type: 'button', onclick: () => finish(false) }, 'Reveal'));
    keyHandler = (e) => { if (done && e.key === 'Enter') next(); else rb.onKey(e); };
    drawSlots();
    area.replaceChildren(
      h('div.card.center',
        h('div.stemline', tileWord(s), h('span.plus', '+'), tileWord(L, 'accent')),
        choice.kind === 'due' ? h('div.kind', 'review') : null,
        status, slots),
      rb.el, actions,
    );
  }

  function letters(choice, s) {
    const map = STEM_MAP[s];
    const grid = letterGrid();
    let checked = false;
    const result = h('div.feedback');
    const btn = h('button.btn.primary.wide', { type: 'button', onclick: check }, 'Check');
    function check() {
      if (checked) return next();
      checked = true;
      const correct = grid.reveal(Object.keys(map));
      srs.grade(choice.id, correct);
      tally[correct ? 'ok' : 'bad']++;
      const none = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').filter((L) => !map[L]);
      result.replaceChildren(
        h('div.verdict.' + (correct ? 'good' : 'bad'), correct ? '✓ Exactly right' : '✕ Not quite (green = right, red = wrong, outlined = missed)'),
        h('div.detail', `No bingo with: ${none.join(' ')}`),
        h('div.letterlist', Object.keys(map).sort().map((L) => h('div', h('b', L + ': '), map[L].join(' ')))),
      );
      btn.textContent = 'Next →';
      drawScore();
    }
    keyHandler = (e) => { if (e.key === 'Enter') check(); };
    area.replaceChildren(
      h('div.card.center', h('div.stemline', tileWord(s), h('span.plus', '+ ?')),
        h('div.kind', 'Tap every letter that makes a 7-letter bingo with this stem')),
      grid.el, result, btn,
    );
  }

  next();
  return { onKey: (e) => keyHandler?.(e) };
}
