/* QE Accelerator local interface. Read only. Vanilla JavaScript, no dependencies.
   Every string from the server is inserted as text, never as HTML. */

const ICONS = {
  overview: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="2" width="5" height="5" rx="1"/><rect x="9" y="2" width="5" height="5" rx="1"/><rect x="2" y="9" width="5" height="5" rx="1"/><rect x="9" y="9" width="5" height="5" rx="1"/></svg>',
  coverage: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="8" r="6"/><circle cx="8" cy="8" r="2.5"/></svg>',
  tests: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M5.5 4 2 8l3.5 4M10.5 4 14 8l-3.5 4"/></svg>',
  verify: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M8 2 3 4v4c0 3 2 5 5 6 3-1 5-3 5-6V4z"/><path d="m6 8 1.5 1.5L10.5 6.5"/></svg>',
  results: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 13V8m5 5V3m5 10V6"/></svg>',
  walk: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 3h10v10H3z"/><path d="M6 6h4M6 9h4"/></svg>',
  arch: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="5.5" y="2" width="5" height="3.5" rx="1"/><rect x="1.5" y="10.5" width="5" height="3.5" rx="1"/><rect x="9.5" y="10.5" width="5" height="3.5" rx="1"/><path d="M8 5.5V8M4 10.5V8h8v2.5"/></svg>',
  check: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m3 8.5 3 3 7-7"/></svg>',
  arrow: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 8h10m-4-4 4 4-4 4"/></svg>',
};
const icon = (name) => { const t = document.createElement('template'); t.innerHTML = ICONS[name]; return t.content.firstChild; };

function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === false || v === null || v === undefined) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) { if (kid === null || kid === undefined || kid === false) continue; e.append(kid.nodeType ? kid : document.createTextNode(String(kid))); }
  return e;
}

const cache = new Map();
async function api(path) {
  if (!cache.has(path)) cache.set(path, fetch(path).then((r) => (r.ok ? (path.endsWith('/source') || path.includes('/source?') ? r.text() : r.json()) : null)).catch(() => null));
  return cache.get(path);
}

/* ---------- formatting ---------- */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dateLabel = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };
const stayLabel = (a, b) => { const [y, m, d1] = a.split('-').map(Number); const d2 = Number(b.split('-')[2]); return a.slice(0, 7) === b.slice(0, 7) ? `${d1} to ${d2} ${MONTHS[m - 1]} ${y}` : `${dateLabel(a)} to ${dateLabel(b)}`; };
const searchLabel = (key) => { const [a, b, n] = key.split('|'); return `${stayLabel(a, b)}, ${n} ${n === '1' ? 'adult' : 'adults'}`; };
const money = (n, d = 3) => (n === null || n === undefined ? 'Not recorded' : `$${Number(n).toFixed(d)}`);
const secs = (ms) => (ms === null || ms === undefined ? 'Not recorded' : `${Math.round(ms / 1000)} s`);
const kes = (n) => `KES ${Number(n).toLocaleString('en-US')}`;
const ratio = (n, of) => (n === null || n === undefined ? 'Not recorded' : `${n}/${of}`);
const unavailable = (text = 'Evidence unavailable for this run.') => h('div', { class: 'empty' }, text);
const badge = (kind, text) => h('span', { class: `badge ${kind}` }, text);
const statusBadge = (s) => (s === 'accepted' ? badge('ok', 'Accepted by verification') : s === 'rejected' ? badge('bad', 'Rejected by verification') : badge('neutral', 'Not scored'));
const tierBadge = (t) => badge(t === 'confirmed' ? 'ok' : t === 'inferred' ? 'warn' : 'bad', t[0].toUpperCase() + t.slice(1));
const runLabel = (r) => `${r.phase === 'pilot' ? 'Pilot' : 'Formal'}, ${r.armName.toLowerCase()}, run ${r.run}`;
const spread = (s, f) => (s.values.length ? (s.values.length === 1 || s.min === s.max ? f(s.median) : `${f(s.median)} (${f(s.min)} to ${f(s.max)})`) : 'Not recorded');

/* ---------- routing ---------- */
const NAV = [['Overview', 'overview'], ['Results', 'results'], ['Get started', 'start']];
const PRIMARY = { overview: 'overview', walkthrough: 'overview', results: 'results', coverage: 'results', tests: 'results', verification: 'results', start: 'start' };
function route() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [view, qs] = raw.split('?');
  return { view: view || 'overview', q: new URLSearchParams(qs ?? '') };
}
const go = (view, q) => { const s = q ? new URLSearchParams(Object.entries(q).filter(([, v]) => v)).toString() : ''; location.hash = `#/${view}${s ? `?${s}` : ''}`; };
const link = (view, text, cls = 'btn', q) => h('a', { class: cls, href: `#/${view}${q ? `?${new URLSearchParams(q)}` : ''}` }, text);

function drawNav(view) {
  const nav = document.getElementById('nav');
  nav.replaceChildren();
  for (const [label, id] of NAV) nav.append(h('a', { class: 'nav-link', href: `#/${id}`, 'aria-current': PRIMARY[view] === id ? 'page' : false }, label));
}

function select(label, id, options, value, onchange) {
  const s = h('select', { id, onchange: (e) => onchange(e.target.value) }, options.map(([v, t]) => h('option', { value: v, selected: v === value }, t)));
  return h('label', { class: 'field', for: id }, label, s);
}
const header = (title, desc) => [h('h1', { class: 'page-title' }, title), desc ? h('p', { class: 'page-desc' }, desc) : null];
const WORDS = { 1: 'one', 2: 'two', 3: 'three', 4: 'four' };
const words = (n) => WORDS[n] ?? String(n);
const disclosure = (summary, opts, ...kids) => h('details', { class: 'disc', open: !!opts?.open }, h('summary', null, summary), h('div', { class: 'disc-body' }, ...kids));
const term = (name, text) => h('p', { class: 'term' }, h('strong', null, `${name}. `), text);
const section = (title, lead, ...kids) => h('section', { class: 'section' }, h('h2', null, title), lead ? h('p', { class: 'lead' }, lead) : null, ...kids);


/* ---------- shared pieces ---------- */
const OUTCOME = {
  'specific-detect': ['ok', 'Error detected'],
  'correct-pass': ['ok', 'Test passed'],
  miss: ['bad', 'Error not detected'],
  'generic-detect': ['neutral', 'Failed, error not named'],
  'unspecific-fail': ['neutral', 'Failed for a different error'],
  'spurious-fail': ['neutral', 'Failed without a matching error'],
  'error-fail': ['neutral', 'Execution error'],
  skipped: ['neutral', 'Skipped'],
};

function faultTable(cells) {
  const row = (c) => {
    const [kind, label] = OUTCOME[c.class] ?? ['neutral', c.result];
    return h('tr', null,
      h('td', null, h('strong', null, c.short)),
      h('td', null, c.plain ? [h('div', null, `${c.plain}.`), h('div', { class: 'small muted' }, c.description ?? '')] : (c.description ?? 'Description not available')),
      h('td', null, c.expected),
      h('td', null, c.observed),
      h('td', null, badge(kind, label), c.class === 'correct-pass' ? h('div', { class: 'small muted' }, 'Not an error this test checks for.') : null));
  };
  const part = (title, set, text) => {
    const rows = cells.filter((c) => c.set === set);
    return h('div', { class: 'section' }, h('h3', null, title), h('p', { class: 'muted small' }, text),
      h('div', { class: 'table-wrap' }, h('table', null, h('thead', null, h('tr', null, ['Reference', 'Description', 'Expected test result', 'Recorded test result', 'Test outcome'].map((x) => h('th', null, x)))), h('tbody', null, rows.map(row)))));
  };
  return [
    part('Development faults', 'dev', 'Simulated errors used to determine whether a generated test meets the acceptance criteria.'),
    part('Held out faults', 'heldout', 'Additional simulated errors used to assess whether the tests detect errors beyond those used for acceptance. Results against held out faults do not determine whether a generated test is accepted.'),
  ];
}

function codeBlock(text, line, copyLabel = 'Copy code') {
  const wrap = h('div', { class: copyLabel === 'Copy command' ? 'cmdwrap' : false });
  const pre = h('pre', { class: 'code', tabindex: '0', 'aria-label': line === null ? 'Command' : 'Test source code' }, h('code', null, text));
  if (line) { const hl = h('div', { class: 'hl', 'aria-hidden': 'true' }); hl.style.top = `${14 + (line - 1) * 20}px`; pre.append(hl); }
  const toLine = () => { if (line) pre.scrollTop = Math.max(0, (line - 1) * 20 - 60); };
  setTimeout(() => { toLine(); pre.closest('details')?.addEventListener('toggle', toLine); }, 0);
  const bar = h('div', { class: 'actions' });
  if (navigator.clipboard) {
    const btn = h('button', { class: 'btn', type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(text); btn.textContent = 'Copied'; } catch { btn.textContent = 'Copy not available'; } setTimeout(() => (btn.textContent = copyLabel), 1500); } }, copyLabel);
    bar.append(btn);
  }
  wrap.append(bar, pre);
  wrap.toLine = () => setTimeout(toLine, 0);
  return wrap;
}

const metric = (label, value, desc) => h('div', { class: 'card metric' }, h('div', { class: 'label' }, label), h('div', { class: 'value' }, value), h('div', { class: 'desc' }, desc));

/* ---------- demo (landing) ---------- */
const scrollToSection = (id) => { const el = document.getElementById(id); if (el) { el.scrollIntoView({ block: 'start' }); el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true }); } };
const demoCol = (n, label, title, ...kids) => h('div', { class: 'col' }, h('div', { class: 'label caps' }, `${n} / ${label}`), h('h3', null, title), ...kids);
const resultRow = (text, kind, badgeText) => h('div', { class: 'rrow' }, h('span', null, text), badge(kind, badgeText));

