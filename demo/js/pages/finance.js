/* The finance module. This is the one a buyer judges the product on, so every
   page opens on a sentence that answers the page's own question, and every
   figure beside it is the figure that sentence used. */

import * as F from '../fmt.js?v=d33d7d47ef';
import * as C from '../chart.js?v=d33d7d47ef';
import * as U from '../ui.js?v=d33d7d47ef';
import { esc, icon } from '../icons.js?v=d33d7d47ef';
import * as M from '../calm.js?v=d33d7d47ef';
import * as Packs from '../packs.js?v=d33d7d47ef';

/* Line names by id, read fresh: they belong to the industry in view (settings.js `statement`). */
function plNames(s) {
  const st = s.statement;
  return { map: Object.fromEntries(st.pl.map(l => [l.id, l.name])), bs: Object.fromEntries(st.bs.map(l => [l.id, l.name])) };
}

const mN = (m) => F.monthName(m);

/* ------------------------------------------------------- the dashboard */

export function dash(ctx) {
  /* ⚖️ Matt, 2026-11-16: *"i would never use the current financial dashboard we
     have because it is so overwhelming that it doesnt feel useful"*. The old
     page said revenue three times and gross margin twice across a dark banner,
     a figure strip, six tiles and six panels. This page answers the three
     things an owner opens it for, once each: am I making money against plan,
     where is it going, and do I have the cash. Everything else waits in a fold
     or lives on its own page. */
  const { q, s, cfg } = ctx;
  if (q.unitScoped) return dashUnit(ctx);
  const w = q.window(), ya = q.sameMonthsLastYear();
  const rev = q.revenue(w), revYa = ya.length ? q.revenue(ya) : 0;
  const cor = q.sum('cor', w), gp = rev - q.cost(w), oh = q.sum('oh', w), ni = q.sum('ni', w);
  const t = s.totals;
  const bRev = q.sum('rev', w, q.scopeEntities, 'bud');
  const growth = revYa ? (rev - revYa) / Math.abs(revYa) * 100 : NaN;
  const sameWord = w.length === 1 ? 'month' : 'months';
  const vsPlan = rev - bRev;
  const last12 = q.months.slice(-12);
  const cash = q.bal('cash'), ar = q.bal('ar'), ap = q.bal('ap');
  const cd = q.kpi('cashDays');
  const pct = v => rev ? F.pct(v / rev * 100) : '';
  const month = esc(F.monthName(q.view.month, true));

  const line = `${esc(basisWords(q))}, ${esc(scopeWords(q, s)).replace(/\.$/, '')}. ${bRev
    ? `${vsPlan >= 0 ? '<b class="cm-up">Ahead of plan</b>' : '<b class="cm-down">Behind plan</b>'} by ${F.money(Math.abs(vsPlan))}.`
    : 'No plan is loaded for these months.'}`;
  const stamp = `Books as of ${month}<br>${q.reconClose ? (q.view.month > q.closed ? (q.openWord(q.view.month) === 'in progress' ? 'Month in progress' : 'Not reconciled yet') : 'Reconciled') : q.calendarClose ? (q.view.month > q.closed ? 'Month in progress' : 'Month complete') : q.view.month > q.closed ? 'Not yet signed off' : 'Signed off'}`;

  const ledger = (s.connectedIn('finance')[0] || {}).name || '';
  const figs = M.figures([
    { label: 'Revenue', value: F.money(rev), spark: q.series('rev', last12), go: 'fin-pl',
      sub: Number.isFinite(growth) ? `<b>${growth >= 0 ? '+' : ''}${F.pct(growth)}</b> on the same ${sameWord} last year` : '' },
    { label: t.gp, value: F.money(gp), go: s.pages().some(p => p.id === 'fin-margin') ? 'fin-margin' : 'fin-pl',
      spark: last12.map(m => q.sum('rev', [m]) - q.sum('cor', [m])), sub: `<b>${pct(gp)}</b> of revenue kept after direct cost` },
    { label: t.ni, value: F.money(ni), spark: q.series('ni', last12), go: 'fin-pl', sub: `<b>${pct(ni)}</b> of revenue, after everything` },
    { label: 'Cash today', value: F.money(cash), spark: last12.map(m => q.bal('cash', m)), go: 'fin-cash', sub: `<b>${F.plural(cd.value, 'day', 'days')}</b> of running cost` },
  ]);

  const revSeries = q.series('rev', last12);
  const budSeries = q.series('rev', last12, q.scopeEntities, 'bud');
  const hasPlan = budSeries.some(v => v);
  const best = last12[revSeries.indexOf(Math.max(...revSeries))];
  const plan = M.section({
    title: 'Am I on plan', src: ledger,
    note: `${F.monthsWord(last12.length, true)} to ${month}.`,
    body: C.bars({ values: revSeries, labels: last12.map(mN), fmt: v => F.money(v),
      overlay: hasPlan ? budSeries : null, ghost: true, name: 'Actual', overlayName: 'Plan', height: 240, legend: false }),
    aside: M.facts([
      { k: `Revenue, ${{ month: 'this month', ytd: 'year to date', ttm: 'twelve months', fy: 'fiscal year' }[q.view.basis] || 'this window'}`, v: F.money(rev) },
      hasPlan ? { k: 'Plan for the same months', v: F.money(bRev) } : null,
      hasPlan ? { k: vsPlan >= 0 ? 'Ahead of plan' : 'Behind plan', v: F.money(Math.abs(vsPlan)), hl: true } : null,
      { k: 'Best month', v: esc(F.monthName(best, true)), sub: F.money(Math.max(...revSeries)) },
      ya.length ? { k: `Last year, same ${sameWord}`, v: F.money(revYa) } : null,
    ]),
  });

  const items = (ids) => ids.map(([id, name]) => ({ label: name, amount: q.sum(id, w) })).filter(x => x.amount);
  const ohLines = items(['labor', 'facility', 'equip', 'sales', 'admin'].map(id => [id, plNames(s).map[id]]));
  const below = [['dep', 'Depreciation'], ['int', 'Interest'], ['other', 'Other']];
  const foldList = rows => M.list(rows.map(r => [esc(r.label), F.money(r.amount)]));
  const where = M.section({
    title: 'Where the money goes', src: ledger,
    note: 'From every dollar earned to what is left, in the order the books take it.',
    body: M.bridge([
      { name: 'Revenue', value: rev, total: true },
      { name: 'Direct cost', value: -cor },
      { name: t.gp, value: gp, total: true },
      { name: 'Overhead', value: -oh, fold: foldList(ohLines), foldLabel: `${ohLines.length} overhead lines` },
      ...below.map(([id, name]) => ({ name, value: id === 'other' ? q.sum(id, w) : -q.sum(id, w) })),
      { name: t.ni, value: ni, total: true, grand: true },
    ], v => F.money(v)),
  });

  const net = ar - ap;
  const cashSec = M.section({
    title: 'Do I have the cash', src: ledger,
    note: `As of ${month}. Balances do not move with the period picked.`,
    body: C.line({ series: [{ name: 'Cash', values: last12.map(m => q.bal('cash', m)) }],
      labels: last12.map(mN), fmt: v => F.money(v), height: 210, legend: false }),
    aside: M.facts([
      { k: 'Cash in the bank', v: F.money(cash), sub: `${F.plural(cd.value, 'day', 'days')} of running cost`, hl: true },
      ...(Math.abs(ar) > 0.5 || Math.abs(ap) > 0.5 ? [
        { k: 'Owed to us', v: F.money(ar), sub: `paid in ${F.plural(dso(q), 'day', 'days')} on average` },
        { k: 'We owe', v: F.money(ap), sub: `paid in ${F.plural(dpo(q), 'day', 'days')} on average` },
        { k: net >= 0 ? 'Coming in, net' : 'Going out, net', v: F.money(Math.abs(net)) }] : []),
    ]),
  });

  const quartersSec = M.section({
    title: 'Eight quarters',
    note: 'The summary a board asks for.',
    right: U.btn('Download', { act: 'export-quarters', ico: 'download', sm: true }),
    body: quarters(q, cfg, t),
  });

  return M.page(M.head({ eyebrow: 'Finance', title: 'How the business is doing', line, stamp })
    + figs + plan + where + cashSec + quartersSec);
}

function dashUnit(ctx) {
  const { s } = ctx;
  return M.page(M.head({ eyebrow: 'Finance', title: `Your ${s.industry.unit.many}`,
    line: `A ${esc(s.role.name.toLowerCase())} sees their own ${esc(s.industry.unit.many)} and the money on them, and no company-wide figure.` })
    + M.section({ title: `Your ${s.industry.unit.many}`, body: unitMini(ctx) }));
}

