/* The sheet of facts Elevate AI answers from: everything a view could show its person, as plain named figures.
   Built from the same engine every tile reads (query.js), and from nothing that needs a page, so the dashboard
   builds it in the browser (ask.js) and the portal builds the same sheet on the server for an outside assistant
   the owner has connected (tenant/portal/functions/_mcp.js). One sheet, so the two can never disagree. */
import * as F from './fmt.js?v=d33d7d47ef';
import { DAY, D, live, measure, sessionsMeasure } from './staymath.js?v=d33d7d47ef';
import { readMarketing, move } from './mktmath.js?v=d33d7d47ef';

const r0 = v => (Number.isFinite(v) ? Math.round(v * 100) / 100 : null);
const PERIODS = [['month', m => F.monthName(m, true)], ['ytd', m => `${m.slice(0, 4)} year to date, through ${F.monthName(m, true)}`], ['ttm', m => `the 12 months ending ${F.monthName(m, true)}`]];
const UNIT = { usd: 'money', pct: 'percent', num: 'count', days: 'days', x: 'ratio' };

/* the most the sheet may hold: the portal reads a little more than this at once (_ask.js) */
const ROOM = 20000;
const nm = v => String(v || '').slice(0, 60);
const day = t => new Date(t).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const at = (y, m) => Date.UTC(y, m, 1);

/* A host's rentals (Matt, 2026-12-22, on asking which of his rentals was doing best this winter: "why cant Elevate AI
   answer questions like this"). The sheet held the books and the units, and a rental is neither, so nothing about one
   ever reached the answer. The rankings are worked out here, best first, for the stretches people ask about, because a
   model handed raw bookings adds them up wrong. No guest is named: this sheet also answers an outside assistant. */
