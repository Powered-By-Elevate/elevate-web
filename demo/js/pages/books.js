/* The bookkeeping desk: where a client and their bookkeeper pass work to each other.

   Two things happen here and nothing else. The bookkeeper asks about a charge they could not place
   (who was it, what was it for), and the client answers in place: pick a category, add a line, done.
   And the client hands over a bank or card statement, a receipt, a loan letter: the file goes straight
   to the bookkeeper, named and dated, with nothing to email.

   The page exists only in a deployment whose host answers the `books` routes (product.tenant.books):
   the inbox, an answer, an upload. Everything on it is read from that host. The client never sees
   another client's questions or files, because the host filters by the signed-in person's client. */
import * as F from '../fmt.js?v=d33d7d47ef';
import * as U from '../ui.js?v=d33d7d47ef';
import * as M from '../calm.js?v=d33d7d47ef';
import { esc, icon } from '../icons.js?v=d33d7d47ef';

const KINDS = [['bank', 'Bank statement'], ['card', 'Card statement'], ['receipt', 'Receipt or invoice'],
  ['payroll', 'Payroll report'], ['loan', 'Loan or lease'], ['tax', 'Tax letter or notice'], ['other', 'Something else']];
export const kindName = k => (KINDS.find(x => x[0] === k) || KINDS[KINDS.length - 1])[1];

export function routes(s) {
  const b = s && s.tenant && s.tenant.books;
  const ok = v => typeof v === 'string' && /^\/[a-z0-9/_-]+$/.test(v);
  /* a demo carries a sample desk in its settings and keeps answers in the page, so it can be tried with no host */
  if (b && b.sample && typeof b.sample === 'object') return b;
  return b && ok(b.inbox) && ok(b.answer) && ok(b.upload) ? b : null;
}

const money = v => F.exact(v, 2);
const day = d => d ? F.monthName(d.slice(0, 7), true).replace(/^(\w+)/, '$1 ' + Number(d.slice(8, 10)) + ',') : '';

function question(x, cats) {
  const a = x.answer;
  const opts = cats.map(c => `<option value="${esc(c)}"${a && a.category === c ? ' selected' : ''}>${esc(c)}</option>`).join('');
  const hint = (x.suggest || []).length ? `<span class="bk-hint">Often: ${x.suggest.slice(0, 3).map(esc).join(', ')}</span>` : '';
  return `<li class="bk-q${a ? ' is-done' : ''}" data-q="${esc(x.id)}">
    <div class="bk-what"><b>${esc(x.payee || 'No name on the charge')}</b>
      <span>${esc(day(x.date))} · ${esc(x.account || '')}${x.memo ? ` · ${esc(x.memo)}` : ''}</span></div>
    <div class="bk-amt${x.amount < 0 ? ' in' : ''}">${x.amount < 0 ? 'In ' : ''}${money(Math.abs(x.amount))}</div>
    <div class="bk-ans">
      <label class="bk-l">What was it for?<select data-bk="cat"><option value="">Choose a category</option>${opts}<option value="__other">Not sure, see my note</option></select></label>
      <label class="bk-l">Anything to add? <small>optional</small><input type="text" data-bk="note" maxlength="300" value="${a ? esc(a.note || '') : ''}" placeholder="A client, a job, who it was for"></label>
      <div class="bk-go">${hint}${a ? `<span class="bk-saved">${icon('check', 14)}Answered${a.by ? ` by ${esc(a.by)}` : ''}</span>` : ''}
        ${U.btn(a ? 'Change answer' : 'Save answer', { act: 'books-answer', arg: x.id, kind: a ? '' : 'primary', sm: true })}</div>
    </div></li>`;
}

/* What the books themselves still need, read off the same figures the pages show: for whoever keeps them.
   Matt, 2026-12-09: "those bookkeeper items need to be in the dashboard". Each one names the account or the
   amount and where to look, and goes away by itself when the ledger no longer shows it. */
