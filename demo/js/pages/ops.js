/* The operations module. One engine, six shapes: the columns, the second page
   and the unit detail all come from the industry profile, which is what makes
   the same build read as a construction dashboard and a fleet dashboard. */

import * as F from '../fmt.js?v=d33d7d47ef';
import * as C from '../chart.js?v=d33d7d47ef';
import * as U from '../ui.js?v=d33d7d47ef';
import { esc, icon } from '../icons.js?v=d33d7d47ef';
import { motif } from '../scenes.js?v=d33d7d47ef';
import * as M from '../calm.js?v=d33d7d47ef';

/* ⚖️ The calm pass (Matt, 2026-11-16: *"i would never use the current financial
   dashboard we have because it is so overwhelming that it doesnt feel useful"*,
   then *"this goes for the entire thing"*, *"make the design feel detailed,
   intentional, and intricate as well"* and *"something that you really fail at
   is making buttons and clickable objects look clickable. also at separation
   of data and objects"*). Every Operations page is drawn from the calm
   primitives in calm.js: one head that answers the page's question, at most
   four figures, numbered sections with their source, facts on a tray beside
   the picture, detail in folds. `panel` keeps the old call shape so each page's
   arithmetic is untouched, and lays half-width sections side by side on a
   twelve-column grid so a pair of short pictures still shares a row. */