function rentals(st) {
  const props = st.properties, last = D(st.asOf) + DAY, now = new Date(D(st.asOf)), y = now.getUTCFullYear(), m = now.getUTCMonth();
  const first = Math.min(...st.bookings.filter(live).map(b => D(b.in)));
  const s0 = Math.floor(((m + 1) % 12) / 3) * 3 - 1;                       // the season's first month: -1 (December), 2, 5, 8
  const sy = m === 11 ? y + 1 : y;                                          // December belongs to the winter that follows it
  const season = (yy, k) => { const a = at(yy, k), z = at(yy, k + 3), da = new Date(a), dz = new Date(z - DAY), n = ['Winter', 'Spring', 'Summer', 'Fall'][(((k + 1) / 3) % 4 + 4) % 4];
    const w = da.getUTCFullYear() === dz.getUTCFullYear() ? String(dz.getUTCFullYear()) : `${da.getUTCFullYear()} to ${dz.getUTCFullYear()}`;
    return [`${n} ${w} (${F.monthName(new Date(a).toISOString().slice(0, 7), true)} through ${F.monthName(dz.toISOString().slice(0, 7), true)})`, a, z]; };
  const spans = [[...season(sy, s0), 'this season'], [...season(sy - 1, s0), 'the same season a year earlier'], [...season(sy, s0 - 3), 'last season'], [...season(sy, s0 + 3), 'next season'],
    [F.monthName(st.asOf.slice(0, 7), true), at(y, m), at(y, m + 1), 'this month'], [`${y} so far, through ${day(last - DAY)}`, at(y, 0), last, 'this year to date'],
    [`${y - 1}, the full year`, at(y - 1, 0), at(y, 0), 'last year'], [`the 12 months through ${day(last - DAY)}`, last - 365 * DAY, last, 'last 12 months']];
  const row = r => ({ bookings: r0(r.gross), nightsBooked: r.nights, occupancyPercent: Number.isFinite(r.occ) ? Math.round(r.occ * 1000) / 10 : null, nightlyRate: r0(r.adr) });
  const periods = [];
  for (const [period, a, z, is] of spans) {
    if (a < first - 31 * DAY) continue;                                     // the bookings do not reach back that far
    const all = measure(st, props, a, z); if (!all.nights) continue;
    const list = props.map(p => ({ name: nm(p.name), ...row(measure(st, [p], a, z)) })).sort((x, w) => w.bookings - x.bookings);
    const top = k => list.reduce((b, x) => ((x[k] || 0) > (b[k] || 0) ? x : b), list[0]).name;
    /* said here in full, so the answer has nothing left to work out */
    const say = x => `${x.name}, with ${F.exact(x.bookings, 0)} in bookings, ${x.occupancyPercent}% occupancy${x.nightlyRate ? ` and ${F.exact(x.nightlyRate, 0)} a night` : ''}`;
    const inWords = list.length > 1 ? `${say(list[0])}, is ahead. Next is ${say(list[1])}.` : `${say(list[0])}.`;
    periods.push({ period, is, inWords, ...(z > last ? { note: `Not over yet. It counts every night already booked as of ${day(last - DAY)}, and more can still come in.` } : {}),
      ...(list.length > 1 ? { best: { byBookings: top('bookings'), byOccupancy: top('occupancyPercent'), byNightlyRate: top('nightlyRate') } } : {}), rankedByBookings: list, allTogether: row(all) });
  }
  const byMonth = props.map(p => ({ name: nm(p.name), bookingsByMonth: Object.fromEntries(Array.from({ length: 16 }, (_, k) => [at(y, m - 12 + k), at(y, m - 11 + k)])
    .filter(([a]) => a >= first - 31 * DAY).map(([a, z]) => [F.monthName(new Date(a).toISOString().slice(0, 7), true), Math.round(measure(st, [p], a, z).gross)])) }));
  const sites = {}; let sum = 0;
  for (const b of st.bookings) if (live(b) && b.in.slice(0, 4) === String(y) && D(b.in) < last) { sites[b.ch || 'Direct'] = (sites[b.ch || 'Direct'] || 0) + (b.gross || 0); sum += b.gross || 0; }
  const soon = st.bookings.filter(b => live(b) && D(b.in) >= last - DAY && D(b.in) < last + 13 * DAY).sort((a, b) => (a.in < b.in ? -1 : 1));
  const name = id => nm((props.find(p => p.id === id) || {}).name);
  const out = { source: nm(st.source), asOf: day(last - DAY), howCounted: 'Bookings are what guests paid, counted on the nights stayed, before the booking site\'s fee. Occupancy is nights booked out of nights available.', periods, byMonth,
    bookingSites: Object.entries(sites).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => ({ name: nm(k), bookingsThisYear: r0(v), percent: sum ? Math.round(v / sum * 1000) / 10 : 0 })),
    checkInsNextTwoWeeks: { count: soon.length, list: soon.slice(0, 10).map(b => ({ name: name(b.p), arrives: day(D(b.in)), leaves: day(D(b.out)) })) } };
  const pr = st.profit;
  if (pr && (pr.rows || []).length) {
    const ms = [...new Set(pr.rows.flatMap(r => Object.keys(r.months)))].sort(), z = ms[ms.length - 1], a = ms.find(x => x.slice(0, 4) === z.slice(0, 4));
    const add = r => ms.filter(x => x >= a).reduce((t, x) => { const v = r.months[x] || {}; return { income: t.income + (v.income || 0), costs: t.costs + (v.costs || 0), profit: t.profit + (v.net || 0) }; }, { income: 0, costs: 0, profit: 0 });
    const rows = pr.rows.filter(r => props.some(p => p.id === r.p)).map(r => ({ name: name(r.p), ...Object.fromEntries(Object.entries(add(r)).map(([k, v]) => [k, r0(v)])) })).sort((x, w) => w.profit - x.profit);
    if (rows.length) out.profitFromTheBooks = { period: `${F.monthName(a, true)} through ${F.monthName(z, true)}`, rankedByProfit: rows };
  }
  return out;
}

/* what is being chased, and what the cards were used for: both have pages, neither had reached the sheet */
function chase(p) {
  const rows = (p.rows || []).filter(r => Number.isFinite(r.value)); if (!rows.length) return null;
  const sum = (a, k) => r0(a.reduce((t, r) => t + (r[k] || 0), 0)), done = p.closed || [];
  return { note: 'Possible work, not revenue. The weighted value allows for the chance of winning each one.', open: rows.length, value: sum(rows, 'value'), weightedValue: sum(rows, 'weighted'),
    byStage: (p.stages || []).map(st => { const r = rows.filter(x => x.stage === st); return { stage: nm(st), open: r.length, value: sum(r, 'value') }; }).filter(x => x.open),
    largest: rows.slice().sort((a, b) => b.value - a.value).slice(0, 8).map(r => ({ name: nm(r.name), stage: nm(r.stage), value: r0(r.value), ...(r.owner ? { ledBy: nm(r.owner) } : {}), ...(/^\d{4}-\d{2}$/.test(r.close || '') ? { expected: F.monthName(r.close, true) } : {}) })),
    ...(done.length ? { finished: done.length, won: done.filter(c => c.won).length } : {}) };
}

