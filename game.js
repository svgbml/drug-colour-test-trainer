'use strict';
// The rules of the trainer, without anything from the screen, so that test.js can run them.
(() => {
  const { colours, results, specific } = Data;
  const reagents = Array.from({ length: 12 }, (_, i) => `A.${i + 1}`);
  // Substances that published studies add to the table; they turn cobalt thiocyanate blue, without a colour code.
  const extra = { Lidocaine: ['burks'], Diphenhydramine: ['burks'], Fentanyl: ['burks', 'kosecki'] };
  const substances = [...new Set([...Object.keys(results), ...Object.keys(specific), ...Object.keys(extra)])];

  // What the sources say: 'colour' (with colours), 'seen' (reacts, but no colour code), 'none' (no colour) or 'unknown' (not listed).
  function look(substance, reagent) {
    const r = results[substance]?.[reagent];
    if (r) {
      // Duquenois-Levine is read in the chloroform layer; tea gives no colour there.
      const list = reagent === 'A.3' ? r.colours.filter((c) => c.phase === 3) : r.colours;
      return { state: list.length ? 'colour' : 'none', colours: list, all: r.colours, kit: !!r.kit };
    }
    const mark = specific[substance]?.[reagents.indexOf(reagent)];
    if (mark === '-') return { state: 'none', colours: [] };
    if (mark === '+' || (reagent === 'A.1' && extra[substance])) return { state: 'seen', colours: [] };
    return { state: 'unknown', colours: [] };
  }

  // Shortest distance in CIE Lab from one colour to a colour, or to the range between two colours.
  function gap(from, range) {
    const p = colours[from.munsell].lab, a = colours[range[0].munsell].lab, b = colours[range.at(-1).munsell].lab;
    const ab = a.map((v, i) => b[i] - v), len = ab.reduce((s, v) => s + v * v, 0);
    const f = len ? Math.min(1, Math.max(0, ab.reduce((s, v, i) => s + v * (p[i] - a[i]), 0) / len)) : 0;
    return Math.hypot(...p.map((v, i) => v - a[i] - f * ab[i]));
  }
  // Own choice: up to SAME counts as the same colour, from APART as clearly different. In between is left out of the exercises.
  const SAME = 14, APART = 28;
  // Would `other` look like the well of `sample`? 'same', 'apart', 'doubt' or 'unknown'.
  function compare(sample, other, reagent) {
    const s = look(sample, reagent), o = look(other, reagent);
    if (sample === other) return 'same';
    if (s.state === 'unknown' || o.state === 'unknown') return 'unknown';
    if (s.state === 'none' || o.state === 'none') return s.state === o.state ? 'same' : 'apart';
    if (s.state === 'seen' || o.state === 'seen') return extra[s.state === 'seen' ? sample : other] && reagent === 'A.1' ? 'same' : 'unknown';
    const d = s.colours.map((c) => gap(c, o.colours));
    if (Math.max(...d) <= SAME) return 'same';
    return Math.min(...d) >= APART ? 'apart' : 'doubt';
  }
  const fits = (verdict) => verdict !== 'apart'; // unknown and doubtful substances stay possible

  function random(seed) { // mulberry32
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let x = Math.imul(a ^ (a >>> 15), 1 | a);
      x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }
  const shuffle = (list, rnd) => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };

  // ---------- a case ----------
  // First reagents with enough look-alikes for a case.
  const starts = [1, 4, 5, 6, 9, 10];
  function build(first, sample, rnd) {
    if (look(sample, first).state !== 'colour') return null;
    const others = shuffle(substances.filter((s) => s !== sample), rnd), verdict = (s) => compare(sample, s, first);
    const same = others.filter((s) => verdict(s) === 'same'), apart = others.filter((s) => verdict(s) === 'apart');
    if (!same.length) return null;
    const added = same.filter((s) => extra[s]).slice(0, 1); // at most one that only the literature mentions
    const alike = [sample, ...added, ...same.filter((s) => !extra[s])].slice(0, 3 + Math.floor(rnd() * 3));
    const options = shuffle([...alike, ...apart.slice(0, 8 - alike.length)], rnd);
    if (options.length < 8) return null;
    // Follow-up: the best reagent separates the most pairs of candidates, which you can work out before you know the result.
    const pairs = alike.flatMap((a, i) => alike.slice(i + 1).map((b) => [a, b]));
    const follow = reagents.filter((r) => r !== first && r !== 'A.3').map((r) => ({ reagent: r, split: pairs.filter(([a, b]) => compare(a, b, r) === 'apart').length }));
    const top = Math.max(...follow.map((f) => f.split)), best = follow.filter((f) => f.split === top);
    if (!top || best.length !== 1) return null;
    const verdicts = alike.map((s) => compare(sample, s, best[0].reagent));
    if (!['colour', 'none'].includes(look(sample, best[0].reagent).state) || verdicts.includes('doubt') || !verdicts.includes('apart')) return null;
    const second = best[0].reagent;
    const choices = [second, ...shuffle(follow.filter((f) => f.reagent !== second), rnd).slice(0, 3).map((f) => f.reagent)].sort((a, b) => a.slice(2) - b.slice(2));
    const left = alike.filter((s) => fits(compare(sample, s, second))), gone = alike.filter((s) => !left.includes(s));
    const named = left[Math.floor(rnd() * left.length)], other = left.filter((s) => s !== named);
    const wrong = shuffle(['is', 'proof', 'pure', 'gone', ...(other.length ? ['not'] : [])], rnd).slice(0, 3);
    return { first, sample, options, alike, choices, follow, pairs: pairs.length, second, left, gone, named, not: other[0], out: gone[0], statements: shuffle(['fits', ...wrong], rnd) };
  }
  // A code such as 5-4821 always gives the same case: first reagent A.5, case 4821.
  function makeCase(code) {
    const m = /^\s*(\d{1,2})\s*-\s*(\d{1,4})\s*$/.exec(code);
    if (!m || !starts.includes(Number(m[1]))) return null;
    const first = `A.${Number(m[1])}`, rnd = random(Number(m[1]) * 100003 + Number(m[2]) * 7919);
    for (let i = 0; i < 500; i++) {
      const c = build(first, substances[Math.floor(rnd() * substances.length)], rnd);
      if (c) return { ...c, code: `${Number(m[1])}-${m[2].padStart(4, '0')}` };
    }
    return null;
  }
  const often = [1, 1, 1, 4, 4, 4, 5, 5, 5, 6, 9, 10]; // reagents with more different cases come up more often
  const newCode = (start) => `${start || often[Math.floor(Math.random() * often.length)]}-${String(Math.floor(Math.random() * 10000)).padStart(4, '0')}`;
  const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

  // ---------- the colour round ----------
  // Two kinds: pick the well that belongs to a substance, or pick the substance that gives the same colour.
  function makeQuestion(rnd, missed = []) {
    for (let i = 0; i < 500; i++) {
      const again = missed.length && rnd() < 0.4 ? missed[Math.floor(rnd() * missed.length)].split('|') : null;
      const reagent = again?.[0] ?? reagents[Math.floor(rnd() * 12)];
      const listed = substances.filter((s) => look(s, reagent).state === 'colour');
      const subject = again?.[1] ?? listed[Math.floor(rnd() * listed.length)];
      if (!listed.includes(subject)) continue;
      const others = shuffle(substances.filter((s) => s !== subject), rnd);
      if (rnd() < 0.55) {
        const options = [subject]; // substances that stand for their wells, all clearly different from each other
        for (const s of others) if (options.length < 4 && options.every((o) => compare(o, s, reagent) === 'apart')) options.push(s);
        if (options.length >= 2) return { kind: 'well', reagent, subject, options: shuffle(options, rnd), answer: subject };
      } else {
        const same = others.find((s) => compare(subject, s, reagent) === 'same'), apart = others.filter((s) => compare(subject, s, reagent) === 'apart').slice(0, 3);
        if (same && apart.length === 3) return { kind: 'twin', reagent, subject, options: shuffle([same, ...apart], rnd), answer: same };
      }
    }
    throw new Error('no question');
  }
  const pages = { 'A.1': 3, 'A.2': 3, 'A.3': 3, 'A.4': 3, 'A.5': 4, 'A.6': 5, 'A.7': 5, 'A.8': 5, 'A.9': 5, 'A.10': 5, 'A.11': 6, 'A.12': 6 }; // page of table 1 where the reagent starts
  globalThis.Game = { reagents, substances, extra, look, compare, fits, random, shuffle, starts, makeCase, newCode, sameSet, makeQuestion, pages, SAME, APART };
})();