async function demo(main) {
  const [ov, w, res] = await Promise.all([api('/api/overview'), api('/api/walkthrough'), api('/api/results')]);
  if (!ov || !w) return main.append(unavailable('Recorded evidence could not be loaded. Start the interface from the accelerator folder and reload.'));
  const rrC = w.rerun?.tests?.find((t) => t.arm === 'C');
  const f = rrC?.findings?.[0];
  const tC = w.tests?.C;
  const src = tC ? await api(`/api/runs/${tC.run}/source?file=${encodeURIComponent(tC.file)}`) : null;
  const wk = w.weekend3;
  const threeAdults = words(wk?.adults ?? 3), twoAdults = words(w.gtrMaxOccupancy ?? 2);

  const hero = h('section', { class: 'hero' },
    h('h1', null, 'Quality Engineering Accelerator'),
    h('div', { class: 'intro' },
      h('p', null, 'The idea for this project came from a recent experience onboarding a hotel management system and integrating it with online booking platforms. A manual pricing error resulted in a guest booking a room for just $1.'),
      h('p', null, 'As a business owner working directly with the implementation team, I found it increasingly difficult to keep track of configuration changes, verify integrations and ensure that subsequent updates did not introduce new errors. With my background in quality engineering, I began exploring how automation could help me manage this more effectively.'),
      h('p', null, 'This also raised a broader question, as engineering teams use AI to develop software faster, how can quality engineers keep pace, identify gaps in existing test coverage and ensure that the tests they introduce are effective?'),
      h('p', null, 'I built the QE Accelerator to explore how existing test automation, AI-assisted test generation and independent verification could work together to address these challenges.')),
    h('div', { class: 'actions' },
      h('button', { class: 'btn primary', type: 'button', onclick: () => scrollToSection('example') }, 'Explore the example'),
      link('start', 'How it works', 'btn', { s: 'how' })),
    h('ol', { class: 'wflow', 'aria-label': 'Workflow' }, ['Analyse existing tests', 'Identify missing scenarios', 'Generate tests with AI', 'Verify test effectiveness'].flatMap((t, i) => [i ? h('li', { class: 'warrow', 'aria-hidden': 'true' }, icon('arrow')) : null, h('li', { class: 'wnode' }, t)])));

  const diagram = f ? h('div', { class: 'diagram', role: 'group', 'aria-label': 'Price recorded in the hotel system and on the booking website' },
    h('div', { class: 'panel ok' }, h('div', { class: 'label' }, 'Hotel system'), h('div', { class: 'v' }, kes(f.expected)), h('div', { class: 'small' }, 'Correct price')),
    h('div', { class: 'arrow', 'aria-hidden': 'true' }, icon('arrow')),
    h('div', { class: 'panel bad' }, h('div', { class: 'label' }, 'Booking website'), h('div', { class: 'v' }, kes(f.actual)), h('div', { class: 'small' }, 'Incorrect price')),
  ) : unavailable('Recorded pricing example is not available.');

  const col1 = demoCol('01', 'IDENTIFY', 'Existing tests miss the error',
    h('p', null, `Weekend tests only check bookings for ${threeAdults} adults. This room accommodates ${twoAdults}.`),
    h('div', { class: 'rrows' }, resultRow(`Weekend booking, ${threeAdults} adults`, 'ok', 'Tested'), resultRow(`Weekend booking, ${twoAdults} adults`, 'bad', 'Missing')));

  const col2 = demoCol('02', 'GENERATE', 'AI generates a new test',
    h('p', null, `Check that weekend prices match the source system for ${twoAdults} adults.`),
    disclosure('View test code', null,
      src ? [h('p', { class: 'small muted' }, `Generated by the structured prompt (${tC.run}), file ${tC.file}. Complete file as recorded; the test starts at the highlighted line.`), codeBlock(src, tC.line)] : unavailable('Source unavailable for this test.')));

  const healthyOk = rrC?.healthy === 'passed', faultOk = rrC?.underFault === 'failed';
  const col3 = demoCol('03', 'VERIFY', 'Check that the test works',
    h('div', { class: 'rrows' },
      resultRow('Correct system behaviour', healthyOk ? 'ok' : 'neutral', healthyOk ? 'Passes as expected' : 'Not recorded'),
      resultRow('System containing the pricing error', faultOk ? 'ok' : 'neutral', faultOk ? 'Fails as expected' : 'Not recorded')),
    h('p', { class: 'status-final', title: 'Acceptance by the automated verification gate is not the same as approval by an engineer.' }, h('strong', null, tC?.status === 'accepted' ? 'Ready for engineer review' : 'Not available')),
    h('p', { class: 'small muted' }, 'Accepted by the automated gate. That is not approval by an engineer.'),
    disclosure('View verification evidence', null,
      h('p', { class: 'small muted' }, 'Recorded re-run of the accepted test. The room only rate was deliberately set to one tenth of its correct value for stays that include a weekend night.'),
      f ? h('div', { class: 'grid g2' },
        h('div', { class: 'card' }, h('div', { class: 'label' }, 'Correct system behaviour'), h('p', null, `Expected ${kes(f.expected)}, shown ${kes(f.expected)}`), h('p', { class: 'small muted' }, 'Inferred value: the test passed, so no mismatch was reported.')),
        h('div', { class: 'card' }, h('div', { class: 'label' }, 'Pricing error introduced'), h('p', null, `Expected ${kes(f.expected)}, shown ${kes(f.actual)}`), h('p', { class: 'small muted' }, 'Directly observed, reported as a price mismatch.'))) : unavailable('Re-run evidence unavailable.'),
      tC ? h('dl', { class: 'kv' }, h('dt', null, 'Finding code'), h('dd', null, 'PRICE_MISMATCH'), h('dt', null, 'Simulated error'), h('dd', null, w.fault?.short ?? 'Not recorded'), h('dt', null, 'Verification result'), h('dd', null, statusBadge(tC.status))) : null,
      tC ? h('div', { class: 'actions' }, link('verification', 'Open full verification results', 'btn', { run: tC.run })) : null));

  const A = res?.formal?.B?.aggregate, S = res?.formal?.C?.aggregate;
  const counts = await candidateCounts();
  const total = ov.totalCodes, before = ov.baselineConfirmed, afterC = A && S ? Math.min(A.confirmedDev.min, S.confirmedDev.min) : null;
  const segs = (n) => h('span', { class: 'segs', 'aria-hidden': 'true' }, Array.from({ length: total }, (_, i) => h('span', { class: i < n ? 'seg on' : 'seg' })));
  const barRow = (label, n, strong) => h('div', { class: 'brow' }, h('div', { class: 'blabel' }, label), segs(n), h('div', { class: strong ? 'bval strong' : 'bval' }, `${n} of ${total} confirmed error categories`));
  const evalSection = h('section', { class: 'sec', id: 'evaluation' },
    h('h2', null, 'What did the experiment show?'),
    afterC !== null && counts ? h('div', { class: 'eval' },
      h('div', { class: 'eval-main', id: 'ba' }, barRow('Existing tests', before, false), barRow('With additional AI-generated tests', afterC, true)),
      h('div', { class: 'eval-side' },
        h('p', null, h('strong', { class: 'stat' }, `${counts.accepted} of ${counts.total}`), ' generated test instances met the automated verification criteria.'),
        h('p', null, h('strong', { class: 'stat' }, `${ov.formalRuns === 6 ? 'Six' : ov.formalRuns} evaluation runs`), ' comparing two AI test generation approaches.'))) : unavailable('Evaluation results are not available.'),
    h('p', { class: 'muted spaced' }, 'The structured approach produced more consistent results, while the simpler approach was less expensive.'),
    h('p', { class: 'small muted' }, `The ${total} categories are the error types defined for this one simulated integration, while the ${counts?.total ?? ''} test instances are recorded candidates across the formal runs, not unique test designs.`),
    h('div', { class: 'actions' }, link('results', 'Explore results', 'btn primary')));

  const teams = h('section', { class: 'sec' },
    h('h2', null, 'Could this work for your team?'),
    h('p', { class: 'muted' }, 'The same approach could be applied to payment systems, API integrations and other applications with complex business rules.'),
    h('div', { class: 'grid g3 plain' }, [['Fintech', 'Payment amounts, fees and transaction states.'], ['Hospitality', 'Pricing, inventory and booking integrations.'], ['SaaS', 'Permissions, subscriptions and API behaviour.']].map(([t, d]) => h('div', null, h('h3', null, t), h('p', { class: 'muted' }, d)))),
    link('start', 'Architecture and setup', 'more', { s: 'how' }));

  main.append(hero,
    h('section', { class: 'sec', id: 'example' },
      h('h2', null, 'A practical example'),
      h('p', { class: 'muted' }, 'To explore this approach, I recreated a hotel booking integration in a controlled test environment.'),
      diagram,
      h('div', { class: 'grid g3 cols' }, col1, col2, col3)),
    evalSection, teams);
}

