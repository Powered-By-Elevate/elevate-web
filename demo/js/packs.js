/* The packs: what a company sends to its bank, its board and its owner, as finished documents.

   Matt, 2026-12-22: "we need to really focus on those statement and packs. they are all really basic and bare and i feel
   like they should have just as much detail and intentionality as the rest of the page". Until then every pack, whatever
   its card promised, printed the same two bare lists.

   A pack is a list of letter pages built here once. The page shows them small, the reader shows them full size and the
   printer prints them, so what is previewed is what is sent. A page is only made when its figures exist, and the card
   lists the pages that were made, so a card can never promise something the document does not hold. A pack covers signed
   months only: when the newest month is still open it stops at the last one signed. */
import * as F from './fmt.js?v=d33d7d47ef';
import { esc, icon, brandMark } from './icons.js?v=d33d7d47ef';

const mN = m => F.monthName(m), mL = m => F.monthName(m, true);
/* accountants' money: whole dollars, a negative in parentheses */
const amt = v => { if (v === null || v === undefined || !Number.isFinite(v)) return ''; if (Math.abs(v) < .5) return '-'; const t = F.exact(Math.abs(v)); return v < 0 ? `(${t})` : t; };
const pc = v => (Number.isFinite(v) ? F.pct(v, 1) : '');
const num = v => (Number.isFinite(v) ? F.num(v) : '');
/* a percent only says something between two figures of the same sign: across zero it is said in words */
const chg = (a, b) => (Math.abs(b) < .5 ? NaN : a * b < 0 ? (a > 0 ? Infinity : -Infinity) : (a - b) / Math.abs(b) * 100);
const sumOf = (rows, k) => rows.reduce((t, r) => t + (r[k] || 0), 0);
const uniq = a => [...new Set(a)];

/* a change in words and colour: up is only good when it is good */
const delta = (v, cost = false) => (Number.isNaN(v) ? '' : !Number.isFinite(v) ? `<span class="${(v > 0) !== cost ? 'pk-up' : 'pk-dn'}">${v > 0 ? 'now above zero' : 'now below zero'}</span>` : Math.abs(v) < .05 ? '<span class="pk-flat">level</span>'
  : `<span class="${(v > 0) !== cost ? 'pk-up' : 'pk-dn'}">${v > 0 ? '▲' : '▼'} ${v >= 100 ? F.ratio(v / 100 + 1, 1) : F.pct(Math.abs(v), 1)}</span>`);   // more than double is said as times, not 413%

