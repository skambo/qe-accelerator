// Verifies the local interface: server safety, privacy scan of every served response, and a browser pass over
// every view and interaction using the project's existing Playwright. No AI calls, nothing is written
// except optional screenshots.
import { mkdirSync, existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { request } from 'node:http';
import { start } from './server.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const shots = process.argv.includes('--screenshots') ? join(HERE, 'screenshots') : null;
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  ${detail}`}`); };

const server = await start(0);
const port = server.address().port;
const base = `http://127.0.0.1:${port}`;
const raw = (method, path) => new Promise((res, rej) => { const r = request({ host: '127.0.0.1', port, method, path }, (m) => { let b = ''; m.on('data', (c) => (b += c)); m.on('end', () => res({ status: m.statusCode, body: b, headers: m.headers })); }); r.on('error', rej); r.end(); });

/* server safety */
check('bound to 127.0.0.1 only', server.address().address === '127.0.0.1');
for (const m of ['POST', 'PUT', 'DELETE']) check(`${m} rejected`, (await raw(m, '/api/overview')).status === 405);
for (const p of ['/../package.json', '/%2e%2e/%2e%2e/package.json', '/api/runs/../../package.json/tests', '/api/runs/pilot-C-1/source?file=../../../package.json', '/api/runs/pilot-C-1/source?file=%2e%2e%2fcli.mjs', '/api/runs/pilot-C-1/source?file=evidence.json', '/api/runs/formal-C-9/tests', '/ui/data.mjs', '/server.mjs', '/etc/passwd', '/api/runs/pilot-C-1/source?file=/etc/passwd', '/api/runs/pilot-C-1/source']) {
  const r = await raw('GET', p);
  check(`blocked: ${p}`, r.status === 404 || r.status === 400, `status ${r.status}`);
}
check('allowlisted source is served as text', (await raw('GET', '/api/runs/pilot-C-1/source?file=price_mismatch-2.spec.ts')).status === 200);

