/* Bookings: a studio's sessions, inquiries and what is paid, from HoneyBook (or other software with no API of
   its own) through Elevate's Zapier app.

   Everything here reads one block, data.bookings (tenant/zaprecords.py makes it from the records the client's
   Zaps send, and its sample() fills the public demo): the booked sessions with what each is paid to date, the
   open inquiries, every payment and invoice, and the payments the records could not place on a session. A
   payment counts against a session only where the records name it, never on a guess, and the page says how
   many could not be placed. The page exists only where the client's Zaps send, or will (product.tenant.bookings). */
import * as F from '../fmt.js?v=d33d7d47ef';
import * as U from '../ui.js?v=d33d7d47ef';
import * as M from '../calm.js?v=d33d7d47ef';
import { esc } from '../icons.js?v=d33d7d47ef';
import { DAY, D, owed, sessionsMeasure as measure } from '../staymath.js?v=d33d7d47ef';
export { measure };

const shortDay = s => s ? new Date(D(s)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }) : '';
const dayWord = s => s ? new Date(D(s)).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }) : '';
const col = (name, n = false) => ({ name, n });

/* the block, when anything has arrived */
export function bookingsOf(ctx) {
  const b = ctx.q.data.bookings;
  return b && ((b.sessions || []).length || (b.inquiries || []).length || (b.payments || []).length) ? b : null;
}

const fromLine = b => `From ${esc(b.source || 'HoneyBook')} through ${esc(b.via || 'Zapier')}`;

function none() {
  return M.page(M.head({ eyebrow: 'Pipeline', title: 'Bookings',
    line: 'Nothing has arrived from HoneyBook yet. Your sessions, inquiries and payments show here once your Zaps send them.' })
    + M.section({ title: 'Connect HoneyBook', note: 'Make a key in Settings, My connectors, Zapier, then paste it into the Elevate Hub app in Zapier and turn on a Zap for each kind of record: inquiries, projects, payments, invoices and contracts. Each record shows here at the next refresh.',
      body: U.btn('Open My connectors', { act: 'conns', ico: 'arrow' }) }));
}

/* received each month of the year (solid), and what is still owed on sessions in the months ahead (lighter) */
function months(b, m) {
  const year = m.year, now = b.asOf.slice(0, 7);
  const rows = Array.from({ length: 12 }, (_, k) => {
    const mm = `${year}-${String(k + 1).padStart(2, '0')}`;
    const got = (b.payments || []).filter(p => (p.date || '').slice(0, 7) === mm).reduce((t, p) => t + (p.amount || 0), 0);
    const due = mm > now ? (b.sessions || []).filter(s => (s.date || '').slice(0, 7) === mm).reduce((t, s) => t + owed(s), 0) : 0;
    return { mm, v: mm > now ? due : got, ahead: mm > now };
  });
  const top = Math.max(1, ...rows.map(r => r.v));
  const ticks = [1, 0.5, 0];
  return `<div class="st-bars" role="img" aria-label="Payments received by month, and what is owed on sessions ahead">
    <div class="st-axis">${ticks.map(t => `<span>${F.usd(top * t)}</span>`).join('')}</div>
    <div class="st-plot">${ticks.map(t => `<i style="bottom:${t * 100}%"></i>`).join('')}
      ${rows.map(r => `<div class="st-col${r.ahead ? ' ahead' : ''}" title="${esc(F.monthName(r.mm, true))}: ${F.usd(r.v, { compact: false })}${r.ahead ? ' still owed on sessions this month' : ' received'}">
        <div class="st-stack" style="height:${(r.v / top * 100).toFixed(2)}%">${r.v > 0 ? '<b style="flex:1;background:var(--accent)"></b>' : ''}</div>
        <span>${esc(F.monthName(r.mm))}</span></div>`).join('')}</div></div>`;
}

