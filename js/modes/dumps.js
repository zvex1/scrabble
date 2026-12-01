// F. Dump the rack: find the sheet word that unloads the most vowels / I's / U's.
import { DUMPS, ALL_LIST, VOWELS, formable, bagLetter, shuffle } from '../lexicon.js';
import * as srs from '../srs.js';
import { h, chips, rackBuilder, toast } from '../ui.js';

const KINDS = [['V', 'Vowels'], ['I', "Extra I's"], ['U', "Extra U's"]];
const TARGETS = { V: DUMPS.V, I: DUMPS.I, U: DUMPS.U };
const LABEL = { V: 'vowels', I: "I's", U: "U's" };

export function poolIds(kind) {
  return TARGETS[kind].map((w) => `F:${kind}:${w}`);
}

const metric = (kind, w) => [...w].filter((c) => (kind === 'V' ? VOWELS.has(c) : c === kind)).length;

function makeRack(kind, target) {
  const rack = [...target];
  while (rack.length < 7) {
    const r = Math.random();
    if (kind === 'V') rack.push(bagLetter(r < 0.55 ? 'v' : 'c'));
    else rack.push(r < 0.3 ? kind : bagLetter(r < 0.6 ? 'v' : 'c'));
  }
  return shuffle(rack);
}

export default function mount(root) {
  let kind = srs.setting('F', 'V');
  const recent = [];
  const tally = { ok: 0, bad: 0 };
  const area = h('div');
  const score = h('div.score');
  let keyHandler = null;

  root.append(
    chips(KINDS, kind, (v) => { kind = v; srs.setSetting('F', v); next(); }),
    area,
    score,
    h('p.hint', 'Only words on the sheet count. The best answer is whichever sheet word uses the most of the problem letters.'),
  );

  function drawScore() {
    const st = srs.stats(poolIds(kind));
    score.textContent = `Session ${tally.ok}✓ ${tally.bad}✕ · ${st.mastered}/${st.total} mastered · ${st.due} due`;
  }

  function next() {
    const choice = srs.pick(poolIds(kind), recent);
    recent.push(choice.id);
    if (recent.length > 8) recent.shift();
    const target = choice.id.split(':')[2];
    const rack = makeRack(kind, target);
    const options = ALL_LIST.filter((w) => w.length <= 7 && formable(w, rack))
      .map((w) => ({ w, m: metric(kind, w) }))
      .filter((o) => o.m > 0)
      .sort((a, b) => b.m - a.m || b.w.length - a.w.length || a.w.localeCompare(b.w));
    const best = options[0].m;
    let done = false;
    const result = h('div.feedback');
    const actions = h('div.row');

    const rb = rackBuilder(rack, {
      onSubmit(word) {
        if (done) return false;
        if (!options.some((o) => o.w === word) && !ALL_LIST.includes(word)) {
          rb.shakeIt();
          toast(`${word} isn't on the sheet`);
          return false;
        }
        const m = metric(kind, word);
        finish(m >= best, word, m);
        return false;
      },
    });

    function finish(correct, word, m) {
      done = true;
      srs.grade(choice.id, correct);
      tally[correct ? 'ok' : 'bad']++;
      rb.setDisabled(true);
      const top = options.filter((o) => o.m === best).map((o) => o.w);
      const rest = options.filter((o) => o.m < best).slice(0, 10);
      result.replaceChildren(h('div',
        word ? h('div.verdict.' + (correct ? 'good' : 'bad'),
          correct ? `✓ ${word} dumps ${m}. That's the best you can do.` : `✕ ${word} dumps ${m}. You could dump ${best}.`) :
          h('div.verdict.bad', `The best play dumps ${best} ${LABEL[kind]}`),
        h('div.detail', `Best (${best} ${LABEL[kind]}): `, top.map((w) => h('span.wordchip.found', w))),
        rest.length ? h('div.detail', 'Also playable: ', rest.map((o) => h('span.wordchip', `${o.w} ${o.m}`))) : null,
      ));
      actions.replaceChildren(h('button.btn.primary.wide', { type: 'button', onclick: next }, 'Next →'));
      drawScore();
    }

    actions.append(h('button.btn.wide', { type: 'button', onclick: () => !done && finish(false) }, 'Show answer'));
    keyHandler = (e) => { if (done && e.key === 'Enter') next(); else rb.onKey(e); };
    area.replaceChildren(
      h('div.card.center',
        h('div.kind', choice.kind === 'due' ? 'review' : ''),
        h('div.big-q', `Play the sheet word that dumps the most ${LABEL[kind]}`)),
      rb.el, result, actions,
    );
    drawScore();
  }

  next();
  return { onKey: (e) => keyHandler?.(e) };
}