const unesc = t => String(t || '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'");
let STAMP = '', SRC = '';
const srcNames = (cfg, ids) => ids.map(id => ((cfg.connectors.connectors || []).find(c => c.id === id) || { name: id }).name).join(' · ');
function panel({ title, note = '', right = '', body = '', foot = '', col = 12, aside = '', fold = '', foldLabel, src }) {
  return M.section({ title: unesc(title), note, right, src: src === undefined ? SRC : src, aside, fold, foldLabel,
    body: body + (foot ? `<p class="cm-ops-foot">${foot}</p>` : '') })
    .replace('<section class="cm-card"', `<section class="cm-card cm-ops-c${col >= 12 ? 12 : col}"`);
}
function pageHead({ eyebrow, title, answer = '' }) {
  return M.head({ eyebrow, title: unesc(title), line: answer, stamp: STAMP });
}
function fresh() { return ''; }
function calm(fn) {
  return ctx => {
    STAMP = `As of ${esc(F.monthName(ctx.q.view.month, true))}`;
    /* where the units are read from: a profile may name it (an economic
       developer's projects live in its CRM, not in the tourism systems) */
    const us = ctx.s.industry.unitSource && ctx.s.connector(ctx.s.industry.unitSource);
    SRC = (us && ctx.s.isOn(us.id) ? us : ctx.s.connectedIn('systems')[0] || {}).name || '';
    return M.page(fn(ctx));
  };
}
function pageName(ind, id, fallback) {
  return (ind.pages && ind.pages[id] && ind.pages[id].name) || fallback;
}

const mN = m => F.monthName(m);

/* The table columns per industry. Each is {name, n, get(row, ctx)}. */
const COLUMNS = {
  construction: [
    { name: 'Contract', n: true, get: r => F.money(r.f.contract) },
    { name: 'Earned', n: true, get: r => F.money(r.f.earned) },
    { name: 'Billed', n: true, get: r => F.money(r.f.billed) },
    { name: 'Over / under', n: true, get: r => {
      const v = (r.f.billed || 0) - (r.f.earned || 0);
      return Math.abs(v) < 0.5 ? '\u2014' : `<span class="delta ${v > 0 ? 'up' : 'down'}">${F.money(v, { sign: true })}</span>`;
    } },
    { name: 'Complete', n: true, get: r => bar(r.f.pct, 100, F.pct(r.f.pct, 0)) },
    /* the figure is the projected finish LESS the estimate, so the head says so (it read "Cost at completion" over +$17) */
    { name: 'Finish vs estimate', n: true, get: r => {
      const p = (r.f.pct || 0) / 100;
      const proj = p > 0.05 ? (r.f.cost || 0) / p : (r.f.estCost || 0);
      const v = proj - (r.f.estCost || 0);
      return `<span class="delta ${v > 0 ? 'down' : 'up'}">${F.money(v, { sign: true })}</span>`;
    } },
  ],
  education: [
    { name: 'Grades', get: r => esc(r.grades || '') },
    { name: 'Enrolled', n: true, get: r => F.num(r.f.enrolled) },
    { name: 'Seats', n: true, get: r => F.num(r.f.capacity) },
    { name: 'Filled', n: true, get: r => bar(r.f.enrolled, r.f.capacity, F.pct(r.f.capacity ? r.f.enrolled / r.f.capacity * 100 : 0, 0)) },
    { name: 'Staff', n: true, get: r => F.num(r.f.staff, 1) },
    { name: 'Funding per student', n: true, get: r => F.exact(r.f.funding) },
    { name: 'Cost per student', n: true, get: r => F.exact(r.f.costPer) },
  ],
  econdev: [
    { name: 'Type', wide: true, get: r => esc(r.type || '') },
    { name: 'Stage', get: r => esc(r.status || '') },
    { name: 'Investment', n: true, get: r => F.money(r.f.capex) },
    { name: 'Jobs', n: true, get: r => F.num(r.f.jobs) },
    { name: 'Filled', n: true, wide: true, get: r => r.f.hired ? bar(r.f.hired, r.f.jobs, F.pct(r.f.jobs ? r.f.hired / r.f.jobs * 100 : 0, 0)) : `<span class="muted">${r.f.hired == null ? '\u2014' : 'not yet'}</span>` },
    { name: 'Sq ft', n: true, wide: true, get: r => F.num(r.f.sqft) },
    { name: 'Average wage', n: true, wide: true, get: r => r.f.wage ? F.exact(r.f.wage) : '<span class="muted">\u2014</span>' },
  ],
  healthcare: [
    { name: 'Specialty', get: r => esc(r.specialty || '') },
    { name: 'Visits', n: true, get: r => F.num(r.f.visits) },
    { name: 'Providers', n: true, get: r => F.num(r.f.providers, 1) },
    { name: 'Per visit', n: true, get: r => F.exact(r.f.perVisit, 2) },
    { name: 'Collected', n: true, get: r => bar(r.f.collect, 100, F.pct(r.f.collect, 1)) },
    { name: 'Days in A/R', n: true, get: r => F.num(r.f.arDays, 0) },
    { name: 'No-shows', n: true, get: r => F.pct(r.f.noShow, 1) },
  ],
  retail: [
    { name: 'Format', get: r => esc(r.format || '') },
    { name: 'Sales', n: true, get: r => F.money(r.f.sales) },
    { name: 'Sq ft', n: true, get: r => r.f.sqft ? F.num(r.f.sqft) : '—' },
    { name: 'Per sq ft', n: true, get: r => r.f.sqft ? F.exact(r.f.sales * 12 / r.f.sqft) : '—' },
    { name: 'Margin', n: true, get: r => F.pct(r.f.margin, 1) },
    { name: 'Visitors', n: true, get: r => F.num(r.f.traffic) },
    { name: 'Conversion', n: true, get: r => F.pct(r.f.conv, 1) },
  ],
  restaurants: [
    { name: 'Format', get: r => esc(r.format || '') },
    { name: 'Sales', n: true, get: r => F.money(r.f.sales) },
    { name: 'Covers', n: true, get: r => F.num(r.f.covers) },
    { name: 'Avg check', n: true, get: r => F.exact(r.f.check, 2) },
    { name: 'Prime cost', n: true, get: r => bar(r.f.prime, 100, F.pct(r.f.prime, 1)) },
    { name: 'Turns', n: true, get: r => r.f.seats ? F.num(r.f.turns, 1) : '—' },
    { name: 'Sales / labor hr', n: true, get: r => F.exact(r.f.splh, 2) },
  ],
  industrial: [
    { name: 'Plant', get: r => esc(r.plant || '') },
    { name: 'Produced', n: true, get: r => F.num(r.f.produced) },
    { name: 'Scrap', n: true, get: r => `${F.num(r.f.scrap)} <span class="muted">(${F.pct(r.f.produced ? r.f.scrap / r.f.produced * 100 : 0, 1)})</span>` },
    { name: 'Hours run', n: true, get: r => F.num(r.f.hoursRun, 0) },
    { name: 'OEE', n: true, get: r => bar(r.f.oee, 100, F.pct(r.f.oee, 1)) },
    { name: 'Cost per unit', n: true, get: r => F.exact(r.f.cpu, 2) },
  ],
  logistics: [
    { name: 'Terminal', get: r => esc(r.terminal || '') },
    { name: 'Loads', n: true, get: r => F.num(r.f.loads) },
    { name: 'Miles', n: true, get: r => F.num(r.f.miles) },
    { name: 'Rev / mile', n: true, get: r => F.exact(r.f.miles ? r.f.linehaul / r.f.miles : 0, 2) },
    { name: 'Fuel + maint / mile', n: true, get: r => F.exact(r.f.miles ? (r.f.fuel + r.f.maint) / r.f.miles : 0, 2) },
    { name: 'Deadhead', n: true, get: r => F.pct(r.f.deadhead, 1) },
    { name: 'On time', n: true, get: r => bar(r.f.onTime, 100, F.pct(r.f.onTime, 1)) },
  ],
  tech: [
    { name: 'ARR', n: true, get: r => F.money(r.f.arr) },
    { name: 'New ARR', n: true, get: r => F.money(r.f.newArr) },
    { name: 'Churn', n: true, get: r => `<span class="delta down">${F.money(r.f.churn)}</span>` },
    { name: 'Seats', n: true, get: r => F.num(r.f.seats) },
    { name: 'CAC', n: true, get: r => F.exact(r.f.cac) },
    { name: 'Gross margin', n: true, get: r => F.pct(r.f.gm, 1) },
  ],
};

function bar(v, max, label) {
  const w = max ? Math.min(100, Math.max(0, v / max * 100)) : 0;
  return `<span style="display:flex;align-items:center;gap:7px;justify-content:flex-end">
    <span class="bar-cell" style="width:62px"><i style="width:${w.toFixed(0)}%"></i></span>
    <span class="nowrap">${label}</span></span>`;
}

/* ------------------------------------------------------------------- home */

/* ⚖️ Matt, 2026-11-02: *"job portfolio section is really lame for the first
   tab and main page of the operations tab. more isnt always better but you can
   definitely fix it. make it prettier. give it more wow. have it be more
   useful"*.

   It was three generic panels: a bar chart of units by size, a flag list and a
   line. Nothing on it said what the book actually IS. The page now opens on
   the book as one object and then draws every unit as a real row, which is the
   view a person running the work actually wants: how far along, how big, and
   what is wrong with it, on one line each.

   ⛔ What a row shows is declared per industry in `portfolio` (industries.json)
   rather than branched on here, because a contract that is 60% complete and a
   campus that is 60% full are the same shape and different words. */
export function home(ctx) {
  const { q, s } = ctx;
  const ind = s.industry;
  if (ind.id === 'econdev' && ind.focus === 'bizdev' && q.data.programs) return bizOverview(ctx);
  if (ind.id === 'econdev' && q.data.tourism) return edOverview(ctx);
  const rows = q.unitRows();
  const w = q.window();
  const port = ind.portfolio || {};
  const flagged = flags(q, rows, ind);
  const flagOf = new Map(flagged.map(f => [f.id, f]));

  const read = (r, spec) => {
    if (!spec) return null;
    if (Array.isArray(spec)) {
      const a = r.f[spec[0]], b = r.f[spec[1]];
      return Number.isFinite(a) && Number.isFinite(b) && b ? a / b : null;
    }
    const v = r.f[spec];
    return Number.isFinite(v) ? (v > 1.5 ? v / 100 : v) : null;
  };

  /* A measure that never approaches 100% needs a scale of its own, or it
     draws as nothing happening. Retail's bar is conversion: 3% to 24% is a
     healthy spread for a store, but beside construction's 52% to 98% every
     retail bar read as a sliver. `barMax` is the ceiling the TRACK is drawn
     against; the figure printed on the row is always the real one, and the
     panel says what the scale is rather than leaving a full-looking bar to
     imply 100%. Raised by the publishing session reading the live page. */
  const barMax = Number.isFinite(port.barMax) && port.barMax > 0 ? port.barMax : 1;
  const book = rows.map(r => {
    const bar = read(r, port.bar);
    return {
      r, size: Number.isFinite(r.f[port.size]) ? r.f[port.size] : 0,
      bar, fill: bar === null ? null : Math.min(1, bar / barMax),
      mark: read(r, port.mark), flag: flagOf.get(r.id),
    };
  }).sort((a, b) => b.size - a.size);

  const total = book.reduce((a, x) => a + x.size, 0);
  const done = book.reduce((a, x) => a + x.size * (x.bar || 0), 0);
  const money = port.size && /contract|arr|sales|linehaul|funding|capex/.test(port.size);
  const fmtSize = v => money ? F.money(v) : F.num(v);

  /* The finished and in-band units wait in a fold, so the face of the page is
     the work still moving. Numbering stays the book's own, largest first. */
  const pfRow = (x) => { const n = book.indexOf(x);
        const pct = Math.round((x.bar || 0) * 100);
        const fill = Math.round((x.fill || 0) * 100);
        return `<div class="pf-row" data-click="unit:${esc(x.r.id)}" tabindex="0">
          <span class="pf-n">${n + 1}</span>
          <span class="pf-name">
            <b>${esc(x.r.short || x.r.name)}</b>
            <span>${esc((ind.unitList ? [x.r.owner] : [x.r.id, x.r.status, x.r.owner]).filter(Boolean).join(' \u00b7 '))}</span>
          </span>
          <span class="pf-bar" title="${esc(port.barLabel || '')}: ${pct}%">
            <i style="width:${fill}%" class="${x.flag ? 'bad' : ''}"></i>
            ${Number.isFinite(x.mark) ? `<em style="left:${Math.min(100, Math.round(x.mark / barMax * 100))}%"
              title="${esc(port.markLabel || '')}"></em>` : ''}
            <b>${pct}%</b>
          </span>
          ${(port.chips || []).map(([k, label]) => `<span class="pf-chip">
            <b>${Number.isFinite(x.r.f[k]) ? ((ind.measures || []).some(m => m.id === k && m.unit === 'pct') ? F.pct(x.r.f[k], 0) : /cost|earned|cpu|arr|margin|funding|capex|wage/i.test(k)
              ? F.money(x.r.f[k]) : F.num(x.r.f[k])) : '—'}</b><span>${esc(label)}</span></span>`).join('')}
          <span class="pf-size">${fmtSize(x.size)}<span>${esc(port.sizeLabel || '')}</span></span>
          <span class="pf-flag">${x.flag
          ? `<span class="tag ${x.flag.kind}"><i class="dot"></i>${esc(x.flag.tag)}</span>`
          : `<span class="tag good"><i class="dot"></i>In band</span>`}</span>
        </div>`;
};
  const isSettled = x => (x.bar || 0) >= 0.999 && !x.flag;
  /* A dozen open at most, every flagged one among them (2026-11-17): the
     freight book listed 60 routes open and ran three times the length of any
     other industry's page. The rest wait in the fold, largest first. */
  const live0 = book.filter(x => !isSettled(x)), settled = book.filter(isSettled);
  const OPEN = 12, keep = new Set([...live0.filter(x => x.flag), ...live0].slice(0, Math.max(OPEN, live0.filter(x => x.flag).length)));
  const live = live0.filter(x => keep.has(x)), more = live0.filter(x => !keep.has(x));
  /* The whole book's share is the headline figure itself wherever the page has one (seats filled, OEE, on time). Weighting
     each unit's percent by its size gave a second answer beside the tile: 87% of seats against 85.9% (2026-12-22). */
  const barKpi = q.kpiIds().find(id => id === { enrolled: 'fillRate', collect: 'collectRate', prime: 'primeCost', gm: 'grossMargin', margin: 'grossMargin' }[[port.bar].flat()[0]] || id === port.bar);
  /* the rows are one month's work, so a figure the tile reads over a longer window names its month */
  const barWords = barKpi && (v => v + (v === U.display(q.kpi(barKpi)) ? '' : ` in ${F.monthName(q.view.month, true)}`))(U.display(q.kpi(barKpi, 'month')));
  const pooled = Array.isArray(port.bar) ? port.bar.map(k => rows.reduce((a, r) => a + (Number.isFinite(r.f[port.bar[0]]) && r.f[port.bar[1]] ? r.f[k] : 0), 0)) : null;
  const pctDone = barKpi ? barWords : pooled && pooled[1] ? F.pct(pooled[0] / pooled[1] * 100, 1) : `${Math.round(done / (total || 1) * 100)}% by size`;
  return pageHead({ eyebrow: 'Operations', title: pageName(ind, 'ops-home', 'Operations'),
    answer: flagged.length
      ? `<b>${esc(flagged[0].name)}</b> is the one to look at: ${endSentence(flagged[0].why)}${flagged.length > 1 ? ` ${flagged.length - 1} other${flagged.length > 2 ? 's are' : ' is'} flagged.` : ''}`
      : `Every ${esc(ind.unit.one)} is inside its band.` }) +
    M.figures(headFigs(q, s, ind)) + `<div class="cm-ops-grid">` +
    /* The bright look draws the book as tiles. The others drew it as one bar cut into a
       sliver per unit, which nobody could read past five units, so its three facts moved
       into the list's own heading (2026-12-03). */
    (s.data.brand.look !== 'bright' ? '' : panel({
      col: 12, title: `The whole book`,
      note: `Every ${esc(ind.unit.one)} at a glance.`,
      body: bookTiles(book, ind, port, fmtSize, q),
    })) +
    panel({
      col: 12, title: `Every ${esc(ind.unit.one)}`,
      note: `${countUnits(book.length, ind)} \u00b7 ${esc(port.sizeLabel || 'Total')} ${fmtSize(total)} \u00b7 ${
        esc(port.barLabel || 'Progress')} ${pctDone}. The bar is ${esc((port.barLabel || 'progress').toLowerCase())}${
        port.mark ? `, the tick is ${esc((port.markLabel || '').toLowerCase())}` : ''}${
        port.barNote ? `, ${esc(port.barNote)}` : ''}. Open any row for its arithmetic.`,
      body: `<div class="pf">${live.map(pfRow).join('')}</div>`,
      fold: more.length || settled.length ? `<div class="pf">${more.concat(settled).map(pfRow).join('')}</div>` : '',
      foldLabel: more.length ? `${more.length + settled.length} more${settled.length ? `, ${settled.length} of them finished` : ''}` : `${settled.length} finished and in band`,
      right: flagged.length ? U.btn(`${flagged.length} need you`, { act: 'go', arg: 'ops-watch', sm: true, ico: 'arrow' }) : '',
    }) +
    panel({
      col: 12, title: 'The whole picture, month by month', note: `${esc(headlineName(ind))}, eighteen months.`,
      body: (() => {
        const vs = q.months.slice(-18).map(m => headlineTotal(q, ind, m));
        const fin = vs.filter(Number.isFinite);
        const avg = fin.length ? fin.reduce((a, b) => a + b, 0) / fin.length : null;
        return C.line({
          series: [{ name: headlineName(ind), values: vs }],
          labels: q.months.slice(-18).map(mN), fmt: v => headlineFmt(ind, v), height: 240, legend: false,
          rule: avg, ruleLabel: `average month ${headlineFmt(ind, avg || 0)}`,
        });
      })(),
    }) + `</div>`;
}

function headFigs(q, s, ind) {
  return ind.kpis.slice(0, 4).map(id => {
    const k = q.kpi(id);
    return { label: k.label, value: U.display(k) };
  });
}

/* A `why` clause is written to sit after a colon and carries no full stop, so
   anything spliced after it runs on: "over the estimate Everything below it".
   The same defect appeared in the operations verdict and on What needs you, so
   the termination lives in one place rather than being remembered twice. */
function endSentence(html) {
  const text = String(html).replace(/<[^>]+>/g, '').trim();
  return /[.!?]$/.test(text) ? html : `${html}.`;
}

function opsVerdict(ctx, rows, flagged) {
  const { q, s } = ctx;
  const ind = s.industry;
  const k = q.kpi(ind.headline.metric);
  const lead = `${esc(F.inWindow(ind.headline.label, q.view.basis))} is <b>${U.display(k)}</b>`;
  if (!flagged.length) return `${lead}, and every ${esc(ind.unit.one)} is inside its band.`;
  const first = flagged[0];
  /* `why` is written as a clause and does not punctuate itself, so the next
     sentence ran straight on: "against a company 42.8% 2 others are flagged".
     And the count read "1 other ARE flagged" at exactly two, because the
     plural was taken off the noun and left on the verb. */
  const why = endSentence(first.why);
  const rest = flagged.length - 1;
  return `${lead}. <b>${esc(first.name)}</b> is the one to look at: ${why}` +
    (rest > 0 ? ` ${rest} other${rest > 1 ? 's are' : ' is'} flagged.` : '');
}

function headlineOf(q, r, ind, w) {
  let t = 0;
  for (const m of w) t += q.fact(r.id, 'rev', m) || 0;
  return Math.round(t * 100) / 100;
}

/* The bright look draws the book as labelled tiles, one per unit, so nothing is
   a nameless segment and the panel has no empty floor under a thin bar (Matt,
   on Belton's: "this chart is laid out bad"). A school's grades keep their own
   order, K5 to 8th; anything else stays largest first. */
function bookTiles(book, ind, port, fmtSize, q) {
  const order = ind.unitList ? q.units.map(u => u.id) : null;
  const list = order ? book.slice().sort((a, b) => order.indexOf(a.r.id) - order.indexOf(b.r.id)) : book;
  return `<div class="book-tiles">${list.map(x => {
    const pct = Math.round((x.bar || 0) * 100), fill = Math.round((x.fill || 0) * 100);
    return `<div class="bt${x.flag ? ` ${x.flag.kind}` : ''}" data-click="unit:${esc(x.r.id)}" tabindex="0">
      <span class="bt-n">${esc(x.r.short || x.r.name)}</span>
      <b class="bt-v">${pct}%</b>
      <span class="bt-bar"><i style="width:${fill}%"></i></span>
      <span class="bt-s">${fmtSize(x.size)} <em>${esc((port.sizeLabel || '').toLowerCase())}</em></span>
    </div>`; }).join('')}</div>`;
}

/* A second company often runs one unit: "1 campuses" (2026-12-04). */
function countUnits(n, ind) { return `${n} ${esc(n === 1 ? ind.unit.one : ind.unit.many)}`; }

function unitWords(ind) {
  const u = ind.unit || {};
  return { one: u.one || 'campus', many: u.many || 'campuses' };
}

function headlineName(ind) {
  return { construction: 'Earned revenue', education: 'Students enrolled', retail: 'Net sales',
    restaurants: 'Net sales', industrial: 'Units produced', logistics: 'Miles', tech: 'ARR',
    healthcare: 'Patient visits', econdev: 'Capital investment' }[ind.id];
}

function headlineTotal(q, ind, m) {
  const key = { construction: 'rev', education: 'enrolled', retail: 'sales', restaurants: 'sales',
    industrial: 'produced', logistics: 'miles', tech: 'arr', healthcare: 'visits', econdev: 'capex' }[ind.id];
  return q.factSum(key, [m]);
}

function headlineFmt(ind, v) {
  return ['education', 'industrial', 'logistics', 'healthcare'].includes(ind.id) ? F.num(v) : F.money(v);
}

/* Rules, per industry. A flag names the figure that tripped it. */
export function flags(q, rows, ind) {
  const out = [];
  const month = q.view.month;
  for (const r of rows) {
    const f = r.f || {};
    /* `value` is what the finding is WORTH, which is what orders a task list.
       Without it every flag is equally urgent, and a $29K overrun sorts beside
       a $4M one. Where a rule has no money behind it the value is 0 and the
       page says the list is ordered by severity for those. */
    const add = (tag, kind, why, value = 0) =>
      out.push({ id: r.id, name: r.name, owner: r.owner, tag, kind, why, value });
    if (ind.id === 'construction') {
      const p = (f.pct || 0) / 100;
      const proj = p > 0.05 ? (f.cost || 0) / p : 0;
      if (proj && f.estCost && proj > f.estCost * 1.05) {
        add('Overrun', 'bad', `${p >= 0.995 ? 'finished' : 'projected to finish'} <b>${F.money(proj - f.estCost)}</b> over the estimate`,
          proj - f.estCost);
      } else if ((f.earned || 0) - (f.billed || 0) > (f.contract || 0) * 0.04) {
        add('Under-billed', 'warn', `<b>${F.money(f.earned - f.billed)}</b> of work is done and not invoiced`,
          f.earned - f.billed);
      }
    } else if (ind.id === 'education') {
      const fill = f.capacity ? f.enrolled / f.capacity : 1;
      if (fill < 0.7 || fill < 0.85) {
        add('Seats empty', fill < 0.7 ? 'bad' : 'warn',
          `<b>${F.num(f.capacity - f.enrolled)}</b> ${F.noun(f.capacity - f.enrolled, 'seat', 'seats')} open at
           <b>${F.pct(fill * 100, 0)}</b> full, worth
           <b>${F.money((f.capacity - f.enrolled) * (f.funding || 0))}</b> of funding`,
          (f.capacity - f.enrolled) * (f.funding || 0));
      }
    } else if (ind.id === 'econdev') {
      /* An announced project hiring behind its performance agreement, and a
         prospect that has gone quiet. Jobs filled come from the state's wage
         filing, so the gap is measured, not reported by the company. */
      const behind = (f.jobs || 0) - (f.hired || 0);
      if ((r.status === 'Announced' || r.status === 'Under agreement' || r.status === 'Complete') && (f.pct || 0) >= 95 && f.jobs && f.hired != null && f.hired / f.jobs < 0.7) {
        add('Behind on jobs', 'bad', `<b>${F.num(f.hired)}</b> of <b>${F.num(f.jobs)}</b> committed jobs filled,
          <b>${F.num(behind)}</b> short of the performance agreement`, behind * (f.wage || 0));
      } else if (r.status === 'Prospect' && (f.touches || 0) <= 1) {
        add('Gone quiet', 'warn', `one touch in the last month on a <b>${F.money(f.capex)}</b> prospect`, (f.capex || 0) * 0.01);
      }
    } else if (ind.id === 'healthcare') {
      /* money left on the table: what was allowed and not collected */
      const leak = (f.rev || 0) * Math.max(0, 96 - (f.collect || 0)) / 100;
      if ((f.arDays || 0) > 50 || (f.collect || 100) < 92) {
        add('Revenue cycle', 'bad', `<b>${F.num(f.arDays, 0)}</b> ${F.noun(f.arDays, 'day', 'days')} in A/R and
          <b>${F.pct(f.collect, 1)}</b> collected, about <b>${F.money(leak)}</b> short this month`, leak);
      } else if ((f.noShow || 0) > 9) {
        add('No-shows', 'warn', `<b>${F.pct(f.noShow, 1)}</b> of booked visits did not show, about
          <b>${F.num((f.visits || 0) * f.noShow / (100 - f.noShow))}</b> empty slots`,
          (f.visits || 0) * f.noShow / (100 - f.noShow) * (f.perVisit || 0));
      }
    } else if (ind.id === 'retail') {
      if (f.margin && f.margin < ind.model.gm * 100 - 6) {
        const mRev = q.revenue([q.view.month]), house = mRev ? (mRev - q.cost([q.view.month])) / mRev * 100 : ind.model.gm * 100;
        add('Margin down', 'bad', `margin of <b>${F.pct(f.margin)}</b> this month against a company
          ${F.pct(house)}`,
          (f.sales || 0) * (ind.model.gm * 100 - f.margin) / 100);
      }
    } else if (ind.id === 'restaurants') {
      if (f.prime && f.prime > 65) {
        add('Prime cost', 'bad', `prime cost of <b>${F.pct(f.prime)}</b> against a target of ${PRIME_TARGET}%, food
          <b>${F.pct(f.food)}</b> and labor <b>${F.pct(f.labor)}</b>`,
          (f.sales || 0) * (f.prime - 60) / 100);
      } else if (f.food && f.food > 34) {
        add('Food cost', 'warn', `food cost at <b>${F.pct(f.food)}</b> of sales`,
          (f.sales || 0) * (f.food - 31) / 100);
      }
    } else if (ind.id === 'industrial') {
      /* ⛔ EVERY RULE CARRIES ITS MONEY (2026-12-04). Downtime multiplied by a fact no line
         has (`ratePerHour`), and scrap and both freight rules carried nothing, so two
         industries listed open problems under "At stake: None". Each is worth what the
         figure costs past the edge of its own band, the way the other rules are. */
      if (f.oee && f.oee < 62) {
        const short = (f.rev || 0) * (62 - f.oee) / f.oee;   // what the line would have made at 62%
        add('Downtime', 'bad', `OEE of <b>${F.pct(f.oee)}</b>, with
          <b>${F.num((f.hoursAvl || 0) - (f.hoursRun || 0), 0)}</b> ${F.noun((f.hoursAvl || 0) - (f.hoursRun || 0), 'hour', 'hours')} lost, about
          <b>${F.money(short)}</b> of output short of a 62% month`, short);
      } else if (f.produced && f.scrap / f.produced > 0.04) {
        const over = (f.rev || 0) * (f.scrap / f.produced - 0.04);
        add('Scrap', 'warn', `scrap at <b>${F.pct(f.scrap / f.produced * 100)}</b>, about
          <b>${F.money(over)}</b> of output over the 4% line`, over);
      }
    } else if (ind.id === 'logistics') {
      const rpm = f.miles ? f.linehaul / f.miles : 0;
      const cpm = f.miles ? (f.fuel + f.maint) / f.miles : 0;
      if (rpm && cpm / rpm > 0.42) {
        const over = f.fuel + f.maint - 0.42 * f.linehaul;
        add('Cost per mile', 'bad', `fuel and maintenance are <b>${F.pct(cpm / rpm * 100, 0)}</b>
          of the revenue the truck earns, <b>${F.money(over)}</b> over the 42% line this month`, over);
      } else if (f.onTime && f.onTime < 90) {
        const late = (f.linehaul || 0) * (90 - f.onTime) / 100;
        add('Service', 'warn', `on time <b>${F.pct(f.onTime)}</b>, about <b>${F.money(late)}</b>
          of freight delivered late past the 90% line`, late);
      }
    } else if (ind.id === 'tech') {
      if (f.arr && f.churn / f.arr > 0.014) {
        add('Churn', 'bad', `<b>${F.money(f.churn)}</b> churned this month, which is
          <b>${F.pct(f.churn / f.arr * 100, 2)}</b> of the product’s ARR`, f.churn);
      }
    }
  }
  /* what the job system holds (Procore): questions past due, a phase finishing behind its baseline,
     change orders waiting on a decision. Ordered after the money findings, by how much is late. */
  const today = new Date().toISOString().slice(0, 10);
  for (const r of rows) {
    const j = q.system && q.system(r.id);
    if (!j) continue;
    const add = (tag, kind, why, value = 0) => out.push({ id: r.id, name: r.name, owner: r.owner, tag, kind, why, value });
    const late = (j.rfis || []).filter(x => /^(open|draft)/i.test(x.status) && x.due && x.due < today);
    if (late.length) {
      const oldest = late.map(x => x.due).sort()[0];
      add('RFIs late', late.length > 3 ? 'bad' : 'warn', `<b>${late.length}</b> RFI${late.length > 1 ? 's' : ''} past due, the oldest since
        <b>${esc(dayOf(oldest))}</b>`);
    }
    const slip = (j.tasks || []).filter(t => !t.done && !t.milestone && t.slip > 14).sort((a, b) => b.slip - a.slip)[0];
    if (slip) add('Schedule', slip.slip > 60 ? 'bad' : 'warn', `<b>${esc(slip.name)}</b> finishing <b>${slip.slip}</b> ${F.noun(slip.slip, 'day', 'days')} behind its baseline`);
    const waiting = (j.changeOrders || []).filter(c => /pending|draft|review/i.test(c.status));
    const sum = waiting.reduce((t, c) => t + (c.total || 0), 0);
    if (waiting.length) add('Change orders', 'warn', `<b>${waiting.length}</b> change order${waiting.length > 1 ? 's' : ''} waiting${sum ? `, <b>${F.money(sum)}</b>` : ''}`, sum);
  }
  return out;
}

/* ------------------------------------------------------------------ units */

export function units(ctx) {
  const { q, s } = ctx;
  const ind = s.industry;
  const cols = (COLUMNS[ind.id] || []).filter(c => !(ind.online && ['Format', 'Sq ft', 'Per sq ft'].includes(c.name)));
  const rows = q.unitRows();
  const name = (ind.pages && ind.pages['ops-units'] && ind.pages['ops-units'].name) || ind.unit.collection;

  /* ⛔ A WORK IN PROGRESS SCHEDULE IS NOT A TABLE OF UNITS.

     Matt, 2026-11-02: *"work in progress could definitely have a better
     build"*. Construction calls this page Work in progress, and a WIP schedule
     is THE report a construction CFO reads: what is under contract, what the
     work has earned, what has been billed, and the gap between the last two.
     That gap is the point. Billed ahead of the work is money the company owes
     back in service; work done and not billed is money it has already spent
     and not asked for. They are opposite problems and a single net figure
     hides both, so the page shows the two sides apart and nets them underneath.

     It is driven by the facts, not by the industry name: any deployment whose
     units carry a contract, what it has earned and what it has billed gets the
     schedule. Everything else keeps the table, which also gains its totals. */
  const hasWip = rows.some(r => Number.isFinite(r.f.contract) && Number.isFinite(r.f.earned)
    && Number.isFinite(r.f.billed));

  const wip = rows.map(r => ({
    r,
    contract: r.f.contract || 0,
    earned: r.f.earned || 0,
    billed: r.f.billed || 0,
    cost: r.f.cost || 0,
    pos: (r.f.billed || 0) - (r.f.earned || 0),
  }));
  const sum = k => wip.reduce((a, x) => a + x[k], 0);
  const over = wip.filter(x => x.pos > 0);
  const under = wip.filter(x => x.pos < 0);
  const overTotal = over.reduce((a, x) => a + x.pos, 0);
  const underTotal = Math.abs(under.reduce((a, x) => a + x.pos, 0));

  const head = pageHead({
    eyebrow: 'Operations',
    title: name,
    answer: hasWip
      ? (overTotal >= underTotal
        ? 'On balance the company is billed ahead of its work, which is revenue it still has to deliver.'
        : 'On balance more work is done than billed, which is cash already spent and not yet asked for.')
      : `Every ${esc(ind.unit.one)} in scope, read as of the month. Open any row for its arithmetic.`,
  }) + fresh();

  /* ⛔ THE STRIP GOES BEFORE THE GRID, NEVER INSIDE IT. A `.strip` laid out as
     a grid child becomes a single column and overlaps the panel beside it.
     This is the second time I have made exactly this mistake, so the gate now
     refuses it rather than relying on me remembering. */
  const wipStrip = !hasWip ? '' : M.figures([
    { label: 'Under contract', value: F.money(sum('contract')), sub: `<b>${rows.length}</b> ${esc(ind.unit.many)}` },
    { label: 'Earned to date', value: F.money(sum('earned')), sub: `<b>${F.pct(sum('contract') ? sum('earned') / sum('contract') * 100 : 0, 0)}</b> of contract` },
    { label: 'Billed to date', value: F.money(sum('billed')), sub: 'invoiced to the client' },
    { label: 'Margin on work done', value: F.money(sum('earned') - sum('cost')), sub: `after <b>${F.money(sum('cost'))}</b> of cost to date` },
  ]);

  const wipPanels = !hasWip ? '' :
    panel({
      col: 12, title: 'The two sides of the billing position',
      note: `Left is work done and not invoiced. Right is billing ahead of the work. A company wants both small.`,
      aside: M.facts([
        { k: 'Work done, not billed', v: F.money(underTotal), sub: `${under.length} ${under.length === 1 ? esc(ind.unit.one) : esc(ind.unit.many)}, cash already spent` },
        { k: 'Billed ahead of the work', v: F.money(overTotal), sub: `${over.length} ${over.length === 1 ? esc(ind.unit.one) : esc(ind.unit.many)}, revenue still to deliver` },
        { k: overTotal >= underTotal ? 'Net, ahead of the work' : 'Net, not yet billed', v: F.money(Math.abs(overTotal - underTotal)), hl: true },
      ]),
      body: C.twoSided({
        /* ⛔ EVERY contract, not the largest eight. Cutting the chart at eight
           made its right-hand column total $394K while the strip above it and
           the note below it both said $468K: three figures for one fact on one
           page, which is the defect class this build keeps finding. A thin
           slice is honest; a total that disagrees with the card above it is
           not. */
        left: {
          name: 'Work done, not billed',
          parts: under.slice().sort((a, b) => a.pos - b.pos)
            .map(x => ({ name: x.r.short || x.r.name, value: Math.abs(x.pos) })),
        },
        right: {
          name: 'Billed ahead of the work',
          parts: over.slice().sort((a, b) => b.pos - a.pos)
            .map(x => ({ name: x.r.short || x.r.name, value: x.pos })),
        },
        fmt: v => F.money(v),
        gap: (d, long) => long ? `Net, ${F.money(d)} ${overTotal >= underTotal ? 'billed ahead of the work' : 'not yet billed'}.` : `net ${F.money(d)}`,
      }),
    });

  return head + wipStrip + `<div class="cm-ops-grid">` + wipPanels +
    panel({
      col: 12,
      right: U.btn('Download', { act: 'export-units', ico: 'download', sm: true }),
      title: hasWip ? 'The schedule' : countUnits(rows.length, ind),
      /* A school read by grade has no owner, no status worth a column and no
         grade column to repeat the row's own name (Matt: "im confused by the
         named under grades? what does that even mean"). */
      note: ind.unitList ? '' : ind.online ? 'Open any row for its arithmetic.'
        : `Owner is the ${esc((ind.unit.owner || 'manager').toLowerCase())} responsible. Open any row for its arithmetic.`,
      body: U.table({
        cols: ind.unitList ? [{ name: ind.unit.key, w: '22%' }, ...cols.filter(c => c.name !== 'Grades')]
          : [{ name: ind.unit.key, w: '22%' }, { name: 'Status' }, ...cols],
        rows: rows.map(r => ({
          click: `unit:${r.id}`,
          cells: ind.unitList ? [`<b>${esc(r.name)}</b>`, ...cols.filter(c => c.name !== 'Grades').map(c => c.get(r, ctx))] : [
            `<b>${esc(r.name)}</b><div class="sub">${esc(r.owner)}</div>`,
            U.statusTag(r.status, statusKind(r.status)),
            ...cols.map(c => c.get(r, ctx)),
          ],
        })),
      }),
      /* ⛔ A schedule without totals is a list. The figure a reader checks
         first is the bottom line, and making them add a column themselves is
         the difference between a report and a data dump. */
      foot: hasWip ? '' : `${countUnits(rows.length, ind)} as of ${esc(F.monthName(q.view.month, true))}.`,
    }) + `</div>`;
}

function statusKind(status) {
  if (/complete|closed/i.test(status)) return '';
  if (/shop|hold|beta/i.test(status)) return 'warn';
  return 'good';
}

/* --------------------------------------------------------- second ops page */

export function second(ctx) {
  const { q, s } = ctx;
  const ind = s.industry;
  const name = (ind.pages && ind.pages['ops-second'] && ind.pages['ops-second'].name) || 'Performance';
  const fn = {
    construction: backlog, education: enrolment, retail: category, restaurants: primeCost,
    industrial: throughput, logistics: lanes, tech: retention, healthcare: revenueCycle,
    econdev: tourismSales,
  }[ind.id] || backlog;
  return pageHead({ eyebrow: 'Operations', title: name, answer: fn.answer(ctx),
    motif: motif(ind.id, s.data.brand.palette) })
    + fresh() + `<div class="cm-ops-grid">${fn(ctx)}</div>`;
}

/* --- construction: backlog and schedule */
function backlog(ctx) {
  const { q, s } = ctx;
  const all = q.unitRows();
  const rows = all.filter(r => r.status !== 'Complete');
  const remaining = rows.map(r => ({
    name: r.short || r.name,
    value: (r.f.contract || 0) - (r.f.earned || 0),
    note: F.pct(r.f.pct, 0),
    id: r.id,
  })).sort((a, b) => b.value - a.value);
  const total = remaining.reduce((a, r) => a + r.value, 0);
  const burn = q.factSum('rev', q.months.slice(-3)) / 3;

  /* THE SCHEDULE. The page is called Backlog & schedule and had no schedule in
     it: three panels, two of them the same horizontal bar chart, which is what
     Matt meant by *"backlog and schedule is ugly and needs better graphics and
     layout"*. Every unit carries the month it started and how many months it
     runs, so the schedule can be drawn rather than described.

     The window is every open contract's span, so the bars share one axis and
     can be compared. A bar is filled to the work actually earned, which is the
     comparison that matters: a contract three quarters through its CALENDAR
     and half through its WORK is the finding, and no table of percentages
     shows it the way two lengths side by side do. */
  const span = rows.map(r => ({
    r,
    from: Number.isFinite(r.start) ? r.start : 0,
    to: (Number.isFinite(r.start) ? r.start : 0) + (r.dur || 12),
    pct: Math.max(0, Math.min(1, (r.f.pct || 0) / 100)),
  }));
  const now = q.months.indexOf(q.view.month);
  const lo = Math.min(now, ...span.map(x => x.from));
  const hi = Math.max(now + 2, ...span.map(x => x.to));
  const at = v => ((v - lo) / Math.max(1, hi - lo)) * 100;
  const monthOf = i => {
    if (i >= 0 && i < q.months.length) return F.monthName(q.months[i], true);
    const base = q.months[0];
    const [y, m] = base.split('-').map(Number);
    const total2 = (y * 12 + (m - 1)) + i;
    return F.monthName(`${Math.floor(total2 / 12)}-${String(total2 % 12 + 1).padStart(2, '0')}`, true);
  };
  /* A contract whose calendar has run out while work remains. The page says
     how many rather than leaving the reader to compare two bars by eye. */
  const late = span.filter(x => x.to <= now && x.pct < 0.995);
  const ticks = [];
  for (let i = Math.ceil(lo / 6) * 6; i <= hi; i += 6) ticks.push(i);

  return panel({
    col: 12, ico: 'clock', title: 'When each contract runs',
    note: `Every open contract on one calendar. The pale bar is its schedule, the solid part is ${ledgerless(s.industry) ? "its schedule's percent complete" : "the work earned"}, and the line is ${esc(F.monthName(q.view.month, true))}.`,
    /* ⛔ The axis, the today line and the bars must all measure from the SAME
       box. The first cut positioned the axis and the line against the whole
       row, which is wider than the bars' column by the name and percent
       cells, and offset them by a hard-coded margin on top. Measured: the line
       landed on May 2027 while the page was as of October 2026, seven months
       out, against bars that were drawn correctly. So the axis and the line
       are now laid out on the row's own grid and positioned inside its track
       cell, which cannot drift from the bars whatever the column widths do. */
    body: `<div class="gantt">
      <div class="gt-row gt-axis"><span></span><span class="gt-track">${ticks.map(t =>
      `<i style="left:${at(t).toFixed(2)}%">${esc(monthOf(t))}</i>`).join('')}</span><span></span></div>
      <div class="gt-rows">
        <div class="gt-row gt-nowrow" aria-hidden="true"><span></span><span class="gt-track">
          <i class="gt-now" style="left:${at(now).toFixed(2)}%"></i></span><span></span></div>
        ${span.slice().sort((a, b) => a.from - b.from).map(x => `
          <div class="gt-row" data-click="unit:${esc(x.r.id)}" tabindex="0">
            <span class="gt-name">${esc(x.r.short || x.r.name)}</span>
            <span class="gt-track">
              <i class="gt-bar${x.to <= now && x.pct < 0.995 ? ' late' : ''}"
                 data-r="${esc(x.r.short || x.r.name)} · ${esc(monthOf(x.from))} to ${esc(monthOf(x.to))} · ${F.pct(x.r.f.pct, 0)} of the work earned${
          x.to <= now && x.pct < 0.995 ? ' · calendar has run out' : ''}"
                 style="left:${at(x.from).toFixed(2)}%;width:${Math.max(1.2, at(x.to) - at(x.from)).toFixed(2)}%">
                <b style="width:${(x.pct * 100).toFixed(1)}%"></b>
              </i>
            </span>
            <span class="gt-pct">${F.pct(x.r.f.pct, 0)}</span>
          </div>`).join('')}
      </div>
      <div class="hm-key"><p>
        A bar that ends left of the line with its solid part short is a contract
        whose calendar has run out while work remains.
        ${late.length
      ? `<b>${late.length}</b> of <b>${span.length}</b> ${late.length === 1 ? 'is' : 'are'} in that position.`
      : 'None is in that position today.'}
      </p></div>
    </div>`,
  }) + panel({
    col: 7, ico: 'bars', title: 'What is left to earn',
    note: 'The open contracts by the work still to come, largest first.',
    body: C.hbars({ rows: remaining, fmt: v => F.money(v) }),
    foot: `At the last three months’ pace of ${F.money(burn)} a month, the backlog is
      ${F.plural(burn ? total / burn : 0, 'month', 'months', 1)} of work.`,
  }) + panel({
    col: 5, ico: 'target', title: 'Completion spread',
    note: 'Where the open contracts sit. A cluster near the end means revenue falls off unless the pipeline lands.',
    body: C.bars({
      values: [0, 0, 0, 0, 0].map((_, i) =>
        rows.filter(r => (r.f.pct || 0) >= i * 20 && (r.f.pct || 0) < (i + 1) * 20).length),
      labels: ['0-20%', '20-40%', '40-60%', '60-80%', '80-100%'],
      fmt: v => F.num(v), height: 230, negativeOk: false,
    }),
    foot: `${rows.filter(r => (r.f.pct || 0) >= 80).length} of ${rows.length} open contracts are
      past 80% complete.`,
  });
}

