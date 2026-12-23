/* Rentals: a short-stay host's rooms or properties, read from their booking system.

   Matt, 2026-12-09, on the guest-rooms mock-up he built for a host: "i would want to kinda make the
   same vibe with an airbnb connector". That page is a hero of the period's figures, a card per room
   with its photo, its occupancy and who is in it, bookings by month with what is already booked ahead
   drawn lighter, the rooms side by side, and who checks in and out over the next two weeks.

   Everything here is worked out from one block, data.stays (tenant/stays.py is its sample, a booking
   system's reader its real source): the properties, and every booking with its dates and its money.
   A booking's money is counted on the nights stayed, so a stay across a month end lands in both.
   The pages exist only where the client is a host (product.tenant.stays). */
import * as F from '../fmt.js?v=d33d7d47ef';
import * as U from '../ui.js?v=d33d7d47ef';
import * as M from '../calm.js?v=d33d7d47ef';
import * as C from '../chart.js?v=d33d7d47ef';
import { esc, icon } from '../icons.js?v=d33d7d47ef';
import { DAY, D, live, measure } from '../staymath.js?v=d33d7d47ef';
export { measure };

const iso = t => new Date(t).toISOString().slice(0, 10);
const monthEnd = m => Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 1);          /* the first day after the month */
const monthStart = m => Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1, 1);
const addMonths = (m, n) => { const d = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1)); return d.toISOString().slice(0, 7); };
const dayWord = s => new Date(D(s)).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
const longDay = s => new Date(D(s)).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });
const shortDay = s => new Date(D(s)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const rate = v => Number.isFinite(v) ? F.exact(v, 2) : '—';
const share = v => Number.isFinite(v) ? F.pct(v * 100, 1) : '—';
/* what the data shows about a cancelled booking that still carries money: a payout on record reads as a fee the
   guest still paid, anything else is only the amount the booking was listed at */
const cancelNote = b => !(b.gross > 0) ? '' : Number.isFinite(b.payout) && b.payout > 0
  ? ` <span class="cm-quiet">A payout of ${F.exact(b.payout, 2)} is still on record, so the guest paid something.</span>`
  : ` <span class="cm-quiet">Cancelled. The amount is what the booking was listed at, and the data does not say it was paid.</span>`;
const col = (name, n = false) => ({ name, n });
/* a figure with no source line keeps an empty one, so every figure in the row sits on the same line */
const tiles = figs => { const anyFrom = figs.some(f => f.from); return `<div class="st-tiles">${figs.map(f => `<div class="cm-fig"${f.go ? ` data-act="go" data-arg="${esc(f.go)}" tabindex="0" role="button"` : ''}>${f.from ? `<span class="st-from">${esc(f.from)}</span>` : anyFrom ? '<span class="st-from" aria-hidden="true">&nbsp;</span>' : ''}<span class="cm-eyebrow">${f.label}</span><span class="cm-v${f.nowrap ? ' st-nw' : ''}">${F.figure(f.value)}</span>${f.sub ? `<span class="cm-sub">${f.sub}</span>` : ''}</div>`).join('')}</div>`; };
const key = (props, all) => `<div class="st-key">${props.map(p => `<span><i style="background:${C.seriesColour(all.indexOf(p))}"></i>${esc(p.name)}</span>`).join('')}</div>`;
/* a photo is the client's own file or an embedded image, never an address somewhere else */
export const photo = p => typeof p.photo === 'string' && (/^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/.test(p.photo) || /^img\/[A-Za-z0-9._/-]+\.(png|jpe?g|webp)$/.test(p.photo)) ? p.photo : '';

/* The period the top bar picked, cut off at the data's last day: "so far this year" is honest about today. */
export function span(ctx, st) {
  const w = ctx.q.window();
  const last = D(st.asOf) + DAY;
  const from = w.length ? monthStart(w[0]) : last - 365 * DAY;
  const to = Math.min(w.length ? monthEnd(w[w.length - 1]) : last, last);
  const basis = ctx.q.view.basis, long = m => F.monthName(m, true);
  /* name the window plainly: the picker works in finished months, so say which month it ends on */
  let name = '', word = 'In this period';
  if (w.length) {
    const a = w[0], z = w[w.length - 1], finished = monthEnd(z) <= last;
    const tail = finished ? ', the last finished month' : '';
    if (basis === 'month' || a === z) { name = `${long(z)}${tail}`; word = `In ${long(z)}`; }
    else {
      const same = a.slice(0, 4) === z.slice(0, 4);
      name = `${same ? F.monthName(a, true).split(' ')[0] : long(a)} to ${long(z)}`;
      word = { ytd: 'So far this year', ttm: 'Over the last twelve months', fy: 'This year' }[basis] || word;
    }
  }
  const end = Math.max(to, from + DAY);
  const day = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const cap = !w.length || basis === 'ttm' ? 'last 12 months' : (basis === 'month' || w[0] === w[w.length - 1]) ? long(w[w.length - 1]) : basis === 'ytd' ? 'year to date' : 'this year';
  return { from, to: end, word, name, cap, text: name || `${day(from)} to ${day(end - DAY)}` };
}
const yearBack = t => { const d = new Date(t); d.setUTCFullYear(d.getUTCFullYear() - 1); return d.getTime(); };

function pick(ctx, st) {
  const at = st.properties.find(p => p.id === ctx.staysAt);
  return { at, props: at ? [at] : st.properties };
}
function chips(ctx, st) {
  const { at } = pick(ctx, st);
  if (st.properties.length < 2) return '';
  return `<div class="st-chips" role="group" aria-label="Which rental">
    <button class="${at ? '' : 'on'}" data-act="stays-pick" data-arg="">All ${esc(st.unit || 'rentals')}</button>
    ${st.properties.map((p, i) => `<button class="${at && at.id === p.id ? 'on' : ''}" data-act="stays-pick" data-arg="${esc(p.id)}"><i style="background:${C.seriesColour(i)}"></i>${esc(p.name)}</button>`).join('')}</div>`;
}
const delta = (now, then, { pts = false } = {}) => {
  if (!Number.isFinite(now) || !Number.isFinite(then) || !then) return '';
  const d = pts ? (now - then) * 100 : (now / then - 1) * 100;
  return `<span class="st-d ${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(1)}${pts ? ' pts' : '%'}</span> vs last year`;
};
function none(ctx) {
  return M.page(M.head({ eyebrow: 'Rentals', title: 'Rentals',
    line: 'This is where your bookings, occupancy and nightly rate show once your booking system is connected.' }));
}
/* with a period given, the stamp names the days actually counted, so the words and the figures cannot differ */
const stamp = (st, sp) => `${st.sample ? 'Sample bookings' : esc(st.source || 'Bookings')} · ${sp ? esc(sp.text) : `through ${esc(shortDay(st.asOf))}`}`;

function ring(v, colour) {
  const r = 17, c = 2 * Math.PI * r, on = Number.isFinite(v) ? Math.min(1, v) * c : 0;
  return `<svg class="st-ring" viewBox="0 0 42 42" aria-hidden="true"><circle cx="21" cy="21" r="${r}" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="4"/>
    <circle cx="21" cy="21" r="${r}" fill="none" stroke="${colour}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${on.toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 21 21)"/>
    <text x="21" y="24.5" text-anchor="middle">${Number.isFinite(v) ? Math.round(v * 100) : '—'}%</text></svg>`;
}

/* twelve months of occupancy as a filled line, drawn here so it stretches to the card */
function area(vals, colour) {
  const W = 280, H = 34, x = k => k * W / (vals.length - 1), y = v => 3 + (1 - Math.min(1, v)) * (H - 6);
  const pts = vals.map((v, k) => `${x(k).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,${H} ${pts} ${W},${H}" fill="${colour}" opacity=".14"/><polyline points="${pts}" fill="none" stroke="${colour}" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`;
}

function card(st, p, i, sp) {
  const m = measure(st, [p], sp.from, sp.to);
  const today = D(st.asOf);
  const mine = st.bookings.filter(b => live(b) && b.p === p.id);
  const inHouse = mine.find(b => D(b.in) <= today && D(b.out) > today);
  const next = mine.filter(b => D(b.in) > today).sort((a, b) => D(a.in) - D(b.in))[0];
  const pill = inHouse ? `<span class="st-pill in"><i></i>Guest in house${inHouse.guest ? ` · ${esc(inHouse.guest)}` : ''}</span>`
    : next ? `<span class="st-pill"><i></i>Next check-in ${esc(shortDay(next.in))}</span>` : '<span class="st-pill"><i></i>Nothing booked ahead</span>';
  const end = st.asOf.slice(0, 7);
  const occ = Array.from({ length: 12 }, (_, k) => { const mm = addMonths(end, k - 11); return measure(st, [p], monthStart(mm), Math.min(monthEnd(mm), today + DAY)).occ || 0; });
  const colour = C.seriesColour(i), src = photo(p);
  return `<article class="st-card" data-act="stays-open" data-arg="${esc(p.id)}" tabindex="0" role="button" aria-label="Open ${esc(p.name)}">
    <div class="st-photo"${src ? '' : ` style="background:linear-gradient(150deg, color-mix(in srgb, ${colour} 78%, #0b1420), color-mix(in srgb, ${colour} 38%, #0b1420))"`}>
      ${src ? `<img src="${esc(src)}" alt="" loading="lazy">` : ''}${pill}
      <div class="st-name"><b>${esc(p.name)}</b>${p.detail ? `<span>${esc(p.detail)}</span>` : ''}</div>${ring(m.occ, '#fff')}</div>
    <div class="st-figs"><div><span>Gross</span><b>${F.usd(m.gross)}</b></div><div><span>Nightly rate</span><b>${Number.isFinite(m.adr) ? F.exact(m.adr, 0) : '—'}</b></div><div><span>Stays</span><b>${F.num(m.stays)}</b></div></div>
    <div class="st-spark">${area(occ, colour)}</div>
    <div class="st-foot"><span>Occupancy, ${esc(sp.cap)}</span>${p.base ? `<span>Base rate <b>${F.exact(p.base, 0)}</b></span>` : ''}</div>
  </article>`;
}

/* Bookings by the month the nights fall in, a stack per property. Months past the data's last day are what
   is already booked ahead, drawn lighter. Heights are percentages, so it reads at any width. */
function byMonth(st, props, all) {
  const end = st.asOf.slice(0, 7), today = D(st.asOf) + DAY;
  const months = Array.from({ length: 15 }, (_, k) => addMonths(end, k - 12));
  const rows = months.map(mm => ({ mm, ahead: monthStart(mm) >= today, parts: props.map(p => measure(st, [p], monthStart(mm), monthEnd(mm)).gross) }));
  const top = C.niceMax(Math.max(1, ...rows.map(r => r.parts.reduce((a, b) => a + b, 0))));
  const ticks = [1, 0.75, 0.5, 0.25, 0];
  return `<div class="st-bars" role="img" aria-label="Gross bookings by month">
    <div class="st-axis">${ticks.map(t => `<span>${F.usd(top * t)}</span>`).join('')}</div>
    <div class="st-plot">${ticks.map(t => `<i style="bottom:${t * 100}%"></i>`).join('')}
      ${rows.map(r => { const sum = r.parts.reduce((a, b) => a + b, 0); return `<div class="st-col${r.ahead ? ' ahead' : ''}" title="${esc(F.monthName(r.mm, true))}: ${F.usd(sum, { compact: false })}${r.ahead ? ' booked so far' : ''}">
        <div class="st-stack" style="height:${(sum / top * 100).toFixed(2)}%">${r.parts.map((v, k) => v > 0 ? `<b style="flex:${v.toFixed(2)};background:${C.seriesColour(all.indexOf(props[k]))}"></b>` : '').reverse().join('')}</div>
        <span>${esc(F.monthName(r.mm))}</span></div>`; }).join('')}</div></div>`;
}

function occLines(st, props, all) {
  const end = st.asOf.slice(0, 7), today = D(st.asOf) + DAY;
  const months = Array.from({ length: 12 }, (_, k) => addMonths(end, k - 11));
  const W = 560, H = 190, L = 34, B = 22, x = k => L + k * (W - L - 6) / 11, y = v => 8 + (1 - v) * (H - B - 8);
  const lines = props.map(p => { const pts = months.map((mm, k) => `${x(k).toFixed(1)},${y(Math.min(1, measure(st, [p], monthStart(mm), Math.min(monthEnd(mm), today)).occ || 0)).toFixed(1)}`).join(' ');
    return `<polyline points="${pts}" fill="none" stroke="${C.seriesColour(all.indexOf(p))}" stroke-width="2" stroke-linejoin="round"/>`; }).join('');
  return `<svg class="st-lines" viewBox="0 0 ${W} ${H}" role="img" aria-label="Occupancy by month">
    ${[0, 0.25, 0.5, 0.75, 1].map(v => `<line x1="${L}" x2="${W - 6}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 6}" y="${y(v) + 3.5}" text-anchor="end">${v * 100}%</text>`).join('')}
    ${months.map((mm, k) => k % 2 ? '' : `<text x="${x(k)}" y="${H - 5}" text-anchor="middle">${esc(F.monthName(mm))}</text>`).join('')}${lines}</svg>`;
}

function comings(st, props, days = 14, most = 200) {
  const ids = new Set(props.map(p => p.id)), today = D(st.asOf), until = today + days * DAY;
  const name = id => (st.properties.find(p => p.id === id) || {}).name || '';
  const rows = [];
  for (const b of st.bookings) {
    if (!live(b) || !ids.has(b.p)) continue;
    const a = D(b.in), z = D(b.out), n = Math.round((z - a) / DAY);
    if (a < today && z > today) rows.push([today, 2, 'In house', b, n]);
    if (a >= today && a <= until) rows.push([a, 1, 'Check-in', b, n]);
    if (z >= today && z <= until) rows.push([z, 0, 'Check-out', b, n]);
  }
  rows.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  if (!rows.length) return `<p class="cm-quiet">Nobody is checking in or out over the next ${days === 14 ? 'two weeks' : days + ' days'}.</p>`;
  rows.length = Math.min(rows.length, most);
  return U.table({ cols: [col('Date'), col('What'), col('Guest'), col(st.unitOne || 'Rental'), col('Nights', true), col('From')],
    rows: rows.map(([t, , what, b, n]) => ({ cells: [esc(dayWord(iso(t))), `<span class="st-what ${what === 'Check-out' ? 'out' : what === 'In house' ? 'in' : ''}"><i></i>${what}</span>`,
      esc(b.guest || ''), esc(name(b.p)), F.num(n), esc(b.ch || '')] })) });
}

/* Profit by rental, from the ledger's own class on every line (tenant/stays.py profit_by_unit). Whole months:
   the books are by month, so the period is the months it touches, up to the last one the books hold. */
function profit(ctx, st, sp) {
  const pr = st.profit;
  if (!pr || !(pr.rows || []).length) return '';
  const from = new Date(sp.from).toISOString().slice(0, 7), to = new Date(sp.to - DAY).toISOString().slice(0, 7);
  const sum = r => Object.entries(r.months).filter(([m]) => m >= from && m <= to).reduce((t, [, v]) => ({ income: t.income + v.income, costs: t.costs + v.costs, net: t.net + v.net }), { income: 0, costs: 0, net: 0 });
  const rows = pr.rows.map(r => ({ r, t: sum(r), prop: st.properties.find(p => p.id === r.p) })).filter(x => Math.abs(x.t.income) + Math.abs(x.t.costs) > 0.005)
    .sort((a, b) => (a.prop ? 0 : 1) - (b.prop ? 0 : 1) || b.t.net - a.t.net);
  if (!rows.length) return '';
  const all = rows.reduce((t, x) => ({ income: t.income + x.t.income, costs: t.costs + x.t.costs, net: t.net + x.t.net }), { income: 0, costs: 0, net: 0 });
  const top = Math.max(...rows.map(x => Math.abs(x.t.net)), 1);
  const cells = (name, t, bar) => [name, F.usd(t.income), F.usd(t.costs), `<span class="${t.net >= 0 ? 'cm-up' : 'cm-down'}">${F.usd(t.net)}</span>`, t.income ? F.pct(t.net / t.income * 100, 1) : '—', bar];
  const table = U.table({ cols: [col(st.unitOne || 'Rental'), col('Income', true), col('Costs', true), col('Net income', true), col('Kept', true), col('')],
    rows: rows.map(x => ({ cells: cells(esc(x.prop ? x.prop.name : x.r.name) + (x.prop ? '' : ' <span class="st-x">not a rental</span>'), x.t,
      `<span class="st-bar"><i style="width:${(Math.abs(x.t.net) / top * 100).toFixed(1)}%;background:${x.t.net >= 0 ? (x.prop ? C.seriesColour(st.properties.indexOf(x.prop)) : 'var(--muted, #8a96a3)') : 'var(--bad)'}"></i></span>`) })),
    foot: `<tr>${cells('All of it', all, '').map((c, i) => `<td class="${i && i < 5 ? 'n' : ''}"><b>${c}</b></td>`).join('')}</tr>` });
  return M.section({ title: `Profit by ${esc((st.unitOne || 'rental').toLowerCase())}`, src: pr.source || '',
    note: `What each one earned and cost in the books, ${esc(F.monthName(from, true))} to ${esc(F.monthName(to, true))}. Costs include mortgage interest, the association, taxes and insurance. Income here can sit above gross bookings because the books count money in the month it was recorded, while gross bookings are counted on the nights stayed.`, body: table });
}

export function overview(ctx) {
  const st = ctx.q.data.stays;
  if (!st || !(st.properties || []).length) return none(ctx);
  const sp = span(ctx, st), { at, props } = pick(ctx, st);
  const m = measure(st, props, sp.from, sp.to), y = measure(st, props, yearBack(sp.from), yearBack(sp.to));
  const had = y.nights > 0;
  const who = at ? esc(at.name) : `the ${esc(st.unit || 'rentals')}`;
  const up = had && y.gross ? (m.gross / y.gross - 1) * 100 : NaN;
  const line = `${sp.word}, ${who} took in <b>${F.usd(m.gross)}</b> in bookings${Number.isFinite(up) ? `, <b>${up >= 0 ? 'up' : 'down'} ${Math.abs(up).toFixed(1)}%</b> on the same stretch last year` : ''}, at <b>${share(m.occ)}</b> occupancy and <b>${rate(m.adr)}</b> a night.`;
  const figs = tiles([
    { label: 'Gross bookings', value: F.usd(m.gross), sub: had ? delta(m.gross, y.gross) : 'what guests paid, on nights stayed' },
    Number.isFinite(m.payout) ? { label: 'Payout to you', value: F.usd(m.payout), sub: had && Number.isFinite(y.payout) ? delta(m.payout, y.payout) : `after the booking site's fee${Number.isFinite(m.feeRate) ? ` (${(m.feeRate * 100).toFixed(1)}%)` : ''}` }
      : { label: 'Payout to you', value: '—', sub: `the booking site's fee is recorded on ${F.num(m.feeKnown)} of ${F.plural(m.feeSeen, 'booking', 'bookings')}` },
    { label: 'Occupancy', value: share(m.occ), sub: had ? delta(m.occ, y.occ, { pts: true }) : `${F.num(m.nights)} of ${F.plural(m.open, 'night', 'nights')}` },
    { label: 'Average nightly rate', value: rate(m.adr), sub: had ? delta(m.adr, y.adr) : 'gross over nights booked' },
    { label: 'Per available night', value: rate(m.revpar), sub: had ? delta(m.revpar, y.revpar) : 'gross over every night open' },
    { label: 'Stays', value: F.num(m.stays), sub: had ? delta(m.stays, y.stays) : 'check-ins in the period' },
  ]);
  const cards = `<div class="st-cards">${props.map(p => card(st, p, st.properties.indexOf(p), sp)).join('')}</div>`;
  const legend = props.length > 1 ? key(props, st.properties) : '';
  const months = M.section({ title: 'Bookings by month', src: st.source || '',
    note: 'Gross bookings by the month the nights fall in. Lighter bars are months still ahead: what is already booked.',
    body: legend + byMonth(st, props, st.properties) });
  const side = U.table({ cols: [col(st.unitOne || 'Rental'), col('Occupancy', true), col('Nightly rate', true), col('Per available night', true), col('Gross', true), col('Stays', true)],
    rows: st.properties.map(p => { const r = measure(st, [p], sp.from, sp.to); return { cells: [esc(p.name), share(r.occ), rate(r.adr), rate(r.revpar), F.usd(r.gross), F.num(r.stays)] }; }),
    foot: st.properties.length > 1 ? (() => { const r = measure(st, st.properties, sp.from, sp.to); return `<tr>${[`All ${esc(st.unit || 'rentals')}`, share(r.occ), rate(r.adr), rate(r.revpar), F.usd(r.gross), F.num(r.stays)].map((c, i) => `<td class="${i ? 'n' : ''}"><b>${c}</b></td>`).join('')}</tr>`; })() : '' });
  const two = `<div class="st-two">${M.section({ title: 'Occupancy by month', note: 'Booked nights over available nights, last 12 months.', body: legend + occLines(st, props, st.properties) })}
    ${M.section({ title: `${esc(st.unitTitle || 'Rentals')} side by side`, note: 'The selected period, each on the same measures.', body: side })}</div>`;
  const soon = M.section({ title: 'Next two weeks', note: 'Who is checking in and out, from the data\'s last day.', body: comings(st, props),
    fold: `<ol class="steps"><li><b>Gross bookings</b> is what guests paid, counted on the nights stayed, so a stay across a month end lands in both months.</li>
      <li><b>Payout</b> is that less the booking site's fee.</li><li><b>Occupancy</b> is booked nights over the nights each one could have been booked.</li>
      <li><b>Per available night</b> spreads the gross over every one of those nights, booked or not.</li></ol>`, foldLabel: 'How these are counted' });
  return M.page(M.head({ eyebrow: 'Rentals', title: esc(st.title || 'Rentals'), line, stamp: stamp(st, sp) }) + chips(ctx, st) + cards + figs + months + two + profit(ctx, st, sp) + soon);
}

/* Five weeks ahead, a row per rental: each booking a bar from its check-in to its check-out. */
export function calendar(ctx) {
  const st = ctx.q.data.stays;
  if (!st || !(st.properties || []).length) return none(ctx);
  const { props } = pick(ctx, st), today = D(st.asOf), days = 35;
  const head = Array.from({ length: days }, (_, k) => { const t = today + k * DAY, d = new Date(t), wk = d.getUTCDay();
    return `<span class="${wk === 0 || wk === 6 ? 'we' : ''}${d.getUTCDate() === 1 || k === 0 ? ' m' : ''}">${d.getUTCDate() === 1 || k === 0 ? `<em>${d.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' })}</em>` : ''}${d.getUTCDate()}</span>`; }).join('');
  /* a one- or two-night bar is too short for a name, so it carries the initials too and its own width picks
     which one shows (a container query in hub.css): "Drew K." reads DK where it used to read "Dre…" */
  const initials = g => String(g || '').split(/\s+/).map(w => (w.match(/[A-Za-z]/) || [''])[0].toUpperCase()).join('').slice(0, 2);
  const rows = props.map(p => {
    const colour = C.seriesColour(st.properties.indexOf(p));
    const bars = st.bookings.filter(b => live(b) && b.p === p.id && D(b.out) > today && D(b.in) < today + days * DAY).map(b => {
      const a = Math.max(0, (D(b.in) - today) / DAY + 0.5), z = Math.min(days, (D(b.out) - today) / DAY + 0.5);
      return `<b style="left:${(a / days * 100).toFixed(2)}%;width:${((z - a) / days * 100).toFixed(2)}%;background:${colour}" title="${esc(b.guest || 'Guest')}: ${esc(shortDay(b.in))} to ${esc(shortDay(b.out))}${b.ch ? `, ${esc(b.ch)}` : ''}"><span class="gf">${esc(b.guest || '')}</span><span class="gi" aria-hidden="true">${esc(initials(b.guest))}</span></b>`; }).join('');
    const booked = measure(st, [p], today, today + days * DAY);
    return `<div class="st-row"><div class="st-rname"><b>${esc(p.name)}</b><span>${share(booked.occ)} booked</span></div><div class="st-track">${bars}</div></div>`; }).join('');
  const all = measure(st, props, today, today + days * DAY);
  return M.page(M.head({ eyebrow: 'Rentals', title: 'Calendar', stamp: stamp(st),
    line: `Over the next five weeks <b>${F.num(all.nights)}</b> of <b>${F.num(all.open)}</b> ${F.noun(all.open, 'night', 'nights')} are booked, <b>${share(all.occ)}</b>, worth <b>${F.usd(all.gross)}</b>. This page reads the booking system, which runs to ${esc(shortDay(st.asOf))}.` })
    + chips(ctx, st) + M.section({ title: 'The next five weeks', note: 'Each bar runs from a check-in to a check-out. A gap is a night still open.',
      body: `<div class="st-cal"><div class="st-row head"><div class="st-rname"></div><div class="st-days">${head}</div></div>${rows}</div>` }));
}

export function bookings(ctx) {
  const st = ctx.q.data.stays;
  if (!st || !(st.properties || []).length) return none(ctx);
  const sp = span(ctx, st), { props } = pick(ctx, st), ids = new Set(props.map(p => p.id));
  const name = id => (st.properties.find(p => p.id === id) || {}).name || '';
  const list = st.bookings.filter(b => ids.has(b.p) && D(b.out) > sp.from && D(b.in) < sp.to).sort((a, b) => D(b.in) - D(a.in));
  const kept = list.filter(live), m = measure(st, props, sp.from, sp.to);
  const by = {};
  for (const b of kept) { const k = b.ch || 'Direct'; (by[k] = by[k] || { n: 0, gross: 0 }).n += 1; by[k].gross += b.gross || 0; }
  const chans = Object.entries(by).sort((a, b) => b[1].gross - a[1].gross);
  const withFee = kept.filter(b => Number.isFinite(b.fee)), fee = withFee.reduce((t, b) => t + b.fee, 0), feeOn = withFee.reduce((t, b) => t + (b.gross || 0), 0);
  const figs = tiles([
    { label: 'Gross bookings', value: F.usd(m.gross), sub: 'what guests paid, on nights stayed' },
    { label: 'Stays', value: F.num(m.stays), sub: 'check-ins in the period' },
    { label: 'Average stay', value: kept.length ? `${F.plural(Number((kept.reduce((t, b) => t + Math.round((D(b.out) - D(b.in)) / DAY), 0) / kept.length).toFixed(1)), 'night', 'nights', 1)}` : '—', sub: `${F.plural(m.nights, 'night', 'nights')} in the period` },
    { label: 'Booking site fees', value: withFee.length ? F.usd(fee) : '—', sub: withFee.length ? `${(fee / (feeOn || 1) * 100).toFixed(1)}% of their gross, recorded on ${F.num(withFee.length)} of ${F.num(kept.length)} bookings listed` : 'not recorded on these bookings' },
    ...chans.slice(0, 2).map(([k, v]) => ({ label: esc(k), value: F.usd(v.gross), sub: `${F.num(v.n)} ${v.n === 1 ? 'booking' : 'bookings'}` })),
  ]);
  const table = kept.length || list.length ? U.table({ maxHeight: '620px',
    cols: [col('Check-in'), col('Check-out'), col('Guest'), col(st.unitOne || 'Rental'), col('From'), col('Nights', true), col('Gross', true), col('Fees', true), col('Payout', true)],
    rows: list.map(b => ({ cells: [esc(shortDay(b.in)) + (b.in.slice(0, 4) !== st.asOf.slice(0, 4) ? `, ${b.in.slice(0, 4)}` : ''), esc(shortDay(b.out)),
      esc(b.guest || '') + (live(b) ? '' : ` <span class="st-x">cancelled</span>${cancelNote(b)}`), esc(name(b.p)) || '<span class="cm-quiet">No rental named</span>', esc(b.ch || 'Direct'),
      F.num(Math.round((D(b.out) - D(b.in)) / DAY)), F.exact(b.gross || 0, 2), Number.isFinite(b.fee) ? F.exact(b.fee, 2) : '—', Number.isFinite(b.payout) ? F.exact(b.payout, 2) : '—'] })) })
    : '<p class="cm-quiet">No bookings fall in this period.</p>';
  return M.page(M.head({ eyebrow: 'Rentals', title: 'Bookings', stamp: stamp(st, sp),
    line: `${sp.word}, <b>${F.num(m.stays)}</b> ${m.stays === 1 ? 'stay' : 'stays'} checked in, worth <b>${F.usd(m.gross)}</b> on the nights inside the period. A stay that crosses the period's edge is counted by the nights inside it, the same as on the Rentals overview.` })
    + chips(ctx, st) + figs + M.section({ title: 'Every booking', note: `Every booking that touches the period, newest check-in first (${F.num(kept.length)} live, ${F.num(list.length - kept.length)} cancelled). The money in the table is the whole booking, so it adds up to more than the figures above, which count only the nights inside the period.`, body: table }));
}

/* The pieces Start here shows for a host (pages/misc.js start): the same cards, figures and lists as the
   Rentals pages, so the glance and the detail can never disagree. */
export function glance(ctx) {
  const st = ctx.q.data.stays;
  if (!st || !(st.properties || []).length) return null;
  const sp = span(ctx, st), props = st.properties;
  const m = measure(st, props, sp.from, sp.to), y = measure(st, props, yearBack(sp.from), yearBack(sp.to)), had = y.nights > 0;
  const up = had && y.gross ? (m.gross / y.gross - 1) * 100 : NaN;
  const today = D(st.asOf);
  const inHouse = st.bookings.filter(b => live(b) && D(b.in) <= today && D(b.out) > today).length;
  return {
    line: `${sp.word}, your ${esc(st.unit || 'rentals')} took in <b>${F.usd(m.gross)}</b> in bookings${Number.isFinite(up) ? `, <b>${up >= 0 ? 'up' : 'down'} ${Math.abs(up).toFixed(1)}%</b> on last year` : ''}, at <b>${share(m.occ)}</b> occupancy and <b>${rate(m.adr)}</b> a night.`,
    stamp: stamp(st), period: sp.name, source: st.source || '', sample: !!st.sample,
    cards: `<div class="st-cards st-cards--glance">${props.map(p => card(st, p, props.indexOf(p), sp)).join('')}</div>`,
    /* the strip across the top of Start here: three from the rentals, then whatever the books send (misc.js) */
    strip: books => tiles([
      { from: 'Rentals', go: 'stay-home', label: 'Gross bookings', value: F.usd(m.gross), sub: had ? delta(m.gross, y.gross) : 'what guests paid, on nights stayed' },
      { from: 'Rentals', go: 'stay-home', label: 'Occupancy', value: share(m.occ), sub: had ? delta(m.occ, y.occ, { pts: true }) : `${F.num(m.nights)} of ${F.plural(m.open, 'night', 'nights')}` },
      { from: 'Rentals', go: 'stay-home', label: 'Nightly rate', value: rate(m.adr), sub: had ? delta(m.adr, y.adr) : 'gross over nights booked' },
      ...books,
    ]),
    tonight: `${F.num(inHouse)} of ${F.num(props.length)} ${esc(st.unit || 'rentals')} ${inHouse === 1 ? 'has' : 'have'} a guest tonight.`,
    /* a quiet week says what is next instead of nothing */
    soon: st.bookings.some(b => live(b) && ((D(b.in) >= today && D(b.in) <= today + 7 * DAY) || (D(b.out) >= today && D(b.out) <= today + 7 * DAY)))
      ? comings(st, props, 7, 8) : `<p class="cm-quiet">Nobody checks in or out in the next seven days. Next up:</p>` + comings(st, props, 45, 6),
    months: key(props, props) + byMonth(st, props, props),
  };
}

/* The books beside the bookings (tenant/stays.py tie): what the booking system says guests paid against what the
   ledger recorded, month by month, by the month the payout landed. The two are kept by different people from
   different records, so the page says where they agree and lists what one has and the other does not. */
export function tieout(ctx) {
  const st = ctx.q.data.stays;
  if (!st || !(st.properties || []).length) return none(ctx);
  const b = st.books, led = (b && b.source) || 'the books', sys = st.source || 'the booking system';
  if (!b || !(b.months || []).length) {
    return M.page(M.head({ eyebrow: 'Rentals', title: 'Books tie-out', stamp: stamp(st),
      line: `Once your books are connected, this page lays every payout in them over every booking in ${esc(sys)}.` })
      + '<p class="cm-quiet">Nothing to compare yet: the books have not sent any payouts.</p>');
  }
  const year = b.through.slice(0, 4), rows = b.months.filter(r => r.m.slice(0, 4) === year && r.m <= b.through.slice(0, 7));
  /* a payout of one cent or less is rounding, not money that went missing */
  const penny = p => Math.abs(p.amount) <= 0.01;
  const pennies = (b.openPayouts || []).filter(penny).length;
  const sum = k => rows.reduce((t, r) => t + (r[k] || 0), 0);
  const booked = sum('booked'), income = sum('income'), fees = sum('fees'), manage = sum('manage'), gap = income - booked;
  const pct = booked ? Math.abs(gap) / booked * 100 : 0;
  const figs = tiles([
    { from: sys, label: 'Guests paid', value: F.usd(booked), sub: `bookings paid out in ${esc(year)}` },
    { from: led, label: 'Rental income', value: F.usd(income), sub: 'rent and cleaning in the books' },
    { label: 'Difference', value: F.usd(Math.abs(gap)), sub: `${pct.toFixed(1)}% ${gap >= 0 ? 'more in the books' : 'more in bookings'}` },
    { from: led, label: 'Booking site fees', value: F.usd(fees), sub: income ? `${(fees / income * 100).toFixed(1)}% of rental income` : '' },
    { from: led, label: 'Reached the bank', value: F.usd(income - fees), sub: 'rental income less the fees' },
    { nowrap: true, label: 'Payouts matched', value: `${F.num(b.matched)} of ${F.num(b.payouts - pennies)}`, sub: `to a booking, to the dollar${pennies ? `. ${F.plural(pennies, 'one-cent payout', 'one-cent payouts')} left out as rounding` : ''}` },
  ]);
  /* a month the books have not finished is not a short month: its difference closes once the rest of the month is in */
  const open = m => m === b.through.slice(0, 7) && b.through < `${m}-${String(new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate()).padStart(2, '0')}`;
  const unfinished = rows.some(r => open(r.m));
  const table = U.table({ cols: [col('Month'), col(`Guests paid (${sys})`, true), col(`Rental income (${led})`, true), col('Difference (books less bookings)', true), col('Site fees', true), col('Reached the bank', true)],
    rows: [...rows].reverse().map(r => ({ cls: open(r.m) ? 'st-open' : '', cells: [esc(F.monthName(r.m, true)) + (open(r.m) ? `, to ${esc(shortDay(b.through))} <i class="st-opentag">open</i>` : ''), F.exact(r.booked, 2), F.exact(r.income, 2),
      `<span class="${Math.abs(r.income - r.booked) < 1 ? 'cm-up' : ''}">${F.exact(r.income - r.booked, 2)}</span>`, F.exact(r.fees, 2), F.exact(r.income - r.fees, 2)] })) });
  const name = id => (st.properties.find(p => p.id === id) || {}).name || '';
  const byId = new Map(st.bookings.map(x => [x.id, x]));
  const openB = (b.openBookings || []).map(id => byId.get(id)).filter(Boolean).reverse();
  const openP = [...(b.openPayouts || [])].filter(p => !penny(p)).reverse();
  const left = openP.length ? U.table({ maxHeight: '420px', cols: [col('Paid'), col(st.unitOne || 'Rental'), col('Guest paid', true), col('Site fee', true)],
    rows: openP.map(p => ({ cells: [esc(shortDay(p.d)) + `, ${p.d.slice(0, 4)}`, esc(p.unit || 'No rental named'), F.exact(p.amount, 2), F.exact(p.fee || 0, 2)] })) })
    : '<p class="cm-quiet">Every payout in the books matches a booking.</p>';
  const right = openB.length ? U.table({ maxHeight: '420px', cols: [col('Check-in'), col(st.unitOne || 'Rental'), col('Guest'), col('Guest paid', true)],
    rows: openB.map(x => ({ cells: [esc(shortDay(x.in)) + `, ${x.in.slice(0, 4)}`, esc(name(x.p)), esc(x.guest || ''), F.exact(x.gross || 0, 2)] })) })
    : '<p class="cm-quiet">Every booking that should have paid out is in the books.</p>';
  return M.page(M.head({ eyebrow: 'Rentals', title: 'Books tie-out', stamp: `${esc(led)} through ${esc(shortDay(b.through))}`,
    line: `This page counts money by the day each payout landed, so it will not equal the gross on the Rentals overview and Bookings pages, which count the nights stayed. ${bookMonth(ctx.q)} The table runs on past it to ${esc(shortDay(b.through))}, the last day in the booking system.` })
    + figs
    + M.section({ title: 'Month by month', note: (unfinished ? `The last month is still open: it runs to ${esc(shortDay(b.through))} only, so its difference closes once the month\u2019s books are in. ` : '') + 'A booking counts in the month its payout landed, which is the day after check-in. Taxes the booking site collects and remits are in neither column. Books kept from the booking site\u2019s own payout reports differ from the booking system in a few usual ways: a cancelled booking that still paid part, a changed reservation, and a payout that lands in a different month than the stay.', body: table })
    + `<div class="st-two">${M.section({ title: 'In the books, no booking found', note: `Payouts since the books begin, any year, in ${esc(led)} with no booking of the same amount near that date. Books kept by payout date hold several bookings in one payout, so some of these are expected.`, body: left })}
       ${M.section({ title: 'Booked, not found in the books', note: `Bookings from ${esc(sys)} since the books begin, whose payout is not in ${esc(led)} at the same amount.`, body: right })}</div>`
    + (manage ? `<p class="cm-quiet">${esc(led)} also holds ${F.usd(manage)} of management income in ${esc(year)}. It is not from these rentals' own bookings, so it sits outside this comparison and inside Finance.</p>` : ''));
}

/* the month picked at the top, said the way its pill says it: a signed-off month is closed, a later one is tentative */
function bookMonth(q) {
  const m = q.view.month, word = esc(F.monthName(m, true));
  return !q.closed || m > q.closed ? `The month picked at the top, ${word}, is the latest month in the finance books and stays tentative until it is signed off.` : `The month picked at the top, ${word}, is closed in the finance books.`;
}

export const staysPages = { 'stay-home': overview, 'stay-calendar': calendar, 'stay-bookings': bookings, 'stay-books': tieout };
