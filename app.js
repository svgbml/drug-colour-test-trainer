'use strict';
// The screen. kit.js supplies $, el, t, recall, remember and start; game.js makes and scores the exercises.
const pick = (pair) => pair[lang === 'nl' ? 0 : 1];
const name = (s) => pick(NAMES[s]), reagentName = (r) => pick(REAGENTS[r]);
// Inside a sentence: small letter, except for abbreviations and brand names.
const low = (x) => (/^(..?[A-Z]|Contac|Dristan|Excedrin|Mace)/.test(x) ? x : x[0].toLowerCase() + x.slice(1));
const upper = (x) => x[0].toUpperCase() + x.slice(1);
const nameIn = (s) => low(name(s)), reagentIn = (r) => (['A.1', 'A.6', 'A.8'].includes(r) ? low(reagentName(r)) : reagentName(r));
const list = (items) => new Intl.ListFormat(lang, { type: 'conjunction' }).format(items);
const or = (items) => new Intl.ListFormat(lang, { type: 'disjunction' }).format(items);
const byName = (a, b) => name(a).localeCompare(name(b), lang);
const colourName = (c) => { const words = c.name.toLowerCase(); return lang === 'nl' ? words.split(' ').map((w) => COLOUR_WORDS[w]).join(' ') : words; };
const hex = (c) => Data.colours[c.munsell].hex;

let mode = recall('mode', 'case'), current = null, round = null, cell = null, fresh = false;
let results = recall('results', {}), missed = recall('missed', []);
const score = (reagent, right) => { const r = (results[reagent] ??= { right: 0, all: 0 }); r.all++; if (right) r.right++; remember('results', results); };

// ---------- wells ----------
// Two layers for Duquenois-Levine (chloroform is the lower one), a run of colours where the source gives a range.
function paint(l, reagent) {
  if (reagent === 'A.3' && l.all) {
    const top = l.all.find((c) => c.phase === 2) ?? l.all[0], low = l.all.find((c) => c.phase === 3);
    return `linear-gradient(${hex(top)} 49%, ${low ? hex(low) : '#f4f5f5'} 51%)`;
  }
  return l.colours.length > 1 ? `linear-gradient(105deg, ${hex(l.colours[0])} 30%, ${hex(l.colours[1])} 72%)` : l.colours.length ? hex(l.colours[0]) : '';
}
function describe(s, reagent) {
  const l = Game.look(s, reagent);
  if (l.state === 'none') return l.all ? t('layers', { b: t('noColour') }) : t('noColour');
  if (l.state === 'unknown') return t('w_unknown');
  if (l.state === 'seen') return t(Game.extra[s] ? 'w_seen' : 'w_reacts');
  if (reagent === 'A.3') return t('layers', { b: colourName(l.colours[0]) });
  return l.colours.length > 1 ? t('rangeTo', { a: colourName(l.colours[0]), b: colourName(l.colours[1]) }) : colourName(l.colours[0]);
}
function well(s, reagent, isNew = false) {
  if (!s) return el('span', { className: 'well empty' }, el('i'));
  const l = Game.look(s, reagent), drop = el('i'), fill = paint(l, reagent);
  drop.style.background = fill;
  return el('span', { className: `well${fill ? '' : ' none'}${isNew ? ' fresh' : ''}` }, drop);
}
function dot(s, reagent) {
  const l = Game.look(s, reagent), e = el('span', { className: 'dot' }), fill = l.state === 'seen' && Game.extra[s] ? '#0096be' : paint(l, reagent);
  if (fill) e.style.background = fill; else e.classList.add('none');
  if (l.state === 'unknown') e.textContent = '?';
  return e;
}
const spot = (s, reagent, label, isNew) => el('div', { className: 'spot' }, well(s, reagent, isNew), el('span', {}, label),
  ...(s && $('names').checked ? [el('span', { className: 'shade' }, describe(s, reagent))] : []));