backlog.answer = ctx => {
  const { q } = ctx;
  const open = q.unitRows().filter(r => r.status !== 'Complete');
  const total = open.reduce((a, r) => a + (r.f.contract || 0) - (r.f.earned || 0), 0);
  const burn = q.factSum('rev', q.months.slice(-3)) / 3;
  if (ledgerless(ctx.s.industry)) {
    return `<b>${open.length}</b> open contracts worth <b>${F.money(total)}</b>, each on one calendar from its start to
      its finish. What has been earned on them arrives when the ledger is connected.`;
  }
  return `<b>${F.money(total)}</b> of contracted work is still to be earned across
    <b>${open.length}</b> open contracts, which at the current pace is
    <b>${F.plural(burn ? total / burn : 0, 'month', 'months', 1)}</b> of revenue.`;
};

/* --- education: enrolment */
function enrolment(ctx) {
  const { q } = ctx;
  const W = unitWords(ctx.s.industry);
  const rows = q.unitRows();
  const months = q.months.slice(-24);
  return panel({
    col: 7, title: `Enrollment by ${W.one}`,
    note: 'Enrolled against seats. The gap is funding not collected.',
    body: C.hbars({
      rows: rows.map(r => ({
        name: r.short, value: r.f.enrolled || 0, mark: r.f.capacity,
        note: F.pct(r.f.capacity ? r.f.enrolled / r.f.capacity * 100 : 0, 0),
        color: (r.f.enrolled / (r.f.capacity || 1)) < 0.85 ? 'var(--warn)' : 'var(--accent)',
      })),
      fmt: v => F.num(v), max: Math.max(...rows.map(r => r.f.capacity || 0)),
    }),
    foot: `The tick on each bar is that ${W.one}’s capacity.`,
  }) + panel({
    col: 5, title: 'Cost against funding, per student',
    note: ctx.s.industry.unitList
      ? `Cost per student in each ${W.one}. The tick is what each student is funded, so a red bar costs more than it brings in.`
      : `A ${W.one} below the line costs more to run than it is funded for.`,
    /* One school's grades share one funding rate, so a scatter stacks every
       grade in one column (Matt: "you literally cannot even read it"). Bars
       against the rate say the same thing and can be read. */
    body: ctx.s.industry.unitList ? C.hbars({
      rows: ctx.s.industry.unitList.map(u => rows.find(r => r.id === u.id)).filter(Boolean).map(r => {
        const gap = (r.f.costPer || 0) - (r.f.funding || 0);
        return { name: r.short, value: r.f.costPer || 0, mark: r.f.funding || 0,
          note: `${gap >= 0 ? '+' : '−'}${F.exact(Math.abs(gap))}`,
          color: gap > 0 ? 'var(--bad)' : 'var(--accent)' };
      }),
      fmt: v => F.exact(v), max: Math.max(...rows.map(r => Math.max(r.f.costPer || 0, r.f.funding || 0))) * 1.08,
    }) : C.scatter({
      points: rows.map(r => ({ name: r.name, x: r.f.funding || 0, y: r.f.costPer || 0 })),
      xFmt: v => F.exact(v), yFmt: v => F.exact(v),
      xLabel: 'Funding per student', yLabel: 'Cost per student', height: 300,
    }),
  }) + panel({
    col: 12, title: 'Enrollment over two years',
    body: C.line({
      series: [
        { name: 'Enrolled', values: months.map(m => q.factSum('enrolled', [m])) },
        { name: 'Seats', values: months.map(m => q.factSum('capacity', [m])), dash: true, area: false },
      ],
      labels: months.map(mN), fmt: v => F.num(v), height: 240,
    }),
  });
}
enrolment.answer = ctx => {
  const { q } = ctx;
  const W = unitWords(ctx.s.industry);
  const e = q.factAt('enrolled'), c = q.factAt('capacity');
  const low = q.unitRows().filter(r => r.f.capacity && r.f.enrolled / r.f.capacity < 0.85);
  return `<b>${F.num(e)}</b> of <b>${F.num(c)}</b> ${F.noun(c, 'seat', 'seats')} are filled.
    ${low.length ? `<b>${low.length}</b> ${low.length === 1 ? W.one + ' is' : W.many + ' are'} under 85%, worth
      <b>${F.money(low.reduce((a, r) => a + (r.f.capacity - r.f.enrolled) * (r.f.funding || 0), 0))}</b>
      of funding.` : `Every ${W.one} is above 85% full.`}`;
};

/* --- economic development: tourism and visitors

   A destination's year is read from four systems: the sales CRM (contracts and
   the room nights on them), STR (hotel occupancy and rate), AirDNA (short-term
   rentals) and the ad platforms and web analytics (reach). None of it is typed. */
function tourism(ctx) {
  const { q, cfg } = ctx;
  const t = q.data.tourism;
  if (!t) return panel({ col: 12, title: 'Tourism', body: '<div class="empty">No tourism systems connected.</div>' });
  const rows = t.monthly.slice(-12);
  const sum = k => rows.reduce((a, r) => a + (r[k] || 0), 0);
  const labels = rows.map(r => mN(r.m));
  const nights = sum('groupNights') + sum('corpNights');
  const src = ids => srcNames(cfg, ids);
  return panel({
    col: 7, title: 'Room nights booked, month by month', src: src(t.sources.sales),
    note: 'Group and corporate contracts the sales team closed, by the month they were signed.',
    body: C.stack({
      rows: rows.map(r => ({ group: r.groupNights, corp: r.corpNights })), keys: ['group', 'corp'],
      names: { group: 'Group', corp: 'Corporate' }, labels, fmt: v => F.num(v), height: 240,
    }),
    foot: `<b>${F.num(sum('groupContracts') + sum('corpContracts'))}</b> ${F.noun(sum('groupContracts') + sum('corpContracts'), 'contract', 'contracts')} and <b>${F.num(nights)}</b> room nights in twelve months, worth <b>${F.money(sum('groupRevenue') + sum('corpRevenue'))}</b> in rooms revenue.`,
  }) + panel({
    col: 5, title: 'Hotel occupancy', src: src(t.sources.hotels),
    note: `${F.plural(t.anchor.hotels, 'hotel', 'hotels')} and ${F.plural(t.anchor.rooms, 'room', 'rooms')}. The line is short-term rentals.`,
    body: C.line({
      series: [{ name: 'Hotels', values: rows.map(r => r.occupancy) },
        { name: 'Short-term rentals', values: rows.map(r => r.strOccupancy) }],
      labels, fmt: v => F.pct(v, 0), height: 240,
    }),
  }) + panel({
    col: 12, title: 'What the marketing reached', src: src(t.sources.reach),
    note: 'Paid display, search, social and video, and what it brought to the website.',
    aside: M.facts([
      { k: 'Ad impressions', v: F.num(sum('impressions')), hl: true, sub: 'last twelve months' },
      { k: 'Page views', v: F.num(sum('pageViews')), sub: 'on the visitor site' },
      { k: 'New users', v: F.num(sum('newUsers')), sub: 'first visit to the site' },
      { k: 'Video views', v: F.num(sum('videoViews')), sub: 'YouTube' },
    ]),
    body: C.bars({ values: rows.map(r => r.pageViews), labels, fmt: v => F.num(v), height: 220 }),
  }) + (t.origins && t.origins.length ? panel({
    col: 12, title: 'Where visitors come from', src: 'Placer.ai',
    note: 'Share of visitors from beyond 50 miles, by origin market.',
    body: C.hbars({ rows: t.origins.map(o => ({ name: o.name, value: o.share })), fmt: v => F.pct(v, 0) }),
  }) : '');
}
tourism.answer = ctx => {
  const { q } = ctx;
  const t = q.data.tourism;
  if (!t) return 'No tourism systems are connected.';
  const rows = t.monthly.slice(-12);
  const sum = k => rows.reduce((a, r) => a + (r[k] || 0), 0);
  const occ = rows.reduce((a, r) => a + r.occupancy, 0) / Math.max(1, rows.length);
  return `<b>${F.num(sum('groupContracts') + sum('corpContracts'))}</b> ${F.noun(sum('groupContracts') + sum('corpContracts'), 'contract', 'contracts')} booked
    <b>${F.num(sum('groupNights') + sum('corpNights'))}</b> room nights in twelve months, and hotels ran
    <b>${F.pct(occ, 1)}</b> full.`;
};