/* What marketing cost and brought in, for the year so far and the twelve months, in the words the pages use (mktmath.js) */
function marketing(k, q, m) {
  const have = new Set([k.monthly, ...['web', 'search', 'social', 'email'].map(p => k[p] && k[p].monthly)].flatMap(l => (l || []).map(r => r.m))), out = { aLeadIs: k.lead[0], aCustomerIs: k.won[0], periods: [] };
  for (const [basis, label] of PERIODS.slice(1)) {
    const months = q.window(basis, m).filter(x => have.has(x)); if (!months.length) continue;
    const r = readMarketing(k, months), c = move(r.campaigns);
    /* only what is connected: a part nobody has connected is left out, never sent as a nought */
    const parts = { ...(r.social ? { followers: r.social.followers } : {}), ...(r.search ? { visitsFromGoogle: r.search.clicks } : {}), ...(r.email ? { ...(r.email.people === null ? {} : { emailList: r.email.people }), ...(r.email.sent ? { emailsSent: r.email.sent, emailsOpenedPercent: r0(r.email.opened / r.email.sent * 100) } : {}) } : {}),
      ...(r.web ? { websiteVisits: r.web.visits, visitsBySource: r.web.channels.map(c => ({ name: c.name, visits: c.visits, ...(c.leads ? { leads: c.leads } : {}), ...(c.value ? { sales: r0(c.value) } : {}) })) } : {}) };
    if (!r.paid.length) { out.periods.push({ period: label(m), ...parts }); continue; }
    out.periods.push({ period: label(m), adSpend: r0(r.ads.spend), leads: r.all.leads, newCustomers: r.all.won, adCostPerNewCustomer: r.ads.won ? r0(r.ads.spend / r.ads.won) : null,
      ...(r.all.value ? { salesFromThem: r0(r.all.value) } : {}),
      channels: r.channels.map(x => ({ name: x.name, newCustomers: x.won, leads: x.leads, ...(x.spend ? { spend: r0(x.spend), costPerLead: r0(x.perLead), costPerNewCustomer: r0(x.perWon) } : { spend: 'free' }) })),
      ...(c ? { bestCampaign: { name: c.best.name, costPerLead: r0(c.best.perLead) }, worstCampaign: { name: c.worst.name, costPerLead: r0(c.worst.perLead) } } : {}),
      ...parts });
  }
  return out.periods.length ? out : null;
}

