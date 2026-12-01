// B. Hook drill: which letters go in front of / behind a word?
import { TWOS, HEAVY3_LIST, THREE, HEAVY4, hooksOf } from '../lexicon.js';
import * as srs from '../srs.js';
import { h, tileWord, chips, letterGrid } from '../ui.js';

const POOLS = [['2', '2s → 3s'], ['3', 'JQXZ 3s → 4s']];

export function poolIds(pool) {
  return (pool === '2' ? TWOS : HEAVY3_LIST).map((w) => 'B:' + w);
}

export default function mount(root) {
  let pool = srs.setting('B', '2');
  let word = null, checked = false;
  const recent = [];
  const tally = { ok: 0, bad: 0 };

  const prompt = h('div.prompt');
  const body = h('div');
  const result = h('div.feedback');
  const checkBtn = h('button.btn.primary.wide', { type: 'button', onclick: check }, 'Check');
  const score = h('div.score');
  let front, back;

  root.append(
    chips(POOLS, pool, (v) => { pool = v; srs.setSetting('B', v); next(); }),
    h('div.card.center', prompt, h('div.kind', 'Tap every letter that hooks. Leave a side empty if none do.')),
    body,
    result,
    checkBtn,
    score,
    h('p.hint', 'Every 3-letter word is on the sheet, and so is every 4-letter word with J, Q, X or Z, so the answers here are complete.'),
  );

  function next() {
    checked = false;
    checkBtn.textContent = 'Check';
    result.replaceChildren();
    const choice = srs.pick(poolIds(pool), recent);
    word = choice.id.slice(2);
    recent.push(choice.id);
    if (recent.length > 8) recent.shift();
    prompt.replaceChildren(h('div', h('div.hookrow', h('span.hookslot', '?'), tileWord(word, 'xl'), h('span.hookslot', '?')),
      choice.kind === 'due' ? h('div.kind', 'review') : null));
    front = letterGrid();
    back = letterGrid();
    body.replaceChildren(
      h('div.gridlabel', 'Front hooks — _' + word), front.el,
      h('div.gridlabel', 'Back hooks — ' + word + '_'), back.el,
    );
    drawScore();
  }

  function check() {
    if (checked) return next();
    checked = true;
    const hk = hooksOf(word, word.length === 2 ? THREE : HEAVY4);
    const okF = front.reveal(hk.front);
    const okB = back.reveal(hk.back);
    const correct = okF && okB;
    srs.grade('B:' + word, correct);
    tally[correct ? 'ok' : 'bad']++;
    const fmt = (list, side) => list.length
      ? list.map((L) => h('span.wordchip', side === 'f' ? L + word : word + L))
      : h('span.muted', 'none');
    result.replaceChildren(
      h('div.verdict.' + (correct ? 'good' : 'bad'), correct ? '✓ All hooks right' : '✕ Not quite (green = right, red = wrong, outlined = missed)'),
      h('div.detail', 'Front: ', fmt(hk.front, 'f')),
      h('div.detail', 'Back: ', fmt(hk.back, 'b')),
    );
    checkBtn.textContent = 'Next →';
    drawScore();
  }

  function drawScore() {
    const st = srs.stats(poolIds(pool));
    score.textContent = `Session ${tally.ok}✓ ${tally.bad}✕ · ${st.mastered}/${st.total} mastered · ${st.due} due`;
  }

  next();
  return { onKey(e) { if (e.key === 'Enter') check(); } };
}
