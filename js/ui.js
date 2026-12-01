// Small DOM helpers and shared widgets.
import { TILE_POINTS, ALPHABET, shuffle } from './lexicon.js';

/** h('div.cls#id', {attrs, onclick}, ...children) */
export function h(tag, attrs, ...kids) {
  const [, name = 'div', rest = ''] = tag.match(/^([a-z0-9]*)(.*)$/i);
  const el = document.createElement(name || 'div');
  for (const part of rest.match(/[.#][^.#]+/g) || []) {
    if (part[0] === '.') el.classList.add(part.slice(1));
    else el.id = part.slice(1);
  }
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) {
    kids.unshift(attrs);
    attrs = null;
  }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className += ' ' + v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k in el && k !== 'list' && k !== 'form') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, kids);
  return el;
}
function append(el, kids) {
  for (const k of kids.flat(Infinity)) {
    if (k == null || k === false) continue;
    el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
}

/** A single letter tile. */
export function tile(ch, extra = {}) {
  return h('span.tile', extra, ch === ' ' ? '' : ch, ch && ch !== ' ' ? h('sub', String(TILE_POINTS[ch] ?? '')) : null);
}
/** A word as a row of tiles. */
export function tileWord(word, cls = '') {
  return h('div.tileword' + (cls ? '.' + cls : ''), [...word].map((c) => tile(c)));
}

/** Segmented control. options: [[value, label], ...] */
export function chips(options, value, onchange) {
  const wrap = h('div.chips', { role: 'tablist' });
  for (const [v, label] of options) {
    const b = h('button.chip', { type: 'button', role: 'tab', 'aria-selected': String(v === value) }, label);
    b.addEventListener('click', () => {
      for (const x of wrap.children) x.setAttribute('aria-selected', 'false');
      b.setAttribute('aria-selected', 'true');
      onchange(v);
    });
    wrap.append(b);
  }
  return wrap;
}

let toastTimer;
export function clearToast() {
  document.getElementById('toast')?.classList.remove('show');
}
export function toast(msg) {
  let t = document.getElementById('toast');
  if (!t) document.body.append((t = h('div#toast', { role: 'status', 'aria-live': 'polite' })));
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
}

export function shake(el) {
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
}

/**
 * Rack builder: tap tiles (or type) to spell a word from a rack.
 * opts.onSubmit(word) -> return true to clear the answer.
 * opts.autoLen: submit automatically when this many tiles are placed.
 */
export function rackBuilder(letters, opts = {}) {
  let rack = [], answer = [];
  const answerRow = h('div.answer');
  const rackRow = h('div.rack');
  const enterBtn = h('button.btn.primary', { type: 'button', onclick: submit }, 'Enter');
  const controls = h('div.rack-controls',
    h('button.btn', { type: 'button', onclick: doShuffle, 'aria-label': 'Shuffle' }, '⤮ Shuffle'),
    h('button.btn', { type: 'button', onclick: back, 'aria-label': 'Backspace' }, '⌫'),
    opts.autoLen ? null : enterBtn);
  const el = h('div.rackbuilder' + (letters.length > 7 ? '.n8' : ''), answerRow, rackRow, controls);

  function setLetters(ls) {
    rack = shuffle(ls).map((ch, i) => ({ ch, i, used: false }));
    answer = [];
    draw();
  }
  function draw() {
    const slots = opts.autoLen || rack.length;
    answerRow.replaceChildren(...Array.from({ length: slots }, (_, k) => {
      const t = answer[k];
      return t ? tile(t.ch, { class: 'placed', onclick: () => remove(k) }) : h('span.tile.slot');
    }));
    rackRow.replaceChildren(...rack.map((t) =>
      t.used ? h('span.tile.empty') : tile(t.ch, { onclick: () => place(t) })));
  }
  function place(t) {
    if (t.used || disabled) return;
    t.used = true;
    answer.push(t);
    draw();
    if (opts.autoLen && answer.length === opts.autoLen) submit();
  }
  function remove(k) {
    if (disabled) return;
    const [t] = answer.splice(k, 1);
    t.used = false;
    draw();
  }
  function back() {
    if (answer.length) remove(answer.length - 1);
  }
  function clear() {
    for (const t of answer) t.used = false;
    answer = [];
    draw();
  }
  function doShuffle() {
    const free = shuffle(rack.filter((t) => !t.used));
    let j = 0;
    rack = rack.map((t) => (t.used ? t : free[j++]));
    draw();
  }
  function submit() {
    if (!answer.length || disabled) return;
    const word = answer.map((t) => t.ch).join('');
    const cleared = opts.onSubmit?.(word);
    if (cleared !== false) setTimeout(clear, opts.autoLen ? 250 : 0);
  }
  let disabled = false;
  function setDisabled(v) {
    disabled = v;
    el.classList.toggle('disabled', v);
  }
  function onKey(e) {
    if (disabled || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.matches?.('input, textarea')) return;
    const k = e.key.toUpperCase();
    if (/^[A-Z]$/.test(k)) {
      const t = rack.find((x) => !x.used && x.ch === k);
      if (t) place(t);
      e.preventDefault();
    } else if (e.key === 'Backspace') { back(); e.preventDefault(); }
    else if (e.key === 'Enter') { submit(); e.preventDefault(); }
    else if (e.key === ' ') { doShuffle(); e.preventDefault(); }
  }
  setLetters(letters);
  return { el, setLetters, clear, setDisabled, onKey, flash: (cls) => { answerRow.classList.add(cls); setTimeout(() => answerRow.classList.remove(cls), 450); }, shakeIt: () => shake(answerRow) };
}

/** 26-letter toggle grid. */
export function letterGrid(onchange) {
  const selected = new Set();
  const buttons = {};
  const el = h('div.lettergrid');
  let locked = false;
  for (const L of ALPHABET) {
    const b = h('button.lt', { type: 'button', 'aria-pressed': 'false' }, L);
    b.addEventListener('click', () => {
      if (locked) return;
      if (selected.has(L)) selected.delete(L); else selected.add(L);
      b.setAttribute('aria-pressed', String(selected.has(L)));
      onchange?.(selected);
    });
    buttons[L] = b;
    el.append(b);
  }
  return {
    el,
    selected,
    /** Colour the grid against the right answer. Returns true if exact. */
    reveal(correct) {
      locked = true;
      const want = new Set(correct);
      let exact = true;
      for (const L of ALPHABET) {
        const b = buttons[L];
        const sel = selected.has(L), ok = want.has(L);
        b.classList.toggle('right', sel && ok);
        b.classList.toggle('wrong', sel && !ok);
        b.classList.toggle('missed', !sel && ok);
        if (sel !== ok) exact = false;
      }
      return exact;
    },
  };
}

export function pluralize(n, word, plural = word + 's') {
  return `${n} ${n === 1 ? word : plural}`;
}