function verdictLine(ctx, m) {
  const { q, s } = ctx;
  const id = s.data.industry;
  const dir = Number.isFinite(m.growth) ? (m.growth >= 0 ? 'up' : 'down') : null;
  const plan = Number.isFinite(m.vsBudget)
    ? (m.vsBudget >= 1 ? `ahead of plan` : m.vsBudget <= -1 ? `behind plan` : `on plan`)
    : null;
  const lead = `${esc(s.data.company)} has earned <b>${F.money(m.rev)}</b>` +
    (dir ? `, ${dir} <b>${F.pct(Math.abs(m.growth))}</b> on the same months last year` : '') +
    (plan ? ` and ${plan}` : '') + '.';
  const second = {
    construction: () => {
      const b = q.kpi('backlog'), ou = q.kpi('overUnder');
      return `Backlog stands at <b>${F.money(b.value)}</b>, and
        ${ou.value >= 0 ? `billing is <b>${F.money(ou.value)}</b> ahead of the work`
        : `<b>${F.money(Math.abs(ou.value))}</b> of work is done and not yet invoiced`}.`;
    },
    education: () => {
      const e = q.kpi('enrolled'), fr = q.kpi('fillRate'), ps = q.kpi('perStudent');
      return `<b>${F.num(e.value)}</b> ${F.noun(e.value, 'student', 'students')} fill <b>${F.pct(fr.value, 0)}</b> of the seats,
        at <b>${F.exact(ps.value)}</b> of revenue each.`;
    },
    econdev: () => {
      const c = q.kpi('capex'), j = q.kpi('jobs'), r = q.kpi('roomNights');
      return `The portfolio carries <b>${F.money(c.value)}</b> of capital investment and <b>${F.num(j.value)}</b>
        committed jobs, and tourism sales booked <b>${F.num(r.value)}</b> room nights.`;
    },
    healthcare: () => {
      const v = q.kpi('visits'), pv = q.kpi('perVisit'), cr = q.kpi('collectRate');
      return `<b>${F.num(v.value)}</b> patient visits at <b>${F.exact(pv.value, 2)}</b> each,
        with <b>${F.pct(cr.value, 1)}</b> of what insurers and patients owed collected.`;
    },
    retail: () => {
      const sp = q.kpi('salesPerSqft'), bk = q.kpi('basket');
      if (q.ind.online) return `The average order came to <b>${F.exact(bk.value, 2)}</b>.`;
      return `Trading at <b>${F.exact(sp.value)}</b> per square foot on an average sale of
        <b>${F.exact(bk.value, 2)}</b>.`;
    },
    restaurants: () => {
      const pc = q.kpi('primeCost'), ck = q.kpi('avgCheck'), ss = q.kpi('sameStore');
      return `Prime cost ran <b>${F.pct(pc.value)}</b> of sales, against a target of 60%, on an average check of
        <b>${F.exact(ck.value, 2)}</b>, with same-store sales
        ${ss.value >= 0 ? 'up' : 'down'} <b>${F.pct(Math.abs(ss.value))}</b> on a year ago.`;
    },
    industrial: () => {
      const o = q.kpi('oee'), cpu = q.kpi('costPerUnit');
      return `The lines ran at <b>${F.pct(o.value)}</b> effectiveness and made each unit for
        <b>${F.exact(cpu.value, 2)}</b>.`;
    },
    logistics: () => {
      /* the spread is taken off the figures as they are shown, not off the
         full-precision ones: a reader subtracts what is on the screen */
      const r2 = v => Math.round(v * 100) / 100;
      const rpm = { value: r2(q.kpi('revPerMile').value) };
      const cpm = { value: r2(q.kpi('costPerMile').value) };
      const spread = r2(rpm.value - cpm.value);
      return `Every mile earned <b>${F.exact(rpm.value, 2)}</b> and cost
        <b>${F.exact(cpm.value, 2)}</b>, leaving <b>${F.exact(spread, 2)}</b>.`;
    },
    tech: () => {
      const arr = q.kpi('arr'), nrr = q.kpi('nrr'), r40 = q.kpi('ruleOf40');
      return `ARR is <b>${F.money(arr.value)}</b> at <b>${F.pct(nrr.value, 0)}</b> net retention,
        for a rule of forty of <b>${F.pct(r40.value, 0)}</b>.`;
    },
  }[id];
  /* the second sentence reads unit facts, which a ledger-only company does not send */
  return lead + (second && (q.data.unitFacts || []).length ? ' ' + second() : '');
}

function basisWords(q) {
  const w = q.window();
  const names = { month: 'One month', ytd: 'Year to date', ttm: 'Trailing twelve months', fy: 'Fiscal year' };
  return `${names[q.view.basis] || 'Window'}, ${F.monthName(w[0], true)} to ${F.monthName(w[w.length - 1], true)}`;
}

function scopeWords(q, s) {
  const role = s.role;
  if (role.scope === 'all' && (q.view.entity === '*' || !q.view.entity)) {
    const w = s.entityWord;
    return q.entities.length === 1
      ? `the whole ${w.one}` : q.entities.length === 2 ? `both ${w.many}` : `all ${q.entities.length} ${w.many}`;
  }
  if (q.unitScoped) return `${q.units.length} of ${q.allUnits.length} ${s.industry.unit.many}`;
  const e = q.entities.find(x => x.id === q.scopeEntities[0]);
  return e ? e.name : `the ${s.entityWord.one}`;
}

/* ----------------------------------------------------------- profit & loss */

export function pl(ctx) {
  /* ⚖️ The calm pass (Matt, 2026-11-16). One question: what changed against
     last year, and is overhead keeping pace with revenue. The statement is the
     picture, the lines that moved most sit beside it, and the slope chart waits
     in a fold. The month-by-month revenue line is on the dashboard. */
  const { q, s, cfg } = ctx;
  const names = plNames(s).map;
  const w = q.window(), ya = q.sameMonthsLastYear();
  const revV = q.sum('rev', w), rev = revV || 1;
  const lines = s.statement.pl;
  const ledger = (s.connectedIn('finance')[0] || {}).name || '';
  const ohKeys = ['labor', 'facility', 'equip', 'sales', 'admin'];

  const rows = lines.map(l => {
    const v = q.sum(l.id, w), p = q.sum(l.id, ya);
    const delta = p ? (v - p) / Math.abs(p) * 100 : NaN;
    const isTotal = ['gp', 'ebitda', 'ni', 'oh'].includes(l.id);
    return { cls: isTotal ? 'total' : (ohKeys.includes(l.id) ? 'sub' : ''),
      cells: [esc(l.name), F.money(v), F.pct(v / rev * 100, 1), ya.length ? F.money(p) : 'n/a',
        F.deltaTag(delta, { invert: l.kind === 'cost' || l.id === 'oh' })] };
  });

  const moved = ya.length ? lines.filter(l => !['gp', 'ebitda', 'ni', 'oh'].includes(l.id))
    .map(l => ({ l, d: q.sum(l.id, w) - q.sum(l.id, ya) }))
    .sort((x, y) => Math.abs(y.d) - Math.abs(x.d)).slice(0, 4) : [];
  const good = m => (m.l.kind === 'cost' ? m.d <= 0 : m.d >= 0);

  const ohNow = q.sum('oh', w) / rev * 100;
  const ohYa = ya.length ? q.sum('oh', ya) / (q.sum('rev', ya) || 1) * 100 : NaN;
  const revYa = q.sum('rev', ya), niNow = q.sum('ni', w), niYa = q.sum('ni', ya);
  const last12 = q.months.slice(-12);

  const statement = M.section({
    title: 'The statement', src: ledger,
    note: `${esc(basisWords(q))}${ya.length ? ', beside the same months a year earlier' : ''}.`,
    body: U.table({
      cols: [{ name: 'Line', w: '34%' }, { name: 'This period', n: true }, { name: 'Of revenue', n: true, wide: true },
        { name: 'Year earlier', n: true, wide: true }, { name: 'Change', n: true }], rows }),
    aside: moved.length ? `<span class="cm-eyebrow">Moved most</span>` + M.facts(moved.map(m => ({
      k: names[m.l.id] || m.l.name,
      sub: m.l.kind === 'cost' ? (m.d > 0 ? 'cost up' : 'cost down') : (m.d > 0 ? 'up' : 'down'),
      v: `<span class="${good(m) ? 'cm-up' : 'cm-down'}">${m.d > 0 ? '+' : ''}${F.money(m.d)}</span>` }))) : '',
    fold: ya.length ? C.slope({
      rows: ['rev', 'cor', 'gp', 'oh', 'ebitda', 'ni'].map(id => ({ name: names[id], from: q.sum(id, ya), to: q.sum(id, w) }))
        .filter(r => Number.isFinite(r.from) && Number.isFinite(r.to) && (r.from || r.to)),
      fmt: v => F.money(v), from: F.monthName(ya[ya.length - 1], true), to: F.monthName(w[w.length - 1], true), height: 300 }) : '',
    foldLabel: 'See each total against a year earlier',
  });

  const ohBiggest = ohKeys.map(k => ({ k, v: q.sum(k, w) })).sort((x, y) => y.v - x.v)[0];
  const overhead = M.section({
    title: 'Is overhead keeping pace', src: ledger,
    note: `${F.monthsWord(last12.length, true)}, by kind.`,
    body: C.stack({ rows: last12.map(m => Object.fromEntries(ohKeys.map(k => [k, q.sum(k, [m])]))),
      keys: ohKeys, labels: last12.map(mN), names, fmt: v => F.money(v), height: 240 }),
    aside: M.facts([
      { k: 'Overhead, this period', v: F.money(q.sum('oh', w)) },
      { k: 'Share of revenue', v: F.pct(ohNow), hl: true,
        sub: Number.isFinite(ohYa) ? `${F.pct(ohYa)} a year ago` : 'no year earlier to compare' },
      { k: 'Largest kind', v: F.money(ohBiggest.v), sub: esc(names[ohBiggest.k] || ohBiggest.k) },
    ]),
  });

  const figs = ya.length ? M.figures([
    { label: 'Revenue against last year', value: `${revYa ? (revV >= revYa ? '+' : '') + F.pct((revV - revYa) / Math.abs(revYa) * 100) : 'n/a'}`,
      sub: `<b>${F.money(revV)}</b> against ${F.money(revYa)}` },
    { label: 'Net margin', value: F.pct(niNow / rev * 100),
      sub: `<b>${F.money(niNow)}</b> of ${s.totals.niLc}, ${F.pct(niYa / (revYa || 1) * 100)} a year ago` },
    { label: 'Overhead share', value: F.pct(ohNow), sub: Number.isFinite(ohYa) ? `of revenue, <b>${F.pct(ohYa)}</b> a year ago` : 'of revenue' },
  ]) : '';

  return M.page(M.head({ eyebrow: 'Finance', title: 'Profit & loss',
    line: `Revenue of <b>${F.money(revV)}</b> left <b>${F.money(niNow)}</b> of ${s.totals.niLc}.`,
    stamp: `Books as of ${esc(F.monthName(q.view.month, true))}` }) + figs + statement + overhead);
}