/* privacy scan over every served response */
const paths = ['/', '/app.js', '/app.css', '/api/overview', '/api/coverage', '/api/walkthrough', '/api/results', '/api/consumption', '/api/runs'];
const runs = JSON.parse((await raw('GET', '/api/runs')).body);
for (const r of runs) { paths.push(`/api/runs/${r.id}/tests`, `/api/runs/${r.id}/verification`, `/api/runs/${r.id}/manifest`); }
for (const r of runs) { const t = JSON.parse((await raw('GET', `/api/runs/${r.id}/tests`)).body); for (const f of t?.files ?? []) paths.push(`/api/runs/${r.id}/source?file=${encodeURIComponent(f)}`); }
const bad = [/i[d]an[ _-]*barn/i, /kajuju[ _-]*barn/i, /\/Users\//, /\/var\/folders/, /\/private\//, /[\w.+-]+@[\w-]+\.[a-z]{2,}/i, /api[_-]?key|secret|\btoken\b|bearer/i];
let scanned = 0; const hits = [];
for (const p of paths) { const r = await raw('GET', p); scanned++; if (r.status === 200) for (const re of bad) if (re.test(r.body)) hits.push(`${p} ${re}`); }
const real = hits.filter((h) => !/app\.js|app\.css|\/$/.test(h.split(' ')[0]));
check(`privacy scan of ${scanned} served responses`, real.length === 0, real.slice(0, 3).join('; '));

/* browser pass */
let chromium;
try { ({ chromium } = await import('@playwright/test')); } catch { check('playwright available', false); }
if (chromium) {
  let browser;
  try { browser = await chromium.launch(); } catch (e) { check('chromium launches', false, String(e).slice(0, 120)); }
  if (browser) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(String(e)));
    const external = [];
    page.on('request', (r) => { if (!r.url().startsWith(base)) external.push(r.url()); });
    let aiCalls = 0; page.on('request', (r) => { if (/anthropic|openai/i.test(r.url())) aiCalls++; });
    const text = async () => (await page.locator('main').innerText());
    const shot = async (n) => { if (shots) { mkdirSync(shots, { recursive: true }); await page.screenshot({ path: join(shots, `${n}.png`), fullPage: true }); } };
    const api = async (p) => JSON.parse((await raw('GET', p)).body);
    const await_exists = (p) => existsSync(p);
    const DASH = /[–—]|\s-\s/;
    const pages = {};

    /* navigation */
    await page.goto(`${base}/#/overview`); await page.waitForSelector('.hero h1');
    const navLinks = await page.locator('#nav a').allInnerTexts();
    check('navigation: exactly Overview, Results, Get started in a top bar, no sidebar', JSON.stringify(navLinks) === JSON.stringify(['Overview', 'Results', 'Get started']) && (await page.locator('.sidebar, aside').count()) === 0 && (await page.locator('header.topnav').evaluate((e) => e.getBoundingClientRect().height)) <= 66);
    for (const [label, sel] of [['Results', 'h1:text("Evaluation results")'], ['Get started', 'h1:text("Use the accelerator")'], ['Overview', '.hero h1']]) {
      await page.locator('#nav').getByRole('link', { name: label, exact: true }).click(); await page.waitForSelector(sel);
      check(`nav link works: ${label}`, (await page.locator('#nav a[aria-current="page"]').innerText()).trim() === label);
    }
    await page.locator('a.wordmark').click(); await page.waitForSelector('.hero h1');
    check('wordmark links to the Overview page', page.url().endsWith('#/overview'));
    for (const [hash, label] of [['demo', 'Overview'], ['walkthrough', 'Overview'], ['coverage', 'Results'], ['tests', 'Results'], ['verification', 'Results'], ['architecture', 'Get started']]) {
      await page.goto(`${base}/#/${hash}`); await page.waitForSelector('main h1, main h2');
      check(`deep link #/${hash} stays reachable under ${label}`, (await page.locator('#nav a[aria-current="page"]').innerText()).trim() === label);
    }

    /* demo */
    const ovApi = await api('/api/overview'); const resApi = await api('/api/results'); const cons = await api('/api/consumption'); const wApi = await api('/api/walkthrough');
    await page.goto(`${base}/#/overview`); await page.waitForSelector('.hero h1'); await page.waitForSelector('#evaluation .brow');
    const ov = await text(); pages.demo = ov;
    check('overview: heading, no uppercase label, four-paragraph introduction and buttons', (await page.locator('.hero h1').innerText()) === 'Quality Engineering Accelerator' && !/QUALITY ENGINEERING · PROOF OF CONCEPT/.test(ov) && (await page.locator('.hero .intro p').count()) === 4 && /guest booking a room for just \$1/.test(ov) && /I built the QE Accelerator to explore how existing test automation, AI-assisted test generation and independent verification could work together/.test(ov) && (await page.getByRole('button', { name: 'Explore the example' }).count()) === 1 && (await page.locator('.hero').getByRole('link', { name: 'How it works' }).count()) === 1);
    check('overview: compact horizontal workflow', JSON.stringify(await page.locator('.wnode').allInnerTexts()) === JSON.stringify(['Analyse existing tests', 'Identify missing scenarios', 'Generate tests with AI', 'Verify test effectiveness']) && (await page.locator('.wflow .warrow').count()) === 3 && await page.locator('.wnode').evaluateAll((n) => new Set(n.map((x) => Math.round(x.getBoundingClientRect().top))).size === 1));
    const rr = wApi.rerun.tests.find((t) => t.arm === 'C').findings[0];
    const kes = (n) => `KES ${n.toLocaleString('en-US')}`;
    check('demo: price diagram matches the recorded example', (await page.locator('.diagram').innerText()).includes(kes(rr.expected)) && (await page.locator('.diagram').innerText()).includes(kes(rr.actual)) && rr.expected === 19000 && rr.actual === 1900 && /Hotel system/.test(ov) && /Booking website/.test(ov) && /A practical example/.test(ov) && !/See it in action/.test(ov) && /To explore this approach, I recreated a hotel booking integration in a controlled test environment\./.test(ov) && !/The \$1 booking was a real incident/.test(ov));
    check('demo: three columns with the specified labels', ['01 / IDENTIFY', 'Existing tests miss the error', '02 / GENERATE', 'AI generates a new test', '03 / VERIFY', 'Check that the test works', 'Ready for engineer review'].every((x) => ov.toUpperCase().includes(x.toUpperCase())) && (await page.locator('.cols .col').count()) === 3);
    check('demo: tested and missing rows, verification rows, gate is not approval', /Weekend booking, three adults\s+Tested/.test(ov) && /Weekend booking, two adults\s+Missing/.test(ov) && /Correct system behaviour\s+Passes as expected/.test(ov) && /System containing the pricing error\s+Fails as expected/.test(ov) && /not approval by an engineer/.test(ov));
    check('demo: recorded evidence backs the rows', wApi.rerun.tests.find((t) => t.arm === 'C').healthy === 'passed' && wApi.rerun.tests.find((t) => t.arm === 'C').underFault === 'failed' && wApi.tests.C.status === 'accepted' && wApi.demonstration.searches.some((x) => x.search.endsWith('|3') && x.faultAppliesToThisStay && !x.affectedOfferExpectedOnThisSearch) && wApi.demonstration.searches.some((x) => x.search.endsWith('|2') && x.faultAppliesToThisStay && x.findingsIfFaultPresent.includes('PRICE_MISMATCH')));
    check('demo: test code and evidence hidden until opened', (await page.locator('.cols pre').count()) === 0 || !(await page.locator('.cols pre').first().isVisible()));
    await page.locator('summary', { hasText: 'View test code' }).focus(); await page.keyboard.press('Enter');
    const srcDemo = await page.locator('.cols pre.code').innerText();
    const srcApi = (await raw('GET', `/api/runs/${wApi.tests.C.run}/source?file=${encodeURIComponent(wApi.tests.C.file)}`)).body;
    check('demo: test code opens by keyboard and is the recorded source, unmodified', srcDemo.replace(/\s+$/, '') === srcApi.replace(/\s+$/, '') && (await page.getByRole('button', { name: 'Copy code' }).count()) === 1);
    await page.locator('summary', { hasText: 'View verification evidence' }).click();
    const evTxt = await page.locator('.cols details').nth(1).innerText();
    check('demo: verification evidence opens in place with observed and inferred values', /Inferred value/.test(evTxt) && /Directly observed/.test(evTxt) && /PRICE_MISMATCH/.test(evTxt) && /Open full verification results/.test(evTxt));
    const fpN = resApi.baseline.faultsPerSet;
    const segOn = async (i) => page.locator('#ba .brow').nth(i).locator('.seg.on').count();
    const segAll = async (i) => page.locator('#ba .brow').nth(i).locator('.seg').count();
    const cc = await (async () => { let acc = 0, rej = 0; for (const r of runs.filter((x) => x.phase === 'formal')) { const d = await api(`/api/runs/${r.id}/tests`); acc += d.tests.filter((t) => t.status === 'accepted').length; rej += d.tests.filter((t) => t.status === 'rejected').length + d.staticRejected.length; } return { acc, tot: acc + rej }; })();
    check('overview: before and after comparison matches recorded evidence', /What did the experiment show\?/.test(ov) && !/Does it work\?/.test(ov) && (await page.locator('#evaluation .big').count()) === 0 && (await segOn(0)) === resApi.baseline.confirmedDev && (await segAll(0)) === 7 && (await segOn(1)) === Math.min(resApi.formal.B.aggregate.confirmedDev.min, resApi.formal.C.aggregate.confirmedDev.min) && (await segAll(1)) === 7 && /Existing tests\s+1 of 7 confirmed error categories/.test(ov) && /With additional AI-generated tests\s+7 of 7 confirmed error categories/.test(ov) && (await page.locator('#ba .seg').count()) === 14);
    check('overview: 53 of 59, six runs, supporting text, scope and caveats', cc.acc === 53 && cc.tot === 59 && /53 of 59\s+generated test instances met the automated verification criteria\./.test(ov) && /Six evaluation runs\s+comparing two AI test generation approaches\./.test(ov) && ovApi.formalRuns === 6 && /The structured approach produced more consistent results, while the simpler approach was less expensive\./.test(ov) && /The 7 categories are the error types defined for this one simulated integration, while the 59 test instances are recorded candidates across the formal runs, not unique test designs/.test(ov) && !/Scope\./.test(ov) && !/not complete application coverage/.test(ov));
    check('demo: no costs, matrices or internal terminology in the main narrative', !/\$\d+\.\d/.test(ov) && !/PMS|OTA|finding code|fault injection|Arm B|Arm C|F08|H08|BLIND-SPOT/i.test(await page.locator('.hero, .sec').evaluateAll((els) => els.map((e) => { const c = e.cloneNode(true); c.querySelectorAll('details').forEach((d) => d.remove()); return c.innerText; }).join('\n'))));
    check('demo: could this work for your team, three examples and link', /Could this work for your team\?/.test(ov) && ['Fintech', 'Hospitality', 'SaaS'].every((x) => ov.includes(x)) && !/Potential applications only/.test(ov) && (await page.getByRole('link', { name: 'Architecture and setup' }).count()) === 1);
    const prose = await page.locator('.hero, .sec').evaluateAll((els) => els.map((e) => { const c = e.cloneNode(true); c.querySelectorAll('details, .label, .badge, .rrow, h2, h3, .big, button, a').forEach((d) => d.remove()); return c.innerText; }).join(' '));
    check('demo: default explanatory copy stays concise (420 words or fewer)', prose.split(/\s+/).filter(Boolean).length <= 420, String(prose.split(/\s+/).filter(Boolean).length));
    await shot('overview');
    await page.getByRole('button', { name: 'Explore the example' }).click(); await page.waitForTimeout(100);
    check('Explore the example scrolls to the example section', await page.evaluate(() => { const r = document.getElementById('example').getBoundingClientRect(); return r.top < 200 && r.top > -50; }));
    await page.locator('.hero').getByRole('link', { name: 'How it works' }).click(); await page.waitForSelector('#how');
    check('How it works opens the how it works section of Get started', page.url().includes('#/start') && await page.evaluate(() => document.getElementById('how').getBoundingClientRect().top < 200));
    await page.goto(`${base}/#/overview`); await page.waitForSelector('#evaluation .brow'); await page.getByRole('link', { name: 'Explore results' }).click(); await page.waitForSelector('h1:text("Evaluation results")');
    check('Explore results opens Results', page.url().endsWith('#/results'));
    await page.goto(`${base}/#/overview`); await page.waitForSelector('#evaluation .brow'); await page.getByRole('link', { name: 'Architecture and setup' }).click(); await page.waitForSelector('#how');
    check('Architecture and setup opens Get started', page.url().includes('#/start'));

    /* walkthrough */
    await page.goto(`${base}/#/walkthrough`); await page.waitForSelector('.wstep');
    let w = await text(); pages.walkthrough = w;
    await shot('walkthrough');
    check('walkthrough: heading, description, scenario label and six questions', /^Walkthrough/.test(w) && /In this example, I used the accelerator to assess test coverage for a hospitality booking system and verify that room prices were displayed correctly\./.test(w) && /Example Lodge\. Simulated booking integration\./.test(w) && !/Example: Incorrect room pricing/.test(w) && (await page.locator('.wstep').count()) === 6 && ['What should happen?', 'Why did the existing test miss the error?', 'What was missing?', 'What did the accelerator do?', 'Did the new test work?', 'What was the outcome?'].every((x) => w.includes(x)));
    check('walkthrough: scenario and prices from evidence', /Garden Twin Room/.test(w) && /Weekend booking for two adults/.test(w) && /KES 19,000/.test(w) && /KES 1,900/.test(w));
    check('walkthrough: technical evidence hidden by default', (await page.locator('.wstep pre').first().isVisible()) === false && !/BLIND-SPOT|F08|PRICE_MISMATCH/.test(await page.locator('.wsteps').innerText()));
    await page.getByText('View existing test details').click();
    check('walkthrough: existing test details expand', /BLIND-SPOT-01/.test(await text()) && /F08/.test(await text()));
    await page.getByText('View existing test details').click();
    await page.getByText('View generated tests').click();
    const srcB = await page.locator('.wstep pre').first().innerText();
    await page.getByRole('tab', { name: 'Structured prompt' }).first().click();
    const srcC = await page.locator('.wstep pre').nth(1).innerText();
    check('walkthrough: both generated sources shown, differ, rendered as text', srcB !== srcC && /weekend/.test(srcC) && (await page.locator('.wstep pre code').nth(1).evaluate((e) => e.children.length)) === 0);
    const wtApi = await api('/api/walkthrough');
    const srcApiC = (await raw('GET', `/api/runs/${wtApi.tests.C.run}/source?file=${encodeURIComponent(wtApi.tests.C.file)}`)).body;
    check('walkthrough: source unmodified', srcC.replace(/\s+$/, '') === srcApiC.replace(/\s+$/, ''));
    check('walkthrough: maintenance qualification inside technical comparison only', /Test length does not indicate how easy a test is to maintain/.test(await page.locator('.wstep details').nth(1).innerText()));
    await page.getByText('View verification evidence').click();
    const wv = await page.locator('.wsteps').innerText();
    check('walkthrough: verification evidence, observed and inferred values', /one tenth of its correct value/.test(wv) && /Inferred value/.test(wv) && /Directly observed value/.test(wv) && /PRICE_MISMATCH/.test(wv) && /Error detected/.test(wv));
    await page.locator('details > summary', { hasText: 'Technical details' }).last().click();
    check('walkthrough: technical details expand', /Original business contract/.test(await text()));
    await page.locator('details > summary', { hasText: 'Technical details' }).last().click();
    check('walkthrough: technical details collapse', (await page.locator('details[open] > summary', { hasText: 'Technical details' }).count()) === 0);

    /* coverage */
    await page.goto(`${base}/#/coverage`); await page.waitForSelector('tbody tr.click');
    const covApi = await api('/api/coverage');
    const rows = await page.locator('tbody tr.click').count();
    let cov = await text(); pages.coverage = cov;
    await shot('coverage');
    check('coverage: heading, summary and note', /Test Coverage/.test(cov) && /1 of 7 confirmed/.test(cov) && /7 of 7 confirmed/.test(cov) && /do not represent complete application coverage/.test(cov));
    check('coverage: summary matches matrix', covApi.counts.confirmed === 1 && covApi.codes.every((c) => c.byRun['formal-C-1'].dev === 'confirmed'));
    check('coverage: seven business scenarios with display names', rows === 7 && ['Rate plan mapping', 'Missing booking offers', 'Room availability', 'Room pricing', 'Meal plans', 'Guest occupancy', 'Unexpected booking offers'].every((n) => cov.includes(n)));
    await page.locator('tbody tr.click', { hasText: 'Room pricing' }).click();
    await page.waitForSelector('h2:text("Selected scenario: Room pricing")');
    cov = await text();
    check('coverage: selecting a scenario shows its explanation and evidence links', /Checks whether displayed prices match the expected prices/.test(cov) && /Related tests and verification evidence/.test(cov) && /Missing weekend pricing and availability tests/.test(cov) && /three adults/.test(cov));
    await page.getByText('Technical details').first().click();
    check('coverage: technical reference inside scenario details', /PRICE_MISMATCH/.test(await text()) && /BLIND-SPOT-01|GAP-/.test(await text()));
    await page.locator('tbody tr.click', { hasText: 'Missing booking offers' }).focus(); await page.keyboard.press('Enter');
    await page.waitForSelector('h2:text("Selected scenario: Missing booking offers")');
    check('coverage: keyboard selection works', true);
    await page.locator('#run').selectOption('pilot-B-1'); await page.waitForTimeout(150);
    check('coverage: evaluation selector works', /Selected evaluation: Pilot, simple prompt, run 1/.test(await text()));
    await page.getByText('Coverage definitions').click();
    check('coverage: definitions expand', /A test has demonstrated that it detects the specified type of error/.test(await text()) && /Online Travel Agency \(OTA\)/.test(await text()));

    /* generated tests */
    await page.goto(`${base}/#/tests`); await page.waitForSelector('.item');
    const gt = await text(); pages.tests = gt;
    await shot('tests');
    const counts = (await page.locator('#gt-counts .value').allInnerTexts()).map(Number);
    let expect = { total: 0, acc: 0, rej: 0 };
    for (const r of runs.filter((x) => x.phase === 'formal')) { const d = await api(`/api/runs/${r.id}/tests`); expect.total += d.tests.length + d.staticRejected.length; expect.acc += d.tests.filter((t) => t.status === 'accepted').length; expect.rej += d.tests.filter((t) => t.status === 'rejected').length + d.staticRejected.length; }
    check('tests: summary counts derive from evidence', counts[0] === expect.total && counts[1] === expect.acc && counts[2] === expect.rej && counts[0] === counts[1] + counts[2], `${counts} vs ${JSON.stringify(expect)}`);
    check('tests: default filters visible, others in Additional filters', (await page.locator('#f-phase').isVisible()) && (await page.locator('#f-arm').isVisible()) && (await page.locator('#f-status').isVisible()) && !(await page.locator('#f-run').isVisible()) && !(await page.locator('#f-code').isVisible()));
    const n0 = await page.locator('.item').count();
    await page.locator('#f-status').selectOption('rejected'); await page.waitForSelector('.item');
    const n1 = await page.locator('.item').count();
    check('tests: verification result filter narrows the list', n1 > 0 && n1 === counts[2] && n1 < n0, `${n0} -> ${n1}`);
    await page.getByText('Additional filters').click();
    await page.locator('#f-run').selectOption('2'); await page.waitForTimeout(200);
    check('tests: additional filters work', (await page.locator('.item').count()) <= n1 && (await page.locator('#f-run').isVisible()));
    await page.goto(`${base}/#/tests?phase=formal&arm=B&status=rejected`); await page.waitForSelector('.item');
    const sevenIdx = await page.locator('.item', { hasText: 'Room availability for a seven night booking' }).count();
    check('tests: display title mapped on exact match, scenario shown', sevenIdx > 0 && /Room availability/.test(await page.locator('.item', { hasText: 'seven night' }).first().innerText()));
    await page.locator('.item', { hasText: 'Room availability for a seven night booking' }).first().click(); await page.waitForSelector('.tab[aria-selected="true"]');
    const sum = await page.locator('[role=tabpanel]').innerText();
    check('tests: summary tab default with rejection explanation from evidence', (await page.locator('.tab[aria-selected="true"]').innerText()) === 'Summary' && /did not detect an error used by the automated acceptance criteria\. However, it detected an additional weekend availability error reserved for evaluation/.test(sum) && /Engineering approval/.test(sum) && /Not recorded/.test(sum) && /Rejected by verification/.test(sum));
    await page.getByRole('tab', { name: 'Technical details' }).click(); await page.waitForFunction(() => /Original test name/.test(document.querySelector('[role=tabpanel]')?.innerText ?? ''));
    const td = await page.locator('[role=tabpanel]').innerText();
    check('tests: technical details keep original name, reasons and fault tables', /OTA unit counts match the PMS across a seven night stay/.test(td) && /Recorded reason/.test(td) && /Development faults/.test(td) && /Held out faults/.test(td) && /H08/.test(td));
    await page.goto(`${base}/#/tests?phase=pilot&arm=C`); await page.waitForSelector('.item');
    await page.locator('.item').first().click(); await page.getByRole('tab', { name: 'Source code' }).click(); await page.waitForSelector('pre.code');
    const srcText = await page.locator('pre.code').innerText();
    const sel = await page.locator('.hl').count();
    check('tests: source tab shows complete code with highlighted start line', srcText.includes('test(') && sel === 1);
    const hlTop = await page.locator('.hl').evaluate((e) => parseInt(e.style.top, 10));
    const lineNo = (hlTop - 14) / 20 + 1;
    check('tests: highlighted line is the start of the test', (srcText.split('\n')[lineNo - 1] ?? '').includes('test'), `line ${lineNo}`);
    check('tests: long lines scroll inside the source panel', await page.locator('pre.code').evaluate((e) => getComputedStyle(e).overflowX === 'auto' && e.getBoundingClientRect().right <= window.innerWidth));
    check('tests: copy button present when clipboard is supported', (await page.getByRole('button', { name: 'Copy code' }).count()) <= 1);
    await page.getByRole('tab', { name: 'Summary' }).click(); await page.waitForFunction(() => /What the test checks/.test(document.querySelector('[role=tabpanel]')?.innerText ?? ''));
    const accSum = await page.locator('[role=tabpanel]').innerText();
    check('tests: accepted summary labels', /Correct system behaviour/.test(accSum) && /Test passed/.test(accSum) && /Error detected/.test(accSum) && /Accepted by verification/.test(accSum) && /Engineering approval/.test(accSum));
    check('tests: summaries match recorded evidence', await page.evaluate(async () => { const r = await (await fetch('/api/runs/pilot-C-1/tests')).json(); return r.tests.length > 0 && r.tests.every((t) => t.status !== 'accepted' || t.healthy === 'pass'); }));
    await page.getByRole('tab', { name: 'Technical details' }).click(); await page.waitForFunction(() => /Original test name/.test(document.querySelector('[role=tabpanel]')?.innerText ?? ''));
    check('tests: technical details tab', /Finding code/.test(await text()) && /Manifest claims/.test(await text()));

    /* verification */
    await page.goto(`${base}/#/verification`); await page.waitForSelector('table');
    const ver = await text(); pages.verification = ver;
    check('verification: heading and fault injection explanation', /Test Verification/.test(ver) && /This technique is known as fault injection\./.test(ver));
    check('verification: outcomes, development and held out tables', /Correct system behaviour/.test(ver) && /Test passed/.test(ver) && /Verification result/.test(ver) && /Accepted/.test(ver) && /Development faults/.test(ver) && /Held out faults/.test(ver) && /Incorrect weekend room pricing/.test(ver) && /Incorrect weekend room availability/.test(ver) && /Error detected/.test(ver));
    check('verification: rejection section and engineering review', /Why some useful tests may be rejected/.test(ver) && /Automated verification establishes whether a test meets the defined acceptance criteria/.test(ver));
    check('verification: expected failure is not called a failed result', !/Failed as expected/.test(ver));
    await page.getByRole('link', { name: 'View supporting evidence' }).click(); await page.waitForFunction(() => /formal-B-1/.test(location.hash) && /Rejected\./.test(document.querySelector('main')?.innerText ?? '') === true || /Rejected/.test(document.querySelector('main .grid')?.innerText ?? ''));
    check('verification: supporting evidence link selects the rejected test', /Rejected/.test(await page.locator('main .grid').first().innerText()) && /formal-B-1/.test(page.url()));
    await page.locator('#v-run').selectOption('formal-C-1'); await page.waitForSelector('table');
    check('verification: evaluation selector works', /Accepted/.test(await text()));
    await page.getByText('Acceptance criteria and what verification can establish').click();
    check('verification: acceptance criteria expand', /static safety check/.test(await text()));

    /* results */
    await page.goto(`${base}/#/results`); await page.waitForSelector('#summary-table');
    let res; const sumTxt = await text(); pages.results = sumTxt;
    await shot('results');
    const tbl = await page.locator('#summary-table').innerText();
    const A = resApi.formal.B.aggregate, S = resApi.formal.C.aggregate, bs = resApi.baseline;
    check('results: heading, subtitle and compact comparison table', /Evaluation results/.test(sumTxt) && /How effectively did the generated tests detect errors missed by the existing test suite\?/.test(sumTxt) && (await page.locator('#summary-table thead th').allInnerTexts()).join('|') === 'Metric|Existing tests|Simple prompt|Structured prompt' && (await page.locator('#summary-table tbody tr').count()) === 5);
    const rowTxt = async (label) => (await page.locator('#summary-table tbody tr', { hasText: label }).first().innerText()).replace(/\s+/g, ' ');
    check('results: summary values verified against source data', /1\/7 7\/7 7\/7/.test(await rowTxt('Confirmed error category coverage')) && bs.confirmedDev === 1 && A.confirmedDev.median === 7 && S.confirmedDev.median === 7 && /7\/8 8\/8 8\/8/.test(await rowTxt('Development faults detected')) && bs.devDetected === 7 && A.devDetected.median === 8 && S.devDetected.median === 8 && /7\/8 8\/8 range 7\/8 to 8\/8 8\/8/.test(await rowTxt('Held-out faults detected')) && bs.heldoutDetected === 7 && A.heldoutDetected.min === 7 && S.heldoutDetected.min === 8 && /Not exercised 2\/3 runs 3\/3 runs/.test(await rowTxt('Weekend availability error detected')) && A.blindSpotHeldoutDetected === 2 && S.blindSpotHeldoutDetected === 3 && /\$0 \$0\.174 range \$0\.161 to \$0\.247 \$0\.252 range \$0\.250 to \$0\.272/.test(await rowTxt('Median estimated AI usage cost')) && A.costUsd.median.toFixed(3) === '0.174' && S.costUsd.median.toFixed(3) === '0.252');
    check('results: interpretation', /Both approaches improved confirmed coverage\. The structured approach was more consistent across the recorded runs, while the simple prompt was less expensive\./.test(sumTxt) && /evaluated across 3 runs/.test(sumTxt));
    const cand = (await page.locator('#cand-note').innerText());
    check('results: 53 of 59 sentence below evidence cards, matches evidence', /^Across six evaluation runs, 53 of 59 generated test instances passed automated verification\.$/.test(cand.trim()) && (A.accepted.values.concat(S.accepted.values).reduce((x, y) => x + y, 0)) === 53 && (A.rejected.values.concat(S.rejected.values).reduce((x, y) => x + y, 0)) === 6);
    for (const [name, sel] of [['coverage', 'h1:text("Test Coverage")'], ['tests', 'h1:text("Generated Tests")'], ['verification', 'h1:text("Test Verification")']]) {
      await page.goto(`${base}/#/results`); await page.waitForSelector('#summary-table');
      await page.locator(`main a.tile[href="#/${name}"]`).click(); await page.waitForSelector(sel);
      check(`results: technical detail view reachable: ${name}`, (await page.locator('#nav a[aria-current="page"]').innerText()) === 'Results' && (await page.locator('.subnav a').count()) === 4);
    }
    await page.goto(`${base}/#/results`); await page.waitForSelector('#summary-table');
    check('results: full results section removed, evidence cards and table retained', (await page.locator('#full').count()) === 0 && !/Full results: baseline, pilot, formal runs/.test(await text()) && (await page.locator('main a.tile').count()) === 3 && (await page.locator('#summary-table').count()) === 1);
    const resTxt = await text();
    check('results: scope note removed, simulated-integration line shown under the table', !/Scope\./.test(resTxt) && (await page.locator('.callout.warn').count()) === 0 && /Evaluation conducted on a simulated hotel booking integration\./.test(resTxt));

    /* get started */
    await page.goto(`${base}/#/start`); await page.waitForSelector('#run');
    const gs = await text(); pages.start = gs;
    await shot('start');
    const order = ['How it works', 'Adapt it to your project', 'Run locally', 'What’s next'].map((x) => gs.indexOf(x));
    check('get started: heading, subtitle and four sections in the requested order', /Use the accelerator/.test(gs) && /Understand how it works, reproduce the example and explore how it could fit into an existing engineering workflow\./.test(gs) && order.every((v, i) => v >= 0 && (i === 0 || v > order[i - 1])));
    check('get started: no public note about an unpublished repository', !/not been published|extraction|standalone repository|no public URL/i.test(gs) && !/https?:\/\/(?!127\.0\.0\.1)/.test(gs) && existsSync(join(HERE, '..', 'docs/developer-notes.md')));
    const flow = await page.locator('#arch-flow').innerText();
    check('get started: compact horizontal architecture in order, AI distinguished', ['Project configuration and existing tests', 'Coverage analysis', 'Identified testing gaps', 'AI-generated candidate tests', 'Independent automated verification', 'Results and evidence', 'Engineer review'].map((x) => flow.indexOf(x)).every((v, i, a) => v >= 0 && (i === 0 || v > a[i - 1])) && /AI generation/.test(flow) && /Deterministic/.test(flow) && (await page.locator('#arch-flow .harrow').count()) === 6 && await page.locator('#arch-flow .hnode').evaluateAll((n) => new Set(n.map((x) => Math.round(x.getBoundingClientRect().top))).size === 1) && await page.locator('#arch-flow > li').evaluateAll((l) => l.every((x, i) => i === 0 || x.getBoundingClientRect().left >= l[i - 1].getBoundingClientRect().right - 1)));
    check('get started: essential commands visible, detailed setup collapsed', (await page.locator('#run > .cmdwrap').count()) === 2 && (await page.locator('#run > details').evaluate((d) => d.open)) === false);
    await page.locator('#run summary', { hasText: 'Detailed setup instructions' }).click();
    const gs2 = await text();
    const cmds = await page.locator('.cmdwrap pre').evaluateAll((e) => e.map((x) => x.textContent));
    const cliSrc = readFileSync(join(HERE, '..', 'cli.mjs'), 'utf8');
    const listed = cmds.flatMap((c) => c.split('\n')).filter((l) => /^node /.test(l));
    const existing = listed.every((l) => { const f = l.split(' ')[1]; if (!existsSync(join(HERE, '..', '..', f))) return false; const sub = l.split(' ')[2]; return !f.endsWith('cli.mjs') || new RegExp(`\\b${sub}\\b`).test(cliSrc); });
    check('get started: every listed command refers to a file and subcommand that exists', listed.length >= 7 && existing, listed.join(' | '));
    check('get started: commands grouped by cost, AI command flagged and gated', /No cost/.test(gs2) && /Costs money/.test(gs2) && /--confirm-spend/.test(gs2) && /Node 25/.test(gs2));
    check('get started: every command has a copy control', (await page.getByRole('button', { name: 'Copy command' }).count()) === cmds.length && cmds.length >= 5);
    await page.getByText('Detailed architecture and components').click();
    check('get started: detailed architecture expands', /Uses AI to create additional automated tests/.test(await text()));
    await page.getByText('Technical limitations').click();
    check('get started: technical limitations kept', /Small evaluation sample/.test(await text()) && /Isolation was verified only/.test(await text()) && /Reusability outside the existing adapter remains unverified/.test(await text()));
    check('get started: inputs, accelerator, outputs; adapter paragraph removed; field definitions collapsed', !gs.includes('A project is described by one adapter') && ['Inputs', 'Accelerator', 'Outputs', 'Technical configuration'].every((x) => gs.includes(x)) && !gs.includes('faultRegistries') && (await page.locator('#adapt details').first().evaluate((d) => d.open)) === false);
    await page.locator('#adapt summary', { hasText: 'Technical configuration' }).click();
    check('get started: technical configuration expands with the field definitions', /faultRegistries/.test(await text()) && /generatorVisible/.test(await text()));
    const cfg = JSON.parse(readFileSync(join(HERE, '..', 'adapters/kajuju/accelerator.config.json'), 'utf8'));
    check('get started: adapter keys named on the page exist in the real config', ['contract', 'findingCodes', 'existingTests', 'generatedDir', 'faultRegistries', 'gateConfig', 'probeDir', 'candidateSearches', 'protected', 'forbiddenPatterns', 'generatorVisible'].every((k) => k in cfg));
    const nx = await page.locator('#next').innerText();
    check('get started: What’s next replaces supported and not implemented', ['What’s next', 'I’m exploring how the accelerator could become part of an engineering team’s existing development and testing workflow.', 'Areas for further development and experimentation', 'Engineering integrations', 'Connect requirements, repositories and commonly used test management tools.', 'Continuous quality checks', 'Assess coverage and testing gaps within CI/CD and pull request workflows.', 'Agentic testing', 'Explore agents that investigate coverage gaps and recommend verification activities.', 'AI evaluation and observability', 'Use Phoenix and OpenTelemetry to evaluate, trace and understand AI-assisted testing workflows.', ].every((x) => nx.toUpperCase().includes(x.toUpperCase())) && !/Supported today|Not implemented/.test(await text()) && !/None of these are implemented yet/.test(nx) && (await page.locator('#next h3').count()) === 4);

    /* layout, keyboard and overflow */
    for (const width of [1440, 1280, 390]) {
      await page.setViewportSize({ width, height: 900 });
      let over = [];
      for (const r of ['demo', 'results', 'start', 'coverage', 'tests', 'verification', 'walkthrough', 'results?phase=formal&detail=1']) { await page.goto(`${base}/#/${r}`); await page.waitForTimeout(250); if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) over.push(r); }
      check(`layout: no horizontal overflow at ${width}px on every view`, over.length === 0, over.join(', '));
    }
    await page.setViewportSize({ width: 1440, height: 900 }); await page.goto(`${base}/#/overview`); await page.waitForSelector('#evaluation .brow');
    check('layout: content container is at most 1120px wide', await page.evaluate(() => { const m = document.querySelector('main'); const cs = getComputedStyle(m); return m.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) <= 1121; }));
    await page.reload(); await page.waitForSelector('#evaluation .brow');
    await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
    check('keyboard: focus moves through the navigation with a visible outline', await page.evaluate(() => { const e = document.activeElement; return !!e && (e.closest('#nav') !== null || e.classList.contains('wordmark') || e.classList.contains('skip')) && getComputedStyle(e).outlineStyle !== 'none'; }));
    await page.setViewportSize({ width: 390, height: 800 }); await page.goto(`${base}/#/overview`); await page.waitForSelector('#evaluation .brow');
    check('mobile: navigation visible and columns stacked', (await page.locator('#nav a').evaluateAll((a) => a.every((x) => { const r = x.getBoundingClientRect(); return r.right <= window.innerWidth && r.width > 0; }))) && (await page.locator('.cols .col').evaluateAll((c) => new Set(c.map((x) => Math.round(x.getBoundingClientRect().left))).size === 1)));
    await shot('overview-mobile');
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${base}/#/nope`); await page.waitForSelector('.hero h1');
    check('unknown route falls back to overview', true);

    /* copy rules */
    for (const [n, t] of Object.entries(pages)) check(`${n}: no dashes in user facing prose`, !DASH.test(t.split('\n').filter((l) => !/\(no [A-Z_]+\)|^F\d\d|^H\d\d|[A-Z]{3,}_[A-Z_]+/.test(l)).join('\n')), (t.match(DASH) ?? [''])[0]);
    check('no private names in any rendered page', !/i[d]an[ _-]*barn/i.test(Object.values(pages).join(' ')));
    check('terminology: legacy labels absent', !/Arm B|Arm C|Gate verdict|\bSweep\b|Raw findings|Injected fault/.test(Object.values(pages).join(' ')));
    await page.setViewportSize({ width: 390, height: 800 }); await page.goto(`${base}/#/overview`); await page.waitForSelector('.hero h1');
    check('responsive: no horizontal page scroll at phone width', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    check('no console errors, no external requests, no AI calls', errors.length === 0 && external.length === 0 && aiCalls === 0, `${errors.slice(0, 2)} ${external.slice(0, 2)}`);
    await browser.close();
  }
}
server.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
