/* The rentals' and the sessions' arithmetic, in a file that needs no page: the Rentals pages draw with it (pages/stays.js) and the sheet
   Elevate AI answers from is built with it (sheet.js), in the browser and on the portal's server, so an answer about a
   rental is the figure its page shows. */
export const DAY = 86400000;
export const D = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
export const live = b => b.status !== 'cancelled';

/* What happened between two days (from, up to but not including to) for some properties. */
export function measure(st, props, from, to) {
  const ids = new Set(props.map(p => p.id));
  let nights = 0, gross = 0, payout = 0, stays = 0, known = 0, seen = 0, grossKnown = 0;
  for (const b of st.bookings) {
    if (!live(b) || !ids.has(b.p)) continue;
    const a = D(b.in), z = D(b.out), n = Math.max(1, Math.round((z - a) / DAY));
    const inside = Math.max(0, Math.round((Math.min(z, to) - Math.max(a, from)) / DAY));
    if (!inside) continue;
    nights += inside;
    gross += (b.gross || 0) * inside / n;
    seen += 1;
    if (Number.isFinite(b.payout)) { known += 1; payout += b.payout * inside / n; grossKnown += (b.gross || 0) * inside / n; }
    if (a >= from && a < to) stays += 1;
  }
  const open = Math.max(0, Math.round((to - from) / DAY)) * props.length;
  /* a payout is stated only when the booking site's fee is recorded on at least nine bookings in ten. The rest
     take the same fee rate: leaving them out counted them as paying nothing and understated the payout by
     their whole gross (2026-12-09, $201K where the books said $219K) */
  return { nights, gross, payout: seen && known / seen >= 0.9 && grossKnown ? gross * (payout / grossKnown) : NaN, feeRate: grossKnown ? 1 - payout / grossKnown : NaN, feeKnown: known, feeSeen: seen, stays, open, occ: open ? nights / open : NaN, adr: nights ? gross / nights : NaN, revpar: open ? gross / open : NaN };
}

/* a studio's sessions, the same way (pages/bookings.js) */
export const owed = s => Number.isFinite(s.total) ? Math.max(0, s.total - (s.paid || 0)) : 0;
/* The figures the page and the phone share, so the two can never disagree. */
export function sessionsMeasure(b) {
  const today = D(b.asOf), until = today + 90 * DAY, year = b.asOf.slice(0, 4);
  const sessions = b.sessions || [];
  const ahead = sessions.filter(s => s.date && D(s.date) >= today && D(s.date) < until);
  const thisYear = sessions.filter(s => s.date && s.date.slice(0, 4) === year);
  const received = (b.payments || []).filter(p => p.date && p.date.slice(0, 4) === year).reduce((t, p) => t + (p.amount || 0), 0);
  return {
    today, year, ahead, aheadValue: ahead.reduce((t, s) => t + (s.total || 0), 0),
    received, stillOwed: thisYear.reduce((t, s) => t + owed(s), 0), owingSessions: thisYear.filter(s => owed(s) > 0.005).length,
    inquiries: b.inquiries || [],
    openInvoices: (b.invoices || []).filter(i => (i.balance || 0) > 0.005),
  };
}