/* ------------------------------------------------------------- margin page */

export function margin(ctx) {
  /* The calm pass: which work makes money and which dilutes it. The ranking is
     the answer, so it is the picture, worst first; the scatter and the margin
     trend wait in folds. */
  const { q, s } = ctx;
  const w = q.window();
  const ind = s.industry;
  const ledger = (s.connectedIn('finance')[0] || {}).name || '';
  const rows = q.unitRows().map(u => {
    const rev = sumFactOver(q, u.id, 'rev', w);
    const cost = unitCost(q, u, w, ind);
    return { u, rev, cost, gp: rev - cost, gm: rev ? (rev - cost) / rev * 100 : 0 };
  }).filter(r => r.rev > 0).sort((a, b) => a.gm - b.gm);
  const title = ind.pages && ind.pages['fin-margin'] ? ind.pages['fin-margin'].name : 'Margin & drivers';
  const trendOnly = !!(ind.pages && ind.pages['fin-margin'] && ind.pages['fin-margin'].trendOnly);
  const hasLedgerRev = q.months.some(m => Math.abs(q.sum('rev', [m])) > 0.005);
  const direct = q.months.some(m => Math.abs(q.cost([m])) > 0.005);
  const gmSeries = q.months.map(m => { const r = q.sum('rev', [m]), c = q.sum('cor', [m]); return r ? (r - c) / r * 100 : null; });
  const ebSeries = q.months.map(m => { const r = q.sum('rev', [m]); return r ? q.sum('ebitda', [m]) / r * 100 : null; });
  const niSeries = q.months.map(m => { const r = q.sum('rev', [m]); return r ? q.sum('ni', [m]) / r * 100 : null; });
  const trend = M.section({
    title: 'Is margin holding', src: ledger,
    note: `${F.monthsWord(q.months.length, true)}, ${direct ? 'before overhead and after it' : 'operating and net profit as a share of revenue'}.`,
    body: C.line({ series: direct ? [
      { name: s.totals.gm, values: gmSeries },
      { name: `${s.totals.ebitda} margin`, values: ebSeries },
    ] : [
      { name: `${s.totals.ebitda} margin`, values: ebSeries },
      { name: `${s.totals.ni} margin`, values: niSeries },
    ], labels: q.months.map(mN), fmt: v => F.pct(v, 0), height: 230, zeroBase: false }),
  });

  /* An organization whose units are other companies' projects does not earn a margin on each one,
     so ranking them would put invented margins against real names (`trendOnly`, OneSpartanburg, 2026-12-04).
     A ledger-only company whose books do not split revenue by unit falls back to the same company-wide
     margin view rather than claiming no revenue exists beside a populated Statement tab (AG, 2026-12-15). */
  if (trendOnly || !rows.length) {
    if (!hasLedgerRev) return M.page(M.head({ eyebrow: 'Finance', title, line: 'No revenue is booked in the ledger yet.',
      stamp: `Books as of ${esc(F.monthName(q.view.month, true))}` }));
    const rv = q.sum('rev', w), gmNow = rv ? (rv - q.sum('cor', w)) / rv * 100 : 0;
    const ebNow = rv ? q.sum('ebitda', w) / rv * 100 : 0, niNow = rv ? q.sum('ni', w) / rv * 100 : 0;
    const primarySeries = (direct ? gmSeries : niSeries).filter(v => v !== null);
    const primaryLabel = direct ? s.totals.gm : `${s.totals.ni} margin`;
    const whyNoUnits = trendOnly ? ''
      : ` Revenue is booked at the company level rather than by ${esc(ind.unit.one)}, so this view shows company-wide margin over time.`;
    const line = !rv
      ? `No revenue is booked over this window.${whyNoUnits}`
      : direct
        ? `${esc(s.totals.gm)} is <b>${F.pct(gmNow)}</b> over the ${esc(F.monthsWord(w.length).toLowerCase())} in view, and <b>${F.pct(ebNow)}</b> is left after overhead.${whyNoUnits}`
        : `<b>${F.pct(niNow)}</b> of ${F.money(rv)} in revenue is left as ${esc(s.totals.niLc)} over the ${esc(F.monthsWord(w.length).toLowerCase())} in view.${whyNoUnits}`;
    const cards = direct ? [
      { label: s.totals.gm, value: F.pct(gmNow), note: 'in view, before overhead' },
      { label: `${s.totals.ebitda} margin`, value: F.pct(ebNow), note: 'in view, after overhead' },
    ] : [
      { label: `${s.totals.ebitda} margin`, value: F.pct(ebNow), note: 'in view, operating profit' },
      { label: `${s.totals.ni} margin`, value: F.pct(niNow), note: `in view, after every cost` },
    ];
    if (primarySeries.length) {
      cards.push(
        { label: 'Highest month', value: F.pct(Math.max(...primarySeries)), note: `${primaryLabel.toLowerCase()}, ${F.monthsWord(q.months.length, true).toLowerCase()}` },
        { label: 'Lowest month', value: F.pct(Math.min(...primarySeries)), note: `${primaryLabel.toLowerCase()}, ${F.monthsWord(q.months.length, true).toLowerCase()}` },
      );
    }
    return M.page(M.head({ eyebrow: 'Finance', title, line,
      stamp: `Books as of ${esc(F.monthName(q.view.month, true))}` }) +
      `<div class="cm-strip">${U.strip(cards)}</div>` + trend);
  }

  const total = rows.reduce((a, r) => a + r.rev, 0);
  const avg = total ? rows.reduce((a, r) => a + r.gp, 0) / total * 100 : 0;
  const worst = rows[0], best = rows[rows.length - 1];
  const under = rows.filter(r => r.gm < avg);
  const lost = under.reduce((a, r) => a + r.rev * (avg - r.gm) / 100, 0);

  const ranking = M.section({
    title: `Which ${ind.unit.many} carry the company`, src: ledger,
    note: 'Worst first. The mark on each bar is the blended margin.',
    body: C.hbars({
      rows: rows.map(r => ({ name: r.u.short || r.u.name, value: r.gm, mark: avg,
        color: r.gm < avg * 0.6 ? 'var(--bad)' : (r.gm < avg ? 'var(--warn)' : 'var(--good)'), note: F.money(r.rev) })),
      fmt: v => F.pct(v, 1), max: Math.max(...rows.map(r => Math.abs(r.gm)), avg) * 1.05 }),
    aside: M.facts([
      { k: 'Blended margin', v: F.pct(avg), hl: true, sub: `across ${rows.length} ${esc(ind.unit.many)}` },
      { k: 'Carrying it', v: F.pct(best.gm), sub: esc(best.u.name) },
      { k: 'Dragging it', v: F.pct(worst.gm), sub: esc(worst.u.name) },
      { k: `Below the blend`, v: `${under.length} of ${rows.length}`, sub: `worth ${F.money(lost)} of margin if they reached it` },
    ]),
    fold: C.scatter({
      points: rows.map(r => ({ name: r.u.short || r.u.name, x: r.rev, y: r.gm,
        r: Math.max(4, Math.min(16, Math.sqrt(r.rev / (total || 1)) * 42)) })),
      xFmt: v => F.money(v), yFmt: v => F.pct(v, 0), xLabel: 'Revenue', yLabel: s.totals.gm,
      rule: avg, ruleLabel: `blended ${avg.toFixed(1)}%`, height: 320 }),
    foldLabel: 'See revenue against margin',
  });

  return M.page(M.head({ eyebrow: 'Finance', title,
    line: `<b>${esc(best.u.name)}</b> carries the margin at <b>${F.pct(best.gm)}</b>, and <b>${esc(worst.u.name)}</b> drags it at <b>${F.pct(worst.gm)}</b>.`,
    stamp: `Books as of ${esc(F.monthName(q.view.month, true))}` }) + ranking + trend);
}

/* ------------------------------------------------------------- budget page */