/* cols [{ n, f }], rows [{ v: [], k }]: one table on paper and the same rows for the spreadsheet */
function table(cols, rows, cls = '') {
  const cell = (c, v, i) => (i === 0 || typeof v === 'string' ? String(v ?? '') : c.f ? c.f(v) : String(v ?? ''));
  return {
    html: `<table class="pk-t ${cls}"><thead><tr>${cols.map((c, i) => `<th${i ? ' class="n"' : ''}>${esc(c.n)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(r => `<tr class="${r.k || ''}">${r.k === 'head' ? `<td colspan="${cols.length}">${r.v[0]}</td>`
      : cols.map((c, i) => `<td${i ? ' class="n"' : ''}>${cell(c, r.v[i], i)}</td>`).join('')}</tr>`).join('')}</tbody></table>`,
    csv: [cols.map(c => c.n), ...rows.map(r => r.v.map(v => (typeof v === 'string' ? v.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, '\'') : v ?? '')))],
  };
}

/* ---------------------------------------------------------------- drawing */

/* columns with an optional plan behind each and a line over them, drawn at one size so paper never rescales a word */
function columns({ values, behind = null, line = null, labels, fmt, h = 200, mark = -1, lineFmt = null }) {
  const W = 704, top = 26, base = h - 24, n = values.length, all = values.concat(behind || [], line || [], 0).filter(Number.isFinite);
  const hi = Math.max(...all, 1), lo = Math.min(...all, 0), Y = v => base - (v - lo) / (hi - lo || 1) * (base - top);
  const slot = W / n, w = Math.min(46, slot * .62), few = n <= 14;
  const L = (line || []).filter(Number.isFinite), LY = Y;
  return `<svg class="pk-svg" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(labels[0])} to ${esc(labels[n - 1])}">
    <line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="#cfd4da"/>
    ${values.map((v, i) => {
    const x = slot * i + (slot - w) / 2, y = Math.min(Y(v), Y(0)), hh = Math.max(1.5, Math.abs(Y(v) - Y(0)));
    const b = behind && Number.isFinite(behind[i]) ? `<rect x="${x - 5}" y="${Y(behind[i])}" width="${w + 10}" height="${Math.max(1, Y(0) - Y(behind[i]))}" rx="3" fill="#e4e8ec"/>` : '';
    return `${b}<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="3" fill="var(--pk-a)"${mark >= 0 && i !== mark ? ' opacity=".42"' : ''}/>
      ${few || i === mark ? `<text x="${x + w / 2}" y="${(v < 0 ? y + hh + 11 : Math.min(y, behind && Number.isFinite(behind[i]) ? Y(behind[i]) : y) - 6)}" class="v">${esc(fmt(v))}</text>` : ''}
      ${few || i % 3 === 0 ? `<text x="${x + w / 2}" y="${h - 6}">${esc(labels[i])}</text>` : ''}`;
  }).join('')}
    ${L.length > 1 ? `<polyline fill="none" stroke="var(--pk-n)" stroke-width="2.2" stroke-linejoin="round" points="${line.map((v, i) => `${slot * (i + .5)},${LY(v).toFixed(1)}`).join(' ')}"/>
      ${line.map((v, i) => `<circle cx="${slot * (i + .5)}" cy="${LY(v).toFixed(1)}" r="3.2" fill="#fff" stroke="var(--pk-n)" stroke-width="2"/>${lineFmt && i === n - 1 ? `<text x="${slot * (i + .5)}" y="${LY(v) - 9}" class="v on">${esc(lineFmt(v))}</text>` : ''}`).join('')}` : ''}
  </svg>`;
}

/* the walk from one total to another, each step hanging from where the last one stopped */
function walk(items, fmt, h = 270) {
  const W = 704, top = 24, base = h - 48, n = items.length, slot = W / n, w = Math.min(74, slot * .66);
  let at = 0; const bars = items.map(i => { const from = i.total ? 0 : at, to = i.total ? i.v : at + i.v; at = to; return { ...i, from, to }; });
  const hi = Math.max(...bars.flatMap(b => [b.from, b.to]), 1), lo = Math.min(...bars.flatMap(b => [b.from, b.to]), 0), Y = v => base - (v - lo) / (hi - lo || 1) * (base - top);
  const two = t => { const p = t.split(' '); if (t.length < 13 || p.length < 2) return [t]; const k = Math.ceil(p.length / 2); return [p.slice(0, k).join(' '), p.slice(k).join(' ')]; };
  return `<svg class="pk-svg" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(items[0].n)} to ${esc(items[n - 1].n)}">
    <line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="#cfd4da"/>
    ${bars.map((b, i) => { const x = slot * i + (slot - w) / 2, y = Math.min(Y(b.from), Y(b.to)), hh = Math.max(1.5, Math.abs(Y(b.from) - Y(b.to)));
    return `${i < n - 1 ? `<line x1="${x + w}" x2="${x + slot}" y1="${Y(b.to)}" y2="${Y(b.to)}" stroke="#aab2bb" stroke-dasharray="2 3"/>` : ''}
      <rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="3" fill="${b.total ? 'var(--pk-n)' : b.v >= 0 ? 'var(--pk-a)' : '#b9c0c8'}"/>
      <text x="${x + w / 2}" y="${y - 7}" class="v">${esc(fmt(b.v))}</text>
      ${two(b.n).map((t, k) => `<text x="${x + w / 2}" y="${h - 28 + k * 15.5}">${esc(t)}</text>`).join('')}`; }).join('')}</svg>`;
}

const bars = (rows, fmt, top = 0) => { const hi = top || Math.max(...rows.map(r => Math.abs(r.v)), 1);
  return `<div class="pk-bars">${rows.map(r => `<div><span>${esc(r.n)}</span><i><b style="width:${Math.max(.6, Math.abs(r.v) / hi * 100).toFixed(1)}%"></b></i><em>${fmt(r.v)}</em>${r.sub !== undefined ? `<small>${r.sub}</small>` : ''}</div>`).join('')}</div>`; };
const figs = list => `<div class="pk-figs">${list.filter(Boolean).slice(0, 4).map(f => `<div><small>${esc(f.k)}</small><b>${F.figure(f.v)}</b>${f.sub ? `<span>${f.sub}</span>` : ''}</div>`).join('')}</div>`;
const h3 = (t, note = '') => `<h3>${esc(t)}${note ? `<small>${esc(note)}</small>` : ''}</h3>`;
const lead = t => `<p class="pk-lead">${t}</p>`;
const says = rows => `<ul class="pk-says">${rows.filter(Boolean).map(r => `<li>${r}</li>`).join('')}</ul>`;

/* ------------------------------------------------------- the figures, once */

const FLOW = ['ar', 'inv', 'oca', 'ap', 'accr', 'ocl'];
function facts(q, s) {
  const newest = q.view.month, open = !q.closed || newest > q.closed, usable = q.closed && q.months.includes(q.closed);
  const m = open && usable ? q.closed : newest;
  const yaOf = x => `${Number(x.slice(0, 4)) - 1}${x.slice(4)}`;
  const ytd = q.window('ytd', m), i = q.months.indexOf(m);
  const ya = q.sameMonthsLastYear('ytd', m), last12 = q.months.slice(Math.max(0, i - 11), i + 1);
  const qn = x => Math.ceil(Number(x.slice(5)) / 3), inQ = q.months.filter(x => x <= m && x.slice(0, 4) === m.slice(0, 4) && qn(x) === qn(m));
  const before = q.months.slice(0, q.months.indexOf(inQ[0])).slice(-3).slice(0, inQ.length);
  const L = Object.fromEntries(s.statement.pl.map(l => [l.id, l.name])), B = Object.fromEntries(s.statement.bs.map(l => [l.id, l.name]));
  const S = (l, w, src) => q.sum(l, w, q.scopeEntities, src);
  const side = (k, x) => s.statement.bs.filter(l => l.side === k).reduce((t, l) => t + q.bal(l.id, x), 0);
  const grp = (k, g, x) => s.statement.bs.filter(l => l.side === k && l.group === g).reduce((t, l) => t + q.bal(l.id, x), 0);
  const covered = w => w.length > 0 && w.every(x => S('rev', [x], 'bud') !== 0);
  /* cash moved, read from the balance sheet itself: the three parts always carry the opening cash to the closing */
  const flow = w => {
    const k = q.months.indexOf(w[0]); if (k < 1) return null;
    const a = q.months[k - 1], z = w[w.length - 1]; if (!s.statement.bs.some(l => Math.abs(q.bal(l.id, a)) > .5)) return null;   // nothing on the books before it: there is no opening cash to start from
    const d = l => q.bal(l, z) - q.bal(l, a), ni = S('ni', w), dep = S('dep', w);
    const parts = { ni, dep, ar: -d('ar'), inv: -d('inv'), oca: -d('oca'), ap: d('ap'), accr: d('accr'), ocl: d('ocl') };
    const operating = ni + dep + FLOW.reduce((t, l) => t + parts[l], 0), assets = -(d('fa') + dep), other = -d('ooa');
    const debt = d('cd') + d('ltd'), owners = d('cap') + d('re') + d('cy') - ni;
    return { ...parts, operating, assets, other, investing: assets + other, debt, owners, financing: debt + owners, open: q.bal('cash', a), close: q.bal('cash', z), a, z };
  };
  const hasBs = s.statement.bs.some(l => Math.abs(q.bal(l.id, m)) > .5);
  const cl = grp('liab', 'current', m), days = w => w.length * 30.4;
  const at = x => { const c = grp('liab', 'current', x), w = q.window('ttm', x), rev = S('rev', w), cost = S('cor', w), run = (S('cor', w) + S('oh', w)) / days(w), eq = side('equity', x);
    return { current: c ? grp('asset', 'current', x) / c : NaN, quick: c ? (q.bal('cash', x) + q.bal('ar', x)) / c : NaN, debt: eq > 0 && q.bal('cd', x) + q.bal('ltd', x) > .5 ? (q.bal('cd', x) + q.bal('ltd', x)) / eq : NaN,
      cash: run ? q.bal('cash', x) / run : NaN, collect: rev ? q.bal('ar', x) / (rev / days(w)) : NaN, pay: cost ? q.bal('ap', x) / (cost / days(w)) : NaN, gm: rev ? S('gp', w) / rev * 100 : NaN, nm: rev ? S('ni', w) / rev * 100 : NaN }; };
  const allPages = s.pages().map(p => p.id);
  return { q, s, m, open: open && !usable, held: open && usable ? newest : '', year: m.slice(0, 4), ytd, ya, last12, inQ, before, qName: `Q${qn(m)} ${m.slice(0, 4)}`, yaM: q.months.includes(yaOf(m)) ? yaOf(m) : '',
    L, B, S, side, grp, covered, flow, hasBs, cl, at, has: id => allPages.includes(id), src: (s.connectedIn('finance')[0] || {}).name || 'the ledger',
    direct: Math.abs(S('cor', last12)) > .5, co: s.data.company, T: s.totals };
}

/* ------------------------------------------------------------- the pages
   Each returns { t, html, csv } or null when this company has nothing to put on it. */

const P = {
  summary(c) {
    const { S, m, ytd, ya, T, q } = c, rev = S('rev', ytd), ni = S('ni', ytd), rM = S('rev', [m]), nM = S('ni', [m]);
    if (!rev && !ni) return null;
    const bud = c.covered(ytd) ? S('rev', ytd, 'bud') : 0, up = ya.length ? chg(rev, S('rev', ya)) : NaN;
    const moved = ya.length ? c.s.statement.pl.filter(l => l.kind !== 'computed' && l.id !== 'rev').map(l => ({ l, d: S(l.id, ytd) - S(l.id, ya) })).filter(x => Math.abs(x.d) > .5).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 3) : [];
    const run = c.at(m).cash;
    return { t: 'The month on one page', html: lead(`${mL(m)} brought in <b>${F.money(rM)}</b> and ${nM >= 0 ? `kept <b>${F.money(nM)}</b>` : `ran <b>${F.money(-nM)}</b> short`}. For the year so far that is <b>${F.money(rev)}</b>${Number.isFinite(up) ? `, ${F.pct(Math.abs(up), 0)} ${up >= 0 ? 'ahead of' : 'behind'} the same months last year` : ''}.`)
      + figs([{ k: `${T.rev}, year to date`, v: F.money(rev), sub: Number.isFinite(up) ? delta(up) + ' on last year' : `${ytd.length} months` },
        c.direct ? { k: T.gm, v: F.pct(S('gp', ytd) / (rev || 1) * 100), sub: `${F.money(S('gp', ytd))} before overhead` } : { k: T.ebitda, v: F.money(S('ebitda', ytd)), sub: 'before interest and depreciation' },
        { k: T.ni, v: F.money(ni), sub: `${F.pct(ni / (rev || 1) * 100)} of ${T.rev.toLowerCase()}` },
        c.hasBs ? { k: 'Cash on hand', v: F.money(q.bal('cash', m)), sub: Number.isFinite(run) ? `${F.plural(run, 'day', 'days')} of running cost` : `at the end of ${mN(m)}` } : null])
      + h3(`${T.rev} by month`, `${F.monthsWord(c.last12.length)}, with ${T.niLc} drawn over it`)
      + columns({ values: c.last12.map(x => S('rev', [x])), line: c.last12.map(x => S('ni', [x])), labels: c.last12.map(mN), fmt: v => F.money(v), mark: c.last12.length - 1, h: 214, lineFmt: v => F.money(v) })
      + h3('What to know')
      + says([
        bud ? `The year is <b>${F.money(Math.abs(rev - bud))}</b> ${rev >= bud ? 'ahead of' : 'behind'} plan on ${esc(T.rev.toLowerCase())}.` : '',
        ...moved.map(x => `<b>${esc(x.l.name)}</b> came to ${F.money(Math.abs(x.d))} ${x.d > 0 ? 'more' : 'less'} than over the same months last year.`),
        c.hasBs && c.cl ? `For every $1 due in the next year, the company holds <b>${F.usd(c.at(m).current, { dp: 2 })}</b>.` : '',
        c.held ? `${mL(c.held)} is still open, so it is left out of this pack.` : '']) };
  },
  pl(c) {
    const { S, m, ytd, ya, q } = c, rev = S('rev', ytd) || 1, bud = c.covered(ytd);
    const lines = c.s.statement.pl.filter(l => Math.abs(S(l.id, ytd)) + Math.abs(S(l.id, ya)) + Math.abs(S(l.id, ytd, 'bud')) > .5);
    if (!lines.length) return null;
    const cols = [{ n: '' }, { n: mN(m), f: amt }, { n: `${c.year} to date`, f: amt }, { n: 'Of revenue', f: pc }, ...(bud ? [{ n: 'Plan', f: amt }] : []), ...(ya.length ? [{ n: `${Number(c.year) - 1} to date`, f: amt }, { n: 'Change' }] : [])];
    const T = table(cols, lines.map(l => ({ k: ['gp', 'oh', 'ebitda', 'ni'].includes(l.id) ? 'total' : ['rev', 'cor', 'dep', 'int', 'other'].includes(l.id) ? '' : 'sub',
      v: [esc(l.name), S(l.id, [m]), S(l.id, ytd), S(l.id, ytd) / rev * 100, ...(bud ? [S(l.id, ytd, 'bud') || null] : []), ...(ya.length ? [S(l.id, ya), delta(chg(S(l.id, ytd), S(l.id, ya)), l.kind === 'cost' || l.id === 'oh')] : [])] })));
    const kept = S('ni', ytd) / rev * 100;
    return { t: q.ind.pages && q.ind.pages['fin-pl'] && q.ind.pages['fin-pl'].name || 'Profit & loss', csv: T.csv,
      html: lead(`Of every dollar that came in this year, <b>${Math.round(Math.abs(kept))} cents</b> ${kept >= 0 ? 'was kept' : 'more than that went out'}.`) + T.html
        + h3('Where each dollar went', `share of ${c.T.rev.toLowerCase()}, year to date`)
        + bars(c.s.statement.pl.filter(l => l.kind === 'cost' && S(l.id, ytd) > .5).map(l => ({ n: l.name, v: S(l.id, ytd) / rev * 100 })).sort((a, b) => b.v - a.v).slice(0, 6), pc) };
  },
  companies(c) {
    const { q, ytd } = c, ents = q.entities.filter(e => q.scopeEntities.includes(e.id)); if (ents.length < 2 || ents.length > 5) return null;
    const one = (e, l) => q.sum(l, ytd, [e.id]), lines = c.s.statement.pl.filter(l => Math.abs(c.S(l.id, ytd)) > .5);
    const T = table([{ n: '' }, ...ents.map(e => ({ n: e.name, f: amt })), { n: 'Together', f: amt }], lines.map(l => ({ k: ['gp', 'oh', 'ebitda', 'ni'].includes(l.id) ? 'total' : '', v: [esc(l.name), ...ents.map(e => one(e, l.id)), c.S(l.id, ytd)] })), 'tight');
    const best = ents.slice().sort((a, b) => one(b, 'ni') - one(a, 'ni'))[0];
    return { t: `By ${c.s.entityWord.one}`, csv: T.csv, html: lead(`<b>${esc(best.name)}</b> kept the most this year, <b>${F.money(one(best, 'ni'))}</b> of the ${F.money(c.S('ni', ytd))} the group kept.`) + T.html
      + h3(`Who earned the ${c.T.rev.toLowerCase()}`, 'year to date') + bars(ents.map(e => ({ n: e.name, v: one(e, 'rev') })), v => F.money(v)) };
  },
  balance(c) {
    if (!c.hasBs) return null;
    const { q, m, side } = c, i = q.months.indexOf(m), prev = i > 0 ? q.months[i - 1] : '', cols = [{ n: '' }, { n: mN(m), f: amt }, ...(prev ? [{ n: mN(prev), f: amt }] : []), ...(c.yaM ? [{ n: mN(c.yaM), f: amt }, { n: 'Change', f: amt }] : [])];
    const row = (n, get, k) => ({ k, v: [n, get(m), ...(prev ? [get(prev)] : []), ...(c.yaM ? [get(c.yaM), get(m) - get(c.yaM)] : [])] });
    const of = (sd, g) => c.s.statement.bs.filter(l => l.side === sd && l.group === g && [m, prev, c.yaM].some(x => x && Math.abs(q.bal(l.id, x)) > .5)).map(l => row(esc(l.name), x => q.bal(l.id, x), 'sub'));
    const block = (t, sd, g, tot) => { const r = of(sd, g); return r.length ? [{ k: 'head', v: [t] }, ...r, ...(tot ? [row(tot, x => c.grp(sd, g, x), 'mid')] : [])] : []; };
    const T = table(cols, [...block('Current assets', 'asset', 'current', 'Total current assets'), ...block('Long-term assets', 'asset', 'long'), row('Total assets', x => side('asset', x), 'total'),
      ...block('Current liabilities', 'liab', 'current', 'Total current liabilities'), ...block('Long-term liabilities', 'liab', 'long'), row('Total liabilities', x => side('liab', x), 'mid'),
      ...block('Equity', 'equity', 'equity'), row('Total equity', x => side('equity', x), 'mid'), row('Liabilities and equity', x => side('liab', x) + side('equity', x), 'total')], 'dense');
    const gap = Math.abs(side('asset', m) - side('liab', m) - side('equity', m));
    return { t: 'Balance sheet', csv: T.csv, html: lead(`At the end of ${mL(m)} the company owned <b>${F.money(side('asset', m))}</b>, owed <b>${F.money(side('liab', m))}</b>, and the difference, <b>${F.money(side('equity', m))}</b>, belongs to its owners.`) + T.html
      + `<p class="pk-tie ${gap < 1 ? '' : 'no'}">${icon(gap < 1 ? 'check' : 'x', 13)} ${gap < 1 ? 'Assets equal liabilities plus equity, to the dollar.' : `Out by ${F.money(gap)}, which the ledger has to explain before this goes out.`}</p>` };
  },
  cashflow(c) {
    const y = c.hasBs && c.flow(c.ytd), one = c.hasBs && c.flow([c.m]); if (!y || !one) return null;
    const { q, L, B, m } = c, r = (n, k, cls = 'sub') => ({ k: cls, v: [n, one[k], y[k]] }), low = s => s.charAt(0).toLowerCase() + s.slice(1);
    const wc = FLOW.filter(l => Math.abs(y[l]) + Math.abs(one[l]) > .5).map(l => r(`Change in ${esc(low(B[l] || l))}`, l));
    const T = table([{ n: '' }, { n: mN(m), f: amt }, { n: `${c.year} to date`, f: amt }], [{ k: 'head', v: ['From running the business'] }, r(esc(L.ni), 'ni'), ...(y.dep ? [r(`${esc(L.dep)}, which costs no cash`, 'dep')] : []), ...wc, r('Cash from running the business', 'operating', 'mid'),
      { k: 'head', v: ['Spent on things that last'] }, r('Property and equipment', 'assets'), ...(Math.abs(y.other) > .5 ? [r('Other long-term assets', 'other')] : []), r(y.investing <= 0 ? 'Cash spent on things that last' : 'Cash from things that last', 'investing', 'mid'),
      ...(['debt', 'owners'].some(k => Math.abs(y[k]) + Math.abs(one[k]) > .5) ? [{ k: 'head', v: ['Lenders and owners'] }, ...(Math.abs(y.debt) + Math.abs(one.debt) > .5 ? [r('Borrowed, less repaid', 'debt')] : []), ...(Math.abs(y.owners) + Math.abs(one.owners) > .5 ? [r('Paid in by owners, less paid out', 'owners')] : []), r('Cash from lenders and owners', 'financing', 'mid')] : []),
      { k: 'total', v: ['Change in cash', one.close - one.open, y.close - y.open] }, r('Cash at the start', 'open', ''), r('Cash at the end', 'close', 'total')], 'dense');
    return { t: 'Cash flow', csv: T.csv, html: lead(`Cash went from <b>${F.money(y.open)}</b> to <b>${F.money(y.close)}</b> this year. Running the business ${y.operating >= 0 ? 'brought in' : 'used'} <b>${F.money(Math.abs(y.operating))}</b> of it.`) + T.html
      + h3('Cash at the end of each month') + columns({ values: c.last12.map(x => q.bal('cash', x)), labels: c.last12.map(mN), fmt: v => F.money(v), h: 150, mark: c.last12.length - 1 }) };
  },
  budget(c) {
    const { S, ytd, m, T } = c; if (!c.covered(ytd)) return null;
    const lines = c.s.statement.pl.filter(l => Math.abs(S(l.id, ytd, 'bud')) > .5);   // only the lines the plan has
    const R = l => { const a = S(l.id, ytd), b = S(l.id, ytd, 'bud'), am = S(l.id, [m]), bm = S(l.id, [m], 'bud'); return [esc(l.name), am, bm, am - bm, a, b, a - b, delta(chg(a, b), l.kind === 'cost' || l.id === 'oh')]; };
    const t = table([{ n: '' }, { n: mN(m), f: amt }, { n: 'Plan', f: amt }, { n: 'Over (under)', f: amt }, { n: `${c.year} to date`, f: amt }, { n: 'Plan', f: amt }, { n: 'Over (under)', f: amt }, { n: '' }], lines.map(l => ({ k: ['gp', 'oh', 'ebitda', 'ni'].includes(l.id) ? 'total' : '', v: R(l) })), 'tight');
    const gap = S('rev', ytd) - S('rev', ytd, 'bud'), hit = ytd.filter(x => S('rev', [x]) >= S('rev', [x], 'bud')).length;
    return { t: 'Against the plan', csv: t.csv, html: lead(`The year is <b>${F.money(Math.abs(gap))}</b> ${gap >= 0 ? 'ahead of' : 'behind'} plan on ${esc(T.rev.toLowerCase())}, and ${hit} of ${F.plural(ytd.length, 'month', 'months')} met it.`) + t.html
      + h3(`${T.rev} each month`, 'the grey bar behind is the plan') + columns({ values: ytd.map(x => S('rev', [x])), behind: ytd.map(x => S('rev', [x], 'bud')), labels: ytd.map(mN), fmt: v => F.money(v), h: 220 }) };
  },
  quarters(c) {
    const { q, S, T, m } = c, by = new Map();
    for (const x of q.months.filter(z => z <= m)) { const k = `Q${Math.ceil(Number(x.slice(5)) / 3)} ${x.slice(2, 4)}`; by.set(k, [...(by.get(k) || []), x]); }
    let qs = [...by].map(([n, w]) => ({ n, w })); if (qs.length && qs[0].w.length < 3) qs.shift(); qs = qs.slice(-8); if (qs.length < 3) return null;
    const part = qs[qs.length - 1].w.length < 3, line = (n, l, k = '') => ({ k, v: [esc(n), ...qs.map(x => S(l, x.w))] }), mg = (n, l) => ({ k: 'note', v: [n, ...qs.map(x => { const r = S('rev', x.w); return r ? pc(S(l, x.w) / r * 100) : ''; })] });
    const t = table([{ n: '' }, ...qs.map(x => ({ n: x.n, f: v => F.money(v) }))], [line(T.rev, 'rev'), ...(c.direct ? [line(T.gp, 'gp'), mg('Margin', 'gp')] : []), line(c.L.oh, 'oh'), line(T.ebitda, 'ebitda', 'mid'), line(T.ni, 'ni', 'total'), mg('Of revenue', 'ni')], 'tight');
    const full = part ? qs.slice(0, -1) : qs, best = full.slice().sort((a, b) => S('ni', b.w) - S('ni', a.w))[0];
    return { t: `${F.countWord(qs.length, true)} quarters`, csv: t.csv, html: lead(`<b>${esc(best.n)}</b> was the best of the last ${F.countWord(full.length)} full quarters, keeping <b>${F.money(S('ni', best.w))}</b>.${part ? ` ${qs[qs.length - 1].n} is not finished.` : ''}`)
      + h3(T.rev, `with ${T.niLc} drawn over it`) + columns({ values: qs.map(x => S('rev', x.w)), line: qs.map(x => S('ni', x.w)), labels: qs.map(x => x.n), fmt: v => F.money(v), h: 250, lineFmt: v => F.money(v) }) + t.html };
  },
  bridge(c) {
    const { S, ytd, ya, T, L } = c, st = c.s.statement.pl; if (!S('rev', ytd)) return null;
    const steps = [{ n: T.rev, v: S('rev', ytd), total: true }, ...st.filter(l => (l.kind === 'cost' || l.id === 'other') && Math.abs(S(l.id, ytd)) > .5).map(l => ({ n: l.name, v: l.id === 'other' ? S(l.id, ytd) : -S(l.id, ytd) })), { n: T.ni, v: S('ni', ytd), total: true }];
    const ch = ya.length ? [{ n: `${Number(c.year) - 1}`, v: S('ni', ya), total: true }, ...['rev', 'cor', 'oh', 'dep', 'int', 'other'].map(id => ({ n: L[id], v: (S(id, ytd) - S(id, ya)) * (['rev', 'other'].includes(id) ? 1 : -1) })).filter(x => Math.abs(x.v) > .5), { n: c.year, v: S('ni', ytd), total: true }] : null;
    const d = ch ? S('ni', ytd) - S('ni', ya) : 0;
    return { t: `From ${T.rev.toLowerCase()} to ${T.niLc}`, html: lead(`<b>${F.money(S('rev', ytd))}</b> came in this year and <b>${F.money(S('ni', ytd))}</b> was left at the end.`) + walk(steps, v => F.money(v), 300)
      + (ch ? h3('Why it changed from last year', 'the same months of each year') + lead(`${T.ni} is <b>${F.money(Math.abs(d))}</b> ${d >= 0 ? 'better' : 'worse'} than a year ago.`) + walk(ch, v => F.money(v), 270) : '') };
  },
  ratios(c) {
    if (!c.hasBs) return null; const n = c.at(c.m), p = c.yaM ? c.at(c.yaM) : {};
    const day = v => F.plural(v, 'day', 'days'), R = [['Current ratio', 'current', F.ratio, 'What it owns that turns to cash within a year, over what it owes in that year. Above 1 it can pay.'], ['Quick ratio', 'quick', F.ratio, 'The same, counting only cash and money owed to it.'],
      ['Debt to equity', 'debt', F.ratio, 'Borrowed money for each dollar the owners have in.'], ['Days of cash', 'cash', day, 'How long the cash would last if nothing more came in.'], ['Days to collect', 'collect', day, 'How long customers take to pay.'], ['Days to pay', 'pay', day, 'How long the company takes to pay its suppliers.'],
      ...(c.direct ? [[c.T.gm, 'gm', v => F.pct(v, 1), 'Of each dollar over twelve months, what is left after direct cost.']] : []), [`${c.T.ni} margin`, 'nm', v => F.pct(v, 1), 'Of each dollar over twelve months, what is kept at the end.']].filter(r => Number.isFinite(n[r[1]]) && !(['collect', 'pay'].includes(r[1]) && n[r[1]] < .5));
    if (!R.length) return null;
    const t = table([{ n: 'Measure' }, { n: mN(c.m) }, ...(c.yaM ? [{ n: mN(c.yaM) }] : [])], R.map(r => ({ v: [`<b>${esc(r[0])}</b><small>${esc(r[3])}</small>`, r[2](n[r[1]]), ...(c.yaM ? [Number.isFinite(p[r[1]]) ? r[2](p[r[1]]) : ''] : [])] })), 'tall');
    return { t: 'Strength in ratios', csv: t.csv, html: lead(Number.isFinite(n.current) ? `For every $1 due in the next year, the company holds <b>${F.usd(n.current, { dp: 2 })}</b>${Number.isFinite(n.cash) ? `, and its cash covers <b>${day(n.cash)}</b> of running cost` : ''}.` : 'What the balance sheet says about staying power.') + t.html };
  },
  units(c) {
    const { q, s, ytd, ya } = c, u = s.industry.unit; if (!c.has('ops-units') || q.data.stays) return null;
    const tot = (id, k, w) => w.reduce((t, x) => t + (q.fact(id, k, x) || 0), 0);
    const rows = q.units.map(x => { const r = tot(x.id, 'rev', ytd), k = tot(x.id, 'cor', ytd); return { x, r, k, p: tot(x.id, 'rev', ya) }; }).filter(r => r.r > .5).sort((a, b) => b.r - a.r); if (rows.length < 2) return null;
    const show = rows.slice(0, 16), rest = rows.slice(16), all = sumOf(rows, 'r'), cost = rows.some(r => r.k), line = (n, a, k = '') => { const r = sumOf(a, 'r'), g = r - sumOf(a, 'k'), p = sumOf(a, 'p'); return { k, v: [n, r, r / all * 100, ...(cost ? [g, r ? g / r * 100 : NaN] : []), ...(ya.length ? [p > .5 ? delta(chg(r, p)) : 'new'] : [])] }; };
    const t = table([{ n: u.key || u.one }, { n: c.T.rev, f: amt }, { n: 'Share', f: pc }, ...(cost ? [{ n: c.T.gp, f: amt }, { n: 'Margin', f: pc }] : []), ...(ya.length ? [{ n: 'On last year' }] : [])], [...show.map(r => line(esc(r.x.short || r.x.name), [r])), ...(rest.length ? [line(`${rest.length} more ${esc(u.many)}`, rest, 'note')] : []), line('Together', rows, 'total')], show.length > 11 ? 'tight' : '');
    const mov = rows.filter(r => r.p > .5).map(r => ({ n: r.x.short || r.x.name, d: r.r - r.p })).sort((a, b) => Math.abs(b.d) - Math.abs(a.d))[0];
    return { t: `The ${u.many}`, csv: t.csv, html: lead(`<b>${esc(rows[0].x.short || rows[0].x.name)}</b> is the largest at <b>${F.pct(rows[0].r / all * 100, 0)}</b> of ${c.T.rev.toLowerCase()}.${mov ? ` <b>${esc(mov.n)}</b> moved most on last year, ${mov.d >= 0 ? 'up' : 'down'} ${F.money(Math.abs(mov.d))}.` : ''}`) + t.html
      + (cost && rows.length <= 10 && rows.some(r => r.r - r.k > 0) ? h3('What each keeps', `${c.T.gm.toLowerCase()}, year to date`) + bars(rows.map(r => ({ n: r.x.short || r.x.name, v: (r.r - r.k) / r.r * 100 })).sort((a, b) => b.v - a.v), pc) : '') };
  },
  rentals(c) {
    const st = c.q.data.stays, pr = st && st.profit; if (!pr || !pr.rows) return null;
    const names = Object.fromEntries((st.properties || []).map(p => [p.id, p.name])), w = c.last12, keys = uniq(pr.rows.flatMap(r => Object.values(r.months || {}).flatMap(o => (o && typeof o === 'object' ? Object.keys(o) : []))));
    const val = (r, k) => w.reduce((t, x) => t + (((r.months || {})[x] || {})[k] || 0), 0), inc = ['income', 'in', 'rev'].find(k => keys.includes(k)), net = ['net', 'profit', 'ni', 'kept'].find(k => keys.includes(k)); if (!inc) return null;
    const rows = pr.rows.filter(r => names[r.p] || r.name).map(r => ({ n: names[r.p] || r.name, a: val(r, inc), b: net ? val(r, net) : NaN })).filter(r => Math.abs(r.a) > .5).sort((a, b) => b.a - a.a); if (rows.length < 2) return null;
    const t = table([{ n: st.unitOne || 'Rental' }, { n: 'Earned', f: amt }, ...(net ? [{ n: 'Kept', f: amt }] : [])], [...rows.map(r => ({ v: [esc(r.n), r.a, ...(net ? [r.b] : [])] })), { k: 'total', v: ['Together', sumOf(rows, 'a'), ...(net ? [sumOf(rows, 'b')] : [])] }]);
    return { t: `The ${st.unit || 'rentals'}`, csv: t.csv, html: lead(`<b>${esc(rows[0].n)}</b> earned the most over ${F.monthsWord(w.length)}.`) + t.html + h3('Side by side') + bars(rows.map(r => ({ n: r.n, v: r.a })), v => F.money(v)) };
  },
  changed(c) {
    const { S, inQ, before, T } = c; if (inQ.length !== before.length || !inQ.length) return null;
    const lines = c.s.statement.pl.filter(l => Math.abs(S(l.id, inQ)) + Math.abs(S(l.id, before)) > .5), nm = w => (w.length === 1 ? mN(w[0]) : `${mN(w[0]).slice(0, 3)} to ${mN(w[w.length - 1])}`);
    const t = table([{ n: '' }, { n: nm(inQ), f: amt }, { n: nm(before), f: amt }, { n: 'Difference', f: amt }, { n: '' }], lines.map(l => { const a = S(l.id, inQ), b = S(l.id, before); return { k: ['gp', 'oh', 'ebitda', 'ni'].includes(l.id) ? 'total' : '', v: [esc(l.name), a, b, a - b, delta(chg(a, b), l.kind === 'cost' || l.id === 'oh')] }; }));
    const steps = [{ n: 'Before', v: S('ni', before), total: true }, ...['rev', 'cor', 'oh', 'dep', 'int', 'other'].map(id => ({ n: c.L[id], v: (S(id, inQ) - S(id, before)) * (['rev', 'other'].includes(id) ? 1 : -1) })).filter(x => Math.abs(x.v) > .5), { n: 'Now', v: S('ni', inQ), total: true }], d = S('ni', inQ) - S('ni', before);
    return { t: 'What changed this quarter', csv: t.csv, html: lead(`${T.ni} ${d >= 0 ? 'rose' : 'fell'} by <b>${F.money(Math.abs(d))}</b> against the ${inQ.length === 1 ? 'month' : `${F.countWord(inQ.length)} months`} before.`) + walk(steps, v => F.money(v), 260) + t.html };
  },
  certificate(c) {
    if (!c.hasBs) return null; const n = c.at(c.m), t = table([{ n: 'Measure' }, { n: `At ${mN(c.m)}` }, { n: 'Your agreement asks for' }, { n: 'Met' }],
      [['Current ratio', F.ratio(n.current), n.current], ['Debt to equity', F.ratio(n.debt), n.debt], ['Days of cash', F.num(n.cash), n.cash], [`${c.T.ni}, twelve months`, F.money(c.S('ni', c.q.window('ttm', c.m))), 1]].filter(r => Number.isFinite(r[2])).map(r => ({ v: [esc(r[0]), r[1], '<i class="pk-line"></i>', '<i class="pk-box"></i>'] })), 'tall');
    return { t: 'Certificate', html: lead(`These statements cover <b>${esc(c.co)}</b> for the ${F.monthsWord(c.ytd.length)} ending <b>${mL(c.m)}</b>. They were prepared from ${esc(c.src)}${c.open ? ' and this month is not signed off yet' : ', and every month in them is signed off'}.`)
      + `<div class="pk-cert"><p>I have read the statements in this package. To the best of my knowledge they present the financial position of ${esc(c.co)} fairly for the period shown, and no event of default has occurred that is not described in an attached note.</p>
        <div class="pk-signs"><div><i></i><span>Signature</span></div><div><i></i><span>Name and title</span></div><div><i></i><span>Date</span></div></div></div>`
      + h3('Measures to test', 'write in what the loan agreement requires') + t.html + h3('Notes', 'anything the bank should know') + '<div class="pk-notes"></div>' };
  },
  capital(c) {
    if (!c.hasBs || !c.last12.some(x => c.q.bal('cd', x) + c.q.bal('ltd', x) > .5)) return null;
    const { q, last12, m } = c, D = x => q.bal('cd', x) + q.bal('ltd', x), E = x => c.side('equity', x), w = q.window('ttm', m), eb = c.S('ebitda', w), it = c.S('int', w), a = last12[0];
    const t = table([{ n: '' }, { n: mN(m), f: amt }, { n: mN(a), f: amt }, { n: 'Change', f: amt }], [['Due within a year', x => q.bal('cd', x), 'sub'], ['Due later', x => q.bal('ltd', x), 'sub'], ['Total debt', D, 'mid'], ['Equity', E, 'mid'], ['Debt and equity', x => D(x) + E(x), 'total']].map(([n, g, k]) => ({ k, v: [n, g(m), g(a), g(m) - g(a)] })));
    return { t: 'Debt and equity', csv: t.csv, html: lead(`Debt stands at <b>${F.money(D(m))}</b>, ${D(m) <= D(a) ? 'down' : 'up'} <b>${F.money(Math.abs(D(m) - D(a)))}</b> since ${mL(a)}.`)
      + figs([{ k: 'Debt', v: F.money(D(m)) }, { k: 'Equity', v: F.money(E(m)) }, eb > 0 ? { k: `Debt to ${c.T.ebitda}`, v: F.ratio(D(m) / eb), sub: 'over twelve months' } : null, it > .5 ? { k: 'Interest covered', v: F.ratio(eb / it), sub: `${c.T.ebitda} over interest` } : null]) + t.html
      + h3('Debt, month by month') + columns({ values: last12.map(D), labels: last12.map(mN), fmt: v => F.money(v), h: 200, mark: last12.length - 1 }) };
  },
  spending(c) {
    const { S, ytd, ya } = c, rows = c.s.statement.pl.filter(l => l.kind === 'cost' && S(l.id, ytd) > .5).map(l => ({ l, v: S(l.id, ytd), p: S(l.id, ya) })).sort((a, b) => b.v - a.v); if (rows.length < 2) return null;
    const all = sumOf(rows, 'v'), t = table([{ n: '' }, { n: `${c.year} to date`, f: amt }, { n: 'Share', f: pc }, ...(ya.length ? [{ n: `${Number(c.year) - 1} to date`, f: amt }, { n: 'Change' }] : [])], [...rows.map(r => ({ v: [esc(r.l.name), r.v, r.v / all * 100, ...(ya.length ? [r.p, delta(chg(r.v, r.p), true)] : [])] })), { k: 'total', v: ['Total spending', all, 100, ...(ya.length ? [sumOf(rows, 'p'), delta(chg(all, sumOf(rows, 'p')), true)] : [])] }]);
    return { t: 'Where the money went', csv: t.csv, html: lead(`<b>${esc(rows[0].l.name)}</b> takes <b>${F.pct(rows[0].v / all * 100, 0)}</b> of everything spent this year.`) + bars(rows.map(r => ({ n: r.l.name, v: r.v / all * 100 })), pc) + t.html };
  },
  enrollment(c) {
    const { q, m, ytd } = c, U = q.units.map(u => ({ u, e: q.fact(u.id, 'enrolled', m), k: q.fact(u.id, 'capacity', m), r: ytd.reduce((t, x) => t + (q.fact(u.id, 'rev', x) || 0), 0) })).filter(r => Number.isFinite(r.e)); if (!U.length) return null;
    const e = sumOf(U, 'e'), k = sumOf(U, 'k'), money = c.S('rev', ytd), mo = c.last12.map(x => q.units.reduce((t, u) => t + (q.fact(u.id, 'enrolled', x) || 0), 0));
    const t = table([{ n: c.s.industry.unit.key || c.s.industry.unit.one }, { n: 'Students', f: num }, { n: 'Seats', f: num }, { n: 'Filled', f: pc }, { n: 'Open seats', f: num }], [...U.map(r => ({ v: [esc(r.u.name), r.e, r.k, r.k ? r.e / r.k * 100 : NaN, r.k - r.e] })), { k: 'total', v: ['Together', e, k, k ? e / k * 100 : NaN, k - e] }], U.length > 11 ? 'tight' : '');
    return { t: 'Enrollment', csv: t.csv, html: lead(`<b>${num(e)}</b> students fill <b>${pc(k ? e / k * 100 : NaN)}</b> of the seats. State funding follows them, so an empty seat is money that does not come.`) + figs([{ k: 'Students', v: num(e) }, { k: 'Open seats', v: num(k - e) }, { k: 'Revenue per student', v: F.money(money / (e || 1) * 12 / ytd.length), sub: 'at a full year\'s pace' }]) + t.html
      + h3('Students each month') + columns({ values: mo, labels: c.last12.map(mN), fmt: num, h: 160, mark: mo.length - 1 }) };
  },
  grants(c) {
    const G = c.q.data.grants; if (!G || !G.length) return null; const left = g => g.award - g.spent - g.committed;
    const t = table([{ n: 'Award' }, { n: 'Awarded', f: amt }, { n: 'Spent', f: amt }, { n: 'Committed', f: amt }, { n: 'Remaining', f: amt }, { n: 'Used', f: pc }], [...G.map(g => ({ v: [`<b>${esc(g.name)}</b><small>${esc(g.for)}</small>`, g.award, g.spent, g.committed, left(g), g.spent / g.award * 100] })), { k: 'total', v: ['Together', sumOf(G, 'award'), sumOf(G, 'spent'), sumOf(G, 'committed'), G.reduce((a, g) => a + left(g), 0), sumOf(G, 'spent') / sumOf(G, 'award') * 100] }], 'tall');
    const slow = G.slice().sort((a, b) => a.spent / a.award - b.spent / b.award)[0];
    return { t: 'Every award', csv: t.csv, html: lead(`<b>${F.money(sumOf(G, 'spent'))}</b> of <b>${F.money(sumOf(G, 'award'))}</b> is spent. <b>${esc(slow.name)}</b> is furthest behind, at ${pc(slow.spent / slow.award * 100)}.`) + t.html + h3('How far each has gone', 'spent, as a share of the award') + bars(G.map(g => ({ n: g.name, v: g.spent / g.award * 100 })), pc, 100) };
  },
  grantuse(c) {
    const G = c.q.data.grants; if (!G || !G.length) return null; const cats = uniq(G.flatMap(g => Object.keys(g.by || {}))); if (!cats.length) return null;
    const t = table([{ n: 'Cost category' }, ...G.map(g => ({ n: g.name, f: amt })), { n: 'Together', f: amt }], [...cats.map(k => ({ v: [esc(k), ...G.map(g => g.by[k] || 0), G.reduce((a, g) => a + (g.by[k] || 0), 0)] })), { k: 'total', v: ['Spent', ...G.map(g => g.spent), sumOf(G, 'spent')] }], 'tight');
    const claimed = sumOf(G, 'claimed');
    return { t: 'Spending by allowable cost', csv: t.csv, html: lead(`Reimbursement has been requested for <b>${F.money(claimed)}</b>, which leaves <b>${F.money(sumOf(G, 'spent') - claimed)}</b> spent and not yet claimed.`) + t.html + h3('Asked for against spent') + bars(G.map(g => ({ n: g.name, v: g.claimed / g.spent * 100 })), pc, 100) };
  },
  trial(c) {
    if (!c.hasBs) return null; const { q, S, m, ytd } = c, rows = []; let dr = 0, cr = 0;
    const post = (n, v, debit) => { if (Math.abs(v) < .5) return; const d = debit === v > 0; if (d) dr += Math.abs(v); else cr += Math.abs(v); rows.push({ v: [esc(n), d ? Math.abs(v) : '', d ? '' : Math.abs(v)] }); };
    c.s.statement.bs.filter(l => l.id !== 'cy').forEach(l => post(l.name, q.bal(l.id, m), l.side === 'asset'));
    c.s.statement.pl.filter(l => l.kind !== 'computed' && !['gp', 'oh', 'ebitda', 'ni'].includes(l.id)).forEach(l => post(l.name, S(l.id, ytd), l.kind === 'cost'));
    if (Math.abs(dr - cr) > 2) return null;
    const t = table([{ n: 'Account' }, { n: 'Debit', f: amt }, { n: 'Credit', f: amt }], [...rows, { k: 'total', v: ['Total', dr, cr] }], 'tight');
    return { t: 'Trial balance', csv: t.csv, html: lead(`Debits and credits both come to <b>${F.exact(dr)}</b> at the end of ${mL(m)}.`) + t.html };
  },
  assets(c) {
    const { q, S, last12, m } = c, i = q.months.indexOf(last12[0]); if (!c.hasBs || i < 1 || !q.bal('fa', m)) return null;
    const rows = last12.map((x, k) => { const a = q.months[i + k - 1], d = S('dep', [x]); return { x, o: q.bal('fa', a), d, add: q.bal('fa', x) - q.bal('fa', a) + d, z: q.bal('fa', x) }; });
    const t = table([{ n: 'Month' }, { n: 'At the start', f: amt }, { n: 'Added', f: amt }, { n: 'Depreciation', f: v => amt(-v) }, { n: 'At the end', f: amt }], [...rows.map(r => ({ v: [mL(r.x), r.o, r.add, r.d, r.z] })), { k: 'total', v: ['Twelve months', rows[0].o, sumOf(rows, 'add'), sumOf(rows, 'd'), rows[rows.length - 1].z] }]);
    return { t: 'Property and equipment', csv: t.csv, html: lead(`<b>${F.money(sumOf(rows, 'add'))}</b> was added over the year and <b>${F.money(sumOf(rows, 'd'))}</b> was written down.`) + t.html };
  },
  visitors(c) {
    const T = c.q.data.tourism; if (!T || !T.monthly || !c.has('ops-second')) return null; const R = w => T.monthly.filter(r => w.includes(r.m)), a = R(c.ytd), b = R(c.ya); if (!a.length) return null;
    const mean = (r, k) => (r.length ? sumOf(r, k) / r.length : NaN), rows = [['Room nights booked', r => sumOf(r, 'groupNights') + sumOf(r, 'corpNights'), num], ['Contracts signed', r => sumOf(r, 'groupContracts') + sumOf(r, 'corpContracts'), num], ['Room revenue from those contracts', r => sumOf(r, 'groupRevenue') + sumOf(r, 'corpRevenue'), amt], ['Hotel occupancy, average', r => mean(r, 'occupancy'), pc], ['Short-term rental occupancy, average', r => mean(r, 'strOccupancy'), pc], ['Short-term rental revenue', r => sumOf(r, 'strRevenue'), amt], ['Pages read on the site', r => sumOf(r, 'pageViews'), num], ['Videos watched', r => sumOf(r, 'videoViews'), num]].filter(r => r[1](a) > 0);
    const t = table([{ n: '' }, { n: `${c.year} to date` }, ...(b.length ? [{ n: `${Number(c.year) - 1} to date` }, { n: 'Change' }] : [])], rows.map(r => ({ v: [esc(r[0]), r[2](r[1](a)), ...(b.length ? [r[2](r[1](b)), delta(chg(r[1](a), r[1](b)))] : [])] })));
    const nights = c.last12.map(x => sumOf(R([x]), 'groupNights') + sumOf(R([x]), 'corpNights')), F6 = (T.visitors && T.visitors.facts) || [];
    return { t: 'Visitors and rooms', csv: t.csv, html: lead(`The office booked <b>${num(rows[0][1](a))}</b> room nights so far this year.`) + columns({ values: nights, labels: c.last12.map(mN), fmt: num, h: 190, mark: nights.length - 1 }) + t.html + (F6.length ? h3('Who comes', T.visitors.source || '') + `<div class="pk-who">${F6.slice(0, 6).map(f => `<div><b>${esc(f.v)}</b><span>${esc(f.k)}</span></div>`).join('')}</div>` : '') };
  },
  campaign(c) {
    const T = c.q.data.tourism; if (!T || !T.channels || !c.has('ops-marketing')) return null; const rows = uniq(T.channels.map(r => r.channel)).map(n => { const r = T.channels.filter(x => x.channel === n && c.ytd.includes(x.m)); return { n, i: sumOf(r, 'impressions'), k: sumOf(r, 'clicks'), s: sumOf(r, 'spend') }; }).filter(r => r.i || r.s).sort((a, b) => b.i - a.i); if (!rows.length) return null;
    const line = (n, i, k, s, cls = '') => ({ k: cls, v: [n, i, k, i ? k / i * 100 : NaN, s, s && i ? F.exact(s / i * 1000, 2) : ''] }), I = sumOf(rows, 'i'), S = sumOf(rows, 's');
    const t = table([{ n: 'Channel' }, { n: 'Seen', f: num }, { n: 'Clicks', f: num }, { n: 'Click rate', f: v => F.pct(v, 2) }, { n: 'Spent', f: amt }, { n: 'Per thousand' }], [...rows.map(r => line(esc(r.n), r.i, r.k, r.s)), line('Together', I, sumOf(rows, 'k'), S, 'total')]);
    const mo = c.last12.map(x => sumOf(T.channels.filter(r => r.m === x), 'impressions'));
    return { t: 'Reach by channel', csv: t.csv, html: lead(`Ads were seen <b>${num(I)}</b> times this year for <b>${F.money(S)}</b>. <b>${esc(rows[0].n)}</b> reached the most people.`) + t.html + h3('Times seen, month by month') + columns({ values: mo, labels: c.last12.map(mN), fmt: v => (v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : Math.round(v / 1e3) + 'K'), h: 190, mark: mo.length - 1 })
      + (T.topPages && T.topPages.length ? h3('What people read on the site') + bars(T.topPages.map(p => ({ n: p.name, v: p.share * 100 })), v => F.pct(v, 0)) : '') };
  },
  events(c) {
    const G = c.q.data.programs; if (!G || !G.monthly || !c.has('ops-events')) return null; const R = w => G.monthly.filter(r => w.includes(r.m)), a = R(c.ytd), b = R(c.ya); if (!sumOf(a, 'events')) return null;
    const list = (G.events || []).filter(e => c.last12.includes(e.m)).sort((x, y) => (y.attendees || 0) - (x.attendees || 0)).slice(0, 10), mo = c.last12.map(x => sumOf(R([x]), 'attendees'));
    const t = table([{ n: 'Best attended, last twelve months' }, { n: 'When' }, { n: 'Attended', f: num }, { n: 'Businesses', f: num }], list.map(e => ({ v: [esc(e.name), mL(e.m), e.attendees, e.businesses] })));
    return { t: 'Events and who came', csv: t.csv, html: lead(`<b>${num(sumOf(a, 'attendees'))}</b> people came to <b>${num(sumOf(a, 'events'))}</b> events so far this year${sumOf(b, 'attendees') ? `, against ${num(sumOf(b, 'attendees'))} over the same months last year` : ''}.`) + h3('People through the door, month by month') + columns({ values: mo, labels: c.last12.map(mN), fmt: num, h: 210, mark: mo.length - 1 }) + (list.length ? t.html : '') };
  },
  projects(c) {
    if (c.q.ind.id !== 'econdev' || !c.has('ops-units')) return null; const U = c.q.units.map(u => ({ u, c: c.q.fact(u.id, 'capex', c.m), j: c.q.fact(u.id, 'jobs', c.m) })).filter(r => r.c || r.j).sort((a, b) => (b.c || 0) - (a.c || 0)); if (!U.length) return null;
    const t = table([{ n: 'Project' }, { n: 'Stage' }, { n: 'Investment', f: v => F.money(v) }, { n: 'Jobs', f: num }], [...U.slice(0, 20).map(r => ({ v: [esc(r.u.name), esc(r.u.status || ''), r.c || '', r.j || ''] })), { k: 'total', v: [`${U.length} projects`, '', sumOf(U, 'c'), sumOf(U, 'j')] }], U.length > 11 ? 'tight' : '');
    return { t: 'Investment and jobs', csv: t.csv, html: lead(`<b>${F.plural(U.length, 'project', 'projects')}</b> bring <b>${F.money(sumOf(U, 'c'))}</b> of investment and <b>${num(sumOf(U, 'j'))}</b> jobs. The figures are the companies' own announcements.`) + t.html };
  },
};