/* --- healthcare: visits and the revenue cycle

   A clinic earns a visit four times over: it has to be booked, the patient has
   to come, it has to be coded and the payer has to pay. Visits and no-shows come
   from the practice management system and the money from the ledger, so nothing
   on this page is typed in by hand. */
const COLLECT_TARGET = 95;

function revenueCycle(ctx) {
  const { q } = ctx;
  const rows = q.unitRows();
  const months = q.months.slice(-18);
  return panel({
    col: 12, title: 'Collection rate by clinic',
    note: `Collected against what insurers and patients owed. The mark is the ${COLLECT_TARGET}% a well run practice holds.`,
    body: C.hbars({
      rows: rows.map(r => ({
        name: r.short, value: r.f.collect || 0, mark: COLLECT_TARGET,
        note: `${F.plural(r.f.arDays, 'day', 'days')} in A/R`,
        color: (r.f.collect || 0) < 92 ? 'var(--bad)' : ((r.f.collect || 0) < COLLECT_TARGET ? 'var(--warn)' : 'var(--good)'),
      })).sort((a, b) => a.value - b.value),
      fmt: v => F.pct(v, 1), max: 100,
    }),
    foot: 'A point of collection on this month’s revenue is worth '
      + `<b>${F.money(q.factAt('rev') / 100)}</b> to the group.`,
  }) + panel({
    col: 5, title: 'No-shows against days in A/R',
    note: 'A clinic high on both is losing money at the front desk and again in billing.',
    body: C.scatter({
      points: rows.map(r => ({ name: r.name, x: r.f.noShow || 0, y: r.f.arDays || 0 })),
      xFmt: v => F.pct(v, 1), yFmt: v => F.num(v, 0),
      xLabel: 'No-show rate', yLabel: 'Days in A/R', height: 300,
    }),
  }) + panel({
    col: 7, title: 'Visits, month by month',
    body: C.line({
      series: [{ name: 'Visits', values: months.map(m => q.factSum('visits', [m])) }],
      labels: months.map(mN), fmt: v => F.num(v), height: 230, legend: false,
    }),
    foot: 'Winter carries the respiratory season, so January reads high and summer reads low every year.',
  });
}
revenueCycle.answer = ctx => {
  const { q } = ctx;
  const v = q.kpi('visits'), pv = q.kpi('perVisit'), cr = q.kpi('collectRate'), ar = q.kpi('arDays');
  const worst = q.unitRows().slice().sort((a, b) => (b.f.arDays || 0) - (a.f.arDays || 0))[0];
  return `<b>${F.num(v.value)}</b> ${F.noun(v.value, 'visit', 'visits')} at <b>${F.exact(pv.value, 2)}</b> each, with
    <b>${F.pct(cr.value, 1)}</b> collected and <b>${F.num(ar.value, 0)}</b> ${F.noun(ar.value, 'day', 'days')} in A/R.
    <b>${esc(worst ? worst.name : '')}</b> is slowest to collect at
    <b>${F.num(worst ? worst.f.arDays : 0, 0)}</b> ${F.noun(worst ? worst.f.arDays : 0, 'day', 'days')}.`;
};

/* --- retail: category and basket */
function category(ctx) {
  const { q } = ctx;
  const rows = q.unitRows();
  const months = q.months.slice(-18), web = q.ind.online;
  return (web ? panel({
    col: 6, title: 'What sells', note: 'Net sales this month, by product line.',
    body: C.hbars({ rows: rows.map(r => ({ name: r.short, value: r.f.sales, note: `${F.num(r.f.units)} sold` })).sort((a, b) => b.value - a.value), fmt: v => F.money(v) }),
  }) : panel({
    col: 6, title: 'Sales per square foot',
    note: 'A full year of sales, selling area only, so a flagship and a mall unit can be compared.',
    body: C.hbars({
      rows: rows.filter(r => r.f.sqft).map(r => ({
        name: r.short, value: r.f.sales * 12 / r.f.sqft, note: r.format,
      })).sort((a, b) => b.value - a.value),
      fmt: v => F.exact(v),
    }),
  })) + panel({
    col: 6, title: 'Traffic against conversion',
    note: web ? 'A product people look at and do not buy is a different problem from one nobody sees.' : 'A store with traffic and no conversion is a different problem from one with neither.',
    body: C.scatter({
      points: rows.filter(r => web || r.f.sqft).map(r => ({ name: r.name, x: r.f.traffic || 0, y: r.f.conv || 0 })),
      xFmt: v => F.num(v), yFmt: v => F.pct(v, web ? 1 : 0),
      xLabel: 'Visitors', yLabel: 'Conversion', height: 290,
    }),
  }) + panel({
    col: 12, title: web ? 'Sales, month by month' : 'Sales and margin together',
    body: C.line({
      series: [
        { name: 'Net sales', values: months.map(m => q.factSum('sales', [m])) },
      ],
      labels: months.map(mN), fmt: v => F.money(v), height: 230, legend: false,
    }),
    foot: 'The seasonal peak is November and December, which is why a month-on-month read is misleading here and a year-on-year read is not.',
  });
}
category.answer = ctx => {
  const { q } = ctx;
  const sp = q.kpi('salesPerSqft'), bk = q.kpi('basket');
  if (q.ind.online) {
    const top = q.unitRows().slice().sort((a, b) => b.f.sales - a.f.sales)[0];
    return `The average order is <b>${F.exact(bk.value, 2)}</b>. <b>${esc(top ? top.name : '')}</b> sells the most at
      <b>${F.money(top ? top.f.sales : 0)}</b> this month.`;
  }
  const rows = q.unitRows().filter(r => r.f.sqft);
  const best = rows.slice().sort((a, b) => (b.f.sales / b.f.sqft) - (a.f.sales / a.f.sqft))[0];
  return `The estate trades at <b>${F.exact(sp.value)}</b> per square foot, and the average sale is
    <b>${F.exact(bk.value, 2)}</b>. <b>${esc(best ? best.name : '')}</b> is the densest at
    <b>${F.exact(best ? best.f.sales * 12 / best.f.sqft : 0)}</b>.`;
};

/* --- restaurants: prime cost and service

   Prime cost is the number a restaurant operator runs on: food and labor
   together, as a share of sales. 60% is the line most groups hold themselves
   to, and the page draws it rather than leaving a reader to remember it. */
const PRIME_TARGET = 60;

function primeCost(ctx) {
  const { q } = ctx;
  const rows = q.unitRows();
  const months = q.months.slice(-18);
  const groupPrime = m => {
    const s = q.factSum('sales', [m]);
    return s ? (q.factSum('foodUsd', [m]) + q.factSum('laborUsd', [m])) / s * 100 : null;
  };
  /* the ranked list runs a row per location, so it takes the full width and
     the two charts share the row under it rather than one stranded beside it */
  return panel({
    col: 12, title: 'Prime cost by location',
    note: `Food plus labor as a share of sales. The mark is the ${PRIME_TARGET}% most groups hold themselves to.`,
    body: C.hbars({
      rows: rows.map(r => ({
        name: r.short, value: r.f.prime || 0, mark: PRIME_TARGET,
        note: `food ${F.pct(r.f.food, 0)} · labor ${F.pct(r.f.labor, 0)}`,
        color: (r.f.prime || 0) > 65 ? 'var(--bad)' : ((r.f.prime || 0) > 62 ? 'var(--warn)' : 'var(--good)'),
      })).sort((a, b) => b.value - a.value),
      fmt: v => F.pct(v, 1), max: 100,
    }),
    foot: `Each point over ${PRIME_TARGET}% on this month’s sales is worth
      <b>${F.money(q.factAt('sales') / 100)}</b> to the group.`,
  }) + panel({
    col: 5, title: 'Average check against table turns',
    note: 'Dining rooms only. A room that turns slowly has to sell a bigger check to earn the same seat.',
    body: C.scatter({
      points: rows.filter(r => r.f.seats).map(r => ({ name: r.name, x: r.f.turns || 0, y: r.f.check || 0 })),
      xFmt: v => F.num(v, 1), yFmt: v => F.exact(v, 2),
      xLabel: 'Turns a day', yLabel: 'Average check', height: 300,
    }),
  }) + panel({
    col: 7, title: 'Prime cost, month by month',
    body: C.line({
      series: [{ name: 'Prime cost', values: months.map(groupPrime) }],
      labels: months.map(mN), fmt: v => F.pct(v, 1), height: 230, legend: false,
      rule: PRIME_TARGET, ruleLabel: `target ${PRIME_TARGET}%`,
    }),
    foot: 'Food cost moves with the menu and the market, labor with the schedule, so a month above the line is read back to one or the other on the location page.',
  });
}
primeCost.answer = ctx => {
  const { q } = ctx;
  const pc = q.kpi('primeCost'), fc = q.kpi('foodCost'), lc = q.kpi('laborCost'), ck = q.kpi('avgCheck');
  const worst = q.unitRows().slice().sort((a, b) => (b.f.prime || 0) - (a.f.prime || 0))[0];
  return `The group ran at <b>${F.pct(pc.value)}</b> prime cost against a target of ${PRIME_TARGET}%, food <b>${F.pct(fc.value)}</b>
    and labor <b>${F.pct(lc.value)}</b>, on a <b>${F.exact(ck.value, 2)}</b> average check.
    <b>${esc(worst ? worst.name : '')}</b> is the heaviest at
    <b>${F.pct(worst ? worst.f.prime : 0)}</b> this month.`;
};

/* --- industrial: throughput */
function throughput(ctx) {
  const { q } = ctx;
  const rows = q.unitRows();
  const months = q.months.slice(-18);
  const lost = rows.reduce((a, r) => a + ((r.f.hoursAvl || 0) - (r.f.hoursRun || 0)), 0);
  return panel({
    col: 7, title: 'OEE by line',
    note: 'Availability times quality. The mark is the plant target of 80%.',
    body: C.hbars({
      rows: rows.map(r => ({
        name: r.short, value: r.f.oee || 0, mark: 80, note: r.plant,
        color: (r.f.oee || 0) < 62 ? 'var(--bad)' : ((r.f.oee || 0) < 75 ? 'var(--warn)' : 'var(--good)'),
      })).sort((a, b) => a.value - b.value),
      fmt: v => F.pct(v, 1), max: 100,
    }),
    foot: `<b>${F.num(lost, 0)}</b> machine hours were available and not run this month.`,
  }) + panel({
    col: 5, title: 'Scrap against cost per unit',
    note: 'Scrap and unit cost move together, which is the argument for fixing quality before buying capacity.',
    body: C.scatter({
      points: rows.map(r => ({
        name: r.name, x: r.f.produced ? r.f.scrap / r.f.produced * 100 : 0, y: r.f.cpu || 0,
      })),
      xFmt: v => F.pct(v, 1), yFmt: v => F.exact(v, 2),
      xLabel: 'Scrap rate', yLabel: 'Cost per unit', height: 300,
    }),
  }) + panel({
    col: 12, title: 'Units produced and scrapped',
    body: C.stack({
      rows: months.map(m => ({ good: q.factSum('produced', [m]) - q.factSum('scrap', [m]), scrap: q.factSum('scrap', [m]) })),
      keys: ['good', 'scrap'], names: { good: 'Good units', scrap: 'Scrap' },
      labels: months.map(mN), fmt: v => F.num(v), height: 240,
    }),
  });
}
throughput.answer = ctx => {
  const { q } = ctx;
  const o = q.kpi('oee'), sc = q.kpi('scrapRate');
  const worst = q.unitRows().slice().sort((a, b) => (a.f.oee || 0) - (b.f.oee || 0))[0];
  return `The lines ran at <b>${F.pct(o.value)}</b> effectiveness with
    <b>${F.pct(sc.value)}</b> scrap. <b>${esc(worst ? worst.name : '')}</b> is the constraint at
    <b>${F.pct(worst ? worst.f.oee : 0)}</b>, which is
    <b>${F.num(worst ? (worst.f.hoursAvl - worst.f.hoursRun) : 0, 0)}</b> ${F.noun(worst ? (worst.f.hoursAvl - worst.f.hoursRun) : 0, 'hour', 'hours')} lost in the month.`;
};

/* --- logistics: lanes and service */
function lanes(ctx) {
  const { q } = ctx;
  const rows = q.unitRows();
  const byLane = {};
  for (const r of rows) {
    const l = r.lane || 'Unassigned';
    byLane[l] ||= { miles: 0, rev: 0, loads: 0, cost: 0 };
    byLane[l].miles += r.f.miles || 0;
    byLane[l].rev += r.f.linehaul || 0;
    byLane[l].loads += r.f.loads || 0;
    byLane[l].cost += (r.f.fuel || 0) + (r.f.maint || 0);
  }
  const laneRows = Object.entries(byLane).map(([name, v]) => ({
    name, value: v.miles ? v.rev / v.miles : 0,
    note: `${F.plural(v.loads, 'load', 'loads')}`,
    color: (v.miles ? v.rev / v.miles : 0) < 2.1 ? 'var(--warn)' : 'var(--accent)',
  })).sort((a, b) => b.value - a.value);

  return panel({
    col: 6, title: 'Revenue per mile by lane',
    note: `A lane under ${F.exact(2.1, 2)} is not paying for itself once overhead is counted.`,
    body: C.hbars({ rows: laneRows, fmt: v => F.exact(v, 2) }),
  }) + panel({
    col: 6, title: 'Deadhead against revenue per mile',
    note: 'Empty miles are the cheapest margin available: they cost fuel and earn nothing.',
    body: C.scatter({
      points: rows.map(r => ({
        name: r.name, x: r.f.deadhead || 0, y: r.f.miles ? r.f.linehaul / r.f.miles : 0,
      })),
      xFmt: v => F.pct(v, 0), yFmt: v => F.exact(v, 2),
      xLabel: 'Deadhead', yLabel: 'Revenue per mile', height: 290,
    }),
  }) + panel({
    col: 12, title: 'Trucks ranked by what they keep',
    note: 'Revenue per mile less fuel and maintenance per mile. Before overhead.',
    body: C.hbars({
      rows: rows.map(r => ({
        name: r.short,
        value: r.f.miles ? (r.f.linehaul - r.f.fuel - r.f.maint) / r.f.miles : 0,
        note: `${F.num(r.f.miles)} mi`,
      })).sort((a, b) => a.value - b.value),
      fmt: v => F.exact(v, 2),
    }),
  });
}
lanes.answer = ctx => {
  const { q } = ctx;
  const rpm = q.kpi('revPerMile'), dh = q.kpi('deadhead'), ot = q.kpi('onTime');
  return `Every mile earned <b>${F.exact(rpm.value, 2)}</b>, with
    <b>${F.pct(dh.value)}</b> of miles run empty and
    <b>${F.pct(ot.value)}</b> of loads delivered on time.
    Taking deadhead down a single point is worth
    <b>${F.money(q.factSum('miles', q.window()) * 0.01 * rpm.value)}</b> over this window.`;
};

/* --- tech: retention */

/* The twelve cohorts before the month in view, for the products in scope: what share of the
   ARR each month's new customers signed is still paying, one to twelve months on. The page
   was named for cohorts and drew none (2026-12-07). */
function cohortRows(q) {
  const mine = new Set(q.units.map(u => u.id));
  const at = q.months.indexOf(q.view.month);
  return q.months.slice(Math.max(0, at - 12), at).map(m => {
    const kept = [];
    for (const c of (q.data.cohorts || [])) {
      if (c.m !== m || !mine.has(c.u)) continue;
      c.kept.forEach((v, a) => { kept[a] = (kept[a] || 0) + v; });
    }
    const age = at - q.months.indexOf(m);
    return { name: `${mN(m)} \u00b7 ${F.money(kept[0] || 0)}`, start: kept[0] || 0,
      values: Array.from({ length: 12 }, (_, i) => (i < age && kept[0] ? kept[i + 1] / kept[0] * 100 : NaN)) };
  }).filter(r => r.start > 0);
}

function retention(ctx) {
  const { q } = ctx;
  const months = q.months.slice(-24);
  const rows = q.unitRows();
  const cohorts = cohortRows(q);
  return panel({
    col: 7, title: 'ARR movement',
    note: 'New against churned, month by month. The net is what the business actually gained.',
    body: C.stack({
      rows: months.map(m => ({ newArr: q.factSum('newArr', [m]), churn: q.factSum('churn', [m]) })),
      keys: ['newArr', 'churn'], names: { newArr: 'New ARR', churn: 'Churned ARR' },
      labels: months.map(mN), fmt: v => F.money(v), height: 250,
    }),
  }) + panel({
    col: 5, title: 'By product',
    note: 'ARR and the churn running against it.',
    body: C.hbars({
      rows: rows.map(r => ({
        name: r.short, value: r.f.arr || 0,
        note: F.pct(r.f.arr ? r.f.churn / r.f.arr * 100 : 0, 2) + ' churn',
      })).sort((a, b) => b.value - a.value),
      fmt: v => F.money(v),
    }),
  }) + (cohorts.length ? panel({
    col: 12, title: 'Cohorts',
    note: `One row is the customers who signed in a month, with the ARR they signed. Read along it:
      each square is the share of that ARR still paying, one to twelve months on. A blank square
      is a month that has not happened yet.`,
    body: C.heatmap({
      rows: cohorts, cols: Array.from({ length: 12 }, (_, i) => `+${i + 1}`),
      fmt: v => F.pct(v, 0), label: 'share of signed ARR still paying', show: true,
    }),
    foot: `A cohort starts at the new-customer part of the month's new ARR. The other 35% is taken
      as expansion from existing customers, a stated sample assumption.`,
  }) : '') + panel({
    col: 12, title: 'ARR and seats',
    body: C.line({
      series: [
        { name: 'ARR', values: months.map(m => q.factSum('arr', [m])) },
      ],
      labels: months.map(mN), fmt: v => F.money(v), height: 230, legend: false,
    }),
    foot: `Seats stand at ${F.num(q.factAt('seats'))}, which is
      ${F.exact(q.factAt('seats') ? q.factAt('arr') / q.factAt('seats') : 0)} of ARR each.`,
  });
}
retention.answer = ctx => {
  const { q } = ctx;
  const nrr = q.kpi('nrr'), arr = q.kpi('arr'), cac = q.kpi('cacPayback');
  const year = cohortRows(q).find(r => Number.isFinite(r.values[11]));
  return `ARR of <b>${F.money(arr.value)}</b> at <b>${F.pct(nrr.value, 0)}</b> net retention.
    A customer pays back its acquisition cost in <b>${F.plural(cac.value, 'month', 'months', 1)}</b>.
    ${year ? `Customers who signed a year ago still pay <b>${F.pct(year.values[11], 0)}</b> of what they signed.` : ''}`;
};