// ---------- parts of a question ----------
function checks(items, kind, group) { // items: [value, label]
  return el('ul', { className: `options${group === 'wide' ? ' wide' : ''}` }, ...items.map(([value, label]) => el('li', {}, el('label', {}, el('input', { type: kind, name: 'answer', value }), el('span', {}, label)))));
}
const chosen = () => [...document.querySelectorAll('#task input[name=answer]:checked')].map((i) => i.value);
// An option after checking. The mark says whether the option is right; the words behind it say what the person did.
function done(on, picked, label, note, extra) {
  const did = picked ? (on ? 'didRight' : 'didWrong') : on ? 'didMiss' : null;
  return el('li', {}, el('div', { className: `done${on ? '' : ' off'}` }, el('span', { className: `mark${on ? '' : ' no'}`, role: 'img', ariaLabel: t(on ? 'isRight' : 'isWrong') }, on ? '✓' : '✕'), ...(extra ? [extra] : []),
    el('span', {}, label, el('small', {}, note), ...(did ? [el('small', { className: 'did' }, t(did))] : []))));
}
const button = (label, onclick) => el('button', { type: 'button', className: 'act', onclick }, label);
const step = (title, ...parts) => el('section', { className: 'step' }, el('h2', {}, title), ...parts);
function source(reagents, substances = []) {
  const studies = [...new Set(substances.flatMap((s) => (reagents.includes('A.1') && Game.extra[s]) || []))];
  const p = el('p', { className: 'source' }, el('a', { href: LINKS.nij, target: '_blank', rel: 'noreferrer' }, t('sourcePage', { p: [...new Set(reagents.map((r) => Game.pages[r]))].join(', ') })));
  if (studies.length) p.append('. ', t('sourceExtra', { list: '' }), ...studies.flatMap((k, i) => [i ? ', ' : '', el('a', { href: LINKS[k], target: '_blank', rel: 'noreferrer' }, t('src_' + k).split(':')[0])]));
  return p;
}
function show(...nodes) { $('task').replaceChildren(...nodes); }
// After an answer the next question can be below the screen, and the pressed button is gone: bring both along.
function forward(selector) {
  const target = document.querySelector(selector);
  if (!target) return;
  target.tabIndex = -1;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

// ---------- cases ----------
function openCase(code) {
  const c = Game.makeCase(code);
  $('status').textContent = c ? '' : t('badCode');
  if (!c) return;
  current = { ...c, answers: [] };
  fresh = true;
  $('code').value = c.code;
  render();
}
function answerCase(value) {
  const c = current, i = c.answers.length;
  const right = [() => Game.sameSet(value, c.alike), () => value[0] === c.second, () => Game.sameSet(value, c.left), () => value[0] === 'fits'][i]();
  c.answers.push({ value, right });
  score(i === 2 ? c.second : c.first, right);
  fresh = i === 1;
  render();
  forward('#task .step:last-child h2');
}
function renderCase() {
  const c = current, a = c.answers, n = a.length, alike = [...c.alike].sort(byName), left = [...c.left].sort(byName);
  $('plate').replaceChildren(spot(c.sample, c.first, reagentName(c.first), fresh && !n), spot(n > 1 ? c.sample : null, c.second, n > 1 ? reagentName(c.second) : t('nextWell'), fresh && n === 2));
  fresh = false;
  const need = (kind) => button(t('check'), () => { const v = chosen(); if (v.length) answerCase(v); else document.querySelector('#task input')?.focus(); });
  const steps = [];
  const options = [...c.options].sort(byName);
  // 1: what fits the first colour
  if (!n) steps.push(step(t('s1', { reagent: reagentIn(c.first) }), el('p', {}, t('s1Hint')), checks(options.map((s) => [s, name(s)]), 'checkbox'), need()));
  else {
    const good = (s) => a[0].value.includes(s) === c.alike.includes(s);
    steps.push(step(t('s1', { reagent: reagentIn(c.first) }), el('p', { className: 'verdict' }, t(a[0].right ? 's1Right' : 's1Wrong', { n: c.alike.length, k: options.filter(good).length })),
      el('ul', { className: 'options' }, ...options.map((s) => done(c.alike.includes(s), a[0].value.includes(s), name(s), describe(s, c.first), dot(s, c.first)))), source([c.first], c.alike)));
  }
  // 2: which test next
  if (n === 1) steps.push(step(t('s2', { list: list(alike.map(nameIn)) }), checks(c.choices.map((r) => [r, reagentName(r)]), 'radio'), need()));
  if (n > 1) {
    const split = (r) => c.follow.find((f) => f.reagent === r).split;
    steps.push(step(t('s2', { list: list(alike.map(nameIn)) }), el('p', { className: 'verdict' }, upper(t(a[1].right ? 's2Right' : 's2Wrong', { reagent: reagentIn(c.second), n: split(c.second), all: c.pairs }))),
      el('ul', { className: 'options' }, ...c.choices.map((r) => done(r === c.second, a[1].value[0] === r, reagentName(r), t('s2Split', { n: split(r), all: c.pairs }))))));
  }
  // 3: what is left
  if (n === 2) steps.push(step(t('s3', { reagent: reagentIn(c.second) }), el('p', {}, t('s3Hint')), checks(alike.map((s) => [s, tableNote(s, c.second)]), 'checkbox'), need()));
  if (n > 2) steps.push(step(t('s3', { reagent: reagentIn(c.second) }), el('p', { className: 'verdict' }, t(a[2].right ? 's3Right' : 's3Wrong', { list: list(left.map(nameIn)) })),
    el('ul', { className: 'options' }, ...alike.map((s) => done(c.left.includes(s), a[2].value.includes(s), name(s), describe(s, c.second), dot(s, c.second)))), source([c.second], c.alike)));
  // 4: the conclusion

  const vars = { list: or(left.map(nameIn)), named: nameIn(c.named), gone: nameIn(c.out), not: c.not ? nameIn(c.not) : '' };
  if (n === 3) steps.push(step(t('s4'), checks(c.statements.map((s) => [s, t('c_' + s, vars)]), 'radio', 'wide'), need()));
  if (n > 3) steps.push(step(t('s4'), el('p', { className: 'verdict' }, t(a[3].right ? 's4Right' : 's4Wrong')),
    el('ul', { className: 'options wide' }, ...c.statements.map((s) => done(s === 'fits', a[3].value[0] === s, t('c_' + s, vars), upper(t(`c_${s}Why`, vars))))),
    el('p', { className: 'verdict' }, t('truth', { sample: nameIn(c.sample), n: a.filter((x) => x.right).length })),
    button(t('next'), () => { openCase(Game.newCode($('start').value)); forward('#task h2'); })));
  show(...steps);
}
// In step 3 the table must be readable without knowing the colours by heart: only say what is not listed.
const tableNote = (s, reagent) => (Game.look(s, reagent).state === 'unknown' ? `${name(s)} (${t('w_unknown')})` : name(s));

// ---------- colour round ----------
const asked = (q) => `${q.reagent}|${q.subject}`;
function ask() { // not the same combination twice in one round
  let q;
  do q = Game.makeQuestion(Math.random, missed.filter((k) => !round.seen.includes(k))); while (round.seen.includes(asked(q)));
  round.seen.push(asked(q));
  round.q = q;
}
function newRound() { round = { i: 0, right: 0, wrong: [], seen: [], value: null }; ask(); fresh = true; }
function answerRound(value) {
  const r = round, key = asked(r.q), ok = value === r.q.answer;
  r.value = value;
  if (ok) r.right++; else r.wrong.push(key);
  missed = missed.filter((k) => k !== key);
  if (!ok) missed.push(key);
  missed = missed.slice(-60);
  remember('missed', missed);
  score(r.q.reagent, ok);
  render();
  forward('#task .verdict');
}
function nextQuestion() {
  round.i++;
  round.value = null;
  if (round.i < 10) ask();
  fresh = true;
  render();
  forward('#task h2');
}
function renderRound() {
  if (!round) newRound();
  const r = round, q = r.q;
  if (r.i > 9) {
    const unique = [...new Set(r.wrong)].map((k) => k.split('|'));
    $('plate').replaceChildren(...unique.map(([reagent, s]) => spot(s, reagent, t('cell', { subject: name(s), reagent: reagentIn(reagent) }))));
    $('plate').hidden = !unique.length;
    return show(step(t('roundEnd', { n: r.right }), el('p', {}, t(unique.length ? 'roundMiss' : 'roundAll')), button(t('again'), () => { newRound(); render(); forward('#task h2'); })));
  }
  $('plate').hidden = false;
  const answered = r.value !== null, vars = { subject: name(q.subject), reagent: reagentIn(q.reagent) }, count = el('p', {}, t('roundOf', { i: r.i + 1 }));
  const after = answered ? [el('p', { className: 'verdict' }, t(r.value === q.answer ? 'right' : 'wrong')), source([q.reagent], [q.subject, ...q.options]), button(t(r.i < 9 ? 'nextQ' : 'toEnd'), nextQuestion)] : [];
  if (q.kind === 'well') {
    $('plate').replaceChildren(...q.options.map((s, i) => {
      const b = el('button', { type: 'button', className: 'spot', disabled: answered, onclick: () => answerRound(s) }, well(s, q.reagent, fresh), el('span', {}, answered ? name(s) : String(i + 1)));
      if (answered || $('names').checked) b.append(el('span', { className: 'shade' }, describe(s, q.reagent)));
      if (answered && s === q.answer) b.dataset.mark = 'yes'; else if (answered && s === r.value) b.dataset.mark = 'no';
      return b;
    }));
    show(step(t('qWell', { ...vars, subject: nameIn(q.subject) }), count, ...after));
  } else {
    $('plate').replaceChildren(spot(q.subject, q.reagent, t('cell', vars), fresh));
    const body = answered ? el('ul', { className: 'options' }, ...q.options.map((s) => done(s === q.answer, s === r.value, name(s), describe(s, q.reagent), dot(s, q.reagent))))
      : checks(q.options.map((s) => [s, name(s)]), 'radio');
    show(step(t('qTwin', vars), count, body, ...(answered ? after : [button(t('check'), () => { const [v] = chosen(); if (v) answerRound(v); else document.querySelector('#task input')?.focus(); })])));
  }
  fresh = false;
}

// ---------- chart ----------
function renderChart() {
  const find = $('find').value.trim().toLowerCase();
  const rows = Game.substances.filter((s) => `${NAMES[s].join(' ')} ${s}`.toLowerCase().includes(find)).sort(byName);
  $('grid').replaceChildren(
    el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, t('stoff')), ...Game.reagents.map((r) => el('th', { scope: 'col' }, reagentName(r))))),
    el('tbody', {}, ...rows.map((s) => el('tr', {}, el('th', { scope: 'row' }, name(s)), ...Game.reagents.map((r) => {
      const l = Game.look(s, r);
      if (l.state === 'unknown') return el('td');
      const b = el('button', { type: 'button', ariaLabel: `${t('cell', { subject: name(s), reagent: reagentIn(r) })}: ${describe(s, r)}`, onclick: () => { cell = [s, r]; renderChart(); document.querySelector('#grid [aria-pressed=true]')?.focus({ preventScroll: true }); } });
      const fill = paint(l, r) || (l.state === 'seen' && Game.extra[s] ? '#0096be' : '');
      if (fill) b.style.setProperty('--fill', fill); else b.textContent = l.state === 'seen' ? '+' : '–';
      b.ariaPressed = String(cell?.[0] === s && cell[1] === r);
      return el('td', {}, b);
    })))));
  const box = $('detail');
  if (!cell) { box.replaceChildren(el('p', {}, t('pickCell'))); return; }
  const [s, r] = cell, l = Game.look(s, r), lines = [];
  if (l.state === 'none') lines.push(l.all ? t('cellTea', { a: colourName(l.all[0]) }) : t('cellNone'));
  else if (l.state === 'seen') lines.push(t(Game.extra[s] ? 'cellBlue' : 'cellSeen'));
  else {
    const shade = r === 'A.3' ? t('cellLayers', { a: colourName(l.all.find((c) => c.phase === 2)), b: colourName(l.colours[0]) }) : `${describe(s, r)}, ${t('munsell', { m: l.colours.map((c) => c.munsell).join(' – ') })}.`;
    lines.push(shade[0].toUpperCase() + shade.slice(1) + (l.kit ? ` ${t('kit')}` : ''));
    const alike = Game.substances.filter((o) => o !== s && Game.compare(s, o, r) === 'same').sort(byName);
    lines.push(alike.length ? t('cellAlike', { list: list(alike.map(nameIn)) }) : t('cellAlone'));
  }
  const drop = well(s, r);
  if (l.state === 'seen' && Game.extra[s]) { drop.classList.remove('none'); drop.firstChild.style.background = '#0096be'; }
  box.replaceChildren(drop, el('div', {}, el('h2', {}, t('cell', { subject: name(s), reagent: reagentIn(r) })), ...lines.map((x) => el('p', {}, x)), source([r], [s])));
}