/* what goes in each pack. A page that cannot be made for this company simply is not there. */
const HOLDS = {
  default: { monthly: ['summary', 'pl', 'companies', 'balance', 'cashflow', 'budget', 'units', 'rentals'], owner: ['summary', 'changed', 'budget', 'units', 'rentals', 'balance', 'ratios'], lender: ['certificate', 'pl', 'balance', 'cashflow', 'capital', 'ratios'], board: ['summary', 'quarters', 'bridge', 'ratios'] },
  education: { monthly: ['summary', 'budget', 'spending', 'cashflow', 'enrollment'], lender: ['certificate', 'pl', 'balance', 'enrollment', 'ratios'], owner: ['trial', 'pl', 'balance', 'assets', 'spending'], board: ['grants', 'grantuse'] },
  econdev: { monthly: ['summary', 'visitors', 'projects', 'budget'], lender: ['certificate', 'pl', 'spending', 'visitors'], owner: ['campaign', 'visitors'], board: ['visitors', 'projects', 'quarters', 'spending'] },
};
const DEFAULTS = [
  { id: 'monthly', name: 'Monthly reporting pack', icon: 'doc', who: 'The finance team', what: 'Everything the month needs, issued after it closes.' },
  { id: 'owner', name: 'Owner report', icon: 'people', who: 'The owner', what: 'What changed, against the plan, in plain words.' },
  { id: 'lender', name: 'Lender package', icon: 'lock', who: 'The bank', what: 'Finished statements, with a certificate to sign.' },
  { id: 'board', name: 'Board summary', icon: 'bars', who: 'The board', what: 'The long view: two years and the bridge.' },
];