export function findings(ctx) {
  const { q } = ctx, meta = q.data.meta || {}, out = [];
  const mon = m => F.monthName(m, true);
  if (q.reconClose) {
    const want = meta.lastFull || '';
    for (const a of meta.reconciled || []) {
      if (want && a.through < want) out.push({ tone: 'warn', what: `${a.account} is reconciled through ${mon(a.through)}`,
        why: `${a.after ? `${F.num(a.after)} ${a.after === 1 ? 'transaction' : 'transactions'} after ${day(a.last)} ${a.after === 1 ? 'is' : 'are'} not reconciled. ` : ''}${a.through === q.closed ? `This is the account holding the whole dashboard at ${mon(q.closed)}.` : ''}`, go: 'fin-close' });
    }
    for (const a of meta.never || []) out.push({ tone: a.balance < 0 ? 'bad' : 'warn', what: `${a.account} has never been reconciled`,
      why: `${F.num(a.count)} ${a.count === 1 ? 'transaction' : 'transactions'} on it and a balance of ${money(a.balance)}${a.balance < 0 ? ', which is below zero for a bank account' : ''}.`, go: 'fin-close' });
  }
  const month = q.view.month, bal = l => q.bal(l, month);
  const eq = ['cap', 're', 'cy'].reduce((t, l) => t + bal(l), 0), debt = bal('ltd') + bal('cd'), fixed = bal('fa');
  if (eq < 0 && debt > 0 && fixed < debt / 2) out.push({ tone: 'warn', what: `Equity is ${F.money(eq)}`,
    why: `The books carry ${F.money(debt)} of loans against ${F.money(fixed)} of property and equipment. If the loans bought property, the property is not on the books.`, go: 'fin-balance' });
  /* payouts that match no single booking are on the tie-out page and not here: a ledger that books by payout
     date holds several bookings in one payout by design (the bookkeeper's answer, 2026-12-09) */
  return out;
}

export function desk(ctx) {
  const { s } = ctx;
  const b = ctx.books;
  const head = (line, stamp = '') => M.head({ eyebrow: 'Bookkeeping', title: 'Your bookkeeper', line, stamp });
  if (!routes(s) || (b && b.off)) {
    return M.page(head('This is where your bookkeeper asks about a charge and where you hand over statements. It switches on when your books are set up.'));
  }
  if (!b) return M.page(head('Reading what your bookkeeper has asked.'));
  if (b.none) return M.page(head(esc(b.why || 'The desk could not be read just now. Try again in a minute.')));
  const qs = b.questions || [], open = qs.filter(x => !x.answer), done = qs.filter(x => x.answer);
  const files = b.files || [];
  const line = open.length
    ? `<b>${open.length}</b> ${open.length === 1 ? 'charge needs' : 'charges need'} a word from you${b.period ? ` for ${esc(b.period)}` : ''}. Each takes a few seconds, and your books close as soon as they are answered.`
    : qs.length ? 'Every question is answered. Nothing is waiting on you.' : 'Nothing is waiting on you. When a charge needs explaining, it shows up here.';
  const who = b.bookkeeper ? `${esc(b.bookkeeper)}<br>` : '';
  const figs = M.figures([
    { label: 'Waiting on you', value: F.num(open.length), sub: open.length ? `${money(open.reduce((t, x) => t + Math.abs(x.amount || 0), 0))} to place` : 'all clear' },
    { label: 'Answered', value: F.num(done.length), sub: b.asked ? `asked ${esc(day(b.asked.slice(0, 10)))}` : '' },
    { label: 'Files you sent', value: F.num(files.length), sub: files.length ? `last ${esc(day((files[0].at || '').slice(0, 10)))}` : 'none yet' },
  ]);
  const ask = M.section({ title: 'Questions from your bookkeeper', id: 'bk-questions',
    note: open.length ? 'Pick what the charge was for. If none fits, choose "Not sure" and say what you know.' : '',
    body: qs.length ? `<ul class="bk-list">${open.map(x => question(x, b.categories || [])).join('')}</ul>`
        + (done.length ? M.details(`${done.length} answered`, `<ul class="bk-list">${done.map(x => question(x, b.categories || [])).join('')}</ul>`) : '')
      : '<p class="cm-quiet">No questions right now.</p>' });
  const kinds = KINDS.map(([k, n]) => `<option value="${k}">${esc(n)}</option>`).join('');
  const send = M.section({ title: 'Send a document', id: 'bk-send',
    note: 'A bank or card statement, a receipt, a letter. It goes straight to your bookkeeper, and nothing needs emailing.',
    body: `<div class="bk-up" id="bk-up">
        <label class="bk-drop" id="bk-drop"><input type="file" id="bk-file" multiple accept=".pdf,.csv,.xlsx,.xls,.ofx,.qfx,.qbo,.png,.jpg,.jpeg,.heic,.txt">
          ${icon('download', 22)}<b>Choose files</b><span>or drop them here · PDF, CSV, Excel, bank download or a photo · up to 20 MB each</span></label>
        <div class="bk-upfields">
          <label class="bk-l">What is it?<select id="bk-kind">${kinds}</select></label>
          <label class="bk-l">Which month? <small>optional</small><input type="month" id="bk-period"></label>
          <label class="bk-l bk-wide">A note <small>optional</small><input type="text" id="bk-note" maxlength="300" placeholder="Which account, anything unusual"></label>
        </div>
        <div class="bk-go"><span class="bk-status" id="bk-status" role="status" aria-live="polite">${esc(ctx.booksSent || '')}</span>${U.btn('Send to my bookkeeper', { act: 'books-upload', kind: 'primary' })}</div>
      </div>`,
    aside: files.length ? `<span class="cm-eyebrow">Sent so far</span>` + M.facts(files.slice(0, 8).map(f => ({
      k: f.name, sub: `${esc(kindName(f.kind))}${f.period ? ` · ${esc(F.monthName(f.period, true))}` : ''}`, v: esc(day((f.at || '').slice(0, 10))) }))) : '' });
  /* the bookkeeper's own list: shown to whoever opens this company from the console, never to the client */
  const found = (s.data.session || {}).admin ? findings(ctx) : [];
  const keep = found.length ? M.section({ title: 'What the books still need', id: 'bk-needs',
    note: 'Only you see this, as the bookkeeper. Read from the ledger each refresh, so a line leaves when it is fixed.',
    body: `<ul class="bk-needs">${found.map(f => `<li class="${f.tone}"><i class="dot"></i><div><b>${esc(f.what)}</b><span>${esc(f.why)}</span></div>${f.go ? U.btn('Open', { act: 'go', arg: f.go, sm: true }) : ''}</li>`).join('')}</ul>` }) : '';
  return M.page(head(line, `${who}${b.through ? `Books kept through ${esc(F.monthName(b.through, true))}` : ''}`) + keep + figs + ask + send);
}