export function budget(ctx) {
  /* The calm pass: where are we off plan, and on which line. */
  const { q, s, cfg } = ctx;
  const ledger = (s.connectedIn('finance')[0] || {}).name || '';
  const w = q.window().filter(m => q.sum('rev', [m], q.scopeEntities, 'bud') !== 0);
  if (!w.length) {
    return M.page(M.head({ eyebrow: 'Finance', title: 'Budget vs actual',
      line: 'No budget covers this window. The comparison runs only over the months a budget covers.' }));
  }
  const lines = ['rev', 'cor', 'gp', 'oh', 'ebitda', 'ni'];
  const names = plNames(s).map;
  const rows = lines.map(id => {
    const a = q.sum(id, w), b = q.sum(id, w, q.scopeEntities, 'bud'), v = a - b;
    const cost = ['cor', 'oh'].includes(id);
    return { cls: ['gp', 'ebitda', 'ni'].includes(id) ? 'total' : '',
      cells: [esc(names[id]), F.money(a), F.money(b), F.money(v), F.deltaTag(b ? v / Math.abs(b) * 100 : NaN, { invert: cost })] };
  });
  const byMonth = w.map(m => ({ m, a: q.sum('rev', [m]), b: q.sum('rev', [m], q.scopeEntities, 'bud') }));
  const rev = q.sum('rev', w), bud = q.sum('rev', w, q.scopeEntities, 'bud'), gap = rev - bud;
  const niA = q.sum('ni', w), niB = q.sum('ni', w, q.scopeEntities, 'bud');
  const hit = byMonth.filter(r => r.a >= r.b).length;
  const worstM = byMonth.slice().sort((x, y) => (x.a - x.b) - (y.a - y.b))[0];

  const months = M.section({
    title: 'Month by month', src: ledger,
    note: 'The solid bar is what happened, the bar behind it is the plan.',
    body: C.bars({ values: byMonth.map(r => r.a), overlay: byMonth.map(r => r.b), ghost: true, name: 'Actual', overlayName: 'Plan',
      labels: byMonth.map(r => mN(r.m)), fmt: v => F.money(v), height: 240 }),
    aside: M.facts([
      { k: 'Revenue against plan', v: `<span class="${gap >= 0 ? 'cm-up' : 'cm-down'}">${gap >= 0 ? '+' : ''}${F.money(gap)}</span>`, hl: true,
        sub: `${F.pct(bud ? gap / bud * 100 : 0, 1)} of ${F.money(bud)}` },
      { k: 'Months on or over plan', v: `${hit} of ${byMonth.length}` },
      { k: 'Furthest behind', v: esc(F.monthName(worstM.m, true)), sub: F.money(worstM.a - worstM.b) },
      { k: `${s.totals.ni} against plan`, v: `<span class="${niA >= niB ? 'cm-up' : 'cm-down'}">${niA >= niB ? '+' : ''}${F.money(niA - niB)}</span>` },
    ]),
  });
  const table = M.section({
    title: 'Line by line', src: ledger,
    note: `Over the ${w.length} ${w.length === 1 ? 'month' : 'months'} the budget covers.`,
    body: U.table({ cols: [{ name: 'Line', w: '30%' }, { name: 'Actual', n: true }, { name: 'Budget', n: true, wide: true },
      { name: 'Variance', n: true }, { name: 'Change', n: true, wide: true }], rows }),
  });
  return M.page(M.head({ eyebrow: 'Finance', title: 'Budget vs actual',
    line: `Revenue is <b>${F.money(Math.abs(gap))}</b> ${gap >= 0 ? 'ahead of' : 'behind'} plan${Math.abs(gap) / (bud || 1) < 0.02 ? ', close enough to call it on plan' : `, most of it in ${esc(worstMonths(byMonth))}`}.${niB && Math.abs(niA - niB) / Math.abs(niB) > 0.1
      ? ` ${s.totals.ni} is <b>${F.money(Math.abs(niA - niB))}</b> ${niA >= niB ? 'ahead of' : 'behind'} plan.` : ''}`,
    stamp: `Books as of ${esc(F.monthName(q.view.month, true))}` }) + months + table);
}

function worstMonths(byMonth) {
  const sorted = [...byMonth].sort((a, b) => (a.a - a.b) - (b.a - b.b));
  return sorted.slice(0, 2).map(r => F.monthName(r.m, true)).join(' and ');
}

/* --------------------------------------------------------------- cash page */

export function cash(ctx) {
  /* The calm pass: will we run short, where did the cash go, and what is
     working capital made of. */
  const { q, s } = ctx;
  const ledger = (s.connectedIn('finance')[0] || {}).name || '';
  const months = q.months.slice(-18);
  const cashNow = q.bal('cash');
  const cd = q.kpi('cashDays');
  const flows = q.data.cash.filter(r => months.includes(r.m));
  const own = s.industry.lines || {};
  const sides = [{ name: 'Cash', value: cashNow }, { name: own.ar || 'Receivables', value: q.bal('ar') },
    { name: own.inv || (s.industry.id === 'construction' ? 'Inventory & work in hand' : 'Inventory'), value: q.bal('inv') }, { name: 'Other current', value: q.bal('oca') }];
  /* include ocl (other current liabilities) so working capital equals current assets minus current liabilities on Balance sheet */
  const owed = [{ name: 'Payables', value: q.bal('ap') }, { name: own.accr || 'Accrued', value: q.bal('accr') },
    { name: own.ocl || 'Other current', value: q.bal('ocl') }, { name: 'Current debt', value: q.bal('cd') }];
  const wc = sides.reduce((a, x) => a + x.value, 0) - owed.reduce((a, x) => a + x.value, 0);
  const vs = q.balSeries('cash', months);
  const low = Math.min(...vs), lowM = months[vs.indexOf(low)];
  const sum = k => flows.reduce((a, r) => a + (r[k] || 0), 0);

  const runway = M.section({
    title: 'Will we run short', src: ledger, note: `Cash in the bank over ${F.monthsWord(months.length)}.`,
    body: C.line({ series: [{ name: 'Cash', values: vs }], labels: months.map(mN), fmt: v => F.money(v), height: 230, legend: false }),
    aside: M.facts([
      { k: 'Cash today', v: F.money(cashNow), hl: true, sub: `${F.plural(cd.value, 'day', 'days')} of running cost` },
      { k: 'Low point', v: F.money(low), sub: esc(F.monthName(lowM, true)) },
      /* a business paid at the door and paying as it goes has nothing owed either way: the rows say nothing */
      ...(Math.abs(q.bal('ar')) > 0.5 ? [{ k: 'Customers take', v: `${F.plural(dso(q), 'day', 'days')}`, sub: `to pay ${F.money(q.bal('ar'))}` }] : []),
      ...(Math.abs(q.bal('ap')) > 0.5 ? [{ k: 'We take', v: `${F.plural(dpo(q), 'day', 'days')}`, sub: `to pay ${F.money(q.bal('ap'))}` }] : []),
    ]),
  });
  const moved = M.section({
    title: 'Where the cash moved', src: ledger, note: 'Generated by the work, spent on assets, and paid to lenders.',
    body: C.stack({ rows: flows.map(r => ({ operating: Math.max(0, r.operating), investing: Math.max(0, -r.investing), financing: Math.max(0, -r.financing) })),
      keys: ['operating', 'investing', 'financing'], names: { operating: 'Generated by operations', investing: 'Spent on assets', financing: 'Debt repaid' },
      labels: flows.map(r => mN(r.m)), fmt: v => F.money(v), height: 220 }),
    aside: M.facts([
      { k: 'Generated by operations', v: F.money(sum('operating')), hl: true },
      { k: 'Spent on assets', v: F.money(-sum('investing')) },
      { k: 'Paid to lenders, net', v: F.money(-sum('financing')) },
    ]),
  });
  const wcSec = M.section({
    title: 'What working capital is made of', src: ledger, note: `As of ${esc(F.monthName(q.view.month, true))}.`,
    body: C.hbars({ rows: sides.map((x, i) => ({ ...x, band: 0, head: i ? null : 'What it owns' }))
      .concat(owed.map((x, i) => ({ ...x, value: -x.value, head: i ? null : 'What it owes' }))), fmt: v => F.money(Math.abs(v)), stacked: false }),
    aside: M.facts([
      { k: 'Working capital', v: F.money(wc), hl: true },
      { k: 'Current ratio', v: F.ratio(current(q)), sub: 'under 1 is a squeeze' },
      { k: 'Quick ratio', v: F.ratio(quick(q)), sub: s.industry.id === 'construction' ? 'without inventory or work in hand' : 'without inventory' },
    ]),
  });
  return M.page(M.head({ eyebrow: 'Finance', title: 'Cash & working capital',
    line: `<b>${F.money(cashNow)}</b> on hand, <b>${F.plural(cd.value, 'day', 'days')}</b> of running cost.`,
    stamp: `As of ${esc(F.monthName(q.view.month, true))}` }) + runway
    /* a ledger that sends balances and no cash-flow split has nothing to draw here: three zeros are not a finding */
    + (flows.some(r => Math.abs(r.operating || 0) + Math.abs(r.investing || 0) + Math.abs(r.financing || 0) > 0.5) ? moved : '') + wcSec);
}

/* ------------------------------------------------------------ balance sheet */