/* every pack this company can issue, its pages already made */
export function packs(q, s) {
  const c = facts(q, s), H = HOLDS[q.ind.id] || HOLDS.default;
  return (s.industry.packs || DEFAULTS).map(p => ({ ...p, c, pages: (Array.isArray(p.pages) ? p.pages : H[p.id] || []).filter(id => P[id]).map(id => { const x = P[id](c); return x ? { id, ...x } : null; }).filter(Boolean) })).filter(p => p.pages.length);
}

const pal = s => { const p = s.data.brand.palette, ok = v => (/^#[0-9a-f]{3,8}$/i.test(v || '') ? v : '#176599'); return `--pk-a:${ok(p.accent)};--pk-d:${ok(p.accentDeep)};--pk-l:${ok(p.accentLift)};--pk-t:${ok(p.tint)};--pk-n:${ok(p.navy)}`; };
const mark = (s, size) => (s.data.brand.logo ? `<img src="${esc(s.data.brand.logo)}" alt="">` : brandMark(s.data.brand, size));
const period = c => (c.ytd.length > 1 ? `${F.monthName(c.ytd[0], true).split(' ')[0]} to ${mL(c.m)}` : mL(c.m));
const state = c => (c.open ? 'Draft: not signed off yet' : c.q.reconClose ? `Reconciled through ${mL(c.m)}` : c.q.calendarClose ? `Complete through ${mL(c.m)}` : `Signed off through ${mL(c.m)}`);

/* the letter pages: a cover, then one page a subject */
export function sheets(p, s) {
  const { c } = p, n = p.pages.length + 1, sample = c.q.data.meta.notice || (s.tenant && s.tenant.sample);
  const cover = `<section class="pk pk-cover" style="${pal(s)}"><div class="pk-c-top"><span class="pk-c-mark">${mark(s, 54)}</span><span>${esc(state(c))}</span></div>
    ${s.data.brand.motif ? `<img class="pk-c-motif" src="${esc(s.data.brand.motif)}" alt="">` : ''}
    <div class="pk-c-t"><small>${esc(period(c))}</small><h1>${esc(p.name)}</h1><p>${esc(c.co)}</p></div>
    <ol class="pk-c-in">${p.pages.map((x, i) => `<li><span>${esc(x.t)}</span><i></i><b>${i + 2}</b></li>`).join('')}</ol>
    <div class="pk-c-foot"><span>Read from ${esc(c.src)}</span><span>${sample ? 'Sample figures' : `Prepared for ${esc((p.who || 'the reader').replace(/^The /, 'the '))}`}</span></div></section>`;
  return [cover, ...p.pages.map((x, i) => `<section class="pk" style="${pal(s)}"><header><span class="pk-mark">${mark(s, 24)}</span><b>${esc(c.co)}</b><span>${esc(p.name)} · ${esc(mL(c.m))}</span></header>
    <h2>${esc(x.t)}</h2><div class="pk-b">${x.html}</div><footer><span>${esc(state(c))}${sample ? '. Sample figures' : ''}</span><span>${i + 2} of ${n}</span></footer></section>`)];
}

/* ----------------------------------------------------- on the dashboard */

/* the three statements side by side, and the two figures that lock them together */
export function trio(q, s) {
  const c = facts(q, s), { S, ytd, L, side, m } = c, f = c.hasBs && c.flow(ytd), r = (n, v, k = '') => `<div class="st-r ${k}"><span>${esc(n)}</span><b>${F.money(v)}</b></div>`;
  const card = (t, sub, body, go) => `<div class="st-c"><div class="st-h"><b>${t}</b><span>${sub}</span></div>${body}${c.has(go) ? `<button class="st-go" data-act="go" data-arg="${go}">Open it ${icon('arrow', 13)}</button>` : ''}</div>`;
  const pl = card('What was earned', esc(period(c)), r(L.rev, S('rev', ytd)) + (c.direct ? r(L.cor, -S('cor', ytd)) + r(L.gp, S('gp', ytd), 'mid') : '') + r(L.oh, -S('oh', ytd)) + (Math.abs(S('dep', ytd)) + Math.abs(S('int', ytd)) + Math.abs(S('other', ytd)) > .5 ? r('Depreciation, interest and other', S('ni', ytd) - S('ebitda', ytd)) : '') + r(L.ni, S('ni', ytd), 'tie a'), 'fin-pl');
  if (!c.hasBs) return { html: `<div class="st-trio one">${pl}</div>`, c };
  const bs = card('What is owned and owed', `at the end of ${esc(mL(m))}`, r('Cash', q.bal('cash', m), 'tie b') + r('Everything else owned', side('asset', m) - q.bal('cash', m)) + r('Owed to others', -side('liab', m)) + r('Left for the owners', side('equity', m), 'mid') + (Math.abs(q.bal('cy', m) - S('ni', ytd)) < 1 ? r('Of which earned this year', q.bal('cy', m), 'tie a') : ''), 'fin-balance');
  const cf = f ? card('Where the cash went', esc(period(c)), r('Cash at the start', f.open) + r('From running the business', f.operating) + r(f.investing > 0 ? 'From things that last' : 'Spent on things that last', f.investing) + (Math.abs(f.financing) > .5 ? r('Lenders and owners', f.financing) : '') + r('Cash at the end', f.close, 'tie b'), 'fin-cash') : '';
  return { html: `<div class="st-trio${f ? '' : ' two'}">${pl}${bs}${cf}</div>`, c };
}

/* one pack on the page: the document itself, fanned out, and what is in it */
export function card(p, s) {
  const sh = sheets(p, s), pick = [0, 1, Math.min(2, sh.length - 1)], fan = uniq(pick).reverse();
  return `<article class="pkc"><button class="pkc-desk n${fan.length}" style="${pal(s)}" data-act="open-pack" data-arg="${esc(p.id)}" aria-label="Read the ${esc(p.name)}">${fan.map(i => `<span class="pkc-s s${i}" aria-hidden="true" inert>${sh[i]}</span>`).join('')}<em>Read it</em></button>
    <div class="pkc-b"><div class="pkc-h"><b>${esc(p.name)}</b><span>${p.who ? `For ${esc(p.who.replace(/^The /, 'the '))}. ` : ''}${esc(p.what)}</span></div>
      <ol>${p.pages.map((x, i) => `<li><button data-act="open-pack" data-arg="${esc(p.id)}:${i + 1}"><i>${i + 2}</i>${esc(x.t)}</button></li>`).join('')}</ol>
      <div class="pkc-do"><button class="btn primary sm" data-act="print-pack" data-arg="${esc(p.id)}">${icon('print', 14)} Print or save as PDF</button>
        <button class="btn sm" data-act="export-pack" data-arg="${esc(p.id)}">${icon('download', 14)} Figures as CSV</button></div></div></article>`;
}

let back = null;
export function close() { const r = document.getElementById('pk-read'); if (!r) return; r.remove(); document.documentElement.classList.remove('pk-reading'); if (back && back.isConnected) back.focus(); back = null; }
/* the reader: every page full size, with the contents beside it */
export function open(q, s, arg) {
  const [id, at] = String(arg).split(':'), p = packs(q, s).find(x => x.id === id); if (!p) return;
  close(); back = document.activeElement;
  const r = document.createElement('div'); r.id = 'pk-read'; r.setAttribute('role', 'dialog'); r.setAttribute('aria-modal', 'true'); r.setAttribute('aria-label', p.name);
  const sh = sheets(p, s);
  r.innerHTML = `<div class="pkr-bar"><b>${esc(p.name)}</b><span>${esc(p.c.co)}, ${esc(period(p.c))}</span>
      <button class="btn primary sm" data-act="print-pack" data-arg="${esc(id)}">${icon('print', 14)} Print or save as PDF</button><button class="btn sm" data-act="close-pack" id="pkr-x">Close</button></div>
    <div class="pkr-in"><nav>${['Cover', ...p.pages.map(x => x.t)].map((t, i) => `<button data-act="pack-to" data-arg="${i}"><i>${i + 1}</i>${esc(t)}</button>`).join('')}</nav><div class="pkr-pages">${sh.map(h => `<div class="pkr-p">${h}</div>`).join('')}</div></div>`;
  document.body.appendChild(r); document.documentElement.classList.add('pk-reading');
  const pages = [...r.querySelectorAll('.pkr-p')], nav = [...r.querySelectorAll('nav button')], box = r.querySelector('.pkr-pages');
  const fit = () => { if (!r.isConnected) { removeEventListener('resize', fit); return; } r.style.setProperty('--pk-z', Math.min(1.05, (box.clientWidth - 32) / 816).toFixed(3)); };
  addEventListener('resize', fit); fit();
  const seen = () => { const y = box.getBoundingClientRect().top + 120; let k = 0; pages.forEach((x, i) => { if (x.getBoundingClientRect().top <= y) k = i; }); if (box.scrollTop + box.clientHeight >= box.scrollHeight - 4) k = pages.length - 1; nav.forEach((b, i) => b.setAttribute('aria-current', String(i === k))); };
  box.addEventListener('scroll', seen, { passive: true }); to(Number(at) || 0, true); seen();
  document.getElementById('pkr-x').focus();
}
export function to(i, now = false) { const p = document.querySelectorAll('#pk-read .pkr-p')[Number(i)], box = document.querySelector('#pk-read .pkr-pages'); if (p) box.scrollTo({ top: p.offsetTop - box.offsetTop - 16, behavior: now || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); }

export function print(q, s, id) {
  const p = packs(q, s).find(x => x.id === id); if (!p) return;
  const el = document.createElement('div'); el.id = 'pack-print';
  /* the paper is letter, upright and edge to edge, only while a pack prints */
  el.innerHTML = `<style>@page { size: letter portrait; margin: 0; @bottom-right { content: none; } }</style>${sheets(p, s).join('')}`;
  document.body.appendChild(el); document.body.classList.add('printing-pack');
  const title = document.title; document.title = `${p.c.co} ${p.name} ${mL(p.c.m)}`;   // the file name the browser offers
  const done = () => { document.title = title; document.body.classList.remove('printing-pack'); el.remove(); removeEventListener('afterprint', done); };
  addEventListener('afterprint', done);
  const imgs = [...el.querySelectorAll('img')].map(i => (i.complete ? null : i.decode().catch(() => null)));
  Promise.all(imgs).then(() => window.print());
  setTimeout(() => { if (el.isConnected) done(); }, 60000);   // a browser that never says it finished
}
/* for the gate: the statements as the packs state them, so it can ask whether they lock together */
export function locks(q, s) { const c = facts(q, s), f = c.hasBs && c.flow(c.ytd); return { month: c.m, held: c.held, gap: c.side('asset', c.m) - c.side('liab', c.m) - c.side('equity', c.m), cash: f ? f.open + f.operating + f.investing + f.financing - f.close : 0, page: f && (q.data.cash || []).length && q.scopeEntities.length === q.entities.length ? q.data.cash.filter(r => c.ytd.includes(r.m)).reduce((t, r) => t + r.operating, 0) - f.operating : 0 }; }
/* the same pages as rows for a spreadsheet */
export function rows(q, s, id) {
  const p = packs(q, s).find(x => x.id === id); if (!p) return null;
  return { month: p.c.m, rows: [[p.c.co, p.name], [period(p.c)], [state(p.c)], ...p.pages.filter(x => x.csv).flatMap(x => [[], [x.t], ...x.csv])] };
}
