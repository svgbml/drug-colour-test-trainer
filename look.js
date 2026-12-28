// node look.js    (needs Playwright, which is not part of the tool)
// Plays a case, a colour round and the chart in a real browser and saves pictures in shots/.
// Fails on an error in the program, a refused connection, a wrong score or a page that is wider than the screen.
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js');
const views = [['nl-NL', 'light', 1280, 800], ['en-GB', 'dark', 1280, 800], ['nl-NL', 'dark', 390, 844], ['en-GB', 'light', 390, 844]];
(async () => {
  execFileSync(process.execPath, [`${__dirname}/build.js`]);
  const browser = await chromium.launch(), problems = [];
  await Promise.all(views.map(async ([locale, colorScheme, width, height]) => {
    const id = `${locale.slice(0, 2)}-${colorScheme}-${width}`;
    const context = await browser.newContext({ locale, colorScheme, viewport: { width, height }, deviceScaleFactor: 2 });
    await context.route(/^https?:/, (r) => r.abort()); // no real requests during a test
    const page = await context.newPage();
    const check = (ok, what) => { if (!ok) problems.push(`${id}: ${what}`); };
    page.on('pageerror', (e) => problems.push(`${id}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) problems.push(`${id}: ${m.text()}`); });
    await page.goto(`file://${__dirname}/dist/${TOOL.file}`);
    const shot = async (part) => {
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      check(over <= 0, `${part}: ${over} px too wide`);
      await page.waitForTimeout(600);
      await page.screenshot({ path: `${__dirname}/shots/${id}-${part}.png`, fullPage: true });
    };
    const answer = async (values) => { for (const v of values) await page.locator(`#task input[value="${v}"]`).check(); await page.locator('#task .step:last-child .act').click(); };

    await page.fill('#code', '1-0010');
    await page.press('#code', 'Enter');
    await shot('case-start');
    const c = await page.evaluate(() => { const { alike, second, left, choices } = current; return { alike, second, left, choices }; });
    const good = width > 900; // the wide views answer correctly, the narrow ones make mistakes
    await answer(good ? c.alike : c.alike.slice(1));
    check(await page.evaluate(() => document.activeElement.tagName === 'H2'), 'focus does not follow to the next step');
    await answer([good ? c.second : c.choices.find((x) => x !== c.second)]);
    await page.check('#names');
    await shot('case-third');
    await answer(good ? c.left : c.alike);
    await answer(['fits']);
    check(await page.evaluate(() => current.answers.filter((a) => a.right).length) === (good ? 4 : 1), 'case: wrong score');
    await shot('case-done');
    await page.fill('#code', '2-1');
    await page.press('#code', 'Enter');
    check(await page.locator('#status').innerText() !== '', 'no message for a wrong code');
    await page.uncheck('#names');

    await page.click('[data-mode=round]');
    const kinds = new Set();
    for (let i = 0; i < 10; i++) {
      const q = await page.evaluate(() => ({ kind: round.q.kind, right: round.q.options.indexOf(round.q.answer), answer: round.q.answer, wrong: round.q.options.findIndex((o) => o !== round.q.answer) }));
      if (!kinds.has(q.kind)) await shot(`round-${q.kind}`);
      const miss = i === 4;
      if (q.kind === 'well') await page.locator('#plate button').nth(miss ? q.wrong : q.right).click();
      else { await page.locator('#task input').nth(miss ? q.wrong : q.right).check(); await page.locator('#task .act').click(); }
      if (!kinds.has(q.kind) || miss) await shot(`round-${q.kind}-${miss ? 'miss' : 'done'}`);
      kinds.add(q.kind);
      await page.locator('#task .act').click();
    }
    check(await page.evaluate(() => round.right === 9 && missed.length === 1), 'round: wrong score');
    await shot('round-end');

    await page.click('[data-mode=chart]');
    const cocaine = await page.evaluate(() => t('cell', { subject: name('Cocaine HCl'), reagent: reagentIn('A.1') }));
    await page.locator(`#grid button[aria-label^="${cocaine}"]`).click();
    await shot('chart');
    await page.fill('#find', 'fenta');
    check(await page.locator('#grid tbody tr').count() === 1, 'search in the chart');
    await page.click('#help');
    check(await page.locator('#results tr').count() > 1, 'no results in the help window');
    await page.screenshot({ path: `${__dirname}/shots/${id}-help.png` });
    await context.close();
  }));
  await browser.close();
  console.log(problems.length ? problems.join('\n') : 'No problems. Now look at the pictures in shots/.');
  process.exitCode = problems.length ? 1 : 0;
})();