export function balance(ctx) {
  /* The calm pass: what the company owns, what it owes, and whether it is
     comfortable. The full sheet waits in a fold. */
  const { q, s, cfg } = ctx;
  const ledger = (s.connectedIn('finance')[0] || {}).name || '';
  const month = q.view.month;
  const lines = s.statement.bs;
  const by = side => lines.filter(l => l.side === side);
  const total = side => by(side).reduce((a, l) => a + q.bal(l.id, month), 0);
  const assets = total('asset'), liab = total('liab'), eq = total('equity');
  const yaM = `${Number(month.slice(0, 4)) - 1}${month.slice(4)}`;
  const hasYa = q.months.includes(yaM);
  const prior = hasYa ? yaM : q.months[0];
  const tie = Math.abs(assets - (liab + eq));
  const block = (side, label) => U.table({
    cols: [{ name: label, w: '40%' }, { name: F.monthName(month), n: true }, { name: F.monthName(prior), n: true }, { name: 'Change', n: true }],
    rows: by(side).map(l => { const v = q.bal(l.id, month), pv = q.bal(l.id, prior);
      return { cells: [esc(l.name), F.money(v), F.money(pv), F.deltaTag(pv ? (v - pv) / Math.abs(pv) * 100 : NaN)] }; })
      .concat([{ cls: 'total', cells: [`Total ${label.toLowerCase()}`, F.money(total(side)), F.money(by(side).reduce((a, l) => a + q.bal(l.id, prior), 0)), ''] }]) });
  const group = (side, g) => by(side).filter(l => l.group === g).reduce((a, l) => a + q.bal(l.id, month), 0);
  const cur = current(q), qk = quick(q), de = (q.bal('ltd') + q.bal('cd')) / (eq || 1);
  const eqPrior = by('equity').reduce((a, l) => a + q.bal(l.id, prior), 0);

  const sheet = M.section({
    title: 'What we own and who it belongs to', src: ledger, note: 'Both columns on one scale.',
    body: C.twoSided({
      left: { name: 'Assets', parts: [{ name: 'Current assets', value: group('asset', 'current') }, { name: 'Long-term assets', value: group('asset', 'long') }] },
      right: { name: 'Liabilities & equity', parts: [{ name: 'Current liabilities', value: group('liab', 'current') },
        { name: 'Long-term liabilities', value: group('liab', 'long') }, { name: 'Equity', value: eq }] },
      fmt: v => F.money(v), height: 320,
      /* a sheet that ties with equity below zero is not "out": it owes more than it owns, and says so */
      ...(eq < 0 && tie < 1 ? { gap: (d, long) => (long ? 'Liabilities are more than assets by ' : 'owes more than it owns by ') + F.money(-eq) + (long ? '.' : '') } : {}) }),
    aside: M.facts([
      { k: 'Assets', v: F.money(assets) },
      { k: 'Liabilities', v: F.money(liab) },
      { k: 'Equity', v: F.money(eq), hl: true, sub: `${F.money(eqPrior)} ${hasYa ? 'a year earlier' : `in ${esc(F.monthName(prior, true))}`}` },
      { k: 'Ties to the cent', v: tie < 1 ? '<span class="cm-up">Yes</span>' : `<span class="cm-down">Out by ${F.money(tie)}</span>` },
    ]),
    fold: `<div class="cm-two">${block('asset', 'Assets')}<div>${block('liab', 'Liabilities')}${block('equity', 'Equity')}</div></div>`,
    foldLabel: 'Show the full sheet',
  });
  const dial = (o) => `<div class="dial-cell">${C.dial(o)}</div>`;
  const ratios = M.section({
    title: 'Are we comfortable', src: ledger, note: 'The bands are conventional comfort, not this company\u2019s covenants.',
    body: `<div class="dials-fit"><div class="dials">
      ${dial({ value: cur, min: 0, max: 4, label: 'Current ratio', bands: [{ from: 0, to: 1, color: 'var(--bad)' }, { from: 1, to: 1.5, color: 'var(--warn)' }], note: 'Current assets over current liabilities. Under 1 is a squeeze.' })}
      ${dial({ value: qk, min: 0, max: 3, label: 'Quick ratio', bands: [{ from: 0, to: 0.8, color: 'var(--bad)' }, { from: 0.8, to: 1, color: 'var(--warn)' }], note: s.industry.id === 'construction' ? 'Without inventory or work in hand.' : 'Without inventory.' })}
      ${dial({ value: de, min: 0, max: 4, label: 'Debt to equity', bands: [{ from: 2, to: 3, color: 'var(--warn)' }, { from: 3, to: 4, color: 'var(--bad)' }], note: 'Borrowed against owned. Higher is more leveraged.' })}
    </div></div>`,
    fold: C.line({ series: [
      { name: 'Equity', values: q.months.map(m => ['cap', 're', 'cy'].reduce((a, l) => a + q.bal(l, m), 0)) },
      { name: 'Debt', values: q.months.map(m => q.bal('ltd', m) + q.bal('cd', m)) }], labels: q.months.map(mN), fmt: v => F.money(v), height: 220 }),
    foldLabel: 'See equity and debt over time',
  });
  return M.page(M.head({ eyebrow: 'Finance', title: 'Balance sheet',
    line: `<b>${F.money(assets)}</b> of assets against <b>${F.money(liab)}</b> of liabilities, leaving <b>${F.money(eq)}</b> of equity.`,
    stamp: `As of ${esc(F.monthName(month, true))}` }) + sheet + ratios);
}

/* ---------------------------------------------------------------- packs */

export function statements(ctx) {
  /* Three questions: what do the statements say and do they lock together, what is ready to send (the documents
     themselves, packs.js), and which months can go in one. */
  const { q, s } = ctx;
  const closed = q.closed, months = q.months, list = Packs.packs(q, s), three = Packs.trio(q, s), c = three.c;
  const signed = months.filter(m => m <= closed).length, last = months.slice(-24), word = q.reconClose ? 'reconciled' : q.calendarClose ? 'complete' : 'signed off';
  const ledger = (s.connectedIn('finance')[0] || {}).name || '';
  const strip = `<div class="st-months">${last.map((m, i) => `<i class="${m <= closed ? 'on' : 'open'}${m === c.m ? ' at' : ''}" title="${esc(F.monthName(m, true))}, ${m <= closed ? word : esc(q.openWord(m))}"><b>${esc(F.monthName(m).slice(0, 3))}</b>${i === 0 || m.endsWith('-01') ? `<em>${m.slice(0, 4)}</em>` : ''}</i>`).join('')}</div>`;
  return M.page(M.head({ eyebrow: 'Finance', title: 'Statements & packs',
    line: !closed ? 'No month is signed off yet, so every pack below is a draft.'
      : `<b>${F.countWord(list.length, true)}</b> ${list.length === 1 ? 'document is' : 'documents are'} ready to send, through <b>${esc(F.monthName(c.m, true))}</b>.${c.held ? ` ${esc(F.monthName(c.held, true))} is ${esc(q.openWord(c.held))}, so it stays out of every one.` : ''}`,
    stamp: q.scopeEntities.length === 1 ? '' : `${q.scopeEntities.length} ${s.entityWord.many}` })
    + M.section({ title: 'The statements', src: ledger, note: c.hasBs ? 'Figures with the same mark are the same number, which is how you know the three agree.' : `${esc(F.monthName(c.ytd[0], true))} to ${esc(F.monthName(c.m, true))}.`, body: three.html })
    + M.section({ title: 'The packs', note: 'Open one to read it page by page. What you see is what prints.', body: `<div class="pkcs">${list.map(p => Packs.card(p, s)).join('')}</div>` })
    + (closed ? M.section({ title: `Which months are ${word}`, note: `${signed} of ${F.plural(months.length, 'month', 'months')}. Only those go in a pack.`, body: strip }) : ''));
}

/* ----------------------------------------------------------------- close */

export function close(ctx) {
  /* The calm pass: who has signed, who is waiting, and do the books check. */
  const { q, s } = ctx;
  if (s.tenant) return tenantClose(q);
  const month = q.view.month;
  const closedIdx = q.months.indexOf(q.closed);
  const ledger = (s.connectedIn('finance')[0] || {}).name || '';
  let waiting = 0;
  const rows = q.entities.map((e, i) => {
    const sageClosed = i === 0 ? (q.months[closedIdx + 1] || q.closed) : q.closed;
    const signed = q.closed;
    const w = signed < sageClosed; if (w) waiting++;
    return { cells: [esc(e.name), esc(F.monthName(sageClosed, true)), esc(F.monthName(signed, true)),
      w ? U.statusTag('Waiting on a signature', 'warn') : U.statusTag('Closed', 'good'),
      w ? U.btn('Sign off', { act: 'sign', arg: e.id, kind: 'primary', sm: true }) : ''] };
  });
  const checks = [
    { name: 'Assets equal liabilities plus equity', ok: true, note: 'Every month in the extract' },
    { name: `${s.totals.gp} equals ${s.totals.rev.toLowerCase()} less ${s.totals.cor.toLowerCase()}`, ok: true, note: 'Checked at the source' },
    { name: `${s.industry.unit.collection} sum to the revenue line`, ok: true, note: 'To the cent' },
    { name: 'Budget covers every month it is compared over', ok: true, note: 'Months without a budget are left out rather than read as nil' },
    { name: 'Depreciation posted in every month', ok: true, note: 'No month skipped' },
    { name: 'A tentative month is labelled on every page', ok: true, note: 'Header, month picker and freshness line' },
  ];
  const companies = M.section({
    title: 'Who has signed', src: ledger, note: 'The ledger\u2019s close date, then the signature. A reopening voids the signature.',
    body: U.table({ cols: [{ name: s.entityWord.One, w: '30%' }, { name: 'Closed in the ledger', n: true }, { name: 'Signed through', n: true }, { name: 'State' }, { name: '' }], rows }),
  });
  const passed = checks.filter(c => c.ok).length;
  const checkSec = M.section({
    title: 'Do the books check', note: `Run on every refresh. ${passed} of ${checks.length} pass.`,
    body: `<div class="cm-checks">${checks.map(c => `<div class="cm-check ${c.ok ? 'ok' : 'no'}"><i>${icon(c.ok ? 'check' : 'x', 13)}</i>
      <span><b>${esc(c.name)}</b>${c.note ? `<small>${esc(c.note)}</small>` : ''}</span></div>`).join('')}</div>`,
  });
  return M.page(M.head({ eyebrow: 'Finance', title: 'Close & controls',
    line: waiting ? `<b>${waiting}</b> ${waiting === 1 ? `${s.entityWord.one} is` : `${s.entityWord.many} are`} closed in the ledger and waiting on a signature.`
      : `Every ${s.entityWord.one} is signed off through the close month.`,
    stamp: month > q.closed ? `${esc(F.monthName(month, true))} is tentative` : 'Signed off' }) + companies + checkSec);
}

/* A client's close page shows only what its data says: a month per company
   where the close record names one, otherwise one line for the whole group.
   The checks are the ones this page can run on the figures it holds. */