/* ------------------------------------------------------------------ detail */

export function detail(ctx) {
  const { q, s, arg } = ctx;
  const ind = s.industry;
  const u = q.units.find(x => x.id === arg) || q.allUnits.find(x => x.id === arg);
  if (!u) {
    return pageHead({ eyebrow: 'Operations', title: 'Not in scope' }) +
      `<section class="panel"><div class="empty">That ${esc(ind.unit.one)} is not in this
      view level\u2019s scope. A unit-scoped role sees only its own.</div></section>`;
  }
  const month = q.view.month;
  const prevMonth = q.months[Math.max(0, q.months.indexOf(month) - 1)];
  const f = (q.uf[month] || {})[u.id] || {};
  const prev = (q.uf[prevMonth] || {})[u.id] || {};
  const months = q.months.slice(-18);
  const measures = ind.measures;
  const verdictText = unitVerdict(q, u, f, ind);
  /* A development project is ranked by its investment: it earns the organization no revenue. */
  const RK = ind.id === 'econdev' ? 'capex' : 'rev', RKN = ind.id === 'econdev' ? 'investment' : 'revenue this month';
  const entity = (q.entities.find(e => e.id === u.entity) || {}).name || u.entity;

  const fmtOf = m => v => m.unit === 'usd' ? F.money(v)
    : m.unit === 'pct' ? F.pct(v, 1) : F.num(v);

  /* A way back, on the page itself as well as in the tab strip. A drill-down
     that can only be left by the browser's own back button reads as a place
     outside the product, which is exactly how Matt described it. */
  const backTo = ctx.detailFrom || 'ops-home';
  const backName = (s.pages().find(p => p.id === backTo) || {}).name || 'Operations';

  return `<nav class="cm-ops-back">
      <button class="cm-ops-backbtn" data-act="go" data-arg="${esc(backTo)}">
        ${icon('arrow', 14)}Back to ${esc(backName)}</button>
    </nav>` + M.head({ eyebrow: `${ind.unit.one} · ${entity}`, title: u.name,
      line: verdictText.title, stamp: `${esc((ind.unitList ? [u.owner] : [u.status, u.owner]).filter(Boolean).join(' · '))}${ind.unitList && !u.owner ? '' : '<br>'}${STAMP}` }) +
    M.figures(measures.slice(0, 4).map(m => ({ label: m.name, value: fmtOf(m)(f[m.id]) }))) +
    `<div class="cm-ops-grid">` +

    /* A named company's project carries what its announcement said and nothing drawn on top:
       no "invested to date", no month by month, since those would be invented against a real
       name (OneSpartanburg, 2026-12-07). */
    (!ledgerless(ind) ? '' : jobSystem(q, u)) +
    (ledgerless(ind) ? '' : u.published ? panel({
      col: 12, title: 'What was announced',
      note: verdictText.body || '',
      body: M.facts(measures.filter(m => Number.isFinite(f[m.id]) && f[m.id]).map(m => ({ k: m.name, v: fmtOf(m)(f[m.id]) }))),
    }) : panel({
      col: 12, title: 'How it arrives',
      note: verdictText.body || 'The arithmetic behind the headline, in the order it happens.',
      body: C.waterfall({ items: chain(u, f, ind), fmt: v => F.money(v), height: 260 }),
      foot: chainNote(u, f, ind),
      aside: `<span class="cm-eyebrow">Since ${esc(F.monthName(prevMonth, true))}</span>` + M.facts(measures.map(m => {
        const now = f[m.id], was = prev[m.id];
        const pc = Number.isFinite(now) && Number.isFinite(was) && was !== 0 ? (now - was) / Math.abs(was) * 100 : NaN;
        return { k: m.name, sub: `was ${fmtOf(m)(was)}`, v: F.deltaTag(pc) };
      })),
    })) +

    (u.published || ledgerless(ind) ? '' : panel({
      col: 12, title: 'Eighteen months',
      note: 'Every measure this ' + esc(ind.unit.one) + ' carries, on its own scale.',
      body: C.multiples({
        rows: measures.map(m => ({
          name: m.name,
          fmt: fmtOf(m),                 /* each measure keeps its own units */
          values: months.map(mm => q.fact(u.id, m.id, mm) ?? null),
        })),
        fmt: v => F.num(v, 0), labels: months.map(mN), shared: false,
      }),
    })) +

    (ledgerless(ind) ? '' : panel({
      col: 12, title: `Against the other ${esc(ind.unit.many)}`,
      note: (() => {
        const all = q.unitRows().map(r => r.f[RK] || 0).sort((a, b) => b - a);
        const rank = all.indexOf(f[RK] || 0) + 1;
        return (f[RK] || 0) > 0 && rank > 0 ? `Ranked <b>${rank} of ${all.length}</b> by ${RKN}.` : `Not carrying ${RK === 'rev' ? 'revenue this month' : 'an investment figure'}.`;
      })(),
      body: '',
      fold: C.hbars({
        rows: q.unitRows().map(r => ({ name: r.short || r.name, value: r.f[RK] || 0,
          color: r.id === u.id ? 'var(--accent)' : 'var(--rule)', note: r.id === u.id ? 'this one' : '' }))
          .sort((a, b) => b.value - a.value),
        fmt: v => F.money(v) }),
      foldLabel: `See every ${ind.unit.one} beside it`,
    })) + (!ledgerless(ind) ? jobSystem(q, u) : '') + `</div>`;
}

/* A construction client whose ledger is not connected yet: the job system (Procore) sends the job's
   contract and schedule, and nothing that says what has been earned or spent. */
function ledgerless(ind) { return ind.id === 'construction' && !ind.measures.some(m => m.id === 'earned'); }

const TODAY = () => new Date().toISOString().slice(0, 10);
const isOpenRfi = r => /^(open|draft)/i.test(r.status);
const dayOf = d => d ? F.monthName(d.slice(0, 7), true).replace(/^(\w+)/, '$1 ' + Number(d.slice(8, 10)) + ',') : '';

function jobVerdict(q, u, f) {
  const j = q.system(u.id) || {};
  const open = (j.rfis || []).filter(isOpenRfi), late = open.filter(r => r.due && r.due < TODAY());
  const slip = (j.tasks || []).filter(t => !t.done && !t.milestone && t.slip > 0).sort((a, b) => b.slip - a.slip)[0];
  const title = slip
    ? `${esc(u.name)}'s furthest slip is <b>${esc(slip.name)}</b>, <b>${slip.slip}</b> ${F.noun(slip.slip, 'day', 'days')} behind its baseline.`
    : (j.tasks || []).length ? `${esc(u.name)} is on or ahead of its baseline schedule.`
      : `${esc(u.name)}${f.contract ? ` carries a <b>${F.money(f.contract)}</b> contract` : ' has no schedule in Procore yet'}.`;
  const body = [open.length ? `<b>${open.length}</b> RFI${open.length > 1 ? 's are' : ' is'} open${late.length ? `, <b>${late.length}</b> past due` : ', none past due'}.` : 'No RFIs are open.',
    f.contract ? `The contract stands at <b>${F.money(f.contract)}</b>${j.approvedCOs ? `, including <b>${F.money(j.approvedCOs)}</b> of approved change orders` : ''}.` : ''].join(' ');
  return { title, body };
}

/* Everything the job system holds for one job, joined by code: schedule, open questions, changes,
   subcontracts, the team and the photos. Earned, billed and cost wait for the ledger. */
function jobSystem(q, u) {
  const j = q.system(u.id);
  if (!j) return '';
  const src = j.source === 'procore' ? 'Procore' : j.source;
  const today = TODAY();
  const T = (cols, rows, none, cap = 12) => rows.length
    ? U.table({ cols, rows: rows.slice(0, cap) }) + (rows.length > cap ? M.details(`${rows.length - cap} more`, U.table({ cols, rows: rows.slice(cap) })) : '')
    : `<p class="cm-quiet">${esc(none)}</p>`;
  const P = (o) => panel({ src, ...o });
  const out = [];

  const tasks = (j.tasks || []).filter(t => !t.milestone && t.start && t.finish);
  if (tasks.length) {
    const lo = tasks.reduce((m, t) => t.start < m ? t.start : m, '9999'), hi = tasks.reduce((m, t) => t.finish > m ? t.finish : m, '0000');
    const span = Math.max(1, (Date.parse(hi) - Date.parse(lo)) / 864e5);
    const x = d => Math.max(0, Math.min(100, (Date.parse(d) - Date.parse(lo)) / 864e5 / span * 100));
    const now = today >= lo && today <= hi ? `<span class="js-now" style="left:${x(today)}%"></span>` : '';
    out.push(P({ col: 12, title: 'Schedule', note: 'Each phase from start to finish, filled to its percent complete. The line is today.',
      body: `<div class="js-gantt">${tasks.slice(0, 18).map(t => `<div class="js-t">
        <span class="js-n">${esc(t.name)}<small>${esc(dayOf(t.finish))}${t.done ? ' · done' : t.slip > 0 ? ` · <b class="bad">${F.plural(t.slip, 'day', 'days')} late</b>` : ''}</small></span>
        <span class="js-bar"><i style="left:${x(t.start)}%;width:${Math.max(1, x(t.finish) - x(t.start))}%"><b style="width:${Math.min(100, t.pct)}%"></b></i>${now}</span>
        <span class="js-p">${F.pct(t.pct, 0)}</span></div>`).join('')}</div>` }));
  }

  const rfis = (j.rfis || []).filter(isOpenRfi).sort((a, b) => String(a.due || '9').localeCompare(String(b.due || '9')));
  out.push(P({ col: 6, title: 'Open RFIs', note: rfis.length ? `${rfis.filter(r => r.due && r.due < today).length} past due` : '',
    body: T([{ name: '#' }, { name: 'Question' }, { name: 'With' }, { name: 'Due', n: true }],
      rfis.map(r => ({ cells: [esc(r.number), esc(r.subject), esc((r.court || []).join(', ')),
        r.due ? (r.due < today ? U.statusTag(dayOf(r.due), 'bad') : esc(dayOf(r.due))) : ''] })), 'No open RFIs.') }));

  const changes = (j.changeEvents || []).filter(c => /^(open|pending)/i.test(c.status)).map(c => ({ ...c, kind: 'Change event' }))
    .concat((j.changeOrders || []).filter(c => /pending|draft|review/i.test(c.status)).map(c => ({ ...c, kind: 'Change order' })));
  out.push(P({ col: 6, title: 'Changes waiting', note: j.approvedCOs ? `${F.money(j.approvedCOs)} of change orders approved to date` : '',
    body: T([{ name: '#' }, { name: 'Change' }, { name: 'Kind' }, { name: 'Amount', n: true }],
      changes.map(c => ({ cells: [esc(c.number), esc(c.title), esc(c.kind), c.total ? F.money(c.total) : ''] })), 'No changes waiting.') }));

  const subs = (j.submittals || []).filter(s => !s.closed);
  out.push(P({ col: 6, title: 'Open submittals',
    body: T([{ name: '#' }, { name: 'Submittal' }, { name: 'Status' }],
      subs.map(s => ({ cells: [esc(s.number), esc(s.title), esc(s.status)] })), 'No open submittals.') }));

  const team = j.team || [];
  out.push(P({ col: 6, title: 'The team', note: 'By their role on this job in Procore.',
    body: team.length ? M.facts(team.slice(0, 12).map(t => ({ k: t.role, v: esc(t.name) + (t.company && !/true north/i.test(t.company) ? `<small>${esc(t.company)}</small>` : '') })))
      : '<p class="cm-quiet">No roles set on this job.</p>' }));

  const comm = (j.commitments || []).filter(c => !/void|terminated/i.test(c.status)).sort((a, b) => b.total - a.total);
  const committed = comm.reduce((t, c) => t + c.total, 0);
  if (comm.length) out.push(P({ col: 12, title: 'Subcontracts and purchase orders',
    note: `<b>${F.money(committed)}</b> committed to ${new Set(comm.map(c => c.vendor)).size} companies`,
    body: T([{ name: '#' }, { name: 'Scope' }, { name: 'With' }, { name: 'Status' }, { name: 'Amount', n: true }],
      comm.map(c => ({ cells: [esc(c.number), esc(c.title), esc(c.vendor), esc(c.status), F.money(c.total)] })), '', 10) }));

  if ((j.photos || []).length) out.push(P({ col: 12, title: 'Photos', note: 'The newest albums, each with its cover.',
    body: `<div class="js-albums">${j.photos.map(a => `<figure><img loading="lazy" alt="" referrerpolicy="no-referrer" src="${esc(a.src)}">
      <figcaption>${esc(a.album)}<small>${F.num(a.count)} photos · ${esc(dayOf(a.updated))}</small></figcaption></figure>`).join('')}</div>` }));
  return out.join('');
}

/* The chain from the top line to what is left, per industry. Every step is a
   figure the page already shows elsewhere, so a reader can check it. */
function chain(u, f, ind) {
  switch (ind.id) {
    case 'construction': {
      const pct = (f.pct || 0) / 100;
      const cost = f.cost || 0;
      return [
        { name: 'Contract', value: f.contract || 0, total: true },
        { name: 'Not yet earned', value: -((f.contract || 0) - (f.earned || 0)) },
        { name: 'Earned', value: f.earned || 0, total: true },
        { name: 'Cost to date', value: -cost },
        { name: 'Margin so far', value: (f.earned || 0) - cost, total: true },
      ];
    }
    case 'education': {
      const rev = (f.enrolled || 0) * (f.funding || 0);
      const cost = (f.enrolled || 0) * (f.costPer || 0);
      return [
        { name: 'Seats', value: (f.capacity || 0) * (f.funding || 0), total: true },
        { name: 'Empty seats', value: -(((f.capacity || 0) - (f.enrolled || 0)) * (f.funding || 0)) },
        { name: 'Funding', value: rev, total: true },
        { name: 'Cost to run', value: -cost },
        { name: 'Left over', value: rev - cost, total: true },
      ];
    }
    case 'econdev': {
      const total = f.capex || 0;
      const done = total * Math.min(1, (f.pct || 0) / 100);
      return [
        { name: 'Committed investment', value: total, total: true },
        { name: 'Still to be spent', value: -(total - done) },
        { name: 'Invested to date', value: done, total: true },
      ];
    }
    case 'healthcare': {
      const rev = f.rev || 0;
      const allowed = (f.collect || 0) ? rev / (f.collect / 100) : rev;
      const clinical = f.cor ?? rev * (1 - ind.model.gm);
      return [
        { name: 'Allowed by payers', value: allowed, total: true },
        { name: 'Not collected', value: -(allowed - rev) },
        { name: 'Collected', value: rev, total: true },
        { name: 'Clinical cost', value: -clinical },
        { name: 'Clinic margin', value: rev - clinical, total: true },
      ];
    }
    case 'retail': {
      const sales = f.sales || 0;
      const cogs = sales * (1 - (f.margin || 0) / 100);
      return [
        { name: 'Net sales', value: sales, total: true },
        { name: 'Cost of goods', value: -cogs },
        { name: 'Gross profit', value: sales - cogs, total: true },
      ];
    }
    case 'restaurants': {
      const sales = f.sales || 0;
      return [
        { name: 'Net sales', value: sales, total: true },
        { name: 'Food & beverage', value: -(f.foodUsd || 0) },
        { name: 'Labor', value: -(f.laborUsd || 0) },
        { name: 'After prime cost', value: sales - (f.foodUsd || 0) - (f.laborUsd || 0), total: true },
      ];
    }
    case 'industrial': {
      const made = (f.produced || 0) - (f.scrap || 0);
      const cpu = f.cpu || 0;
      return [
        { name: 'Produced', value: (f.produced || 0) * cpu, total: true },
        { name: 'Scrapped', value: -((f.scrap || 0) * cpu) },
        { name: 'Good output', value: made * cpu, total: true },
      ];
    }
    case 'logistics': {
      const rev = f.linehaul || 0;
      return [
        { name: 'Linehaul', value: rev, total: true },
        { name: 'Fuel', value: -(f.fuel || 0) },
        { name: 'Maintenance', value: -(f.maint || 0) },
        { name: 'Before overhead', value: rev - (f.fuel || 0) - (f.maint || 0), total: true },
      ];
    }
    default: {
      const arr = f.arr || 0;
      return [
        { name: 'ARR last month', value: arr - (f.newArr || 0) + (f.churn || 0), total: true },   // it rolls forward, gen.py roll_arr
        { name: 'New', value: f.newArr || 0 },
        { name: 'Churned', value: -(f.churn || 0) },
        { name: 'ARR now', value: arr, total: true },
      ];
    }
  }
}