/* ---------- coverage ---------- */
async function coverage(main, q) {
  const cv = await api('/api/coverage');
  if (!cv) return main.append(subnav('coverage'), ...header('Test Coverage'), unavailable('Coverage evidence is not available.'));
  const runId = q.get('run') ?? 'formal-C-1';
  const code = q.get('code') ?? cv.codes.find((c) => c.baseline.dev !== 'confirmed')?.code ?? cv.codes[0].code;
  const sel = cv.codes.find((c) => c.code === code) ?? cv.codes[0];
  const set = (k, v) => go('coverage', { run: runId, code, [k]: v });
  const total = cv.counts.total;
  const afterCount = cv.codes.filter((c) => c.byRun[runId]?.dev === 'confirmed').length;
  const blind = cv.blindSpot;
  const demo = cv.demonstrations.find((d) => d.fault?.startsWith('F08'));
  const runOpts = cv.runs.map((r) => [r.id, runLabel(r)]);
  const row = (c) => {
    const after = c.byRun[runId]?.dev;
    return h('tr', { class: `click ${c.code === sel.code ? 'sel' : ''}`, tabindex: '0', onclick: () => set('code', c.code), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); set('code', c.code); } } },
      h('td', null, h('strong', null, c.name ?? c.code), h('div', { class: 'small muted' }, h('span', { class: 'inline-code' }, c.code))), h('td', null, tierBadge(c.baseline.dev)), h('td', null, after ? tierBadge(after) : badge('neutral', 'Not available')));
  };
  main.append(subnav('coverage'), ...header('Test Coverage', 'See which types of errors the existing tests detect and where additional testing is needed.'),
    h('div', { class: 'grid g2 section', id: 'cov-counts' },
      metric('Existing tests', `${cv.counts.confirmed} of ${total} confirmed`, 'Defined error categories with confirmed coverage.'),
      metric('With generated tests', `${afterCount} of ${total} confirmed`, `Selected evaluation: ${runLabel(cv.runs.find((r) => r.id === runId) ?? cv.runs[0])}.`)),
    h('p', { class: 'note' }, 'These results relate to the seven error categories defined for this integration. They do not represent complete application coverage.'),
    h('div', { class: 'controls' }, select('Select evaluation', 'run', runOpts, runId, (v) => set('run', v))),
    h('div', { class: 'table-wrap' }, h('table', null, h('thead', null, h('tr', null, ['Business scenario', 'Existing tests', 'With generated tests'].map((x) => h('th', null, x)))), h('tbody', null, cv.codes.map(row)))),
    disclosure('Coverage definitions', null,
      term('Confirmed coverage', 'A test has demonstrated that it detects the specified type of error.'),
      term('Inferred coverage', 'Existing tests suggest that an error may be detected, but specific coverage of that error category has not been confirmed.'),
      term('Missing coverage', 'A relevant scenario is not exercised by the existing tests.'),
      h('p', { class: 'small muted' }, 'In the coverage matrix, an error category is marked missing only when no test fails under a simulated error of that category. A scenario that no test exercises is reported separately, as an identified coverage gap.'),
      term('Property Management System (PMS)', 'The system responsible for managing property rates, room inventory and availability.'),
      term('Online Travel Agency (OTA)', 'An online booking platform through which customers can search for and reserve accommodation.')),
    section(`Selected scenario: ${sel.name ?? sel.code}`, null, h('div', { class: 'grid g2' },
      h('div', { class: 'card' }, h('p', null, sel.text ?? 'Description not available.'),
        h('dl', { class: 'kv' },
          h('dt', null, 'Existing tests'), h('dd', null, tierBadge(sel.baseline.dev)),
          h('dt', null, 'With generated tests'), h('dd', null, sel.byRun[runId] ? tierBadge(sel.byRun[runId].dev) : badge('neutral', 'Not available')),
          h('dt', null, 'Existing test behaviour'), h('dd', null, sel.baseline.confirmedBy.length || sel.baseline.inferredBy.length ? [...sel.baseline.confirmedBy.map((t) => `Confirmed by: ${t.test}`), ...sel.baseline.inferredBy.map((t) => `Detects it generically, never names the error: ${t.test}`)].map((t) => h('div', null, t)) : 'No existing test is affected.'))),
      h('div', { class: 'card' }, h('h3', null, 'Related tests and verification evidence'),
        h('p', { class: 'small muted' }, 'Open the generated tests for this scenario in the selected evaluation, or the verification results for that evaluation.'),
        h('div', { class: 'actions' }, link('tests', 'Related generated tests', 'btn', { phase: runId.split('-')[0], arm: runId.split('-')[1], run: runId.split('-')[2], code: sel.code }), link('verification', 'Verification evidence', 'btn', { run: runId })))),
      disclosure('Technical details', null,
        h('dl', { class: 'kv' },
          h('dt', null, 'Finding code'), h('dd', null, h('span', { class: 'inline-code' }, sel.code)),
          h('dt', null, 'Identified gap'), h('dd', null, sel.gap ? `${sel.gap.id}, ${sel.gap.kind.replaceAll('-', ' ')}` : 'No gap recorded: already confirmed.'),
          h('dt', null, 'Related faults'), h('dd', null, sel.faults.length ? sel.faults.map((x) => h('div', null, `${x.short} (${x.set === 'dev' ? 'development' : 'held out'}): ${x.description}`)) : 'None'),
          h('dt', null, 'Scenarios that expose it'), h('dd', null, sel.gap ? Object.entries(sel.gap.searchesThatExposeIt).map(([x, ss]) => h('div', null, `${x.split('-')[0]} exposed by: ${ss.map(searchLabel).join('; ')}`)) : 'No scenario gap recorded for this scenario.')),
        term('Finding code', 'A reference used to identify a particular type of discrepancy reported by the automated checker.'))),
    section('Identified coverage gap', null, h('div', { class: 'card' },
      h('h3', null, 'Missing weekend pricing and availability tests'),
      blind ? [h('p', null, 'The existing weekend test searches for three adults. The Garden Twin Room accommodates only two adults, so its weekend pricing and availability are not checked by that test.'), h('p', null, 'An additional search for two adults is needed to test these scenarios.')] : unavailable('Coverage gap evidence is not available.'),
      demo ? disclosure('Supporting evidence', null, h('ul', null, demo.searches.map((s) => h('li', null, `${searchLabel(s.search)}: ${s.reading}`)))) : null,
      h('div', { class: 'actions' }, link('tests', 'View generated tests', 'btn', { phase: 'formal' }), link('verification', 'View verification evidence', 'btn', { run: runId }), link('walkthrough', 'View walkthrough', 'btn primary')))));
}

/* ---------- generated tests ---------- */
const RESULT_OPTS = [['all', 'All'], ['accepted', 'Accepted by verification'], ['rejected', 'Rejected by verification']];
async function tests(main, q) {
  const runs = (await api('/api/runs')) ?? [];
  const f = { phase: q.get('phase') ?? 'formal', arm: q.get('arm') ?? 'all', run: q.get('run') ?? 'all', status: q.get('status') ?? 'all', code: q.get('code') ?? 'all' };
  const set = (k, v) => go('tests', { ...Object.fromEntries(q), [k]: v, t: '' });
  const chosen = runs.filter((r) => (f.phase === 'all' || r.phase === f.phase) && (f.arm === 'all' || r.arm === f.arm) && (f.run === 'all' || String(r.run) === f.run));
  const loaded = await Promise.all(chosen.map(async (r) => ({ r, data: await api(`/api/runs/${r.id}/tests`) })));
  const all = loaded.flatMap(({ r, data }) => (data?.tests ?? []).map((t) => ({ ...t, runMeta: r, runKey: r.id, manifestAvailable: data.manifestAvailable })).concat((data?.staticRejected ?? []).map((s) => ({ key: `static:${s.file}`, file: s.file, title: `${s.file} (static check)`, status: 'rejected', reasons: s.reasons, covers: [], searches: [], searchCount: 0, cells: [], healthy: 'not run', humanReview: 'No human review recorded.', runMeta: r, runKey: r.id, manifest: undefined }))));
  const codes = [...new Set(all.flatMap((t) => t.covers))].sort();
  const shown = all.filter((t) => (f.status === 'all' || t.status === f.status) && (f.code === 'all' || t.covers.includes(f.code)));
  const id = (t) => `${t.runKey}|${t.file}|${t.key}`;
  const selected = shown.find((t) => id(t) === q.get('t')) ?? shown[0];
  const tab = q.get('tab') ?? 'summary';
  const cv = await api('/api/coverage');
  const nameOf = (c) => cv?.codes.find((x) => x.code === c)?.name ?? c;
  const count = (s) => shown.filter((t) => t.status === s).length;
  main.append(subnav('tests'), ...header('Generated Tests', 'Review the additional automated tests and see which ones detected the intended errors.'),
    h('div', { class: 'grid g3 section', id: 'gt-counts' }, metric('Candidate tests', String(shown.length), 'Shown for the selected filters.'), metric('Accepted by verification', String(count('accepted')), 'Met the automated acceptance criteria.'), metric('Rejected by verification', String(count('rejected')), 'Did not meet the automated acceptance criteria.')),
    h('div', { class: 'controls' },
      select('Evaluation', 'f-phase', [['all', 'All'], ['pilot', 'Pilot'], ['formal', 'Formal evaluation']], f.phase, (v) => set('phase', v)),
      select('Approach', 'f-arm', [['all', 'All'], ['B', 'Simple prompt'], ['C', 'Structured prompt']], f.arm, (v) => set('arm', v)),
      select('Verification result', 'f-status', RESULT_OPTS, f.status, (v) => set('status', v))),
    disclosure('Additional filters', { open: f.run !== 'all' || f.code !== 'all' },
      h('div', { class: 'controls tight' },
        select('Run number', 'f-run', [['all', 'All'], ['1', '1'], ['2', '2'], ['3', '3']], f.run, (v) => set('run', v)),
        select('Error category', 'f-code', [['all', 'All'], ...codes.map((c) => [c, nameOf(c)])], f.code, (v) => set('code', v))),
      term('Simple prompt', 'The AI receives instructions to generate automated tests for identified coverage gaps.'),
      term('Structured prompt', 'The AI receives additional coverage information, structured instructions and a defined format for returning its proposed tests.')),
    h('p', { class: 'muted small spaced' }, `${shown.length} tests shown from ${chosen.length} runs.`),
    shown.length ? h('div', { class: 'split' },
      h('div', { class: 'listbox', 'aria-label': 'Tests' }, shown.map((t) => h('button', { class: 'item', type: 'button', 'aria-current': t === selected ? 'true' : 'false', onclick: () => go('tests', { ...Object.fromEntries(q), t: id(t) }) },
        h('span', { class: 't' }, shortTitle(t)), h('span', { class: 'm' }, t.scenario && t.displayTitle ? h('span', null, t.scenario) : (t.scenario ? h('span', null, t.scenario) : null), h('span', null, t.runMeta.armName), statusBadge(t.status))))),
      await testDetail(selected, tab, (k) => go('tests', { ...Object.fromEntries(q), t: id(selected), tab: k })))
      : unavailable('No tests match these filters.'));
}
const shortTitle = (t) => { const x = t.displayTitle ?? t.title; return x.length > 90 ? `${x.slice(0, 90)}…` : x; };