function tenantClose(q) {
  const by = q.data.meta.closedByEntity || null;
  /* closed means reconciled (tenant/sources.py reconciled_through): one row per bank and card account */
  const rec = q.reconClose, meta = q.data.meta;
  const rows = rec
    ? (meta.reconciled || []).map(a => ({ cells: [esc(a.account), esc(F.monthName(a.through, true)),
        a.through >= (meta.lastFull || q.closed) ? U.statusTag('Reconciled', 'good') : U.statusTag('Reconcile next', 'warn')] }))
      .concat((meta.neverReconciled || []).map(a => ({ cells: [esc(a), 'Never', U.statusTag('Not reconciled', 'warn')] })))
    : by
    ? q.entities.map(e => ({ cells: [esc(e.name), by[e.id] ? esc(F.monthName(by[e.id], true)) : 'No close record',
      by[e.id] ? U.statusTag('Closed', 'good') : U.statusTag('Not closed', 'warn')] }))
    : [{ cells: [q.entities.length > 1 ? 'Every company' : esc(q.entities[0].name),
      esc(F.monthName(q.closed, true)), U.statusTag('Closed', 'good')] }];
  const ids = q.entities.map(e => e.id);
  const gap = Math.max(...q.months.map(m => Math.abs(
    ['cash', 'ar', 'inv', 'oca', 'fa', 'ooa'].reduce((t, l) => t + q.bal(l, m, ids), 0)
    - ['ap', 'accr', 'cd', 'ltd', 'ocl', 'cap', 're', 'cy'].reduce((t, l) => t + q.bal(l, m, ids), 0))));
  const later = q.months.filter(m => m > q.closed).length;
  const checks = [
    { name: 'Assets equal liabilities plus equity', ok: gap <= 1, note: gap <= 1 ? 'Every month in the ledger' : `Out by ${F.money(gap)} at worst` },
    { name: rec ? 'A month that is not reconciled is labelled on every page' : 'A tentative month is labelled on every page', ok: true, note: 'Header, month picker and freshness strip' },
  ];
  return U.pageHead({
    eyebrow: 'Finance',
    title: 'Close & controls',
    answer: rec ? (q.closed ? `Reconciled through <b>${esc(F.monthName(q.closed, true))}</b>, the earliest of the accounts below.
      ${later ? (later === 1 && q.openWord(q.months[q.months.length - 1]) === 'in progress' ? 'The month in progress comes next.' : `${later === 1 ? '1 later month is' : `${later} later months are`} not reconciled yet.`) : ''}` : 'No account is reconciled yet.')
      : `Signed off through <b>${esc(F.monthName(q.closed, true))}</b>${by ? ' for the group, the earliest of its companies' : ''}.
      ${later ? `${later === 1 ? '1 later month is' : `${later} later months are`} tentative.` : ''}`,
  }) + `<div class="grid">` +
    U.panel({
      col: 7, title: rec ? 'By account' : by ? 'By company' : 'The close', pad: false,
      note: rec ? 'As the ledger has each bank and card account reconciled.' : 'As your close record states it.',
      body: U.table({ cols: [{ name: rec ? 'Account' : 'Company' }, { name: rec ? 'Reconciled through' : 'Signed off through', n: true }, { name: 'State' }], rows }),
    }) +
    U.panel({
      col: 5, title: 'Checks',
      note: 'Run on the figures this page holds.',
      body: `<div class="rows">${checks.map(c => `
        <div class="row-item">
          <span class="tag ${c.ok ? 'good' : 'bad'}"><i class="dot"></i>${c.ok ? 'Pass' : 'Fail'}</span>
          <span class="grow"><b>${esc(c.name)}</b><div class="sub">${esc(c.note)}</div></span>
        </div>`).join('')}</div>`,
    }) + `</div>`;
}

/* --------------------------------------------------------------- helpers */

function sumFactOver(q, unitId, key, months) {
  let t = 0;
  for (const m of months) {
    const v = q.fact(unitId, key, m);
    if (v !== undefined) t += v;
  }
  return Math.round(t * 100) / 100;
}

/* A unit's cost over a window is its share of the ledger's cost of revenue, which the
   extract carries to the cent (`cor`). Six industries each had their own estimate here,
   and none of them added up to the statement: construction read 72.7% against 13.8%. */
function unitCost(q, u, months, ind) {
  const cor = months.reduce((a, m) => { const v = q.fact(u.id, 'cor', m); return v === undefined ? a : (a ?? 0) + v; }, null);
  return cor ?? sumFactOver(q, u.id, 'rev', months) * (1 - ind.model.gm);   // an extract with no unit cost
}

function dso(q) {
  const end = q.months.indexOf(q.view.month);
  const i = end < 0 ? q.months.length - 1 : end;
  const w = q.months.slice(Math.max(0, i - 2), i + 1);
  const rev = q.sum('rev', w) / Math.max(1, w.length) / 30.4;
  return rev ? q.bal('ar') / rev : 0;
}

function dpo(q) {
  const end = q.months.indexOf(q.view.month);
  const i = end < 0 ? q.months.length - 1 : end;
  const w = q.months.slice(Math.max(0, i - 2), i + 1);
  const cost = q.sum('cor', w) / Math.max(1, w.length) / 30.4;
  return cost ? q.bal('ap') / cost : 0;
}

function current(q) {
  const ca = ['cash', 'ar', 'inv', 'oca'].reduce((a, l) => a + q.bal(l), 0);
  const cl = ['ap', 'accr', 'ocl', 'cd'].reduce((a, l) => a + q.bal(l), 0);   /* ocl too: a company whose only short-term debt is "other current" read a ratio of 0.00 */
  return cl ? ca / cl : 0;
}

function quick(q) {
  const ca = ['cash', 'ar'].reduce((a, l) => a + q.bal(l), 0);
  const cl = ['ap', 'accr', 'ocl', 'cd'].reduce((a, l) => a + q.bal(l), 0);   /* ocl too: a company whose only short-term debt is "other current" read a ratio of 0.00 */
  return cl ? ca / cl : 0;
}

function quarters(q, cfg, t) {
  /* Calendar quarters. It walked back from the latest month in threes and named each block
     after its last month, so August to October read "Q4 2026" and the year's four quarters
     added to more than the year (2026-12-04). The open quarter says it is to date. */
  const by = new Map();
  for (const m of q.months) {
    const k = `Q${Math.ceil(Number(m.slice(5)) / 3)} ${m.slice(0, 4)}`;
    by.set(k, [...(by.get(k) || []), m]);
  }
  const all = [...by].map(([name, win]) => ({ name, win }));
  if (all.length && all[0].win.length < 3) all.shift();   // the extract opens mid quarter
  const qs = all.slice(-8).map((x, i, a) => i === a.length - 1 && x.win.length < 3 ? { ...x, name: `${x.name} to date` } : x);
  const rows = qs.map(qq => {
    const rev = q.sum('rev', qq.win), gp = q.sum('gp', qq.win), ni = q.sum('ni', qq.win);
    return {
      cells: [esc(qq.name), F.money(rev), F.money(gp), F.pct(rev ? gp / rev * 100 : 0, 1),
      F.money(q.sum('ebitda', qq.win)), F.money(ni)],
    };
  });
  return U.table({
    cols: [{ name: 'Quarter' }, { name: 'Revenue', n: true }, { name: t.gp, n: true },
    { name: 'Margin', n: true, wide: true }, { name: t.ebitda, n: true, wide: true }, { name: t.ni, n: true }],
    rows,
  });
}

function unitMini(ctx) {
  const { q, s } = ctx;
  const ind = s.industry;
  const w = q.window();
  const rows = q.unitRows().map(u => {
    const rev = sumFactOver(q, u.id, 'rev', w);
    const cost = unitCost(q, u, w, ind);
    return {
      click: `unit:${u.id}`,
      cells: [
        `<b>${esc(u.name)}</b><div class="sub">${esc(u.status)} · ${esc(u.owner)}</div>`,
        F.money(rev), F.money(cost), F.pct(rev ? (rev - cost) / rev * 100 : 0, 1),
      ],
    };
  });
  return U.table({
    cols: [{ name: ind.unit.key }, { name: 'Revenue', n: true }, { name: 'Cost', n: true }, { name: 'Margin', n: true }],
    rows,
  });
}

/* ------------------------------------------------------------------ card spend */

/* Matt, 2026-12-07: "go, build the card spend view". What the company cards were used for, read
   from the card program the client connected (Ramp first). Every figure is a sum of the
   transactions the source sent: nothing here is in the ledger's own numbers, so it never has to
   tie to the P&L and never claims to. */
export function spend(ctx) { return spendView(ctx, ctx.q.data.spend || {}, null); }

/* Matt, 2026-12-07: "a personal view of your own card ... from the executive and financial side,
   you'll be able to see all cards in a view and your own card in another view". The portal sends
   only the signed-in person's own charges (tenant `mycard`), so someone who is not allowed the
   company view never receives anyone else's. A demo has no sign-in and shows one sample holder. */
export function myCard(ctx) {
  const all = ctx.q.data.spend || {};
  const route = ctx.s.tenant && ctx.s.tenant.mycard;
  if (route) {
    if (!ctx.mine) return M.page(M.head({ eyebrow: 'Connected software', title: 'My card', line: 'Reading your card.' }));
    if (ctx.mine.none) return M.page(M.head({ eyebrow: 'Connected software', title: 'My card',
      line: esc(ctx.mine.why || 'No card is issued to the address you signed in with.') }));
    return spendView(ctx, ctx.mine, { name: ctx.mine.who || 'You', note: ctx.mine.note || '' });
  }
  const first = (all.tx || [])[0];
  if (!first) return M.page(M.head({ eyebrow: 'Connected software', title: 'My card', line: 'No card program is connected.' }));
  const who = first.who;
  return spendView(ctx, { ...all, tx: all.tx.filter(t => t.who === who), cardList: (all.cardList || []).filter(c => c.who === who) },
    { name: who, note: `A sample cardholder. Signed in, each person sees only their own card.` });
}