// ---------- everything ----------
const link = (key, text) => el('li', {}, el('a', { href: LINKS[key], target: '_blank', rel: 'noreferrer' }, text));
function renderResults() {
  const tried = Game.reagents.filter((r) => results[r]);
  $('results').replaceChildren(...(tried.length ? tried.map((r) => el('tr', {}, el('th', { scope: 'row' }, reagentName(r)), el('td', {}, t('resultsRow', { n: results[r].right, all: results[r].all })))) : [el('tr', {}, el('td', {}, t('resultsNone')))]));
  $('clear').disabled = !tried.length;
  showProgress($('results'), tried.map((r) => [...REAGENTS[r], results[r].right, results[r].all]));
}
function render() { // called at the start, after an answer and after a change of language
  for (const b of $('modes').children) b.ariaCurrent = b.dataset.mode === mode ? 'true' : null;
  $('practice').hidden = mode === 'chart';
  $('chart').hidden = mode !== 'chart';
  $('setup').hidden = mode !== 'case';
  const from = $('start').value;
  $('start').replaceChildren(el('option', { value: '' }, t('anyReagent')), ...Game.starts.map((n) => el('option', { value: n }, reagentName(`A.${n}`))));
  $('start').value = from;
  $('how').replaceChildren(...TEXT[lang].how.map((x) => el('li', {}, x)));
  $('sources').replaceChildren(...Object.keys(LINKS).map((k) => link(k, t('src_' + k))));
  $('studies').replaceChildren(...TEXT[lang].studies.map((x, i) => link(['burks', 'kosecki', 'davis'][i], x)));
  renderResults();
  if (mode === 'case') { $('plate').hidden = false; renderCase(); } else if (mode === 'round') renderRound(); else renderChart();
}
for (const b of $('modes').children) b.onclick = () => { mode = b.dataset.mode; remember('mode', mode); $('status').textContent = ''; render(); };
$('setup').onsubmit = (e) => { e.preventDefault(); openCase($('code').value); };
$('start').onchange = () => openCase(Game.newCode($('start').value));
$('names').checked = recall('names', false);
$('names').onchange = () => { remember('names', $('names').checked); renderKeepingAnswers(); };
function renderKeepingAnswers() { const v = chosen(); render(); document.querySelectorAll('#task input[name=answer]').forEach((i) => { i.checked = v.includes(i.value); }); }
$('find').oninput = renderChart;
current = { ...Game.makeCase(Game.newCode()), answers: [] };
$('code').value = current.code;
start();
$('clear').onclick = () => { results = {}; missed = []; remember('results', results); remember('missed', missed); renderResults(); };