function chainNote(u, f, ind) {
  switch (ind.id) {
    case 'construction':
      return `Cost is to date, not at completion, so the margin here is what the job has
        banked rather than what it will finish on.`;
    case 'education':
      return `An empty seat costs the same to keep as a full one, which is why the gap is
        drawn as money rather than as a count.`;
    case 'econdev':
      return `The company's money, not ours: investment to date follows the project's progress against its announced
        total, and jobs filled come from the state's quarterly wage filing.`;
    case 'healthcare':
      return `Clinical cost is providers, staff and supplies at the group’s rate. Rent and
        the billing office sit in overhead, above this line.`;
    case 'retail':
      return ind.online ? `Before marketing, packing and shipping, which sit in overhead rather than on the product.` : `Before store payroll and occupancy, which sit in overhead rather than on the store.`;
    case 'restaurants':
      return `Prime cost only. Rent, utilities and the support office sit in overhead, above this line.`;
    case 'industrial':
      return `Scrap is priced at the same unit cost as good output, because it consumed it.`;
    case 'logistics':
      return `Fuel and maintenance only. Driver pay, insurance and overhead sit above this.`;
    default:
      return `Expansion is counted inside new ARR, a stated sample assumption rather than a
        reading from a billing system.`;
  }
}

function unitVerdict(q, u, f, ind) {
  const name = esc(u.name);
  switch (ind.id) {
    case 'construction': {
      if (!ind.measures.some(m => m.id === 'earned')) return jobVerdict(q, u, f);
      const p = (f.pct || 0) / 100;
      const proj = p > 0.05 ? (f.cost || 0) / p : (f.estCost || 0);
      const v = proj - (f.estCost || 0);
      const ou = (f.billed || 0) - (f.earned || 0);
      return {
        title: `${name} is <b>${F.pct(f.pct, 0)}</b> complete and ${p >= 0.995 ? 'finished' : 'projected to finish'}
          <b>${F.money(Math.abs(v))}</b> ${v > 0 ? 'over' : 'under'} its estimate.`,
        body: `Of a <b>${F.money(f.contract)}</b> contract, <b>${F.money(f.earned)}</b> has been earned and
          <b>${F.money(f.billed)}</b> invoiced, so billing is
          ${ou >= 0 ? `<b>${F.money(ou)}</b> ahead of the work` : `<b>${F.money(-ou)}</b> behind it`}.`,
      };
    }
    case 'education':
      return {
        title: `${name} has <b>${F.num(f.enrolled)}</b> of <b>${F.num(f.capacity)}</b> ${F.noun(f.capacity, 'seat', 'seats')} filled.`,
        body: `Funding runs <b>${F.exact(f.funding)}</b> a student against
          <b>${F.exact(f.costPer)}</b> of cost, with
          <b>${F.num(f.staff, 1)}</b> staff, or one for every
          <b>${F.num(f.staff ? f.enrolled / f.staff : 0, 1)}</b> ${F.noun(f.staff ? f.enrolled / f.staff : 0, 'student', 'students')}.`,
      };
    case 'econdev':
      return {
        title: `${name} is a <b>${F.money(f.capex)}</b> ${esc((u.kind || u.type || '').toLowerCase())} project with
          <b>${F.num(f.jobs)}</b> ${F.noun(f.jobs, 'job', 'jobs')} committed.`,
        /* A named company's wages and hires are not drawn (they are its own to report). */
        body: `<b>${esc(u.status || '')}</b>${f.sqft ? `, <b>${F.num(f.sqft)}</b> square feet` : ''}${f.wage ? `, at an average wage of
          <b>${F.exact(f.wage)}</b>` : ''}${f.retained ? `, keeping <b>${F.num(f.retained)}</b> ${F.noun(f.retained, 'job', 'jobs')} already here` : ''}.
          ${f.hired == null ? '' : f.hired ? `<b>${F.num(f.hired)}</b> of the new jobs are filled.` : 'Hiring has not started.'}${u.note ? ` ${esc(u.note)}` : ''}`,
      };
    case 'healthcare':
      return {
        title: `${name} saw <b>${F.num(f.visits)}</b> ${F.noun(f.visits, 'patient', 'patients')} and collected
          <b>${F.pct(f.collect, 1)}</b> of what insurers and patients owed.`,
        body: `<b>${F.exact(f.perVisit, 2)}</b> a visit across <b>${F.num(f.providers, 1)}</b>
          providers, with <b>${F.pct(f.noShow, 1)}</b> of bookings not showing and
          <b>${F.num(f.arDays, 0)}</b> ${F.noun(f.arDays, 'day', 'days')} in A/R.`,
      };
    case 'retail':
      return {
        title: `${name} sold <b>${F.money(f.sales)}</b> at <b>${F.pct(f.margin)}</b> margin.`,
        body: f.sqft
          ? `That is <b>${F.exact(f.sales * 12 / f.sqft)}</b> per square foot over a full year, from
             <b>${F.num(f.traffic)}</b> visitors converting at <b>${F.pct(f.conv, 1)}</b>.`
          : `<b>${F.num(f.units)}</b> sold, from <b>${F.num(f.traffic)}</b> visitors converting at <b>${F.pct(f.conv, 1)}</b>.`,
      };
    case 'restaurants':
      return {
        title: `${name} sold <b>${F.money(f.sales)}</b> at <b>${F.pct(f.prime)}</b> prime cost, against a target of ${PRIME_TARGET}%.`,
        body: `<b>${F.num(f.covers)}</b> covers at an average check of <b>${F.exact(f.check, 2)}</b>,
          ${f.seats ? `turning each seat <b>${F.num(f.turns, 1)}</b> times a day, ` : ''}with
          <b>${F.exact(f.splh, 2)}</b> of sales for every labor hour.`,
      };
    case 'industrial':
      return {
        title: `${name} ran at <b>${F.pct(f.oee)}</b> and made each unit for <b>${F.exact(f.cpu, 2)}</b>.`,
        body: `<b>${F.num(f.produced)}</b> ${F.noun(f.produced, 'unit', 'units')} produced, <b>${F.num(f.scrap)}</b> scrapped
          (<b>${F.pct(f.produced ? f.scrap / f.produced * 100 : 0, 1)}</b>), over
          <b>${F.num(f.hoursRun, 0)}</b> of <b>${F.num(f.hoursAvl, 0)}</b> available hours.`,
      };
    case 'logistics': {
      const rpm = f.miles ? f.linehaul / f.miles : 0;
      const cpm = f.miles ? (f.fuel + f.maint) / f.miles : 0;
      return {
        title: `${name} earned <b>${F.exact(rpm, 2)}</b> a mile and spent
          <b>${F.exact(cpm, 2)}</b> on fuel and maintenance.`,
        body: `<b>${F.num(f.loads)}</b> ${F.noun(f.loads, 'load', 'loads')} over <b>${F.num(f.miles)}</b> miles,
          <b>${F.pct(f.deadhead, 1)}</b> of them empty, <b>${F.pct(f.onTime, 1)}</b> delivered on time.`,
      };
    }
    default:
      return {
        title: `${name} carries <b>${F.money(f.arr)}</b> of ARR.`,
        body: `<b>${F.money(f.newArr)}</b> was added and <b>${F.money(f.churn)}</b> churned this month,
          across <b>${F.num(f.seats)}</b> paid seats at a <b>${F.exact(f.cac)}</b> cost to acquire.`,
      };
  }
}



/* ------------------------------------------------------------ the grid page

   Twelve months by unit, as a heatmap and as small multiples. This is the
   view that answers "which one, and since when", which a line chart with
   twenty series cannot. */

const GRID = {
  construction: { key: 'pct', name: 'Percent complete', fmt: v => F.pct(v, 0), good: 'high', isPct: true,
    says: 'how far through each contract is' },
  education: { key: 'enrolled', name: 'Students enrolled', fmt: v => F.num(v), good: 'high',
    says: 'how full each campus has been' },
  retail: { key: 'sales', name: 'Net sales', fmt: v => F.money(v), good: 'high',
    says: 'how each store has traded' },
  restaurants: { key: 'covers', name: 'Covers', fmt: v => F.num(v), good: 'high',
    says: 'how busy each location has been' },
  industrial: { key: 'oee', name: 'OEE', fmt: v => F.pct(v, 0), good: 'high', isPct: true,
    says: 'how effectively each line has run' },
  logistics: { key: 'onTime', name: 'On time', fmt: v => F.pct(v, 0), good: 'high', isPct: true,
    says: 'how each truck has served' },
  tech: { key: 'arr', name: 'ARR', fmt: v => F.money(v), good: 'high',
    says: 'how each product has grown' },
  healthcare: { key: 'visits', name: 'Patient visits', fmt: v => F.num(v), good: 'high',
    says: 'how busy each clinic has been' },
  econdev: { key: 'hired', name: 'Jobs filled', fmt: v => F.num(v), good: 'high',
    says: 'how each project has hired' },
};

/* OEE and ARR are not words: lower case made them "oee" and "arr" mid sentence. */
function low(name) { return /^[A-Z]{2,}\b/.test(name) ? name : name.toLowerCase(); }

export function grid(ctx) {
  const { q, s } = ctx;
  const ind = s.industry;
  const g0 = GRID[ind.id] || GRID.construction;
  const g = { ...g0, says: g0.says.replace('campus', unitWords(ind).one) };
  const months = q.months.slice(-12);
  const units = q.units;
  const name = (ind.pages && ind.pages['ops-grid'] && ind.pages['ops-grid'].name) || 'Performance grid';

  const rows = units.map(u => ({
    name: u.short || u.name,
    click: `unit:${u.id}`,
    values: months.map(m => q.fact(u.id, g.key, m)),
  })).filter(r => r.values.some(Number.isFinite));

  if (!rows.length) {
    return pageHead({ eyebrow: 'Operations', title: name, motif: motif(ind.id, s.data.brand.palette) }) +
      `<section class="panel"><div class="empty">No ${esc(ind.unit.many)} in scope carry
       ${esc(low(g.name))} over these months.</div></section>`;
  }

  /* who moved, and by how much, over the window */
  const movers = rows.map(r => {
    const vals = r.values.filter(Number.isFinite);
    const from = vals[0], to = vals[vals.length - 1];
    return { name: r.name, from, to, change: to - from,
      /* ⛔ A percent change OF A PERCENTAGE is meaningless. A contract that
         went from 1% complete to 53% complete did not improve 5,194%, it
         advanced 52 points, and that 5,194% is most of why this page could not
         be understood. A measure that is itself a percentage moves in POINTS.
         Found by the gate's four-figure-percentage check, which was written
         for a different bug on another page and caught this one on its first
         run. */
      pct: g.isPct ? null : (from ? (to - from) / Math.abs(from) * 100 : NaN) };
  }).sort((a, b) => a.change - b.change);

  /* Better is up for most measures and down for a few, and nothing here is flat by assertion. */
  const gain = m => (g.good === 'high' ? 1 : -1) * m.change;
  const ranked = movers.slice().sort((a, b) => gain(a) - gain(b));
  const bottom = ranked[0], top = ranked[ranked.length - 1];
  const span = m => `${esc(g.fmt(m.from))} to <b>${esc(g.fmt(m.to))}</b>`;
  const lastCol = rows.map(r => r.values[r.values.length - 1]).filter(Number.isFinite);
  const spread = Math.max(...lastCol) - Math.min(...lastCol);

  return pageHead({
    eyebrow: 'Operations',
    title: name,
    motif: motif(ind.id, s.data.brand.palette),
    answer: `Twelve months of <b>${esc(low(g.name))}</b>, ${esc(g.says)}.
      ${gain(top) > 0
      ? `<b>${esc(top.name)}</b> improved most (${span(top)}).`
      : `Nothing improved: <b>${esc(top.name)}</b> held up best (${span(top)}).`}
      ${top === bottom ? '' : gain(bottom) < 0
      ? `<b>${esc(bottom.name)}</b> ${gain(top) > 0 ? 'moved the other way' : 'slipped furthest'} (${span(bottom)}).`
      : gain(bottom) === 0 ? `Nothing went backwards: <b>${esc(bottom.name)}</b> held at <b>${esc(g.fmt(bottom.to))}</b>.`
        : `Nothing went backwards: the smallest gain was <b>${esc(bottom.name)}</b> (${span(bottom)}).`}
      ${rows.length < 2 ? '' : `The spread across ${esc(ind.unit.many)} this month is <b>${g.isPct ? `${Math.round(spread)} points` : esc(g.fmt(spread))}</b>.`}`,
  }) + fresh() + `<div class="cm-ops-grid">` +
    /* Fifteen rows open at most, and the charts and the table name the eight
       that moved most (2026-11-17): with every unit listed three times the
       freight grid ran 6,000px, four times the median page. */
    (() => {
      const CAP = 15, cols = months.map(m => F.monthName(m).split(' ')[0]);
      const hm = rs => C.heatmap({ rows: rs, cols, fmt: g.fmt, label: low(g.name), good: g.good });
      return panel({
        col: 12, title: `${esc(g.name)} by ${esc(ind.unit.one)}, month by month`,
        note: 'One cell per reading, darker for higher. Click a row to open it.',
        body: hm(rows.slice(0, CAP)),
        fold: rows.length > CAP ? hm(rows.slice(CAP)) : '',
        foldLabel: `${rows.length - CAP} more ${esc(ind.unit.many)}`,
        foot: `${countUnits(rows.length, ind)} over ${F.plural(months.length, 'month', 'months')} to
          ${esc(F.monthName(months[months.length - 1], true))},
          ${F.num(rows.length * months.length)} readings.`,
      });
    })() +
    (() => {
      const TOP = 8;
      const big = movers.slice().sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
      const named = new Set(big.slice(0, TOP).map(m => m.name));
      const moveTable = list => U.table({
        cols: [{ name: ind.unit.key }, { name: 'Then', n: true }, { name: 'Now', n: true },
        { name: g.isPct ? 'Change (points)' : 'Change', n: true }],
        rows: list.map(m => ({
          cells: [esc(m.name), g.fmt(m.from), g.fmt(m.to),
          g.isPct
            ? `<span class="delta ${Math.abs(m.change) < 0.05 ? 'flat'
              : (m.change > 0) === (g.good === 'high') ? 'up' : 'down'}">${
              Math.abs(m.change) < 0.05 ? '—'
                : `${m.change > 0 ? '↑' : '↓'} ${Math.abs(m.change).toFixed(0)}pt`}</span>`
            : F.deltaTag(m.pct, { invert: g.good !== 'high' })],
        })),
      });
      const many = movers.length > TOP;
      return panel({
        col: 12, title: 'What moved',
        note: `From ${esc(F.monthName(months[0], true))} to ${esc(F.monthName(months[months.length - 1], true))}${many ? `, the ${TOP} largest moves` : ''}.`,
        body: moveTable(many ? big.slice(0, TOP) : movers.slice().reverse()),
        fold: many ? moveTable(movers.slice().reverse()) : '',
        foldLabel: `Every ${esc(ind.unit.one)}, ${movers.length} in all`,
      });
    })() + `</div>`;
}



/* =========================================================================
   Three more places in Operations. Each has a job: what needs attention,
   who is carrying it, and what the calendar does to it.
   ========================================================================= */

/* The rules each industry runs, said in words. A dashboard that flags things
   without saying what it flags on is asking to be trusted rather than read. */
const RULES = {
  construction: [
    'Projected cost at completion more than 5% over the estimate',
    'More than 4% of the contract earned and not yet invoiced',
  ],
  education: ['A campus under 70% of its seats, which is serious',
    'A campus under 85% of its seats'],
  retail: ['Margin more than 6 points under the company'],
  restaurants: ['Prime cost over 65% of sales', 'Food cost over 34% of sales'],
  industrial: ['OEE under 62%', 'Scrap over 4% of what was produced'],
  logistics: [
    'Fuel and maintenance over 42% of what the truck earns',
    'On time under 90%',
  ],
  tech: ['Monthly churn over 1.4% of the product’s ARR'],
  healthcare: ['Days in A/R over 50, or under 92% collected', 'No-shows over 9% of bookings'],
  econdev: ['A project at or past its hiring date with under 70% of its committed jobs filled',
    'A prospect with one touch or fewer in the month'],
};

/* What needs you.

   Matt, 2026-11-02: *"what eneds you is fine i guess but still lacking somewhat
   of what a real webpage would be like. something that actually helps you with
   task management"*. A page that lists findings grouped by rule is a report. A
   page that helps you work has to answer, in order: what is the ONE thing to do
   now, who owns each of the rest, what is it worth, and what have I already
   dealt with.

   ⛔ The state lives in the viewer's own browser and the page SAYS SO. A static
   demo has nowhere else to put it, and quietly keeping a per-browser list while
   implying a shared one is the trap Core BI's db rule exists to prevent. A real
   deployment writes it where every viewer reads the same list. */