/* Start here's word on the books (pages/misc.js). Matt, 2026-12-09: "an object on the Start Here tab about uncats
   and about uploading documents that become an alert strip at the start of each month until you have received the
   statements and reconciled their books". Each month the month before it has three things to finish: the statements
   sent, the bookkeeper's questions answered, the books reconciled through it (the desk's `through`). Until the third
   is done the object is the strip at the top of the page. After that it is a quiet card further down. */
export function monthly(ctx) {
  const { s } = ctx, b = ctx.books;
  if (!routes(s) || !b || b.none) return null;
  const now = new Date(), prev = new Date(Date.UTC(now.getFullYear(), now.getMonth() - 1, 1)).toISOString().slice(0, 7);
  const name = F.monthName(prev, true).replace(/\s*\d{4}$/, '');
  const files = b.files || [], open = (b.questions || []).filter(x => !x.answer).length;
  const sent = files.filter(f => (f.period || '') === prev && ['bank', 'card'].includes(f.kind)).length;
  const closed = !!b.through && String(b.through).slice(0, 7) >= prev;
  const step = (ok, text) => `<li class="${ok ? 'ok' : ''}">${icon(ok ? 'check' : 'clock', 14)}<span>${text}</span></li>`;
  const steps = `<ul class="bk-steps">${step(sent > 0, sent ? `${name} statements received (${sent} ${sent === 1 ? 'file' : 'files'})` : `Send your ${name} bank and card statements`)}
    ${step(!open, open ? `${open} ${open === 1 ? 'charge needs' : 'charges need'} a word from you` : 'No charges are waiting on you')}
    ${step(closed, closed ? `${name} is reconciled` : `${name} is not reconciled yet. That part is ours, once the first two are done.`)}</ul>`;
  const btns = `<div class="bk-acts">${U.btn(sent ? 'Send another document' : 'Send statements', { act: 'go', arg: 'books-home', kind: sent ? '' : 'primary', sm: true, ico: 'download' })}
    ${open ? U.btn(`Answer ${open === 1 ? 'the charge' : `${open} charges`}`, { act: 'go', arg: 'books-home', kind: sent ? 'primary' : '', sm: true, ico: 'chat' }) : ''}</div>`;
  const done = [sent > 0, !open, closed].filter(Boolean).length;
  return { due: !closed, open, sent,
    strip: `<section class="bk-alert" role="status"><div class="bk-alert-h"><span class="cm-eyebrow">Your books for ${esc(name)}</span><b>${done} of 3 done</b></div>${steps}${btns}</section>`,
    card: M.section({ title: 'Your bookkeeper', note: `${esc(name)} is reconciled. Nothing is due until next month.`,
      right: U.btn('Open bookkeeping', { act: 'go', arg: 'books-home', sm: true, ico: 'arrow' }), body: steps + btns }) };
}

export const booksPages = { 'books-home': desk };