/** The sentence about the seven night style rejection is used only where the recorded cells support it. */
function rejectionExplanation(t) {
  const heldDetect = t.cells.some((c) => c.set === 'heldout' && c.short === 'H08' && c.class === 'specific-detect');
  const devMiss = t.cells.some((c) => c.set === 'dev' && c.expected === 'Fail' && c.class !== 'specific-detect') || t.reasons.some((r) => /never fails/.test(r));
  return t.status === 'rejected' && heldDetect && devMiss;
}

function summaryPanel(t) {
  const intended = (set) => t.cells.filter((c) => c.set === set && c.expected === 'Fail');
  const resp = (set) => { const i = intended(set); if (!i.length) return 'Not applicable'; const d = i.filter((c) => c.class === 'specific-detect').length; return d === i.length ? `Error detected (${d} of ${i.length})` : d ? `Error detected in ${d} of ${i.length}` : `Error not detected (0 of ${i.length})`; };
  const noun = t.scenarioNoun ?? 'simulated';
  const healthy = t.healthy === 'pass' ? 'Test passed' : t.key.startsWith('static:') ? 'Not run' : 'Test did not pass';
  const dev = intended('dev');
  let reason;
  if (t.status === 'accepted') reason = `The test passed when the system was working correctly and detected the simulated ${noun} ${dev.length > 1 ? 'errors it was designed to find' : 'error'}.`;
  else if (rejectionExplanation(t)) reason = ['The test did not detect an error used by the automated acceptance criteria. However, it detected an additional weekend availability error reserved for evaluation.', 'The test was therefore rejected under the current acceptance rules, although it may still provide useful coverage.'];
  else reason = t.reasons.length ? t.reasons.join('; ') : 'No reason recorded.';
  return h('div', null,
    h('dl', { class: 'kv' },
      h('dt', null, 'What the test checks'), h('dd', null, t.description ?? 'Description not available for this test.'),
      h('dt', null, 'Business scenario'), h('dd', null, t.scenario ?? 'Not recorded'),
      h('dt', null, 'Correct system behaviour'), h('dd', null, badge(t.healthy === 'pass' ? 'ok' : 'bad', healthy)),
      h('dt', null, 'Response to simulated errors'), h('dd', null, h('div', null, `Development faults: ${resp('dev')}`), h('div', null, `Held out faults: ${resp('heldout')}`)),
      h('dt', null, 'Verification result'), h('dd', null, statusBadge(t.status)),
      h('dt', null, t.status === 'accepted' ? 'Reason for acceptance' : 'Reason for rejection'), h('dd', null, Array.isArray(reason) ? reason.map((x) => h('p', null, x)) : reason),
      h('dt', null, 'Engineering approval'), h('dd', null, 'Not recorded')),
    t.status === 'rejected' && rejectionExplanation(t) && t.reasons.length ? h('p', { class: 'small muted' }, `Recorded reason: ${t.reasons.join('; ')}`) : null);
}

async function testDetail(t, tab, setTab) {
  const order = ['summary', 'source', 'details'];
  const tabs = h('div', { class: 'tabs', role: 'tablist' }, [['summary', 'Summary'], ['source', 'Source code'], ['details', 'Technical details']].map(([k, l]) => h('button', { class: 'tab', role: 'tab', type: 'button', 'aria-selected': String(tab === k), onclick: () => setTab(k), onkeydown: (e) => { const i = order.indexOf(tab); if (e.key === 'ArrowRight') setTab(order[(i + 1) % 3]); if (e.key === 'ArrowLeft') setTab(order[(i + 2) % 3]); } }, l)));
  const body = h('div', { role: 'tabpanel' });
  if (tab === 'source') {
    const text = t.key.startsWith('static:') || !t.file ? null : await api(`/api/runs/${t.runKey}/source?file=${encodeURIComponent(t.file)}`);
    body.append(...(text ? [h('p', { class: 'small muted' }, `Complete file ${t.file}. The selected test starts at line ${t.line ?? 'unknown'} and is highlighted. Rejected tests keep their source for review.`), codeBlock(text, t.line), term('Test assertion', 'A check within an automated test that compares actual behaviour with the expected behaviour.')] : [unavailable('Source unavailable for this test.')]));
  } else if (tab === 'details') {
    body.append(h('dl', { class: 'kv' },
      h('dt', null, 'Original test name'), h('dd', null, t.title),
      h('dt', null, 'Finding code'), h('dd', null, t.covers.length ? t.covers.join(', ') : 'None declared'),
      h('dt', null, 'Generation approach'), h('dd', null, t.runMeta.armName),
      h('dt', null, 'Evaluation run'), h('dd', null, runLabel(t.runMeta)),
      h('dt', null, 'Verification result'), h('dd', null, statusBadge(t.status)),
      h('dt', null, 'Recorded reason'), h('dd', null, t.reasons.length ? t.reasons.join('; ') : t.status === 'accepted' ? 'All acceptance criteria met.' : 'Not recorded'),
      h('dt', null, 'Review note'), h('dd', null, t.humanReview),
      h('dt', null, 'Search requests'), h('dd', null, `${t.searchCount}${t.searchCount ? '' : ' (none recorded)'}`),
      h('dt', null, 'Searches'), h('dd', null, t.searches.length ? t.searches.map((s) => h('div', null, searchLabel(s))) : 'Not recorded'),
      h('dt', null, 'Manifest claims'), h('dd', null, t.manifest === undefined ? 'Evidence unavailable for this run.' : t.manifest === null ? 'No manifest claim matches this test.' : [h('div', null, `Gap: ${t.manifest.gapId}`), h('div', null, t.manifest.rationale)])),
      ...(t.cells.length ? faultTable(t.cells) : [unavailable('Verification evidence unavailable for this test.')]));
  } else body.append(summaryPanel(t));
  return h('div', { class: 'card' }, h('h3', null, t.displayTitle ?? t.title), h('p', { class: 'small muted' }, [t.scenario, t.runMeta.armName, runLabel(t.runMeta)].filter(Boolean).join('. ')), h('p', null, statusBadge(t.status)), tabs, body);
}

/* ---------- verification ---------- */
async function verification(main, q) {
  const runs = (await api('/api/runs')) ?? [];
  const runId = q.get('run') ?? 'pilot-C-1';
  const v = await api(`/api/runs/${runId}/verification`);
  const gen = v?.tests ?? [];
  const def = gen.find((t) => t.status === 'accepted' && t.cells.some((c) => c.short === 'F08' && c.class === 'specific-detect'))?.key ?? gen[0]?.key;
  const t = gen.find((x) => x.key === (q.get('test') ?? def)) ?? gen[0];
  const ex = await api('/api/runs/formal-B-1/verification');
  const nm = (x) => x.displayTitle ?? x.title;
  main.append(subnav('verification'), ...header('Test Verification', 'Check whether the generated tests detect the errors they were designed to find.'),
    h('div', { class: 'card' },
      h('p', null, 'A useful automated test should pass when the system behaves correctly and fail when the error it checks for occurs.'),
      h('p', null, 'To assess each generated test, the accelerator runs it against a correctly functioning system and a system containing deliberately introduced errors.'),
      h('p', null, 'This technique is known as fault injection.'),
      h('p', { class: 'small muted' }, 'Fault injection: deliberately introducing an error into a controlled test environment to check whether an automated test detects it. Verification gate: a set of automated checks that determines whether a generated test meets the acceptance criteria.')),
    h('div', { class: 'controls' },
      select('Select evaluation', 'v-run', runs.map((r) => [r.id, runLabel(r)]), runId, (x) => go('verification', { run: x })),
      select('Select test', 'v-test', gen.map((x) => [x.key, `${nm(x).length > 70 ? `${nm(x).slice(0, 70)}…` : nm(x)} (${x.status === 'accepted' ? 'Accepted' : x.status === 'rejected' ? 'Rejected' : 'Not scored'})`]), t?.key, (x) => go('verification', { run: runId, test: x }))),
    ...(t ? [
      h('div', { class: 'grid g2' },
        h('div', { class: 'card' }, h('div', { class: 'label' }, 'Correct system behaviour'), h('h3', null, t.healthy === 'pass' ? 'Test passed' : 'Test did not pass'), h('p', { class: 'small muted' }, t.healthy === 'pass' ? 'The test did not report an error when the system was working correctly.' : 'The test reported an error when the system was working correctly.')),
        h('div', { class: 'card' }, h('div', { class: 'label' }, 'Verification result'), h('h3', null, t.status === 'accepted' ? 'Accepted' : t.status === 'rejected' ? 'Rejected' : 'Not scored'),
          h('p', { class: 'small muted' }, t.status === 'accepted' ? 'The generated test met the automated acceptance criteria.' : t.status === 'rejected' ? 'The generated test did not meet the automated acceptance criteria.' : 'Not scored.'), t.reasons.length ? h('p', { class: 'small' }, `Recorded reason: ${t.reasons.join('; ')}`) : null)),
      t.cells.some((c) => c.class === 'specific-detect') ? h('p', { class: 'small muted spaced' }, 'Incorrect system behaviour. Error detected: the test failed as expected when the simulated error was introduced.') : null,
      ...faultTable(t.cells)] : [unavailable('No generated tests are recorded for this evaluation.')]),
    section('Why some useful tests may be rejected', null, h('div', { class: 'card' },
      h('p', null, 'During the evaluation, one generated test detected an additional weekend availability error but did not detect an error used by the acceptance criteria.'),
      h('p', null, 'The verification gate rejected it.'),
      h('p', null, 'This shows that the current acceptance criteria can exclude tests that may still provide useful additional coverage. An engineer should review rejected tests where appropriate rather than assume that every rejected test has no value.'),
      ex?.h08Example ? h('div', { class: 'actions' }, link('verification', 'View supporting evidence', 'btn', { run: 'formal-B-1', test: ex.h08Example.key })) : null)),
    disclosure('Acceptance criteria and what verification can establish', null,
      h('p', null, 'A candidate is accepted only if it passes the static safety check, passes against the healthy simulator, sends at least one search, is not a duplicate, fails by assertion under a development fault that produces its error, and passes under every development fault that does not.'),
      h('div', { class: 'grid g2' },
        h('div', null, h('h3', null, 'Verification can establish'), h('ul', null, ['The test passes on a healthy simulator.', 'The test fails, by assertion, under the selected faults it is meant to catch.', 'It does not fail for unrelated faults.', 'Results are reproducible from saved evidence.'].map((x) => h('li', null, x)))),
        h('div', null, h('h3', null, 'Verification cannot establish'), h('ul', null, ['Comprehensive coverage.', 'Maintainability or readability.', 'Correctness of the source data.', 'Production readiness.'].map((x) => h('li', null, x)))))),
    section('Engineering review', null, h('p', null, 'Automated verification establishes whether a test meets the defined acceptance criteria. Engineers must still decide whether the test is appropriate for their application.')));
}

