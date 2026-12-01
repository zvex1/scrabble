// Router + home screen.
import * as srs from './srs.js';
import { h, clearToast, tile } from './ui.js';
import valid from './modes/valid.js';
import hooks from './modes/hooks.js';
import stems from './modes/stems.js';
import anagram from './modes/anagram.js';
import lists from './modes/lists.js';
import dumps from './modes/dumps.js';
import progress from './modes/progress.js';

const MODES = [
  { key: 'a', prefix: 'A:', mount: valid, title: 'Valid or Phony', blurb: 'Is it a word? 2s, 3s and J/Q/X/Z 4s against made-up fakes.' },
  { key: 'b', prefix: 'B:', mount: hooks, title: 'Hooks', blurb: 'Which letters go in front of or behind a word.' },
  { key: 'c', prefix: 'C:', mount: stems, title: 'Stem + 1', blurb: 'TISANE, SATIRE, RETINA plus one letter. Find every bingo.' },
  { key: 'd', prefix: 'D:', mount: anagram, title: 'Bingo Anagrams', blurb: 'Unscramble high-probability 7s and 8s.' },
  { key: 'e', prefix: null, mount: lists, title: 'Fill the List', blurb: 'Name every word in a list: 2s, 3s, J/Q/X/Z words, dumps.' },
  { key: 'f', prefix: 'F:', mount: dumps, title: 'Dump the Rack', blurb: 'Too many vowels? Find the sheet word that unloads the most.' },
  { key: 'g', prefix: null, mount: progress, title: 'Progress', blurb: 'Spaced repetition status, streaks, backup.' },
];

const main = document.getElementById('main');
const titleEl = document.getElementById('title');
const backEl = document.getElementById('back');
let current = null;

function home() {
  const t = srs.state().days[srs.today()];
  main.append(
    h('div.homegrid', MODES.map((m) => {
      const due = m.prefix ? srs.dueCount(m.prefix) : 0;
      return h('a.modecard', { href: '#/' + m.key },
        tile(m.key.toUpperCase(), { class: 'letter' }),
        h('span.mtitle', m.title, due ? h('span.badge', { 'aria-label': `${due} due` }, String(due)) : null),
        h('span.mblurb', m.blurb));
    })),
    h('p.hint.center', t ? `Today: ${t.n} answered · ${srs.streak()} day streak` : 'Words you miss come back sooner. Words you know come back less often.'),
    h('p.hint.center.small', 'Word lists from The Cheat Sheet NWL23, © 2024 Mike Baron & Seth Lipkin (cross-tables.com/cs). Non-commercial use.'),
  );
  return {};
}

function render() {
  current?.destroy?.();
  clearToast();
  srs.flush();
  const [key, ...args] = location.hash.replace(/^#\/?/, '').split('/');
  const mode = MODES.find((m) => m.key === key);
  main.replaceChildren();
  main.className = mode ? 'mode-' + key : 'home';
  titleEl.textContent = mode ? mode.title : 'Cheat Sheet Trainer';
  backEl.hidden = !mode;
  backEl.href = key === 'e' && args.length ? '#/e' : '#/';
  document.title = mode ? `${mode.title} · Cheat Sheet Trainer` : 'Cheat Sheet Trainer';
  current = mode ? mode.mount(main, args) || {} : home();
  window.scrollTo(0, 0);
}

addEventListener('hashchange', render);
addEventListener('keydown', (e) => {
  if (e.target.matches?.('input, textarea')) return;
  current?.onKey?.(e);
});
render();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('./sw.js').then((reg) => reg.update()).catch(() => {});
  let reloaded = false;
  // A new version took over: reload so the page matches it (not on first install).
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloaded || !hadController) return;
    reloaded = true;
    location.reload();
  });
}