export function watch(ctx) {
  const { q, s } = ctx;
  const ind = s.industry;
  const rows = q.unitRows();
  const found = flags(q, rows, ind);
  const warn = found.filter(f => f.kind === 'warn');

  /* Worst first, and worst means money where a rule carries money, severity
     where it does not. */
  const marks = ctx.tasks || {};
  /* read from the browser's storage, and used as a class name: one of two words or nothing */
  const stateOf = f => { const v = marks[`${f.id}:${f.tag}`]; return v === 'done' || v === 'snooze' ? v : ''; };
  const RANK = { '': 0, snooze: 1, done: 2 };
  const queue = found.slice().sort((a, b) =>
    RANK[stateOf(a)] - RANK[stateOf(b)]
    || (b.kind === 'bad' ? 1 : 0) - (a.kind === 'bad' ? 1 : 0)
    || (b.value || 0) - (a.value || 0));
  const open = queue.filter(f => !stateOf(f));
  const first = open[0];

  const byOwner = {};
  for (const f of open) {
    const o = (byOwner[f.owner || 'Unassigned'] ||= { name: f.owner || 'Unassigned', n: 0, value: 0, bad: 0 });
    o.n += 1; o.value += Math.max(0, f.value || 0); o.bad += f.kind === 'bad' ? 1 : 0;
  }
  const owners = Object.values(byOwner).sort((a, b) => b.value - a.value);

  const taskRow = (f, n) => `
    <div class="tk${f.kind === 'bad' ? ' tk-bad' : ''}${stateOf(f) ? ` tk-${stateOf(f)}` : ''}">
      <span class="tk-n">${n}</span>
      <span class="tk-main">
        <b>${esc(f.name)}</b>
        <span class="tk-why">${f.why}</span>
        <span class="tk-meta">${U.statusTag(f.tag, f.kind)}
          <i>${esc(f.owner || 'Unassigned')}</i>
          ${f.value > 0 ? `<i class="tk-val">${F.money(f.value)} at stake</i>` : ''}</span>
      </span>
      <span class="tk-do">
        <button class="btn sm ghost" data-act="task" data-arg="done:${esc(f.id)}:${esc(f.tag)}">Done</button>
        <button class="btn sm ghost" data-act="task" data-arg="snooze:${esc(f.id)}:${esc(f.tag)}">Snooze</button>
        <button class="btn sm" data-click="unit:${esc(f.id)}">Open</button>
      </span>
    </div>`;

  const openValue = open.reduce((a, f) => a + Math.max(0, f.value || 0), 0);
  return pageHead({ eyebrow: 'Operations', title: pageName(ind, 'ops-watch', 'What needs you'),
    answer: first
      ? `Start with <b>${esc(first.name)}</b>: ${endSentence(first.why)}`
      : found.length ? 'Every line is marked done or snoozed.'
        : `Every ${esc(ind.unit.one)} is inside its band this month.` }) +
    M.figures([
      { label: 'Open', value: String(open.length), sub: `${open.length === 1 ? 'line' : 'lines'} not done or snoozed` },
      { label: 'Serious', value: String(open.filter(f => f.kind === 'bad').length), sub: 'marked red' },
      { label: 'At stake', value: open.length ? F.money(openValue) : 'None', sub: open.length ? 'on the open lines' : 'nothing is open' },
      { label: 'Clear', value: String(rows.length - found.length), sub: `${esc(ind.unit.many)} in band` },
    ]) + `<div class="cm-ops-grid">` +
    panel({
      col: 8, title: 'Your list',
      note: found.length ? 'Worst first, by what it costs. Done and snoozed lines drop to the bottom.' : '',
      body: found.length
        ? `<div class="tasks">${queue.map((f, i) => taskRow(f, i + 1)).join('')}</div>`
        : `<div class="empty">Nothing is outside its band. The month is clean.</div>`,
      foot: found.length
        ? 'Done and Snooze are remembered in this browser. A deployment keeps one list for everyone.'
        : '',
    }) +
    panel({
      col: 4, title: 'Who it lands on',
      note: 'Each person and what their open lines are worth.',
      body: owners.length
        ? `<div class="rows">${owners.map(o => `
          <div class="row-item">
            <span class="grow"><b>${esc(o.name)}</b>
              <div class="sub">${o.n} open${o.bad ? ` · ${o.bad} serious` : ''}</div></span>
            <span class="tk-val">${o.value > 0 ? F.money(o.value) : '—'}</span>
          </div>`).join('')}</div>`
        : `<div class="empty">Nobody has anything open.</div>`,
    }) +
    panel({
      col: 12, title: 'The rules',
      note: `What each ${esc(ind.unit.one)} is tested against. These are the build\u2019s thresholds, and a company sets its own at deployment.`,
      body: `<ol class="steps">${(RULES[ind.id] || []).map(r => `<li>${esc(r.replace('A campus', 'A ' + unitWords(ind).one))}</li>`).join('')}</ol>`,
    }) + `</div>`;
}

export function people(ctx) {
  const { q, s } = ctx;
  const ind = s.industry;
  const w = q.window();
  const rows = q.unitRows();
  const found = flags(q, rows, ind);
  const flagged = new Set(found.map(f => f.id));
  const last = q.view.month;

  /* One scorecard per person, built from the same facts the unit pages read.
     Matt, 2026-11-02: *"project managers page is increbily bare of any useful
     information"*. Revenue alone does not judge anyone: a person carrying
     twice the work at half the margin is the finding, and so is a person whose
     billing has fallen behind the work they have already done. Both need cost
     and billing beside the revenue, which is what this adds. */
  const byOwner = {};
  for (const r of rows) {
    const o = (byOwner[r.owner] ||= {
      name: r.owner, units: 0, rev: 0, cor: 0, cost: 0, contract: 0,
      billed: 0, earned: 0, flags: 0, names: [], worst: null, pct: [],
    });
    o.units += 1;
    o.names.push(r.short || r.name);
    o.flags += flagged.has(r.id) ? 1 : 0;
    /* ⛔ `rev` is the month's revenue, but `cost`, `billed`, `earned` and
       `contract` are POSITIONS: the figure to date at that month. Summing a
       position across the window the way revenue is summed printed a house
       margin of −222% and a job 5,356% complete on the first draw. A position
       is read at the latest month and nowhere else, and the margin arithmetic
       here is the same `earned − cost` the drawer uses, so the two cannot
       disagree about the same person's work. */
    for (const m of w) { o.rev += q.fact(r.id, 'rev', m) || 0; o.cor += q.fact(r.id, 'cor', m) || 0; }
    o.contract += q.fact(r.id, 'contract', last) || 0;
    o.billed += q.fact(r.id, 'billed', last) || 0;
    o.earned += q.fact(r.id, 'earned', last) || 0;
    o.cost += q.fact(r.id, 'cost', last) || 0;
    if (flagged.has(r.id) && !o.worst) o.worst = r.short || r.name;
  }
  const owners = Object.values(byOwner).map(o => ({
    ...o,
    /* over the window, like the revenue beside it, and from the cost every industry's units carry.
       It was earned less cost to date, which only a contract has, so seven industries read 0.0% */
    gm: o.rev ? (o.rev - o.cor) / o.rev * 100 : null,
    position: o.billed - o.earned,
    /* Completion is earned against contract, weighted by the money, not an
       average of each job's own percentage: a $12M job half done and a $200K
       job finished do not average to three quarters complete. */
    complete: o.contract ? o.earned / o.contract * 100 : null,
  })).sort((a, b) => b.rev - a.rev);

  if (!owners.length) {
    return pageHead({ eyebrow: 'Operations', title: 'Who carries what' }) +
      `<section class="panel"><div class="empty">Nothing is assigned in this scope.</div></section>`;
  }

  const name = (ind.pages && ind.pages['ops-people'] && ind.pages['ops-people'].name) || 'Who carries what';
  const totalRev = owners.reduce((a, o) => a + o.rev, 0);
  const totalCor = owners.reduce((a, o) => a + o.cor, 0);
  const houseGm = totalRev ? (totalRev - totalCor) / totalRev * 100 : 0;
  const avg = totalRev / owners.length;
  const most = owners[0], least = owners[owners.length - 1];
  const withGm = owners.filter(o => Number.isFinite(o.gm));
  const weakest = withGm.length ? withGm.slice().sort((a, b) => a.gm - b.gm)[0] : null;
  const behind = owners.filter(o => o.position < 0);
  const unit1 = esc(ind.unit.one), unitN = esc(ind.unit.many);
  /* Only a contract has a billing position and a percent complete. Every other industry
     printed both at $0 on every card (2026-12-04), so they read what each person's
     units bring in apiece and their share of the whole instead. */
  const books = owners.some(o => o.contract);
  const perUnit = totalRev / rows.length;

  return pageHead({
    eyebrow: 'Operations',
    title: name,
    motif: motif(ind.id, s.data.brand.palette),
    answer: owners.length === 1
      ? `<b>${esc(most.name)}</b> carries <b>${countUnits(rows.length, ind)}</b> and
      <b>${F.money(totalRev)}</b>, at <b>${F.pct(houseGm)}</b> margin.`
      : `<b>${owners.length}</b> ${F.noun(owners.length, 'person', 'people')} carry <b>${rows.length}</b> ${unitN} and
      <b>${F.money(totalRev)}</b> between them, at <b>${F.pct(houseGm)}</b> margin.
      <b>${esc(most.name)}</b> carries the most at <b>${F.money(most.rev)}</b>, which is
      <b>${F.ratio(least.rev ? most.rev / least.rev : 0)}</b> what ${esc(least.name)} carries.
      ${weakest && weakest.gm < houseGm - 2
      ? `<b>${esc(weakest.name)}</b> is the one to look at: <b>${F.pct(weakest.gm)}</b> margin against the house's <b>${F.pct(houseGm)}</b>.`
      : `Margin is within two points of the house across everyone.`}`,
  }) + fresh() + `<div class="cm-ops-grid">` +

    panel({
      col: 12, ico: 'people', title: 'The scorecard', pad: false,
      note: books
        ? `Each person's work over the window, then where their ${unitN} stand today. Billing position is what has been billed less what the work has earned, so a negative figure is work done and not yet invoiced.`
        : `What each person's ${unitN} brought in over the window, the margin kept on it, and how one of their ${unitN} compares with the average one.`,
      body: `<div class="sc">${owners.map(o => {
        const gmGap = Number.isFinite(o.gm) ? o.gm - houseGm : null;
        return `<article class="sc-card${o.flags ? ' has-flag' : ''}">
          <header>
            <span class="sc-who">${esc(o.name)}</span>
            <span class="sc-n">${o.units} ${o.units === 1 ? unit1 : unitN}</span>
          </header>
          <div class="sc-figs">
            <span><i>Revenue</i><b>${F.money(o.rev)}</b>
              <u>${F.money(o.rev) === F.money(avg) ? 'level with' : o.rev >= avg ? 'above' : 'below'} the ${F.money(avg)} average</u></span>
            <span><i>Margin</i><b>${Number.isFinite(o.gm) ? F.pct(o.gm) : '—'}</b>
              <u>${gmGap === null ? '' : `<span class="delta ${gmGap >= 0 ? 'up' : 'down'}">${gmGap >= 0 ? '+' : ''}${gmGap.toFixed(1)}pt</span> on the house`}</u></span>
            ${books ? `<span><i>Billing position</i><b class="${o.position < 0 ? 'neg' : ''}">${F.money(o.position)}</b>
              <u>${o.position < 0 ? 'behind the work' : 'ahead of the work'}</u></span>
            <span><i>Complete</i><b>${o.complete === null ? '—' : F.pct(o.complete, 0)}</b>
              <u>${F.money(o.earned)} of ${F.money(o.contract)} earned</u></span>`
            : `<span><i>Per ${unit1}</i><b>${F.money(o.rev / o.units)}</b>
              <u>${o.rev / o.units >= perUnit ? 'above' : 'below'} the ${F.money(perUnit)} average ${unit1}</u></span>
            <span><i>Share of revenue</i><b>${F.pct(totalRev ? o.rev / totalRev * 100 : 0, 0)}</b>
              <u>from ${o.units} of ${rows.length} ${unitN}</u></span>`}
          </div>
          <footer>
            <span class="sc-names">${esc(o.names.slice(0, 3).join(', '))}${o.names.length > 3 ? ` and ${o.names.length - 3} more` : ''}</span>
            ${o.flags ? `<span class="tag warn"><i class="dot"></i>${o.flags} flagged${o.worst ? `, ${esc(o.worst)} first` : ''}</span>`
            : `<span class="tag good"><i class="dot"></i>nothing flagged</span>`}
          </footer>
        </article>`;
      }).join('')}</div>`,
      foot: books ? `${behind.length} of ${owners.length} are billing behind the work they have done, for ${F.money(Math.abs(behind.reduce((a, o) => a + o.position, 0)))} in all.` : '',
    }) +

    panel({
      col: 12, ico: 'bars', title: 'Load against margin',
      note: `Across is what they carry, up is the margin it earns. The line is the house margin, so anyone below it carries ${unitN} that keep less than the company average.`,
      body: C.scatter({
        points: withGm.map(o => ({ x: o.rev, y: o.gm, name: o.name })),
        xFmt: v => F.money(v), yFmt: v => F.pct(v, 0),
        xLabel: 'Revenue over the window', yLabel: 'Margin',
        rule: houseGm, ruleLabel: `house ${houseGm.toFixed(1)}%`, height: 280,
      }),
    }) + `</div>`;
}

/* --------------------------------------------------------------- the year */

export function season(ctx) {
  const { q, s } = ctx;
  const ind = s.industry;
  const months = q.months;
  const key = { construction: 'rev', education: 'enrolled', retail: 'sales', restaurants: 'covers',
    industrial: 'produced', logistics: 'miles', tech: 'newArr', healthcare: 'visits', econdev: 'hired' }[ind.id] || 'rev';
  const label = { construction: 'Earned revenue', education: 'Students enrolled',
    retail: 'Net sales', restaurants: 'Covers', industrial: 'Units produced', logistics: 'Miles',
    tech: 'New ARR', healthcare: 'Patient visits', econdev: 'Jobs filled' }[ind.id] || 'Revenue';
  const money = ['rev', 'sales', 'newArr'].includes(key);
  const fmt = v => money ? F.money(v) : F.num(v, 0);

  const years = [...new Set(months.map(m => m.slice(0, 4)))].sort();
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const rows = years.map(y => ({
    name: y,
    values: MON.map((_, i) => {
      const m = `${y}-${String(i + 1).padStart(2, '0')}`;
      return months.includes(m) ? q.factSum(key, [m]) : null;
    }),
  }));

  /* the calendar's own shape: each month against the average month */
  const index = MON.map((_, i) => {
    const vals = rows.map(r => r.values[i]).filter(Number.isFinite);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  });
  const mean = index.filter(Number.isFinite).reduce((a, b) => a + b, 0)
    / index.filter(Number.isFinite).length;
  const shape = index.map(v => Number.isFinite(v) ? (v / mean - 1) * 100 : null);
  const peak = MON[shape.indexOf(Math.max(...shape.filter(Number.isFinite)))];
  const trough = MON[shape.indexOf(Math.min(...shape.filter(Number.isFinite)))];
  const swing = Math.max(...shape.filter(Number.isFinite)) - Math.min(...shape.filter(Number.isFinite));

  return pageHead({
    eyebrow: 'Operations',
    title: 'Pattern by month',
    motif: motif(ind.id, s.data.brand.palette),
    answer: `<b>${esc(label)}</b>: the high month is <b>${esc(peak)}</b> and the low is
      <b>${esc(trough)}</b>, <b>${F.pct(swing, 0)}</b> of an average month apart.
      ${swing > 30
        ? 'A business this seasonal cannot be read month on month: compare a month with the same month a year earlier.'
        : swing > 10
          ? 'The calendar moves this business enough to matter, so check the same month last year before calling a change real.'
          : 'The calendar barely moves this business, so a month-on-month read is fair.'}`,
  }) + fresh() + `<div class="cm-ops-grid">` +
    panel({
      col: 12, title: `${esc(label)} by calendar month`,
      note: 'One row per year. Reading down a column shows the same month in different years.',
      body: C.heatmap({
        rows, cols: MON, fmt, label: low(label), rowWidth: 70,
      }),
      foot: `A gap is a month the extract does not reach, not a month of nothing.`,
    }) +
    panel({
      col: 12, title: 'The shape of the year',
      note: 'Each calendar month against the average month, averaged over every year in the extract.',
      body: C.bars({
        values: shape.map(v => Number.isFinite(v) ? v : 0), labels: MON,
        fmt: v => F.pct(v, 0), height: 230,
        /* A quiet month is the calendar, not a failure. Red here would say
           February went wrong, and February goes like this every year. */
        color: 'var(--accent)', negColor: 'var(--accent-lift)',
      /* ⛔ THE KEY BELOW SHOWS THE COLOURS THIS CHART ACTUALLY DRAWS.

         It used to borrow the heatmap's `hm-ramp`, which is one colour at
         varying opacity, for a chart that uses TWO colours at full opacity: the
         swatch said a faded accent and the bars said `--accent-lift`. A reader
         matching the legend to a bar found neither. The second swatch now names
         its own colour instead of inheriting a ramp's.

         ⚠️ And this note lives OUT here for two reasons. A JSX-style brace
         comment inside the template literal below would render as text on the
         page. And writing one INTO this comment to say so closed the comment
         early at its own delimiter, which made the rest of the sentence into
         code: the build and `node --check` both passed and the app did not
         boot. A comment cannot quote the mark that ends it. */
      }) + `<div class="hm-key">
        <div class="hm-ramp">
          <i style="opacity:1"></i><span>above an average month</span>
          <i style="background:var(--accent-lift);opacity:1;margin-left:14px"></i><span>below it</span>
        </div>
        <p>Every bar is one calendar month measured against the AVERAGE month of
          this extract, so the baseline is not zero ${esc(low(label))}, it is a
          normal month. ${esc(peak)} runs <b>${F.pct(Math.max(...shape.filter(Number.isFinite)), 0)}</b>
          above a normal month and ${esc(trough)} runs
          <b>${F.pct(Math.abs(Math.min(...shape.filter(Number.isFinite))), 0)}</b> below it.
          A bar below the line is the calendar, not a month that went wrong.</p>
      </div>`,
      foot: swing > 30 ? `This is why a pace read as a share of the year gone can mislead: a
        seasonal business is not a twelfth of the way through its year each month.` : '',
    }) + `</div>`;
}

/* --- economic development & tourism: the operations section

   Matt, on Roswell: *"they are mostly interested in tourism and marketing"* and
   *"i dont want overwhelming information on a page. i want high level analytics
   and the ability to click in to view the details"*. So Operations opens on an
   overview: four figures, then one card per area with one picture and a way in.
   Each area's detail is its own page. */
function tz(q) {
  const t = q.data.tourism;
  return { t, last: t.monthly.slice(-12), prev: t.monthly.slice(-24, -12) };
}
const tsum = (rows, k) => rows.reduce((a, r) => a + (r[k] || 0), 0);
const tavg = (rows, k) => rows.length ? tsum(rows, k) / rows.length : 0;
function chip(now, was, unit = '%') {
  if (!was) return '';
  const d = unit === 'pp' ? now - was : (now - was) / Math.abs(was) * 100;
  return `<span class="ed-d ${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(1)}${unit === 'pp' ? ' pts' : '%'} on the year before</span>`;
}
function edFig(value, label, delta = '') {
  return `<div class="ed-fig"><b>${value}</b><span>${esc(label)}</span>${delta}</div>`;
}