/* ---------- results: full evidence ---------- */
const ROWS = (fp) => {
  const T = (r) => r.confirmedDev;
  const det = (o) => `${o} of ${fp}`;
  return {
    primary: [
      { label: 'Confirmed error category coverage', run: (r) => `${r.confirmedDev} of 7`, agg: (a) => spread(a.confirmedDev, (x) => `${x} of 7`), base: (b) => `${b.confirmedDev} of 7` },
      { label: 'Development errors detected', run: (r) => det(r.devDetected), agg: (a) => spread(a.devDetected, det), base: (b) => det(b.devDetected) },
      { label: 'Additional errors detected (held out faults)', run: (r) => det(r.heldoutDetected), agg: (a) => spread(a.heldoutDetected, det), base: (b) => det(b.heldoutDetected) },
      { label: 'Weekend pricing error detected', run: (r) => (r.blindSpot.dev.every((x) => x.detected) ? 'Detected' : 'Not detected'), agg: (a, n) => `${a.blindSpotDevDetected} of ${n} runs`, base: () => 'Not exercised' },
      { label: 'Weekend availability error detected', run: (r) => (r.blindSpot.heldout.every((x) => x.detected) ? 'Detected' : 'Not detected'), agg: (a, n) => `${a.blindSpotHeldoutDetected} of ${n} runs`, base: () => 'Not exercised' },
      { label: 'Accepted and rejected tests', run: (r) => [h('div', null, `${r.accepted} accepted`), h('div', null, `${r.rejected} rejected`)], agg: (a) => [h('div', null, `${spread(a.accepted, String)} accepted`), h('div', null, `${spread(a.rejected, String)} rejected`)], base: () => 'Not applicable' },
      { label: 'Verification time', def: 'The time taken to execute and assess the generated tests.', run: (r) => secs(r.verificationMs), agg: (a) => spread(a.verificationMs, secs), base: (b) => secs(b.existingSweepMs) },
      { label: 'Total execution time', def: 'The combined duration of the measured generation and verification workflow.', run: (r) => secs(r.endToEndMs), agg: (a) => spread(a.endToEndMs, secs), base: () => 'Not applicable' },
      { label: 'Estimated AI usage cost', est: true, run: (r) => money(r.costUsd), agg: (a) => spread(a.costUsd, money), base: () => '$0' },
    ],
    detailed: [
      { label: 'Confirmed error category coverage, held out faults', run: (r) => `${r.confirmedHeldout} of 7`, agg: (a) => spread(a.confirmedHeldout, (x) => `${x} of 7`), base: (b) => `${b.confirmedHeldout} of 7` },
      { label: 'Fault diagnosis, development faults', def: 'Whether the test identifies the specific type of error rather than simply reporting a general failure.', run: (r) => det(r.devDiagnosed), agg: (a) => spread(a.devDiagnosed, det), base: (b) => det(b.devDiagnosed) },
      { label: 'Fault diagnosis, held out faults', run: (r) => det(r.heldoutDiagnosed), agg: (a) => spread(a.heldoutDiagnosed, det), base: (b) => det(b.heldoutDiagnosed) },
      { label: 'Search requests', def: 'The total number of booking searches executed by the tests.', run: (r) => r.searchesSent, agg: (a) => spread(a.searchesSent, String), base: () => 'Not applicable' },
      { label: 'Distinct booking scenarios', def: 'The number of different booking searches covered, based on dates, occupancy and other search parameters.', run: (r) => r.searchesDistinct, agg: (a) => spread(a.searchesDistinct, String), base: () => 'Not applicable' },
      { label: 'Lines of accepted test code', run: (r) => r.acceptedLines, agg: (a) => spread(a.acceptedLines, String), base: () => 'Not applicable' },
      { label: 'Generation time', def: 'The time taken by the AI to produce the proposed tests.', run: (r) => secs(r.generationMs), agg: (a) => spread(a.generationMs, secs), base: () => 'Not applicable' },
      { label: 'Output tokens', run: (r) => (r.outputTokens === null ? 'Not recorded' : Number(r.outputTokens).toLocaleString('en-US')), agg: (a) => spread(a.outputTokens, (x) => Number(x).toLocaleString('en-US')), base: () => 'Not applicable' },
      { label: 'False positive classifications', est: false, def: 'Tests that failed when they should not have, either on the correct system or for an error they do not claim to check, counted against the held out faults.', run: (r) => r.falsePositives, agg: (a) => spread(a.falsePositives, String), base: () => 'Not applicable' },
      { label: 'False negative classifications', def: 'Tests that claim to check an error category but passed when a simulated error of that category was present, counted against the held out faults.', run: (r) => r.falseNegatives, agg: (a) => spread(a.falseNegatives, String), base: () => 'Not applicable' },
    ],
  };
};
const cellFor = (v) => (Array.isArray(v) ? h('div', null, ...v) : v);
const labelCell = (r) => h('div', null, h('strong', null, r.label), r.est ? [' ', badge('neutral', 'Estimated')] : null, r.def ? h('div', { class: 'small muted' }, r.def) : null);
const dataTable = (heads, rows) => h('div', { class: 'table-wrap' }, h('table', null, h('thead', null, h('tr', null, heads.map((x) => h('th', null, x)))), h('tbody', null, rows.map((r) => h('tr', null, r.map((c, i) => h('td', null, i === 0 ? c : cellFor(c))))))));

