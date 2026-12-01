// A. Valid or phony?
import { TWOS, THREES, HEAVY4_LIST, THREE, HEAVY4, validity, makePhony, neighbours, hooksOf } from '../lexicon.js';
import { COMMON } from '../common.js';
import * as srs from '../srs.js';
import { h, tileWord, chips } from '../ui.js';

const POOLS = [['2', '2s'], ['3', '3s'], ['4', 'JQXZ 4s'], ['all', 'All']];
const POOL_WORDS = { 2: TWOS, 3: THREES, 4: HEAVY4_LIST };

const FILTERS = [['all', 'All words'], ['skip', 'Skip basic words']];

export function poolIds(pool, skipCommon = false) {
  const lens = pool === 'all' ? ['2', '3', '4'] : [pool];
  return lens.flatMap((l) => POOL_WORDS[l].filter((w) => !(skipCommon && COMMON.has(w))).map((w) => 'A:' + w));
}

export default function mount(root) {
  let pool = srs.setting('A', 'all');
  let skipCommon = srs.setting('A.skip', false);
  let current = null; // { word, valid, id }
  let answered = false;
  const recent = [];
  const tally = { ok: 0, bad: 0 };

  const wordBox = h('div.prompt');
  const kindLabel = h('div.kind');
  const feedback = h('div.feedback');
  const btnPhony = h('button.big.phony', { type: 'button', onclick: () => answer(false) }, '✕ Phony');
  const btnValid = h('button.big.valid', { type: 'button', onclick: () => answer(true) }, '✓ Valid');
  const nextBtn = h('button.btn.primary.next', { type: 'button', onclick: next, hidden: true }, 'Next →');
  const score = h('div.score');

  root.append(
    chips(POOLS, pool, (v) => { pool = v; srs.setSetting('A', v); next(); }),
    chips(FILTERS, skipCommon ? 'skip' : 'all', (v) => { skipCommon = v === 'skip'; srs.setSetting('A.skip', skipCommon); next(); }),
    h('div.card.center', kindLabel, wordBox, feedback),
    h('div.choice', btnPhony, btnValid),
    nextBtn,
    score,
    h('p.hint', '"Skip basic words" leaves out everyday words like HEN, ME and EGG (about 580 of them), so you only drill the ones that are genuinely in doubt. Keyboard: ← phony, → valid, Enter next. Fakes are generated, and every 2- and 3-letter word and every 4-letter J/Q/X/Z word is on the sheet, so a word missing from it is definitely a phony.'),
  );

  function storedPhonies() {
    const lens = pool === 'all' ? [2, 3, 4] : [Number(pool)];
    return srs.cardIds('A:').filter((id) => {
      const w = id.slice(2);
      return lens.includes(w.length) && validity(w) === false;
    });
  }

  function next() {
    answered = false;
    feedback.replaceChildren();
    nextBtn.hidden = true;
    btnPhony.disabled = btnValid.disabled = false;

    const ids = [...poolIds(pool, skipCommon), ...storedPhonies()];
    let choice = srs.pick(ids, recent);
    let word;
    // Mix in fresh phonies so roughly half of what you see is fake.
    const freshPhony = !choice || choice.kind !== 'due' ? Math.random() < 0.5 : Math.random() < 0.3;
    if (freshPhony) {
      const lens = pool === 'all' ? ['2', '3', '3', '4'] : [pool];
      word = makePhony(lens[Math.floor(Math.random() * lens.length)]);
      kindLabel.textContent = '';
    }
    if (!word) {
      word = choice.id.slice(2);
      kindLabel.textContent = choice.kind === 'due' ? 'review' : '';
    }
    const id = 'A:' + word;
    current = { word, id, valid: validity(word) === true };
    recent.push(id);
    if (recent.length > 6) recent.shift();
    wordBox.replaceChildren(tileWord(word, 'xl'));
    drawScore();
  }

  function answer(saidValid) {
    if (answered || !current) return;
    answered = true;
    btnPhony.disabled = btnValid.disabled = true;
    const correct = saidValid === current.valid;
    const c = srs.card(current.id);
    // Don't clutter storage with phonies you correctly rejected the first time.
    if (current.valid || c || !correct) srs.grade(current.id, correct);
    tally[correct ? 'ok' : 'bad']++;

    const w = current.word;
    const parts = [h('div.verdict.' + (correct ? 'good' : 'bad'),
      correct ? '✓ Right — ' : '✕ Wrong — ', h('b', w), current.valid ? ' is valid' : ' is a phony')];
    if (current.valid && w.length <= 3) {
      const { front, back } = hooksOf(w, w.length === 2 ? THREE : HEAVY4);
      const fx = front.map((L) => L + w), bx = back.map((L) => w + L);
      if (w.length === 2 || fx.length || bx.length) {
        parts.push(h('div.detail', 'Hooks: ',
          fx.length || bx.length ? [...fx, ...bx].join(' ') : 'none',
          w.length === 3 ? ' (J/Q/X/Z 4s only)' : ''));
      }
    }
    if (!current.valid) {
      const near = neighbours(w).slice(0, 8);
      if (near.length) parts.push(h('div.detail', 'Real words one letter away: ', near.join(' ')));
    }
    feedback.replaceChildren(...parts);
    drawScore();
    if (correct) setTimeout(() => { if (answered && current?.word === w) next(); }, 650);
    else nextBtn.hidden = false;
  }

  function drawScore() {
    const st = srs.stats(poolIds(pool, skipCommon));
    score.textContent = `Session ${tally.ok}✓ ${tally.bad}✕ · ${st.mastered}/${st.total} mastered · ${st.due} due`;
  }

  next();
  return {
    onKey(e) {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'f') answer(false);
      else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'j') answer(true);
      else if (e.key === 'Enter' && answered) next();
    },
  };
}