/* everything the page could show this person, as plain named figures */
export function sheet(q, s) {
  const m = q.view.month, meta = q.data.meta || {};
  const closed = meta.closedThrough || '', isOpen = !!(closed && m > closed);
  const out = { company: (s.data.brand && s.data.brand.name) || meta.company || '', currency: meta.currency || 'USD',
    latestMonth: F.monthName(m, true),
    ...(isOpen ? { latestMonthStatus: q.openWord(m), lastFinishedMonth: F.monthName(closed, true) } : {}),
    booksReconciledThrough: closed ? F.monthName(closed, true) : 'not stated',
    viewingAs: s.role && s.role.name, figures: [], byMonth: [], statement: [], balances: [] };
  let ids = []; try { ids = q.kpiIds(); } catch (e) { /* none */ }
  for (const [basis, label] of PERIODS) for (const id of ids) {
    try {
      const k = q.kpi(id, basis, m);
      if (k && Number.isFinite(k.value)) out.figures.push({ figure: k.label, period: label(m), value: r0(k.value), kind: UNIT[k.display] || k.display, ...(k.note ? { note: k.note } : {}) });
    } catch (e) { /* a figure this view does not resolve */ }
  }
  const months = q.months.slice(-13);
  for (const mm of months) {
    const row = { month: F.monthName(mm, true), revenue: r0(q.revenue([mm])), directCost: r0(q.cost([mm])) };
    if (!q.unitScoped) row.netIncome = r0(q.sum('ni', [mm]));
    if (closed && mm > closed) row.status = q.openWord(mm);
    out.byMonth.push(row);
  }
  /* best and worst month worked out here, over the same twelve months the charts draw: the model picked the wrong
     row from a list of thirteen (Momo, 2026-12-15) */
  /* an open month is not a worst month: it has only part of its bookings in */
  const last12 = out.byMonth.filter(r => !r.status).slice(-12), pick = (key, dir) => last12.filter(r => Number.isFinite(r[key]))
    .reduce((a, r) => (!a || (dir > 0 ? r[key] > a[key] : r[key] < a[key]) ? r : a), null);
  if (last12.length >= 3) {
    const of = key => { const hi = pick(key, 1), lo = pick(key, -1); return hi && lo ? { highest: { month: hi.month, value: hi[key] }, lowest: { month: lo.month, value: lo[key] } } : null; };
    const bw = { over: 'the last 12 finished months', revenue: of('revenue'), ...(!q.unitScoped ? { netIncome: of('netIncome') } : {}) };
    if (bw.revenue) out.bestAndWorstMonth = bw;
  }
  if (!q.unitScoped && s.statement) {
    const w = q.window('ytd', m), ya = q.sameMonthsLastYear('ytd', m);
    for (const l of s.statement.pl || []) {
      const v = q.sum(l.id, w), p = ya.length ? q.sum(l.id, ya) : 0;
      if (v || p) out.statement.push({ line: l.name, thisYearToDate: r0(v), ...(ya.length ? { sameMonthsLastYear: r0(p) } : {}) });
    }
    for (const l of s.statement.bs || []) { const v = q.bal(l.id, m); if (v) out.balances.push({ line: l.name, at: `end of ${F.monthName(m, true)}`, value: r0(v) }); }
  }
  /* A client whose books are not connected has no revenue, cost, profit or cash to speak of. A sheet of zeros would
     be read as "you made nothing", so the money is left out and the sheet says why (found on True North, 2026-12-14:
     asked about revenue, the answer listed $0 for every month). What they do have, their work, stays. */
  if (out.byMonth.every(r => !r.revenue && !r.directCost) && !out.statement.length && !out.balances.length) {
    out.books = 'The accounting books are not connected yet, so there are no revenue, cost, profit, margin or cash figures. Say so plainly if asked about any of them, and say what is known instead.';
    out.byMonth = []; out.statement = []; out.balances = []; delete out.booksReconciledThrough;   // emptied, never removed: the panel reads their lengths
    out.figures = out.figures.filter(x => x.value !== 0);
  }
  /* the units of work this person may see (jobs, stores, campuses), their own facts for the latest month and the year */
  try {
    const word = (q.ind.unit && q.ind.unit.many) || 'units', w = q.window('ytd', m);
    const rows = q.unitRows(m).map(u => {
      const f = Object.fromEntries(Object.entries(u.f || {}).filter(([, v]) => typeof v === 'number' && v).map(([k, v]) => [k, r0(v)]));
      const rev = (() => { try { return r0(q.factSum('rev', w, [u])); } catch (e) { return null; } })();
      return { name: u.short || u.name, ...(u.status ? { status: u.status } : {}), ...(u.owner ? { ledBy: u.owner } : {}), ...(rev ? { revenueThisYearToDate: rev } : {}), latestMonth: f };
    });
    /* biggest first, by revenue where there is any and by its largest figure (a contract's value) where there is none,
       so what is cut from a long list is the small end */
    const size = u => u.revenueThisYearToDate || Math.max(0, ...Object.values(u.latestMonth || {}));
    rows.sort((a, b) => size(b) - size(a));
    if (rows.length) { out.unitsAreCalled = word; out.units = rows.slice(0, 24); if (rows.length > 24) out.unitsNotListed = rows.length - 24; }
  } catch (e) { /* no units in this view */ }
  const d = q.data;
  try { if (d.stays && (d.stays.properties || []).length && (d.stays.bookings || []).length) out.rentals = rentals(d.stays); } catch (e) { /* none */ }
  try { const k = d.mkt && s.pages().some(p => p.id.startsWith('mkt-')) && marketing(d.mkt, q, m); if (k) out.marketing = k; } catch (e) { /* none */ }
  try { const p = d.pipeline && !d.marketing && chase(d.pipeline); if (p) out.pipeline = p; } catch (e) { /* none */ }
  try {
    const b = d.bookings;
    if (b && ((b.sessions || []).length || (b.inquiries || []).length || (b.payments || []).length)) {
      const v = sessionsMeasure(b);
      out.sessions = { source: nm(b.source || 'HoneyBook'), asOf: day(D(b.asOf)), inTheNext90Days: v.ahead.length, valueOfThose: r0(v.aheadValue), receivedThisYear: r0(v.received), stillOwedThisYear: r0(v.stillOwed), sessionsStillOwing: v.owingSessions, openInquiries: v.inquiries.length };
    }
  } catch (e) { /* none */ }
  /* keep the sheet inside what the portal reads at once: the long lists give way first, the rentals' rankings last */
  const over = () => JSON.stringify(out).length > ROOM;
  if (over() && out.marketing) out.marketing.periods = out.marketing.periods.slice(0, 1);
  if (over() && out.pipeline) out.pipeline.largest = out.pipeline.largest.slice(0, 3);
  while (over() && out.units && out.units.length > 4) out.units = out.units.slice(0, Math.floor(out.units.length * .7));
  if (over()) { delete out.units; if (out.balances) out.balances = out.balances.slice(0, 8); }
  if (over() && out.rentals) delete out.rentals.byMonth;
  if (over()) delete out.pipeline;
  if (over() && out.rentals) out.rentals.periods = out.rentals.periods.slice(0, 5).map(p => ({ ...p, rankedByBookings: p.rankedByBookings.slice(0, 10) }));
  return out;
}