async function resultsFull(main, q, res) {
  const phase = q.get('phase') ?? 'formal';
  const tabs = h('div', { class: 'tabs', role: 'tablist' }, [['baseline', 'Baseline'], ['pilot', 'Pilot'], ['formal', 'Formal evaluation']].map(([k, l]) => h('button', { class: 'tab', role: 'tab', type: 'button', 'aria-selected': String(phase === k), onclick: () => go('results', { phase: k }) }, l)));
  const R = ROWS(res.baseline.faultsPerSet);
  const b = res.baseline;
  const body = [];
  const detailed = (heads, mk) => disclosure('Detailed evaluation metrics', { open: q.has('detail') }, dataTable(heads, R.detailed.map((r) => [labelCell(r), ...mk(r)])),
    h('p', { class: 'small muted' }, 'Classification counts describe the accuracy of the tests that were present. A count of zero does not mean that every simulated error was detected. Errors detected are reported separately in the main comparison.'),
    res.consumption ? h('p', { class: 'small muted' }, `Estimated API equivalent cost by stage: formal evaluation $${res.consumption.formalUsd.toFixed(3)}, pilot $${res.consumption.pilotUsd.toFixed(3)}, canary $${res.consumption.canaryUsd.toFixed(3)}. Total $${res.consumption.totalUsd.toFixed(3)} across ${res.consumption.calls} metered calls.`) : null);
  if (phase === 'baseline') {
    body.push(h('p', { class: 'muted' }, 'Results from the existing automated tests before additional tests were generated.'), dataTable(['Metric', 'Existing tests'], R.primary.map((r) => [labelCell(r), r.base(b)])), detailed(['Metric', 'Existing tests'], (r) => [r.base(b)]));
  } else if (phase === 'pilot') {
    const pb = res.pilot.B.runs[0], pc = res.pilot.C.runs[0];
    const avg = pb && pc && pb.verificationMs !== null && pc.verificationMs !== null ? Math.round((pb.verificationMs + pc.verificationMs) / 2000) : null;
    body.push(h('p', { class: 'muted' }, 'An initial trial of both test generation approaches.'),
      h('div', { class: 'note-box' }, h('strong', null, 'Verification time. '), `Both approaches took approximately ${avg ?? 'Not recorded'} seconds to verify the generated tests.`),
      dataTable(['Metric', 'Existing tests', 'Simple prompt', 'Structured prompt'], R.primary.map((r) => [labelCell(r), r.base(b), pb ? cellFor(r.run(pb)) : 'Not recorded', pc ? cellFor(r.run(pc)) : 'Not recorded'])),
      detailed(['Metric', 'Existing tests', 'Simple prompt', 'Structured prompt'], (r) => [r.base(b), pb ? cellFor(r.run(pb)) : 'Not recorded', pc ? cellFor(r.run(pc)) : 'Not recorded']));
  } else {
    const a = res.formal.B.aggregate, s = res.formal.C.aggregate;
    const nB = res.formal.B.n, nC = res.formal.C.n;
    const runNo = Number(q.get('runno') ?? 0);
    const runTabs = h('div', { class: 'tabs', role: 'tablist' }, [0, 1, 2].map((i) => h('button', { class: 'tab', role: 'tab', type: 'button', 'aria-selected': String(runNo === i), onclick: () => go('results', { phase: 'formal', runno: String(i) }) }, `Run ${i + 1}`)));
    const rb = res.formal.B.runs[runNo], rc = res.formal.C.runs[runNo];
    body.push(h('p', { class: 'muted' }, 'Three repeat runs of each approach to compare coverage, consistency, execution time and cost.'),
      h('p', { class: 'small muted' }, 'Simple and structured columns show the median across three runs, with the range in brackets.'),
      dataTable(['Metric', 'Existing tests', 'Simple prompt', 'Structured prompt'], R.primary.map((r) => [labelCell(r), r.base(b), cellFor(r.agg(a, nB)), cellFor(r.agg(s, nC))])),
      h('div', { class: 'stack' },
        disclosure('Individual runs', { open: q.has('runno') }, runTabs, rb && rc ? dataTable(['Metric', 'Simple prompt', 'Structured prompt'], [...R.primary, ...R.detailed].map((r) => [labelCell(r), cellFor(r.run(rb)), cellFor(r.run(rc))])) : unavailable('Run not recorded.')),
        detailed(['Metric', 'Existing tests', 'Simple prompt', 'Structured prompt'], (r) => [r.base(b), cellFor(r.agg(a, nB)), cellFor(r.agg(s, nC))])));
  }
  const cons = res.consumption;
  const formalB = [...res.formal.B.runs, ...res.formal.C.runs];
  const afterB = res.formal.B.runs.length ? Math.min(...res.formal.B.runs.map((r) => r.confirmedDev)) : null;
  const afterC = res.formal.C.runs.length ? Math.min(...res.formal.C.runs.map((r) => r.confirmedDev)) : null;
  main.append(tabs, ...body,
    section('What the evaluation showed', null, h('div', { class: 'card' },
      h('p', null, `Both approaches improved confirmed test coverage from ${b.confirmedDev} out of ${res.total} to ${Math.min(afterB ?? 0, afterC ?? 0)} out of ${res.total} defined error categories.`),
      h('p', null, `The structured approach produced more consistent test designs and had no rejected tests across the three formal runs. It detected the additional weekend availability error in all three runs, compared with ${res.formal.B.aggregate.blindSpotHeldoutDetected} of ${res.formal.B.n} runs for the simple prompt.`),
      h('p', null, 'The simple prompt cost less and explored a wider range of booking scenarios.'),
      h('p', null, 'Neither approach demonstrated a meaningful verification time advantage.'),
      h('p', { class: 'small muted' }, 'These findings are based on three runs per approach in a simulated integration. They do not establish that either approach is better for every application.'))),
    section('Evaluation cost', null, h('div', { class: 'card' },
      cons ? h('p', null, `The recorded AI consumption for the experiment was approximately $${cons.totalUsd.toFixed(2)} in API equivalent usage, of which approximately $${cons.formalUsd.toFixed(2)} related to the formal evaluation.`) : unavailable('Cost ledger not available.'),
      h('p', null, 'These figures are estimates reported through the AI tooling. They do not represent verified additional account charges.'),
      h('p', null, 'One unmetered call is excluded.'),
      term('API equivalent cost', 'The estimated cost of the AI usage if it were billed through the model’s API. It does not necessarily represent an additional charge to the user’s account.'))),
    section('What has not been established', null, h('div', { class: 'card' },
      h('p', null, 'The evaluation demonstrates improvements in confirmed coverage within the selected simulated integration.'),
      h('p', null, 'It does not establish engineering time savings, reduced maintenance costs, production impact or applicability to other products.'),
      h('p', null, 'The structured approach combines several techniques. The evaluation does not establish which individual technique contributed to its consistency.'))),
    h('div', { class: 'section' }, disclosure('Evaluation methodology and technical notes', null,
      h('h3', null, 'Evidence labels'),
      term('Measured', 'A result recorded during an executed evaluation.'),
      term('Estimated', 'A calculated or approximate value, including API equivalent usage costs.'),
      term('Hypothesis', 'A possible explanation or benefit that has not yet been demonstrated.'),
      h('p', { class: 'small muted' }, 'Counts, detections and times in the tables are measured. Costs are estimated. Which technique drives the structured approach’s consistency is a hypothesis. Engineering time savings and review effort were not measured.'),
      h('p', { class: 'small muted' }, `Reported figures use ${formalB.length} formal runs and ${(res.pilot.B.runs.length + res.pilot.C.runs.length)} pilot runs. Pilot and formal results are shown separately and are not combined.`))));
}

/* ---------- results (summary, with the full evidence below) ---------- */
const SUBNAV = [['results', 'Summary'], ['coverage', 'Coverage analysis'], ['tests', 'Generated tests'], ['verification', 'Verification evidence']];
const subnav = (active) => h('nav', { class: 'subnav', 'aria-label': 'Results views' }, SUBNAV.map(([id, label]) => h('a', { href: `#/${id}`, 'aria-current': id === active ? 'page' : false }, label)));

async function candidateCounts() {
  const runs = ((await api('/api/runs')) ?? []).filter((r) => r.phase === 'formal');
  const data = await Promise.all(runs.map((r) => api(`/api/runs/${r.id}/tests`)));
  if (!runs.length || data.some((d) => !d)) return null;
  let accepted = 0, rejected = 0;
  for (const d of data) { accepted += d.tests.filter((t) => t.status === 'accepted').length; rejected += d.tests.filter((t) => t.status === 'rejected').length + d.staticRejected.length; }
  return { total: accepted + rejected, accepted, rejected };
}

