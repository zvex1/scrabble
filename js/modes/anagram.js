// D. Bingo anagrams: unscramble high-probability 7s and 8s.
import { HI7, HI8, STEM_WORDS, ANAGRAMS, alphagram, ALL } from '../lexicon.js';
import * as srs from '../srs.js';
import { h, tileWord, chips, rackBuilder, toast } from '../ui.js';

const POOLS = [['7', 'Hi-prob 7s'], ['8', 'Hi-prob 8s'], ['stem', 'Stem 7s'], ['all', 'All']];
const SOURCE = { 7: HI7, 8: HI8, stem: STEM_WORDS };

export function poolIds(pool) {
  const words = pool === 'all' ? [...HI7, ...HI8, ...STEM_WORDS] : SOURCE[pool];
  return [...new Set(words.map((w) => 'D:' + alphagram(w)))];
}

export default function mount(root) {
  let pool = srs.setting('D', '7');
  const recent = [];
  const tally = { ok: 0, bad: 0 };
  const area = h('div');
  const score = h('div.score');
  let keyHandler = null;

  root.append(
    chips(POOLS, pool, (v) => { pool = v; srs.setSetting('D', v); next(); }),
    area,
    score,
    h('p.hint', 'The sheet only lists the likeliest bingos. If a rack spells another valid word that isn\'t on the sheet, use "I was right" so it counts.'),
  );

  function drawScore() {
    const st = srs.stats(poolIds(pool));
    score.textContent = `Session ${tally.ok}✓ ${tally.bad}✕ · ${st.mastered}/${st.total} mastered · ${st.due} due`;
  }

  function next() {
    const choice = srs.pick(poolIds(pool), recent);
    recent.push(choice.id);
    if (recent.length > 6) recent.shift();
    const alpha = choice.id.slice(2);
    const answers = ANAGRAMS.get(alpha);
    const found = new Set();
    let done = false, solved = false;
    const slots = h('div.slots');
    const status = h('div.kind');
    const actions = h('div.row');
    const extra = h('div.feedback');

    function drawSlots() {
      slots.replaceChildren(...answers.map((w) => found.has(w) || done
        ? h('span.wordchip' + (found.has(w) ? '.found' : solved ? '.shown' : '.missed'), w)
        : h('span.wordchip.blank', '·'.repeat(w.length))));
      status.textContent = answers.length === 1 ? 'Find the word' : `Find all ${answers.length} words · ${found.size} found`;
    }
    const rb = rackBuilder([...alpha], {
      autoLen: alpha.length,
      onSubmit(word) {
        if (done) return;
        if (found.has(word)) { toast('Already found'); return; }
        if (answers.includes(word)) {
          found.add(word);
          rb.flash('ok');
          drawSlots();
          if (found.size === answers.length) finish(true);
        } else {
          rb.shakeIt();
          extra.replaceChildren(h('div.detail', h('b', word), ALL.has(word) ? ' is on the sheet, but not for this rack.' : ' isn\'t on the sheet. It may still be valid. ',
            ALL.has(word) ? null : h('button.btn.small', { type: 'button', onclick: () => { extra.replaceChildren(h('div.detail', `Counted ${word} as correct.`)); finish(true); } }, 'I was right')));
        }
      },
    });
    function finish(ok) {
      if (done) return;
      done = true;
      const correct = solved = ok;
      srs.grade(choice.id, correct);
      tally[correct ? 'ok' : 'bad']++;
      rb.setDisabled(true);
      drawSlots();
      status.textContent = correct ? '✓ Solved' : 'Missed words in red';
      actions.replaceChildren(h('button.btn.primary.wide', { type: 'button', onclick: next }, 'Next →'));
      drawScore();
    }
    actions.append(h('button.btn.wide', { type: 'button', onclick: () => finish(false) }, 'Reveal'));
    keyHandler = (e) => { if (done && e.key === 'Enter') next(); else rb.onKey(e); };
    drawSlots();
    area.replaceChildren(
      h('div.card.center', choice.kind === 'due' ? h('div.kind', 'review') : null, status, slots),
      rb.el, extra, actions,
    );
    drawScore();
  }

  next();
  return { onKey: (e) => keyHandler?.(e) };
}