function edOverview(ctx) {
  const { q, s } = ctx;
  const { t, last, prev } = tz(q);
  const labels = last.map(r => mN(r.m));
  const nights = tsum(last, 'groupNights') + tsum(last, 'corpNights');
  const nightsWas = tsum(prev, 'groupNights') + tsum(prev, 'corpNights');
  const occ = tavg(last, 'occupancy'), occWas = tavg(prev, 'occupancy');
  const imp = tsum(last, 'impressions'), impWas = tsum(prev, 'impressions');
  const live = q.unitRows().filter(r => r.status !== 'Prospect');
  const capex = live.reduce((a, r) => a + (r.f.capex || 0), 0);
  const jobs = live.reduce((a, r) => a + (r.f.jobs || 0), 0);
  const go = (arg) => U.btn('View details', { act: 'go', arg, sm: true, ico: 'arrow' });
  const top = live.slice().sort((a, b) => (b.f.capex || 0) - (a.f.capex || 0)).slice(0, 4);
  return pageHead({ eyebrow: 'Operations', title: pageName(s.industry, 'ops-home', 'Overview'),
    answer: `<b>${F.num(nights)}</b> room nights booked in twelve months, ${nights >= nightsWas ? 'up' : 'down'}
      <b>${F.pct(Math.abs((nights - nightsWas) / (nightsWas || 1) * 100), 0)}</b> on the year before, with hotels
      <b>${F.pct(occ, 1)}</b> full.` }) + `<div class="cm-ops-grid">` +
    panel({ col: 6, title: 'Tourism sales', src: srcNames(ctx.cfg, t.sources.sales), right: go('ops-second'),
      body: edFig(F.num(nights), 'room nights booked', chip(nights, nightsWas))
        + C.bars({ values: last.map(r => r.groupNights + r.corpNights), labels, fmt: v => F.num(v), height: 150 }) }) +
    panel({ col: 6, title: 'Hotels & stays', src: srcNames(ctx.cfg, t.sources.hotels), right: go('ops-hotels'),
      body: edFig(F.pct(occ, 1), 'average hotel occupancy', chip(occ, occWas, 'pp'))
        + C.line({ series: [{ name: 'Hotels', values: last.map(r => r.occupancy) }], labels, fmt: v => F.pct(v, 0), height: 150, legend: false }) }) +
    panel({ col: 6, title: 'Marketing', src: srcNames(ctx.cfg, t.sources.reach), right: go('ops-marketing'),
      body: edFig(F.num(imp), 'ad impressions', chip(imp, impWas))
        + C.bars({ values: last.map(r => r.pageViews), labels, fmt: v => F.num(v), height: 150 }) }) +
    (s.industry.focus === 'tourism' ? salesPipeCard(ctx, go) : panel({ col: 6, title: 'Development projects', src: SRC, right: go('ops-units'),
      body: edFig(F.money(capex), `invested across ${live.length} announced and active projects, ${F.plural(jobs, 'job', 'jobs')}`)
        + `<div class="ed-list">${top.map(r => `<div class="ed-row" data-click="unit:${esc(r.id)}" tabindex="0">
            <span><b>${esc(r.name)}</b><em>${esc(r.status)}</em></span><span>${F.money(r.f.capex)}</span></div>`).join('')}</div>` })) +
    `</div>`;
}

/* a tourism office's pipeline is group business: weddings, tournaments, retreats */
function salesPipeCard(ctx, go) {
  const p = ctx.q.data.pipeline;
  const open = p.rows.reduce((a, r) => a + r.value, 0), wt = p.rows.reduce((a, r) => a + r.weighted, 0);
  const top = p.rows.slice().sort((a, b) => b.weighted - a.weighted).slice(0, 4);
  return panel({ col: 6, title: pageName(ctx.s.industry, 'pipeline-home', 'Pipeline'),
    src: (ctx.s.connector(ctx.s.industry.pipelineSource || '') || ctx.s.connectedIn('crm')[0] || {}).name || '', right: go('pipeline-home'),
    body: edFig(F.money(open), `in open group business, ${F.money(wt)} weighted`)
      + `<div class="ed-list">${top.map(r => `<div class="ed-row" data-act="go" data-arg="pipeline-home" tabindex="0">
          <span><b>${esc(r.name)}</b><em>${esc(r.stage)}</em></span><span>${F.money(r.value)}</span></div>`).join('')}</div>` });
}

/* --- economic development as business development (Roswell Inc, where the
   tourism office is a separate client): projects, recruitment, retention and
   the events that bring the business community together. */
function bizOverview(ctx) {
  const { q, s } = ctx;
  const pr = q.data.programs, a = pr.anchor;
  const last = pr.monthly.slice(-12), prev = pr.monthly.slice(-24, -12);
  const labels = last.map(r => mN(r.m));
  const rows = q.unitRows();
  const live = rows.filter(r => r.status !== 'Prospect');
  const capex = live.reduce((x, r) => x + (r.f.capex || 0), 0), jobs = live.reduce((x, r) => x + (r.f.jobs || 0), 0);
  const top = live.slice().sort((x, y) => (y.f.capex || 0) - (x.f.capex || 0)).slice(0, 4);
  const att = tsum(last, 'attraction'), ret = tsum(last, 'retention');
  const evs = tsum(last, 'events'), ppl = tsum(last, 'attendees');
  const retained = rows.reduce((x, r) => x + (r.f.retained || 0), 0);
  const go = (arg) => U.btn('View details', { act: 'go', arg, sm: true, ico: 'arrow' });
  return pageHead({ eyebrow: 'Operations', title: pageName(s.industry, 'ops-home', 'Overview'),
    answer: `<b>${F.money(capex)}</b> of capital investment and <b>${F.num(jobs)}</b> committed jobs across
      <b>${live.length}</b> announced and active projects, with <b>${F.num(att + ret)}</b> companies worked in twelve months.` }) +
    `<div class="cm-ops-grid">` +
    panel({ col: 6, title: 'Development projects', src: SRC, right: go('ops-units'),
      body: edFig(F.money(capex), `invested, ${F.plural(jobs, 'job', 'jobs')} committed`)
        + `<div class="ed-list">${top.map(r => `<div class="ed-row" data-click="unit:${esc(r.id)}" tabindex="0">
            <span><b>${esc(r.name)}</b><em>${esc(r.status)}</em></span><span>${F.money(r.f.capex)}</span></div>`).join('')}</div>` }) +
    panel({ col: 6, title: 'Attraction & recruitment', src: SRC, right: go('ops-units'),
      body: edFig(F.num(att), 'new companies worked in twelve months', chip(att, tsum(prev, 'attraction')))
        + C.bars({ values: last.map(r => r.attraction), labels, fmt: v => F.num(v), height: 150 }) }) +
    panel({ col: 6, title: 'Retention & expansion', src: SRC, right: go('ops-units'),
      body: edFig(F.num(ret), `existing businesses worked, ${F.plural(retained, 'job', 'jobs')} kept here`, chip(ret, tsum(prev, 'retention')))
        + C.bars({ values: last.map(r => r.retention), labels, fmt: v => F.num(v), height: 150 }) }) +
    panel({ col: 6, title: 'Events & programs', src: srcNames(ctx.cfg, pr.sources.events), right: go('ops-events'),
      body: edFig(F.num(ppl), `people at ${F.num(evs)} events`, chip(ppl, tsum(prev, 'attendees')))
        + C.bars({ values: last.map(r => r.attendees), labels, fmt: v => F.num(v), height: 150 }) }) +
    `</div>`;
}

export function eventsPage(ctx) {
  const { q, s, cfg } = ctx;
  const pr = q.data.programs, a = pr.anchor;
  const last = pr.monthly.slice(-12);
  const ms = new Set(last.map(r => r.m));
  const evs = pr.events.filter(e => ms.has(e.m)).sort((x, y) => (y.m + String(y.day).padStart(2, '0')).localeCompare(x.m + String(x.day).padStart(2, '0')));
  const by = {};
  for (const e of evs) { const o = (by[e.name] ||= { n: e.name, count: 0, ppl: 0, biz: 0 }); o.count++; o.ppl += e.attendees; o.biz += e.businesses; }
  const kinds = Object.values(by).sort((x, y) => y.ppl - x.ppl);
  /* a program's own published results lead the page, and replace the anchor year's
     facts, which for such a client are not published */
  const pub = pr.published;
  const results = pub ? panel({
    col: 12, title: pub.title, src: pub.source, note: pub.note || '',
    body: `<div class="ed-facts">${(pub.facts || []).map(f => `<div><b>${esc(f.v)}</b><span>${esc(f.k)}</span></div>`).join('')}</div>`,
  }) : '';
  return pageHead({ eyebrow: 'Operations', title: pageName(s.industry, 'ops-events', 'Events & programs'),
    answer: `<b>${F.num(evs.length)}</b> events brought <b>${F.num(tsum(last, 'attendees'))}</b> people together in twelve months.
      ${pub && pub.says ? esc(pub.says) : `In ${esc(a.year)} the office supported <b>${F.num(a.businesses)}+</b> businesses.`}` }) +
    `<div class="cm-ops-grid">` + results + panel({
      col: 12, title: 'Attendance, month by month', src: srcNames(cfg, pr.sources.events),
      note: 'Everyone who checked in, across every event the office ran.',
      aside: M.facts(pub && pub.aside ? pub.aside.map((f, i) => ({ k: f.k, v: esc(f.v), sub: f.sub ? esc(f.sub) : '', hl: !i })) : [
        { k: `Events in ${esc(a.year)}`, v: F.num(a.events), hl: true, sub: `${F.num(a.attendees)}+ attendees` },
        { k: 'Businesses supported', v: `${F.num(a.businesses)}+`, sub: esc(a.year) },
        { k: 'Projects completed', v: F.num(a.attractionDone + a.retentionDone), sub: `${F.num(a.attractionDone)} attraction, ${F.num(a.retentionDone)} retention` },
      ]),
      body: C.bars({ values: last.map(r => r.attendees), labels: last.map(r => mN(r.m)), fmt: v => F.num(v), height: 240 }),
    }) + panel({
      col: 12, title: 'By program', src: srcNames(cfg, pr.sources.events), note: 'Twelve months. Open the fold for every event.',
      body: U.table({ cols: [{ name: 'Program', w: '40%' }, { name: 'Events', n: true }, { name: 'Attendees', n: true }, { name: 'Businesses', n: true }],
        rows: kinds.map(k => ({ cells: [`<b>${esc(k.n)}</b>`, F.num(k.count), F.num(k.ppl), F.num(k.biz)] })) }),
      fold: U.table({ cols: [{ name: 'Date' }, { name: 'Event', w: '46%' }, { name: 'Attendees', n: true }, { name: 'Businesses', n: true }],
        rows: evs.map(e => ({ cells: [esc(`${F.monthName(e.m)} ${e.day}`), esc(e.name), F.num(e.attendees), F.num(e.businesses)] })) }),
      foldLabel: `All ${evs.length} events`,
    }) + `</div>`;
}

function tourismSales(ctx) {
  const { q, cfg } = ctx;
  if (!q.data.tourism) return tourism(ctx);
  const { t, last } = tz(q);
  const labels = last.map(r => mN(r.m));
  const gc = tsum(last, 'groupContracts'), cc = tsum(last, 'corpContracts');
  const gn = tsum(last, 'groupNights'), cn = tsum(last, 'corpNights');
  const gr = tsum(last, 'groupRevenue'), cr = tsum(last, 'corpRevenue');
  return panel({
    col: 12, title: 'Room nights booked, month by month', src: srcNames(cfg, t.sources.sales),
    note: 'Group and corporate contracts the sales team closed, by the month they were signed.',
    aside: M.facts([
      { k: 'Contracts booked', v: F.num(gc + cc), hl: true, sub: `${F.num(gc)} group, ${F.num(cc)} corporate` },
      { k: 'Room nights', v: F.num(gn + cn), sub: `${F.num((gn + cn) / Math.max(1, gc + cc), 0)} a contract` },
      { k: 'Rooms revenue', v: F.money(gr + cr), sub: `${F.exact((gr + cr) / Math.max(1, gn + cn), 2)} a night` },
    ]),
    body: C.stack({ rows: last.map(r => ({ group: r.groupNights, corp: r.corpNights })), keys: ['group', 'corp'],
      names: { group: 'Group', corp: 'Corporate' }, labels, fmt: v => F.num(v), height: 260 }),
  }) + panel({
    col: 12, title: 'Rooms revenue booked', src: srcNames(cfg, t.sources.sales),
    note: 'What the contracts are worth to the hotels, by the month they were signed.',
    body: C.bars({ values: last.map(r => r.groupRevenue + r.corpRevenue), labels, fmt: v => F.money(v), height: 220 }),
  });
}
tourismSales.answer = ctx => tourism.answer(ctx);

export function hotels(ctx) {
  const { q, s, cfg } = ctx;
  const { t, last } = tz(q);
  const labels = last.map(r => mN(r.m));
  const a = t.anchor;
  return pageHead({ eyebrow: 'Operations', title: pageName(s.industry, 'ops-hotels', 'Hotels & stays'),
    answer: `Hotels ran <b>${F.pct(tavg(last, 'occupancy'), 1)}</b> full over twelve months at about
      <b>${F.exact(tavg(last, 'adr'), 0)}</b> a night, and short-term rentals <b>${F.pct(tavg(last, 'strOccupancy'), 0)}</b>.` }) +
    `<div class="cm-ops-grid">` + panel({
      col: 12, title: 'Occupancy, month by month', src: srcNames(cfg, [...t.sources.hotels, ...t.sources.rentals]),
      note: 'Hotels from STR, short-term rentals from AirDNA.',
      aside: M.facts([
        { k: 'Hotels', v: F.num(a.hotels), hl: true, sub: `${F.plural(a.rooms, 'room', 'rooms')}` },
        { k: 'Hotel room revenue', v: F.money(a.hotelRevenue), sub: `${esc(a.year)}, STR` },
        { k: 'Short-term rentals', v: F.num(a.strListings), sub: `active listings at ${F.exact(a.strAdr, 2)} a night` },
      ]),
      body: C.line({ series: [{ name: 'Hotels', values: last.map(r => r.occupancy) },
        { name: 'Short-term rentals', values: last.map(r => r.strOccupancy) }], labels, fmt: v => F.pct(v, 0), height: 260 }),
    }) + panel({
      col: 12, title: 'Average daily rate', src: srcNames(cfg, t.sources.hotels), note: 'What a hotel room sold for, on average.',
      body: C.line({ series: [{ name: 'Average daily rate', values: last.map(r => r.adr) }], labels, fmt: v => F.exact(v, 0), height: 200, legend: false }),
    }) + `</div>`;
}

export function marketingPage(ctx) {
  const { q, s, cfg } = ctx;
  const { t, last } = tz(q);
  const labels = last.map(r => mN(r.m));
  const ms = new Set(last.map(r => r.m));
  const rows = (t.channels || []).filter(c => ms.has(c.m));
  const names = [...new Set(rows.map(c => c.channel))];
  const by = names.map(n => {
    const r = rows.filter(c => c.channel === n);
    const imp = tsum(r, 'impressions'), clk = tsum(r, 'clicks'), sp = tsum(r, 'spend');
    return { n, imp, clk, sp, ctr: imp && clk ? clk / imp * 100 : null, cpm: imp ? sp / imp * 1000 : null };
  });
  const v = t.visitors || {};
  const vis = Object.keys(v).length ? panel({
    col: 12, title: 'Who visits', src: v.source || 'Placer.ai',
    note: 'The visitor profile from location data, which is what the creative and the targeting are aimed at.',
    body: `<div class="ed-facts">${(v.facts || []).map(f => `<div><b>${esc(f.v)}</b><span>${esc(f.k)}</span></div>`).join('')}</div>`,
  }) : '';
  return pageHead({ eyebrow: 'Operations', title: pageName(s.industry, 'ops-marketing', 'Marketing'),
    answer: `<b>${F.num(tsum(last, 'impressions'))}</b> ad impressions in twelve months brought
      <b>${F.num(tsum(last, 'pageViews'))}</b> page views and <b>${F.num(tsum(last, 'newUsers'))}</b> new visitors to the site.` }) +
    `<div class="cm-ops-grid">` + panel({
      col: 12, title: 'What each channel delivered', src: srcNames(cfg, t.sources.reach),
      note: 'Last twelve months. Print counts circulation, not clicks.',
      body: U.table({ cols: [{ name: 'Channel', w: '26%' }, { name: 'Impressions', n: true }, { name: 'Clicks', n: true },
        { name: 'Click rate', n: true }, { name: 'Spend', n: true }, { name: 'Per thousand', n: true }],
        rows: by.map(x => ({ cells: [`<b>${esc(x.n)}</b>`, F.num(x.imp), x.clk ? F.num(x.clk) : '<span class="muted">n/a</span>',
          x.ctr ? F.pct(x.ctr, 2) : (x.n === 'YouTube' && t.videoCompletion ? `${F.pct(t.videoCompletion, 1)} watched` : '<span class="muted">n/a</span>'),
          F.money(x.sp), x.cpm ? F.exact(x.cpm, 2) : '<span class="muted">n/a</span>'] })) }),
    }) + panel({
      col: 7, title: 'Visits to the site', src: srcNames(cfg, ['google-analytics']), note: 'Page views, month by month.',
      body: C.bars({ values: last.map(r => r.pageViews), labels, fmt: v => F.num(v), height: 220 }),
    }) + panel({
      col: 5, title: 'What visitors read', src: srcNames(cfg, ['google-analytics']), note: 'Share of page views by section.',
      body: C.hbars({ rows: (t.topPages || []).map(p => ({ name: p.name, value: p.share * 100 })), fmt: v => F.pct(v, 0), max: 40 }),
    }) + vis + `</div>`;
}

export const opsPages = {
  'ops-hotels': calm(hotels), 'ops-marketing': calm(marketingPage), 'ops-events': calm(eventsPage),
  'ops-home': calm(home), 'ops-watch': calm(watch), 'ops-units': calm(units), 'ops-grid': calm(grid),
  'ops-season': calm(season), 'ops-people': calm(people), 'ops-second': calm(second), 'ops-detail': calm(detail),
};