async function results(main, q) {
  const res = await api('/api/results');
  if (!res) return main.append(...header('Evaluation results'), unavailable('Results are not available.'));
  const b = res.baseline, A = res.formal.B.aggregate, S = res.formal.C.aggregate, nB = res.formal.B.n, nC = res.formal.C.n, fp = b.faultsPerSet;
  const frac = (of) => (x) => `${x}/${of}`;
  const cellOf = (agg, f) => h('div', null, h('strong', null, f(agg.median)), agg.min !== agg.max ? h('div', { class: 'small muted' }, `range ${f(agg.min)} to ${f(agg.max)}`) : null);
  const rows = [
    ['Confirmed error category coverage', `${b.confirmedDev}/7`, cellOf(A.confirmedDev, frac(7)), cellOf(S.confirmedDev, frac(7))],
    ['Development faults detected', `${b.devDetected}/${fp}`, cellOf(A.devDetected, frac(fp)), cellOf(S.devDetected, frac(fp))],
    ['Held-out faults detected', `${b.heldoutDetected}/${fp}`, cellOf(A.heldoutDetected, frac(fp)), cellOf(S.heldoutDetected, frac(fp))],
    ['Weekend availability error detected', 'Not exercised', `${A.blindSpotHeldoutDetected}/${nB} runs`, `${S.blindSpotHeldoutDetected}/${nC} runs`],
    ['Median estimated AI usage cost', '$0', cellOf(A.costUsd, (x) => money(x)), cellOf(S.costUsd, (x) => money(x))],
  ];
  const counts = await candidateCounts();
  const detail = [['coverage', 'Coverage analysis', 'Which error categories the existing and generated tests confirm.'], ['tests', 'Generated tests', 'Every candidate test, its source code and its verification outcome.'], ['verification', 'Verification evidence', 'How each test behaved against the correct system and each simulated error.']];
  main.append(...header('Evaluation results', 'How effectively did the generated tests detect errors missed by the existing test suite?'),
    h('div', { class: 'label spaced' }, 'Recorded formal evaluation. Not live execution.'),
    h('div', { class: 'table-wrap spaced', role: 'region', 'aria-label': 'Evaluation comparison', tabindex: '0' }, h('table', { id: 'summary-table' },
      h('thead', null, h('tr', null, ['Metric', 'Existing tests', 'Simple prompt', 'Structured prompt'].map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', null, rows.map(([l, ...cs]) => h('tr', null, h('th', { scope: 'row' }, l), ...cs.map((c) => h('td', null, c))))))),
    h('p', { class: 'small muted spaced' }, 'Evaluation conducted on a simulated hotel booking integration.'),
    h('p', { class: 'small muted spaced' }, `Each AI approach was evaluated across ${nB} runs. Cells show the median across those runs, with the recorded range beneath where runs differed.`),
    h('p', { class: 'interp' }, 'Both approaches improved confirmed coverage. The structured approach was more consistent across the recorded runs, while the simple prompt was less expensive.'),
    h('section', { class: 'sec' }, h('h2', null, 'Technical detail'),
      h('div', { class: 'grid g3' }, detail.map(([id, t, d]) => h('a', { class: 'card tile', href: `#/${id}` }, h('h3', null, t), h('p', { class: 'muted small' }, d)))),
      h('p', { class: 'small muted spaced', id: 'cand-note' }, counts ? `Across six evaluation runs, ${counts.accepted} of ${counts.total} generated test instances passed automated verification.` : null)));
}

/* ---------- walkthrough ---------- */
async function walkthrough(main, q) {
  const w = await api('/api/walkthrough');
  if (!w) return main.append(...header('Walkthrough'), unavailable('Walkthrough evidence is not available.'));
  const rrC = w.rerun?.tests?.find((x) => x.arm === 'C');
  const rrB = w.rerun?.tests?.find((x) => x.arm === 'B');
  const f = rrC?.findings?.[0];
  const srcs = { B: w.tests?.B ? await api(`/api/runs/${w.tests.B.run}/source?file=${encodeURIComponent(w.tests.B.file)}`) : null, C: w.tests?.C ? await api(`/api/runs/${w.tests.C.run}/source?file=${encodeURIComponent(w.tests.C.file)}`) : null };
  const wk = w.weekend3;
  const adultsTwo = w.tests?.C?.searches?.[0]?.split('|')[2] ?? '2';
  const step = (n, title, ...kids) => h('li', { class: 'wstep' }, h('div', { class: 'stepno' }, n), h('div', { class: 'wbody' }, h('h2', null, title), ...kids));
  const compare = () => {
    const blocks = { B: srcs.B ? codeBlock(srcs.B, w.tests.B.line) : unavailable('Source unavailable.'), C: srcs.C ? codeBlock(srcs.C, w.tests.C.line) : unavailable('Source unavailable.') };
    const panes = { B: h('div', { hidden: false }, blocks.B), C: h('div', { hidden: true }, blocks.C) };
    const btns = {};
    const show = (k) => { for (const x of ['B', 'C']) { panes[x].hidden = x !== k; btns[x].setAttribute('aria-selected', String(x === k)); } panes[k].querySelector('pre')?.dispatchEvent(new Event('x')); };
    for (const [k, l] of [['B', 'Simple prompt'], ['C', 'Structured prompt']]) btns[k] = h('button', { class: 'tab', role: 'tab', type: 'button', 'aria-selected': String(k === 'B'), onclick: () => show(k) }, l);
    return h('div', null,
      h('dl', { class: 'kv' }, h('dt', null, 'Simple prompt'), h('dd', null, 'The generated test checks multiple booking scenarios, including weekend pricing for two adults.'), h('dt', null, 'Structured prompt'), h('dd', null, 'The generated test focuses on the missing weekend pricing scenario for two adults.')),
      h('p', { class: 'small muted' }, `Pilot runs. The simple prompt test sends ${w.tests?.B?.searchCount ?? 'an unrecorded number of'} searches and the structured prompt test sends ${w.tests?.C?.searchCount ?? 'an unrecorded number of'}. Test length does not indicate how easy a test is to maintain.`),
      h('div', { class: 'tabs', role: 'tablist' }, btns.B, btns.C), panes.B, panes.C);
  };
  main.append(...header('Walkthrough', 'In this example, I used the accelerator to assess test coverage for a hospitality booking system and verify that room prices were displayed correctly.'),
    h('div', { class: 'card section' },
      h('p', { class: 'label' }, 'Example Lodge. Simulated booking integration.'), h('p', null, h('strong', null, f?.room ?? 'Garden Twin Room')), h('p', { class: 'muted' }, `Weekend booking for ${words(Number(adultsTwo))} adults`),
      f ? h('div', { class: 'grid g2 spaced' }, h('div', { class: 'price ok' }, h('div', { class: 'label' }, 'Expected price'), h('div', { class: 'v' }, kes(f.expected))), h('div', { class: 'price bad' }, h('div', { class: 'label' }, 'Incorrect price'), h('div', { class: 'v' }, kes(f.actual)))) : unavailable('Re run evidence unavailable.')),
    h('ol', { class: 'wsteps', id: 'wt' },
      step('01', 'What should happen?', h('p', null, 'The booking platform should display the correct price for the selected room, dates and number of guests.')),
      step('02', 'Why did the existing test miss the error?',
        h('p', null, `The existing weekend test searches for ${words(wk?.adults ?? 3)} adults. The Garden Twin Room accommodates only ${words(w.gtrMaxOccupancy ?? 2)} adults, so the affected room is excluded from the search.`),
        h('p', null, 'The existing tests pass because they never check the incorrect price.'),
        disclosure('View existing test details', null,
          wk ? h('dl', { class: 'kv' }, h('dt', null, 'Existing weekend search'), h('dd', null, `${stayLabel(wk.checkIn, wk.checkOut)}, ${wk.adults} adults`), h('dt', null, 'Offers returned'), h('dd', null, wk.offers.join(', '))) : unavailable('Contract summary unavailable.'),
          w.existingWeekendF08Class ? h('p', { class: 'small muted' }, `Record for the existing weekend test under the weekend pricing error: ${w.existingWeekendF08Class === 'correct-pass' ? 'passes, as the independent model also predicts' : w.existingWeekendF08Class}.`) : null,
          w.blindSpot ? h('p', { class: 'small' }, `Coverage gap reference: ${w.blindSpot.id}.`) : null,
          w.fault ? h('p', { class: 'small' }, `Simulated error ${w.fault.short}: ${w.fault.description}`) : null)),
      step('03', 'What was missing?', h('p', null, 'A weekend pricing test for two adults.')),
      step('04', 'What did the accelerator do?', h('p', null, 'The accelerator identified the missing scenario and used AI to create an additional automated test.'),
        disclosure('View generated tests', null, compare(), h('div', { class: 'actions' }, link('tests', 'Open the Generated Tests page', 'btn', { phase: 'pilot' })))),
      step('05', 'Did the new test work?',
        h('p', null, 'The test passed when the simulated system was working correctly.'), h('p', null, 'When the incorrect price was introduced, the test detected the error.'),
        h('div', { class: 'outcomes' }, h('div', null, 'Correct system behaviour: ', badge(rrC?.healthy === 'passed' ? 'ok' : 'neutral', rrC?.healthy === 'passed' ? 'Passed' : 'Not recorded')), h('div', null, 'Incorrect pricing: ', badge(rrC?.underFault === 'failed' ? 'ok' : 'neutral', rrC?.underFault === 'failed' ? 'Error detected' : 'Not recorded'))),
        disclosure('View verification evidence', null,
          h('p', null, 'The room only rate was deliberately reduced to one tenth of its correct value for bookings that include a weekend night.'),
          f ? h('div', { class: 'grid g2' },
            h('div', { class: 'card' }, h('div', { class: 'label' }, 'Correct system behaviour'), h('p', null, `Expected price: ${kes(f.expected)}`), h('p', null, `Price shown: ${kes(f.expected)}`), h('p', { class: 'small muted' }, 'Inferred value. The test asserts that no price mismatch occurs and it passed.')),
            h('div', { class: 'card' }, h('div', { class: 'label' }, 'Incorrect pricing introduced'), h('p', null, `Expected price: ${kes(f.expected)}`), h('p', null, `Price shown: ${kes(f.actual)}`), h('p', { class: 'small muted' }, 'Directly observed value, reported by the checker as a pricing mismatch.'))) : unavailable('Re run evidence unavailable.'),
          rrC && rrC.findings.length > 1 ? h('p', { class: 'small muted' }, `This test checks ${rrC.findings.length} weekend searches and detects the same error in each: ${rrC.findings.map((x) => `${stayLabel(x.checkIn, x.checkOut)} (${kes(x.actual)} against ${kes(x.expected)})`).join('; ')}.`) : null,
          rrB && rrB.findings?.length ? h('p', { class: 'small muted' }, `The simple prompt test reports ${rrB.findings.length} weekend ${rrB.findings.length === 1 ? 'search' : 'searches'} with the same error.`) : null,
          w.tests?.C ? h('dl', { class: 'kv' }, h('dt', null, 'Finding code'), h('dd', null, 'PRICE_MISMATCH'), h('dt', null, 'Simulated error'), h('dd', null, w.fault ? `${w.fault.short}` : 'Not recorded'), h('dt', null, 'Fails as intended under'), h('dd', null, w.tests.C.cells.filter((c) => c.class === 'specific-detect').map((c) => c.short).join(', ')), h('dt', null, 'Passes under'), h('dd', null, `${w.tests.C.cells.filter((c) => c.class === 'correct-pass').length} other simulated errors that do not affect it`)) : null,
          w.tests?.C ? h('div', { class: 'actions' }, link('verification', 'Open the full verification results', 'btn', { run: w.tests.C.run })) : null)),
      step('06', 'What was the outcome?', h('p', null, 'The generated test met the automated acceptance criteria and is available for engineering review.'),
        h('div', { class: 'outcomes' }, h('div', null, badge(w.tests?.C?.status === 'accepted' ? 'ok' : 'neutral', w.tests?.C?.status === 'accepted' ? 'Accepted by automated verification' : 'Not available')), h('div', null, 'Available for engineering review')),
        h('p', { class: 'small muted' }, 'Automated verification provides evidence that the test detects the intended error. An engineer must still decide whether to adopt it.'))),
    h('div', { class: 'section' }, disclosure('Technical details', null,
      w.contract ? h('dl', { class: 'kv' }, h('dt', null, 'Original business contract'), h('dd', null, `${w.contract.rooms.map((r) => `${r.name} (up to ${r.maxOccupancy} adults)`).join(' and ')}. ${w.contract.searches.length} searches: ${w.contract.searches.map((s) => `${stayLabel(s.checkIn, s.checkOut)} for ${s.adults} adults`).join(' and ')}.`)) : unavailable('Contract summary unavailable.'),
      h('dl', { class: 'kv' }, h('dt', null, 'Coverage gap'), h('dd', null, w.blindSpot?.id ?? 'Not recorded'), h('dt', null, 'Simulated error'), h('dd', null, w.fault ? `${w.fault.short}: ${w.fault.description}` : 'Not recorded'), h('dt', null, 'Finding code'), h('dd', null, 'PRICE_MISMATCH')))));
}

/* ---------- get started ---------- */
const KIND = { auto: ['neutral', 'Deterministic'], ai: ['info', 'AI generation'], human: ['human', 'Engineer decision'] };
const hflow = (steps) => h('ol', { class: 'hflow', id: 'arch-flow' }, steps.flatMap(([t, tag], i) => [i ? h('li', { class: 'harrow', 'aria-hidden': 'true' }, icon('arrow')) : null, h('li', { class: 'hnode' }, h('strong', null, t), h('span', { class: 'tag' }, badge(KIND[tag][0], KIND[tag][1])))]));
const cmd = (text) => codeBlock(text, null, 'Copy command');
const col = (title, items) => h('div', { class: 'card' }, h('h3', null, title), h('ul', null, items.map((x) => h('li', null, x))));

async function start(main) {
  const intro = header('Use the accelerator', 'Understand how it works, reproduce the example and explore how it could fit into an existing engineering workflow.');
  const how = h('section', { class: 'sec', id: 'how' }, h('h2', null, 'How it works'),
    h('p', { class: 'muted' }, 'Analysis and verification are deterministic rules. AI is used only to generate candidate tests.'),
    hflow([['Project configuration and existing tests', 'auto'], ['Coverage analysis', 'auto'], ['Identified testing gaps', 'auto'], ['AI-generated candidate tests', 'ai'], ['Independent automated verification', 'auto'], ['Results and evidence', 'auto'], ['Engineer review', 'human']]),
    disclosure('Detailed architecture and components', null,
      h('dl', { class: 'kv' }, [
        ['Project configuration', 'Defines the business rules, expected system behaviour, existing tests and simulated errors.'],
        ['Coverage analysis', 'Examines existing tests to determine which defined scenarios are covered and where gaps exist.'],
        ['Test generation', 'Uses AI to create additional automated tests for the identified gaps. Two approaches are available: a simple prompt and a structured prompt.'],
        ['Test verification', 'Runs generated tests against correct system behaviour and selected simulated errors.'],
        ['Results and evidence', 'Records test outcomes, coverage improvements and reasons for accepting or rejecting generated tests.'],
        ['Engineering review', 'Allows engineers to inspect the proposed tests and supporting evidence before deciding whether to adopt them.'],
      ].flatMap(([n, d]) => [h('dt', null, n), h('dd', null, d)])),
      h('p', { class: 'small muted' }, 'Technologies: Node.js, TypeScript, Playwright, the claude CLI for generation, JSON evidence files, and a plain HTML, CSS and JavaScript interface.')),
    disclosure('Technical limitations', null, h('ul', null, ['Evaluation against a simulated system, with a limited fault model.', 'Small evaluation sample.', 'Expected values share the simulator PMS source.', 'Automated acceptance shows behaviour against selected faults, not comprehensive quality.', 'Isolation was verified only for selected behaviours and synthetic decoys.', 'The structured approach combines several techniques. The evaluation does not establish which individual technique contributed to its consistency.', 'No measured human productivity, engineering review or maintenance time savings.', 'Reusability outside the existing adapter remains unverified.'].map((x) => h('li', null, x)))));

  const adapt = h('section', { class: 'sec', id: 'adapt' }, h('h2', null, 'Adapt it to your project'),
    h('div', { class: 'grid g3 io' },
      col('Inputs', ['Business rules and requirements.', 'Existing automated tests.', 'Project-specific configuration.']),
      col('Accelerator', ['Analyse coverage.', 'Identify missing scenarios.', 'Generate candidate tests.', 'Verify effectiveness.']),
      col('Outputs', ['Identified coverage gaps.', 'Candidate automated tests.', 'Verification evidence.'])),
    disclosure('Technical configuration', null,
      h('p', { class: 'small muted' }, 'The configuration file points to:'),
      h('dl', { class: 'kv' }, [
        ['contract', 'The business rules file: rooms, rates and the searches the system must answer correctly.'],
        ['findingCodes', 'The error categories the checker can report.'],
        ['existingTests, generatedDir', 'Where the current tests live and where candidate tests are written.'],
        ['faultRegistries', 'Development and held-out simulated errors used to verify tests.'],
        ['gateConfig, probeDir', 'The Playwright configuration that runs tests against the correct system and each simulated error.'],
        ['candidateSearches', 'Extra scenarios the generator may use.'],
        ['protected, forbiddenPatterns, generatorVisible', 'Which files are hash protected, which text must never appear, and what the AI is allowed to see.'],
      ].flatMap(([n, d]) => [h('dt', null, h('span', { class: 'inline-code' }, n)), h('dd', null, d)])),
      h('p', { class: 'small muted' }, 'Source files: qe-accelerator/adapters/<project>/accelerator.config.json, qe-accelerator/core/ (coverage analysis and gate), qe-accelerator/ai/ (generation and prompts), qe-accelerator/README.md.')));

  const run = h('section', { class: 'sec', id: 'run' }, h('h2', null, 'Run locally'),
    h('p', { class: 'muted' }, h('span', { class: 'badge ok' }, 'No cost'), ' View the recorded results. Read only, at http://127.0.0.1:4173/.'),
    cmd('node qe-accelerator/ui/server.mjs'),
    h('p', { class: 'muted' }, h('span', { class: 'badge ok' }, 'No cost'), ' Run the deterministic verification of this interface. No AI and no network.'),
    cmd('node qe-accelerator/ui/verify.mjs'),
    disclosure('Detailed setup instructions', null,
      h('p', null, h('strong', null, 'Prerequisites. '), 'Node 25 and the Playwright and TypeScript already installed in node_modules. The accelerator itself has no dependencies. Run commands from the directory that contains the qe-accelerator folder and its node_modules. If node_modules is missing, install the host project\'s existing dependencies:'),
      cmd('npm install'),
      h('p', null, 'Set QE_UI_PORT to serve the interface on another port. Analysis and gate commands also run without AI or network access. They start Playwright runs, can take minutes (the gate self test is about five minutes) and write evidence files under qe-accelerator/evaluation:'),
      cmd('node qe-accelerator/cli.mjs preflight\nnode qe-accelerator/cli.mjs selftest\nnode qe-accelerator/cli.mjs analyse\nnode qe-accelerator/cli.mjs gate --dir path/to/draft-specs --arm X --run 1'),
      h('p', null, h('span', { class: 'badge warn' }, 'Costs money'), ' Generating new tests with AI is not run by this interface. It needs the claude CLI signed in on your machine and an approved budget in qe-accelerator/evaluation/budget.json. The recorded formal runs cost roughly $0.16 to $0.27 each in API-equivalent terms. The command refuses to start without --confirm-spend, a model and a per-run cap:'),
      cmd('node qe-accelerator/cli.mjs evaluate --phase formal --arms B,C --runs 1 --model <model> --run-cap <usd> --confirm-spend'),
      h('p', { class: 'small muted' }, 'The evaluation commands depend on the simulated integration under tests/integration of the host project.')));

  const next = h('section', { class: 'sec', id: 'next' }, h('h2', null, 'What’s next'),
    h('p', { class: 'muted' }, 'I’m exploring how the accelerator could become part of an engineering team’s existing development and testing workflow.'),
    h('div', { class: 'label caps spaced' }, 'Areas for further development and experimentation'),
    h('div', { class: 'grid g2 plain nextgrid' }, [
      ['Engineering integrations', 'Connect requirements, repositories and commonly used test management tools.'],
      ['Continuous quality checks', 'Assess coverage and testing gaps within CI/CD and pull request workflows.'],
      ['Agentic testing', 'Explore agents that investigate coverage gaps and recommend verification activities.'],
      ['AI evaluation and observability', 'Use Phoenix and OpenTelemetry to evaluate, trace and understand AI-assisted testing workflows.'],
    ].map(([t, d]) => h('div', null, h('h3', null, t), h('p', { class: 'muted' }, d)))));
  main.append(...intro, how, adapt, run, next);
}

/* ---------- render ---------- */
const VIEWS = { overview: demo, coverage, tests, verification, results, walkthrough, start };
const TITLES = { overview: 'Overview', coverage: 'Coverage analysis', tests: 'Generated tests', verification: 'Verification evidence', results: 'Results', walkthrough: 'Step by step walkthrough', start: 'Get started' };
const ALIAS = { demo: 'overview', architecture: 'start' };
let lastView = null;
async function render() {
  const { view, q } = route();
  if (ALIAS[view]) { if (view === 'architecture' && !q.has('s')) q.set('s', 'how'); return go(ALIAS[view], Object.fromEntries(q)); }
  const name = VIEWS[view] ? view : 'overview';
  const y = lastView === name && !q.has('s') ? window.scrollY : 0;
  drawNav(name);
  document.title = `${TITLES[name]} · QE Accelerator`;
  const main = document.getElementById('main');
  main.replaceChildren();
  try { await VIEWS[name](main, q); } catch (e) { console.error(e); main.replaceChildren(unavailable('This view could not be loaded.')); }
  lastView = name;
  window.scrollTo(0, y);
  if (q.get('s')) scrollToSection(q.get('s'));
}
window.addEventListener('hashchange', render);
render();
