// node --test    (only invented data)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js');
for (const f of ['kit-text', 'kit', 'data', 'game', 'text']) require(`./${f}.js`);
const read = (f) => fs.readFileSync(`${__dirname}/${f}`, 'utf8');

const lines = (f) => read(`source/${f}`).split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split('|'));

test('data.js holds every row of the two source tables', () => {
  const rows = lines('nij-table1.txt');
  assert.equal(rows.length, 152);
  for (const [reagent, name, colour, munsell] of rows) {
    const r = Data.results[name.replace('*', '')][reagent];
    assert.ok(r.colours.some((c) => c.name === colour && c.munsell === munsell) && Data.colours[munsell], `${name} ${reagent}`);
    assert.equal(!!r.kit, name.endsWith('*'), name);
  }
  assert.deepEqual(Object.entries(Data.specific), lines('nij-table3.txt'));
});

test('the two source tables agree, apart from one gap in the source itself', () => {
  const differ = [];
  for (const [name, marks] of lines('nij-table3.txt')) [...marks].forEach((m, i) => { if ((m === '+') !== !!Data.results[name]?.[`A.${i + 1}`]) differ.push(`${name} A.${i + 1}`); });
  assert.deepEqual(differ, ['Chlorpromazine HCl A.6']); // a plus in table 3, no colour in table 1
  assert.equal(Game.look('Chlorpromazine HCl', 'A.6').state, 'seen');
});

test('known pairs from the table', () => {
  assert.equal(Game.compare('Cocaine HCl', 'Procaine HCl', 'A.1'), 'same');
  assert.equal(Game.compare('Cocaine HCl', 'Fentanyl', 'A.1'), 'same');
  assert.equal(Game.compare('Cocaine HCl', 'Aspirin', 'A.1'), 'apart');
  assert.equal(Game.compare('Cocaine HCl', 'Procaine HCl', 'A.4'), 'apart');
  assert.equal(Game.compare('Cocaine HCl', 'Fentanyl', 'A.4'), 'unknown');
  assert.equal(Game.compare('MDMA HCl', 'd-Methamphetamine HCl', 'A.12'), 'same');
  assert.equal(Game.compare('THC', 'Tea', 'A.3'), 'apart'); // tea stays in the water layer
  assert.equal(Game.look('MDMA HCl', 'A.5').state, 'unknown'); // the table has no MDMA with Marquis
});

test('cases: complete, consistent and the same for the same code', () => {
  for (const s of Game.starts) for (let i = 0; i < 10000; i += 37) {
    const c = Game.makeCase(`${s}-${i}`), at = `${s}-${i}`;
    assert.ok(c, at);
    assert.equal(c.options.length, 8, at);
    assert.equal(new Set(c.options).size, 8, at);
    for (const o of c.options) assert.equal(Game.compare(c.sample, o, c.first), c.alike.includes(o) ? 'same' : 'apart', at);
    assert.ok(c.alike.length >= 2 && c.left.includes(c.sample) && c.gone.length, at);
    for (const o of c.alike) assert.equal(c.left.includes(o), Game.compare(c.sample, o, c.second) !== 'apart', at);
    const splits = c.choices.map((r) => c.follow.find((f) => f.reagent === r).split);
    assert.equal(c.choices.length, 4, at);
    assert.equal(splits.filter((n) => n === Math.max(...splits)).length, 1, at);
    assert.equal(c.choices[splits.indexOf(Math.max(...splits))], c.second, at);
    assert.ok(c.statements.length === 4 && c.statements.includes('fits') && (!c.statements.includes('not') || c.not), at);
  }
  assert.deepEqual(Game.makeCase('5-4821'), Game.makeCase(' 5 - 4821 '));
  for (const bad of ['', '2-0001', '5', '5-12345', 'x']) assert.equal(Game.makeCase(bad), null, bad);
});

test('colour round: exactly one right answer', () => {
  const rnd = Game.random(1), seen = new Set();
  for (let i = 0; i < 3000; i++) {
    const q = Game.makeQuestion(rnd, ['A.1|Cocaine HCl']);
    seen.add(q.kind + q.reagent);
    assert.equal(new Set(q.options).size, q.options.length);
    assert.deepEqual(q.options.filter((o) => Game.compare(q.subject, o, q.reagent) === 'same'), [q.answer]);
    assert.ok(q.options.every((o) => o === q.answer || Game.compare(q.subject, o, q.reagent) === 'apart'));
  }
  assert.equal([...seen].filter((k) => k.startsWith('well')).length, 12); // every reagent comes up
});

test('every substance, reagent and colour name has a translation', () => {
  assert.deepEqual(Object.keys(NAMES).sort(), [...Game.substances].sort());
  assert.deepEqual(Object.keys(REAGENTS), Game.reagents);
  for (const [, , colour] of lines('nij-table1.txt')) for (const w of colour.toLowerCase().split(' ')) assert.ok(COLOUR_WORDS[w], w);
});

// ---------- the same in every tool: keep these ----------

test('tables: separators, quotes and numbers', () => {
  assert.deepEqual(Kit.parseCsv('\uFEFFa;b\r\n"x;1";"say ""hi"""\r\n\r\n'), [['a', 'b'], ['x;1', 'say "hi"']]);
  assert.deepEqual(Kit.parseCsv('a,b\n1,\n'), [['a', 'b'], ['1', '']]);
  assert.deepEqual(['12,4', '1.234,5', '1,234.5', '1.234.567', '-0.5', '1e-3', 'A1', '', '1,2,3'].map(Kit.number), [12.4, 1234.5, 1234.5, 1234567, -0.5, 0.001, null, null, null]);
  assert.equal(Kit.toCsv([['a;b', 1.5, '=1+1', '-3', null]], 'nl'), `\uFEFF"a;b";1,5;'=1+1;-3;\r\n`);
  assert.ok(Kit.isNewer('1.10.0', '1.9.3') && !Kit.isNewer('1.0.0', '1.0.0') && !Kit.isNewer('0.9.9', '1.0.0'));
});

test('Dutch and English have the same texts, and every text that is used exists', () => {
  const gaps = (s) => [...JSON.stringify(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  for (const T of [TEXT, KIT_TEXT]) {
    assert.deepEqual(Object.keys(T.nl).sort(), Object.keys(T.en).sort());
    for (const k of Object.keys(T.nl)) {
      assert.deepEqual(gaps(T.nl[k]), gaps(T.en[k]), k);
      assert.equal(Array.isArray(T.nl[k]) && T.nl[k].length, Array.isArray(T.en[k]) && T.en[k].length, k);
    }
  }
  const source = read('index.html') + read('app.js') + read('kit.js');
  for (const [, k] of source.matchAll(/(?:data-t="|\bt\(')(\w+)["']/g)) if (!k.endsWith('_')) assert.ok(k in TEXT.nl || k in KIT_TEXT.nl, k);
});

test('every element that the code asks for is on the page', () => {
  const html = read('index.html') + ['files', 'hint'].map((id) => ` id="${id}"`).join(''); // this tool opens no files, so it leaves those two out
  for (const [, id] of (read('app.js') + read('kit.js')).matchAll(/\$\('([\w-]+)'\)/g)) assert.ok(html.includes(`id="${id}"`), id);
});

test('the build is one file that loads nothing from elsewhere', () => {
  execFileSync(process.execPath, [`${__dirname}/build.js`]);
  const html = read(`dist/${TOOL.file}`);
  assert.match(html, /Content-Security-Policy" content="default-src 'none'/);
  assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+href="(?!data:)|@import/);
});