export function overview(ctx) {
  const b = bookingsOf(ctx);
  if (!b) return none();
  const m = measure(b);
  const stamp = `${b.sample ? 'Sample records · ' : ''}${fromLine(b)} · through ${esc(shortDay(b.asOf))}`;
  const line = `<b>${F.num(m.ahead.length)}</b> ${m.ahead.length === 1 ? 'session is' : 'sessions are'} booked over the next 90 days, worth <b>${F.usd(m.aheadValue)}</b>. `
    + `So far in ${esc(m.year)} clients have paid <b>${F.usd(m.received)}</b>, and <b>${F.usd(m.stillOwed)}</b> is still owed on this year's sessions.`;
  const figs = M.figures([
    { label: 'Next 90 days', value: F.num(m.ahead.length), sub: `${m.ahead.length === 1 ? 'session' : 'sessions'} worth ${F.usd(m.aheadValue)}` },
    { label: 'Open inquiries', value: F.num(m.inquiries.length), sub: 'not booked yet' },
    { label: `Received in ${m.year}`, value: F.usd(m.received), sub: `${F.plural((b.payments || []).filter(p => (p.date || '').slice(0, 4) === m.year).length, 'payment', 'payments')}` },
    { label: 'Still owed', value: F.usd(m.stillOwed), sub: `on ${F.plural(m.owingSessions, 'session', 'sessions')} this year` },
  ]);
  const coming = m.ahead.length ? U.table({ cols: [col('Session'), col('Client'), col('Project'), col('Type'), col('Total', true), col('Paid', true), col('Owed', true)],
    rows: m.ahead.map(s => ({ cells: [esc(dayWord(s.date)), esc(s.client || ''), esc(s.name || ''), esc(s.type || ''),
      F.exact(s.total, 0), F.exact(s.paid || 0, 0), owed(s) > 0.005 ? `<b>${F.exact(owed(s), 0)}</b>` : '<span class="cm-quiet">Paid</span>'] })) })
    : '<p class="cm-quiet">No sessions are booked over the next 90 days.</p>';
  const inq = m.inquiries.length ? U.table({ cols: [col('Received'), col('Client'), col('Looking for'), col('Event date'), col('Stage'), col('Found you')],
    rows: m.inquiries.map(q => ({ cells: [esc(shortDay(q.received)), esc(q.client || 'Unnamed'), esc(q.type || ''), esc(shortDay(q.date)) || '<span class="cm-quiet">Not given</span>', esc(q.stage || ''), esc(q.source || '')] })) })
    : '<p class="cm-quiet">Every inquiry has been answered or booked.</p>';
  const facts = M.facts([
    { k: `Received in ${m.year}`, v: F.exact(m.received, 0) },
    { k: 'Still owed on this year\u2019s sessions', v: F.exact(m.stillOwed, 0) },
    { k: 'Open invoices', v: F.exact(m.openInvoices.reduce((t, i) => t + (i.balance || 0), 0), 0), sub: `${F.plural(m.openInvoices.length, 'invoice', 'invoices')} with a balance, sessions next year included` },
    (b.unmatched || []).length ? { k: 'Payments not placed', v: F.num(b.unmatched.length), sub: 'the records do not say which session', hl: true } : null,
  ]);
  const paidRows = (b.payments || []).filter(p => (p.date || '').slice(0, 4) === m.year);
  const detail = (paidRows.length ? U.table({ maxHeight: '420px', cols: [col('Paid'), col('Client'), col('For'), col('Method'), col('Amount', true)],
    rows: paidRows.map(p => ({ cells: [esc(shortDay(p.date)), esc(p.client || ''), esc(p.for || '') || '<span class="cm-quiet">Not named</span>', esc(p.method || ''), F.exact(p.amount, 2)] })) }) : '')
    + (m.openInvoices.length ? `<p class="cm-note" style="margin-top:16px"><b>Invoices with a balance</b></p>` + U.table({ maxHeight: '320px', cols: [col('Invoice'), col('Client'), col('Due'), col('Total', true), col('Balance', true)],
      rows: m.openInvoices.map(i => ({ cells: [esc(i.number || i.id), esc(i.client || ''), esc(shortDay(i.due)), F.exact(i.total, 2), F.exact(i.balance, 2)] })) }) : '')
    + ((b.unmatched || []).length ? `<p class="cm-note" style="margin-top:16px"><b>Payments not placed on a session</b></p><p class="cm-quiet">A payment counts against a session only when the record names the client and the project, or the client has exactly one project. These do not, so they count in what was received and not against any session.</p>`
      + U.table({ cols: [col('Paid'), col('Client'), col('Why'), col('Amount', true)],
        rows: b.unmatched.map(u => ({ cells: [esc(shortDay(u.date)), esc(u.client || 'Not named'), esc(u.why || ''), F.exact(u.amount, 2)] })) }) : '');
  return M.page(M.head({ eyebrow: 'Pipeline', title: 'Bookings', line, stamp }) + figs
    + M.section({ title: 'Coming up', src: fromLine(b), note: 'Every session booked over the next 90 days, with what each client has paid and still owes.', body: coming })
    + M.section({ title: 'Open inquiries', src: fromLine(b), note: 'Inquiries not booked yet, newest first. Once a client has a project, their inquiry is counted there instead.', body: inq })
    + M.section({ title: `Paid and owed in ${esc(m.year)}`, src: fromLine(b), note: 'Payments received each month. The lighter bars ahead are what is still owed on sessions booked in those months.',
      body: months(b, m), aside: facts, fold: detail, foldLabel: 'Every payment and open invoice' }));
}

export const bookingsPages = { 'bk-home': overview };