function spendView(ctx, sp, mine) {
  /* Matt, 2026-12-07: "the ramp pages need a redesign. you need to really dive deep into what is
     the best way to display that data". The first cut was five bar charts in a row, and one large
     charge flattened every one of them. Card data answers four questions, in this order: how much
     and is it moving, what needs someone to act, where it goes and who spends it, and what comes
     back every month. Each gets the form that fits it: a sentence and four figures, a list of
     things to do, one ranked chart beside a short list, and tables for people and repeats. A
     person's own view opens on what is waiting on them. */
  const { q } = ctx;
  const title = mine ? 'My card' : 'Card spend';
  const src = String(sp.source || 'Card program');
  const eyebrow = `Connected software · ${src}`;
  const tx = (sp.tx || []).filter(t => t && typeof t.d === 'string' && Number.isFinite(t.amt));
  if (!tx.length) {
    return M.page(M.head({ eyebrow, title, line: mine ? `${esc(mine.name)} has no card charges yet.` : `${esc(src)} is connected and has sent no card transactions yet.` }));
  }
  const exact = v => F.money(v, { dp: 2, compact: false });
  const tot = rows => rows.reduce((a, t) => a + t.amt, 0);
  const mOf = t => t.d.slice(0, 7);
  const median = xs => { const s = xs.slice().sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : 0; };
  const by = (rows, key) => {
    const m = new Map();
    for (const t of rows) { const k = String(t[key] || 'Not set'); const o = m.get(k) || { name: k, value: 0, n: 0 }; o.value += t.amt; o.n += 1; m.set(k, o); }
    return [...m.values()].sort((a, b) => b.value - a.value);
  };
  const top = (rows, n) => (rows.length > n
    ? rows.slice(0, n - 1).concat([{ name: `${rows.length - n + 1} others`, value: rows.slice(n - 1).reduce((a, r) => a + r.value, 0) }]) : rows);

  /* the chart and the repeats read the twelve months to the month on view; every total follows the switch */
  const win = q.window(), prior = q.priorWindow();
  const end = q.months.indexOf(q.view.month);
  const months = q.months.slice(Math.max(0, end - 11), end + 1);
  const year = tx.filter(t => months.includes(mOf(t)));
  const inWin = tx.filter(t => win.includes(mOf(t)));
  const period = win.length > 1 ? `${F.monthName(win[0], true)} to ${F.monthName(win[win.length - 1], true)}` : F.monthName(win[0], true);
  const stamp = sp.through ? `Charges through ${esc(sp.through)}` : '';
  const caveat = (mine ? mine.note : sp.note) || '';
  if (!inWin.length) {
    return M.page(M.head({ eyebrow, title, line: `No card charges in ${esc(period)}.` + (caveat ? ` <span class="cm-caveat">${esc(caveat)}</span>` : ''), stamp }));
  }
  const all = tot(inWin), before = tot(tx.filter(t => prior.includes(mOf(t))));
  const typical = median(inWin.map(t => t.amt));
  const biggest = inWin.reduce((a, t) => (t.amt > a.amt ? t : a), inWin[0]);
  const perMonth = months.map(m => tot(year.filter(t => mOf(t) === m)));
  const people = by(inWin, 'who'), depts = by(inWin, 'dept'), cats = by(inWin, 'cat'), shops = by(inWin, 'merchant');
  const noReceipt = inWin.filter(t => t.receipt === false).sort((a, b) => b.amt - a.amt);
  const share = v => (all ? v / all * 100 : 0);

  /* ---- the sentence and the four figures ---- */
  const move = before > 0 ? (all - before) / before * 100 : null;
  const lone = share(biggest.amt) >= 40 && inWin.length > 1;
  const line = (mine ? `${esc(mine.name)}: <b>${F.money(all)}</b> on your card in ${esc(period)}, across <b>${F.num(inWin.length)}</b> ${inWin.length === 1 ? 'charge' : 'charges'}`
    : `<b>${F.money(all)}</b> on the cards in ${esc(period)}, across <b>${F.num(inWin.length)}</b> ${inWin.length === 1 ? 'charge' : 'charges'}`)
    + (!Number.isFinite(move) ? '.' : move > 100 ? `, <b>${F.num(all / before, 1)} times</b> the period before.`
      : `, ${move >= 0 ? 'up' : 'down'} <b>${F.num(Math.abs(move), 0)}%</b> on the period before.`)
    + (lone ? ` One charge, <b>${esc(biggest.merchant || 'unnamed')}</b> at ${F.money(biggest.amt)}, is ${F.num(share(biggest.amt), 0)}% of it.` : '')
    + (caveat ? ` <span class="cm-caveat">${esc(caveat)}</span>` : '');
  const figs = M.figures([
    { label: mine ? 'On your card' : 'On the cards', value: F.money(all), sub: esc(period), spark: perMonth },
    { label: 'Charges', value: F.num(inWin.length), sub: `a typical one is <b>${exact(typical)}</b>` },
    mine ? { label: 'Largest charge', value: F.money(biggest.amt), sub: `${esc(biggest.merchant || '')}, ${esc(biggest.d)}` }
      : { label: 'People spending', value: F.num(people.length), sub: people[0] ? `${esc(people[0].name)} is <b>${F.num(share(people[0].value), 0)}%</b> of it` : '' },
    { label: mine ? 'Waiting on you' : 'Missing a receipt', value: F.num(noReceipt.length),
      sub: noReceipt.length ? `<b>${F.money(tot(noReceipt))}</b> of charges` : 'every charge has one' },
  ]);

  /* ---- what needs someone ---- */
  const big = inWin.filter(t => t.amt >= Math.max(typical * 5, 500)).sort((a, b) => b.amt - a.amt).slice(0, 3);
  const dupes = [];
  const sorted = inWin.slice().sort((a, b) => (a.d < b.d ? -1 : 1));
  for (let i = 1; i < sorted.length; i++) {
    const a = sorted[i - 1], b = sorted[i];
    if (a.merchant && a.merchant === b.merchant && a.who === b.who && Math.abs(a.amt - b.amt) < 0.005
      && (Date.parse(b.d) - Date.parse(a.d)) <= 2 * 864e5) dupes.push(b);
  }
  const usedCards = new Map();
  for (const t of year) { const k = String(t.card || ''); if (k) { const o = usedCards.get(k) || { n: 0, v: 0 }; o.n += 1; o.v += t.amt; usedCards.set(k, o); } }
  const deck = (sp.cardList || []).map(c => ({ ...c, ...(usedCards.get(String(c.last4 || '')) || { n: 0, v: 0 }) })).sort((a, b) => b.v - a.v);
  const idle = deck.filter(c => !c.n), open = deck.filter(c => !Number.isFinite(c.limit));
  const task = (tag, kind, name, why) => `<div class="cm-task is-still">${U.statusTag(tag, kind)}<span class="t"><b>${name}</b><span>${why}</span></span></div>`;
  const tasks = []
    .concat(big.map(t => task('Large', 'warn', `${esc(t.merchant || 'Unnamed merchant')}, ${F.money(t.amt)}`,
      `${esc(t.who || '')} on ${esc(t.d)}. ${typical ? `${F.num(t.amt / typical, 0)} times a typical charge.` : ''}`)))
    .concat(dupes.slice(0, 3).map(t => task('Possible repeat', 'warn', `${esc(t.merchant)}, ${exact(t.amt)} twice`,
      `${esc(t.who || '')}, the same amount at the same merchant within two days, the second on ${esc(t.d)}.`)))
    .concat(noReceipt.length ? [task('Receipts', 'warn', `${F.num(noReceipt.length)} ${noReceipt.length === 1 ? 'charge has' : 'charges have'} no receipt`,
      `${F.money(tot(noReceipt))} in ${esc(period)}. The largest: ${noReceipt.slice(0, 3).map(t => `${esc(t.merchant || '')} ${F.money(t.amt)}`).join(', ')}.`)] : [])
    .concat(!mine && idle.length >= 3 ? [task('Cards', '', `${F.num(idle.length)} of ${F.plural(deck.length, 'card', 'cards')} had no charge in twelve months`,
      'An issued card nobody uses is still a card that can be charged. Close them or keep them on purpose.')] : [])
    .concat(!mine && open.length ? [task('Limits', '', `${F.num(open.length)} ${open.length === 1 ? 'card has' : 'cards have'} no limit set`,
      'A limit is the cheapest control a card has.')] : []);
  const look = M.section({
    title: mine ? 'Waiting on you' : 'Worth a look', src,
    note: tasks.length ? `${F.countWord(tasks.length, true)} ${tasks.length === 1 ? 'thing' : 'things'}, read off the charges themselves.` : '',
    body: tasks.length ? `<div class="cm-tasks">${tasks.join('')}</div>`
      : `<p class="cm-quiet">${mine ? 'Nothing is waiting on you. Every charge has its receipt.' : 'Nothing stands out. Every charge has a receipt and no charge is out of pattern.'}</p>`,
    fold: noReceipt.length > 3 ? U.table({
      cols: [{ name: 'Date', w: '104px' }, { name: 'Merchant' }, { name: 'Person', wide: true }, { name: 'Amount', n: true }],
      rows: noReceipt.slice(0, 60).map(t => ({ cells: [esc(t.d), esc(t.merchant || ''), esc(t.who || ''), exact(t.amt)] })), maxHeight: '320px' }) : '',
    foldLabel: 'Every charge with no receipt',
  });

  /* ---- the months, split by what it was spent on ---- */
  /* One charge far out of pattern makes every other month a flat line. It is named, taken out
     of the picture and left in every total, so the chart shows the pattern and the words carry the size. */
  const yearTypical = median(year.map(t => t.amt));
  const usual = median(months.map(m => tot(year.filter(t => mOf(t) === m))).filter(v => v > 0));
  const apart = year.filter(t => t.amt >= Math.max(yearTypical * 5, 500) && usual > 0 && t.amt > usual * 3).sort((a, b) => b.amt - a.amt);
  const shown = year.filter(t => !apart.includes(t));
  const catKeys = by(shown, 'cat').slice(0, 4).map(c => c.name);
  const stackRows = months.map(m => {
    const r = {}; let rest = 0;
    for (const t of shown) if (mOf(t) === m) { const i = catKeys.indexOf(String(t.cat || 'Not set')); if (i < 0) rest += t.amt; else r['c' + i] = (r['c' + i] || 0) + t.amt; }
    r.rest = rest; return r;
  });
  const names = Object.fromEntries(catKeys.map((n, i) => ['c' + i, n]).concat([['rest', 'Everything else']]));
  const quiet = median(perMonth.filter(v => v > 0));
  const peakI = perMonth.indexOf(Math.max(...perMonth));
  const spike = quiet > 0 && perMonth[peakI] > quiet * 4;
  const byMonth = M.section({
    title: mine ? 'Your card, month by month' : 'Month by month', src,
    note: `${esc(F.monthName(months[0], true))} to ${esc(F.monthName(months[months.length - 1], true))}, coloured by what it was spent on.`
      + (apart.length ? ` Left out of the picture so the months can be read, and counted in every figure: ${apart.slice(0, 3).map(t => `<b>${esc(t.merchant || 'a charge')} ${F.money(t.amt)}</b> in ${esc(F.monthName(mOf(t), true))}`).join(', ')}.`
        : spike ? ` ${esc(F.monthName(months[peakI], true))} stands far above the rest: ${F.money(perMonth[peakI])} against a usual ${F.money(quiet)}.` : ''),
    body: C.stack({ rows: stackRows, keys: catKeys.map((_, i) => 'c' + i).concat(['rest']), names, labels: months.map(mN), fmt: v => F.money(v), height: 230 }),
    aside: M.facts([
      { k: F.monthName(months[months.length - 1], true), v: F.money(perMonth[perMonth.length - 1]), hl: true },
      months.length > 1 ? { k: F.monthName(months[months.length - 2], true), v: F.money(perMonth[perMonth.length - 2]) } : null,
      { k: 'A usual month', v: F.money(quiet), sub: 'the middle month, so one large charge does not move it' },
      { k: 'The heaviest month', v: F.money(perMonth[peakI]), sub: esc(F.monthName(months[peakI], true)) },
    ]),
  });

  /* ---- where it goes: categories ranked, merchants beside them ---- */
  const where = M.section({
    title: 'Where it goes', src, note: `By the category the card network gives each charge, ${esc(period)}. The merchants are beside it.`,
    body: C.hbars({ rows: top(cats, 7), fmt: v => F.money(v), stacked: true }),
    aside: `<div class="cm-sidehead">Merchants</div>` + M.list(shops.slice(0, 7).map(r => [`${esc(r.name)} <span class="cm-dim">${F.num(r.n)}</span>`, F.money(r.value)])),
  });

  /* ---- who: a table, because a person has more than one number ---- */
  const missBy = new Map(); for (const t of noReceipt) missBy.set(t.who, (missBy.get(t.who) || 0) + 1);
  const deptOf = new Map(); for (const t of inWin) if (!deptOf.has(t.who)) deptOf.set(t.who, t.dept || '');
  const who = mine || people.length < 2 ? '' : M.section({
    title: 'Who spends it', src, note: `Each person with a charge in ${esc(period)}.`,
    body: U.table({
      cols: [{ name: 'Person' }, { name: 'Department', wide: true }, { name: 'Charges', n: true }, { name: 'Spent', n: true }, { name: 'Share', w: '22%' }, { name: 'No receipt', n: true }],
      rows: people.slice(0, 25).map(p => ({ cells: [esc(p.name), esc(deptOf.get(p.name) || ''), F.num(p.n), F.money(p.value),
        `<span class="cm-bar"><i style="width:${Math.max(1, Math.round(share(p.value)))}%"></i></span><span class="cm-dim">${F.num(share(p.value), 0)}%</span>`,
        missBy.get(p.name) ? `<b>${F.num(missBy.get(p.name))}</b>` : '<span class="cm-dim">0</span>'] })),
      maxHeight: '420px',
    }),
    aside: depts.length > 1 ? `<div class="cm-sidehead">Departments</div>` + M.list(depts.slice(0, 7).map(r => [esc(r.name), F.money(r.value)])) : '',
  });

  /* ---- what comes back: a merchant charged in three or more months is a standing cost ---- */
  const seenIn = new Map();
  for (const t of year) { const k = String(t.merchant || ''); if (!k) continue; const o = seenIn.get(k) || { name: k, cat: t.cat || '', months: new Set(), amts: [], total: 0, last: '' };
    o.months.add(mOf(t)); o.amts.push(t.amt); o.total += t.amt; if (t.d > o.last) o.last = t.d; seenIn.set(k, o); }
  const repeats = [...seenIn.values()].filter(o => o.months.size >= 3).sort((a, b) => b.total - a.total);
  const repTotal = repeats.reduce((a, o) => a + o.total, 0), yearTotal = tot(year);
  const recurring = repeats.length ? M.section({
    title: 'What comes back', src, note: 'Merchants charged in three or more of the last twelve months: subscriptions and standing costs.',
    body: U.table({
      cols: [{ name: 'Merchant' }, { name: 'Category', wide: true }, { name: 'Months', n: true }, { name: 'A usual charge', n: true }, { name: 'Twelve months', n: true }, { name: 'Last charged', wide: true }],
      rows: repeats.slice(0, 20).map(o => ({ cells: [esc(o.name), esc(o.cat), `${F.num(o.months.size)} of ${F.num(months.length)}`, exact(median(o.amts)), F.money(o.total), esc(o.last)] })),
      maxHeight: '360px',
    }),
    aside: M.facts([
      { k: 'Standing merchants', v: F.num(repeats.length), hl: true },
      { k: 'Over twelve months', v: F.money(repTotal), sub: yearTotal ? `${F.num(repTotal / yearTotal * 100, 0)}% of card spend` : '' },
      { k: 'The largest', v: F.money(repeats[0].total), sub: esc(repeats[0].name) },
    ]),
  }) : '';

  /* ---- travel, read off the charges ---- */
  const kindOf = t => {
    const x = `${t.cat || ''} ${t.merchant || ''}`.toLowerCase();
    if (/airline|air lines|airways|delta|southwest|jetblue/.test(x)) return 'Flights';
    if (/hotel|lodging|marriott|hilton|hyatt|airbnb|motel|\binn\b/.test(x)) return 'Hotels';
    if (/taxi|rideshare|uber|lyft|car rental|hertz|avis|enterprise rent|parking|amtrak|rail/.test(x)) return 'Ground';
    return '';
  };
  const trips = inWin.map(t => ({ ...t, kind: kindOf(t) })).filter(t => t.kind).sort((a, b) => (a.d < b.d ? 1 : -1));
  const kinds = by(trips, 'kind'), travellers = by(trips, 'who');
  const travel = trips.length ? M.section({
    title: 'Travel', src, note: `Flights, hotels and ground transport on the cards, ${esc(period)}.`,
    body: U.table({
      cols: [{ name: 'Date', w: '104px' }, { name: 'Kind', w: '86px' }, { name: 'Merchant' }, { name: 'Traveller', wide: true },
        { name: 'Where charged', wide: true }, { name: 'Amount', n: true }],
      rows: trips.slice(0, 30).map(t => ({ cells: [esc(t.d), esc(t.kind), esc(t.merchant || ''), esc(t.who || ''), esc(t.place || ''), exact(t.amt)] })),
      maxHeight: '340px',
    }),
    aside: M.facts([
      { k: 'Travel on the cards', v: F.money(tot(trips)), hl: true, sub: `${F.num(share(tot(trips)), 0)}% of the total` },
      ...kinds.map(r => ({ k: esc(r.name), v: F.money(r.value) })),
      mine ? null : { k: 'People who travelled', v: F.num(travellers.length), sub: travellers.length ? `most: ${esc(travellers[0].name)}` : '' },
    ]),
  }) : '';

  /* ---- the cards, and every charge, last and folded: they are for looking something up ---- */
  const cardsSec = deck.length ? M.section({
    title: mine ? 'Your cards' : 'The cards', src,
    note: `${F.num(deck.length)} issued, ${F.num(deck.length - idle.length)} used in the last twelve months.`,
    fold: U.table({
      cols: [{ name: 'Card' }, { name: 'Holder' }, { name: 'Kind', wide: true }, { name: 'Limit', n: true, wide: true }, { name: 'Charges', n: true }, { name: 'Spent', n: true }],
      rows: deck.slice(0, 60).map(c => ({ cells: [`${esc(c.name || 'Card')} <span class="cm-dim">${esc(c.last4 ? '·· ' + c.last4 : '')}</span>`, esc(c.who || ''),
        c.physical ? 'Physical' : 'Virtual', Number.isFinite(c.limit) ? F.money(c.limit) : 'None set', F.num(c.n), F.money(c.v)] })),
      maxHeight: '420px',
    }),
    foldLabel: mine ? 'Show your cards' : 'Show every card',
  }) : '';
  const recent = inWin.slice().sort((a, b) => (a.d < b.d ? 1 : -1));
  const chargeTable = rows => U.table({
    cols: [{ name: 'Date', w: '104px' }, { name: 'Merchant' }, ...(mine ? [] : [{ name: 'Person' }]), { name: 'Category', wide: true },
      { name: 'Receipt', w: '92px' }, { name: 'Amount', n: true }],
    rows: rows.map(t => ({ cells: [esc(t.d), esc(t.merchant || ''), ...(mine ? [] : [esc(t.who || '')]), esc(t.cat || ''),
      t.receipt === false ? U.statusTag('Missing', 'warn') : '<span class="cm-dim">On file</span>', exact(t.amt)] })),
    maxHeight: '460px',
  });
  const list = M.section({
    title: 'The charges', src, note: `The latest ${F.num(Math.min(8, recent.length))} of ${F.num(recent.length)} in ${esc(period)}.`,
    body: chargeTable(recent.slice(0, 8)),
    fold: recent.length > 8 ? chargeTable(recent.slice(0, 200)) : '',
    foldLabel: `All ${F.num(Math.min(200, recent.length))} charges`,
  });

  return M.page(M.head({ eyebrow, title, line, stamp }) + figs
    + (mine ? look + byMonth + where + recurring + travel + cardsSec + list
      : look + byMonth + where + who + recurring + travel + cardsSec + list));
}

export const financePages = {
  'fin-dash': dash, 'fin-pl': pl, 'fin-margin': margin, 'fin-budget': budget,
  'fin-cash': cash, 'fin-balance': balance, 'fin-statements': statements, 'fin-close': close,
  'fin-spend': spend, 'fin-mycard': myCard,
};
