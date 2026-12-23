/* Ask: a question in plain words, answered from the figures this person's own view already holds.

   Matt, 2026-12-13: "fully AI-driven business intelligence dashboard", "easy to digest".

   The sheet of facts is built here, in the page, from the same engine every tile reads (query.js), so a level sees
   answers from its own figures and nothing above them, and an answer can never disagree with the page beside it.
   The portal passes the question and the sheet to a model that runs inside Cloudflare, next to the store, and
   keeps none of it (tenant/portal/functions/ask.js). The model is told to answer only from the sheet. The answer is
   printed as text, never as markup, with the figures it was given a tap away so anyone can check it.

   Only a Hub served by the portal has Ask: a demo has no one to ask. */
import { sheet } from './sheet.js?v=d33d7d47ef';
import * as F from './fmt.js?v=d33d7d47ef';
import { needsALook } from './pages/misc.js?v=d33d7d47ef';
import { esc, icon } from './icons.js?v=d33d7d47ef';

export const available = s => !!(s && s.tenant && typeof s.tenant.signout === 'string' && /^\/[A-Za-z0-9/_-]*$/.test(s.tenant.signout));

const plain = h => String(h || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
/* the sheet, plus what the home page itself flags, so "what should I worry about" is answered from the same list
   the person sees (Momo, 2026-12-15: the question was refused as not being about the figures) */
export const facts = ctx => { const o = sheet(ctx.q, ctx.s);
  try { o.needsALook = needsALook(ctx).slice(0, 5).map(f => plain(f.name + ': ' + f.why).slice(0, 220)); } catch (e) { /* none */ }
  return o; };

function starters(ctx, f) {
  const has = name => f.figures.some(x => x.figure === name);
  /* with no books connected there is nothing to say about money, so the suggestions are about the work the page
     does hold (seen on True North's panel, 2026-12-14: it offered "Where is most of my money going?") */
  if (f.books) {
    const many = f.unitsAreCalled || 'work', first = f.figures[0] && f.figures[0].figure;
    return [f.units && f.units.length > 1 ? `Which of my ${many} are the largest?` : '', first ? `How much is ${first.toLowerCase()} right now?` : '',
      f.units && f.units.length > 1 ? `How many ${many} do I have, and who leads them?` : '', 'What can you tell me so far?'].filter(Boolean).slice(0, 4);
  }
  const rent = f.rentals && f.rentals.periods.length && f.rentals.periods[0].rankedByBookings.length > 1, soon = rent && (f.rentals.periods.find(p => p.is === 'this season') || {}).period;
  const list = [...(rent ? [`Which of my rentals is doing best this ${soon ? soon.split(' ')[0].toLowerCase() : 'year'}?`] : []), 'How does this year compare with last year?', 'Which month was my best, and my worst?'];
  if (has('Days of cash')) list.push('How much cash do I have, and how long would it last?');
  if (f.units && f.units.length > 1) list.push(`Which of my ${f.unitsAreCalled} brought in the most?`);
  list.push('Where is most of my money going?');
  return list.slice(0, 4);
}

/* Elevate AI: the helper on the page, drawn the way the "What we are building" deck shows it (slide 12, Matt,
   2026-12-14: "there is an image in the presentation that shows how i want the AI button and interface to look
   like"). A small chat window in the bottom right corner of the dashboard: a dark-to-teal header with a gold dot
   and the name, the person's question in a teal bubble on the right, the answer in a grey bubble on the left, and
   a pill to type in that says "Ask about this page". Closed, it is a pill in the same corner. It wears Elevate's
   own colours on every client's dashboard, since it is Elevate's helper and not part of the client's brand. On a
   phone it is the same window as a sheet from the bottom, opened from the header. The talk is kept for as long as
   the page is open and no longer. */
let ctxNow = null, busy = false, talk = [];
const phone = () => document.documentElement.hasAttribute('data-phone');
export const keep = ctx => {
  ctxNow = ctx;
  let b = document.getElementById('eai-launch');
  if (!available(ctx.s)) { if (b) b.remove(); delete document.documentElement.dataset.eaiLaunch; return; }
  document.documentElement.dataset.eaiLaunch = '1';
  if (b) return;
  b = document.createElement('button'); b.id = 'eai-launch'; b.type = 'button'; b.setAttribute('aria-label', 'Open Elevate AI');
  b.innerHTML = '<i></i><span>Elevate AI</span>';
  b.addEventListener('click', open);
  document.body.appendChild(b);
};

function close() { const w = document.getElementById('askbox'); if (w) w.remove(); document.documentElement.removeAttribute('data-eai'); document.removeEventListener('keydown', onKey); }
function onKey(ev) { if (ev.key === 'Escape') close(); }
const pageName = () => { const h = document.querySelector('#page .cm-h1, #page .page-title, #page h1, .ph-hero .ph-label'); return h ? h.textContent.replace(/\s+/g, ' ').trim().slice(0, 80) : ''; };

export function open() {
  if (!ctxNow || document.getElementById('askbox')) return;
  const f = facts(ctxNow);
  const w = document.createElement('div'); w.id = 'askbox'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', 'Elevate AI');
  w.innerHTML = `<div class="ask-back" data-ask="close"></div>
    <div class="ask-card">
      <header class="eai-hd"><i></i><b>Elevate AI</b><button type="button" data-ask="close" aria-label="Close">${icon('close', 16)}</button></header>
      <div class="eai-bd" aria-live="polite"></div>
      <div class="ask-chips">${starters(ctxNow, f).map(t => `<button type="button" data-ask="chip">${esc(t)}</button>`).join('')}</div>
      <form class="ask-form">
        <input id="ask-q" type="text" maxlength="300" autocomplete="off" spellcheck="true" enterkeyhint="send" placeholder="Ask about this page" aria-label="Your question">
        <button class="ask-go" type="submit" aria-label="Ask">${icon('arrow', 16)}</button></form>
      <details class="ask-facts"><summary>What it reads</summary>
        <p>Only the figures on your own pages, as of ${esc(f.latestMonth)}${f.latestMonthStatus ? ` (${esc(f.latestMonthStatus)}, finished books through ${esc(f.lastFinishedMonth)})` : ''}: ${f.figures.length} headline figures, ${F.plural(f.byMonth.length, 'month', 'months')}${f.statement.length ? `, ${f.statement.length} statement lines` : ''}${f.units ? `, ${f.units.length} ${esc(f.unitsAreCalled)}` : ''}${f.rentals ? `, ${F.plural(f.rentals.byMonth ? f.rentals.byMonth.length : f.rentals.periods[0].rankedByBookings.length, 'rental', 'rentals')} and their bookings` : ''}. The question and these figures are read once, inside our own hosting, and are not kept or used to train anything. Written by a computer: check a number against its page before you act on it.</p></details>
    </div>`;
  document.body.appendChild(w); document.documentElement.setAttribute('data-eai', '1');
  const input = w.querySelector('#ask-q'), bd = w.querySelector('.eai-bd'), chips = w.querySelector('.ask-chips');
  const say = (cls, text) => { const p = document.createElement('p'); p.className = cls; p.textContent = text; bd.appendChild(p); bd.scrollTop = bd.scrollHeight; return p; };
  if (talk.length) { for (const [cls, text] of talk) say(cls, text); chips.hidden = true; }
  else say('eai-a eai-hello', `Hello${ctxNow.s.user && ctxNow.s.user.first ? ', ' + ctxNow.s.user.first : ''}. Ask me about the figures on your pages.`);
  const ask = async text => {
    const q = String(text || '').trim();
    if (q.length < 3 || busy) return;
    busy = true; input.value = ''; w.classList.add('busy'); chips.hidden = true;
    say('eai-q', q); talk.push(['eai-q', q]);
    const wait = say('eai-a ask-wait', 'Reading your figures');
    let answer = '', ok = false;
    try {
      const sheet = facts(ctxNow), on = pageName(); if (on) sheet.pageOpen = on;
      const r = await fetch('/ask', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q, facts: sheet }) });
      const d = await r.json().catch(() => ({}));
      ok = !!(r.ok && d.ok); answer = ok ? d.answer : (d.why || (r.status === 401 ? 'Your sign-in has ended. Sign in again to ask.' : 'The answer did not come back. Try again.'));
    } catch (e) { answer = 'The answer did not come back. Check your connection and try again.'; }
    busy = false; w.classList.remove('busy'); wait.remove();
    const cls = ok ? 'eai-a ask-a' : 'eai-a ask-a ask-no';
    say(cls, answer); talk.push([cls, answer]); if (talk.length > 40) talk = talk.slice(-40);
    if (!phone()) input.focus();
  };
  w.addEventListener('click', ev => {
    const t = ev.target.closest('[data-ask]'); if (!t) return;
    if (t.dataset.ask === 'close') close(); else if (t.dataset.ask === 'chip') ask(t.textContent);
  });
  w.querySelector('.ask-form').addEventListener('submit', ev => { ev.preventDefault(); ask(input.value); });
  document.addEventListener('keydown', onKey);
  if (!phone()) setTimeout(() => input.focus(), 30);
}
