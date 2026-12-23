/* The welcome walkthrough (Matt, 2026-12-08: "an onboarding welcome walkthrough that takes a new
   sign-in email through the integrations page, the brand customization page and then the user set-up
   page and then lands them back on the home page"). A client's Hub only: the first time a person opens
   it in a browser, a card walks them through the settings that make the Hub theirs, opening each
   page as it goes, then hands them back to Start here. Skippable at any step, and it never returns once
   finished or skipped, unless they ask for it again from Settings. */
import { esc, icon } from './icons.js?v=d33d7d47ef';
import * as F from './fmt.js?v=d33d7d47ef';

let at = -1, api = null;

function steps(company) {
  return [
    { page: 'home', title: F.host.name === 'Elevate' ? `Welcome to the ${company} Hub` : `Welcome to your ${company} dashboard`,
      body: 'Two settings make it yours, and this walks you through them in about a minute: your software and your team.',
      next: 'Begin' },
    { page: 'settings', tab: 'conns', spot: '.conn-tabs', title: 'Connect your software',
      body: `The software you use is set aside under My connections. Click Connect and sign in with your own account, or Request where ${F.host.name} sets it up with you. Each one fills its pages on its own, and nothing is typed in by hand.` },
    { page: 'settings', tab: 'levels', spot: '.set-body', title: 'Set up your team',
      body: 'Choose who sees what. Each person signs in with their work email and sees only the pages and figures their level allows.' },
    { page: 'home', title: 'You are ready',
      body: 'Each page answers one question about the business and names where its figures come from. Start with what needs a look, or open any page from the menu on the left.',
      next: 'Finish' },
  ];
}

const KEY = id => `hub.welcome.${id}`;
const done = id => { try { return localStorage.getItem(KEY(id)) === 'done'; } catch (err) { return true; } };
const finish = id => { try { localStorage.setItem(KEY(id), 'done'); } catch (err) { /* blocked store */ } };

/* `a` is the app's own hooks: go(page, tab), tenant id, company name */
export function maybeStart(a) { api = a; if (!done(a.id)) start(); }
export function start(a) { if (a) api = a; at = 0; show(); }

function close(mark = true) {
  if (mark) finish(api.id);
  at = -1;
  document.getElementById('hub-tour')?.remove();
  document.querySelectorAll('.tour-spot').forEach(el => el.classList.remove('tour-spot'));
}

function show() {
  const list = steps(api.company);
  const s = list[at];
  api.go(s.page, s.tab);
  let card = document.getElementById('hub-tour');
  if (!card) {
    card = document.createElement('aside');
    card.id = 'hub-tour';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-live', 'polite');
    card.addEventListener('click', ev => {
      const b = ev.target.closest('[data-tour]');
      if (!b) return;
      const k = b.dataset.tour;
      if (k === 'skip' || (k === 'next' && at === list.length - 1)) return close();
      at = Math.max(0, Math.min(list.length - 1, at + (k === 'next' ? 1 : -1)));
      show();
    });
    document.body.appendChild(card);
  }
  card.setAttribute('aria-label', s.title);
  card.innerHTML = `<div class="tour-top"><span class="tour-step">Step ${at + 1} of ${list.length}</span>
      <button class="tour-x" data-tour="skip" aria-label="Skip the walkthrough">${icon('close', 14)}</button></div>
    <h3>${esc(s.title)}</h3><p>${esc(s.body)}</p>
    <div class="tour-foot"><span class="tour-dots">${list.map((_, i) => `<i${i === at ? ' class="on"' : i < at ? ' class="past"' : ''}></i>`).join('')}</span>
      ${at > 0 && at < list.length - 1 ? '<button class="btn sm" data-tour="back">Back</button>' : at === 0 ? '<button class="btn sm ghost" data-tour="skip">Skip</button>' : ''}
      <button class="btn sm primary" data-tour="next">${esc(s.next || 'Next')}</button></div>`;
  /* the part of the page the step is about, once the page has drawn */
  requestAnimationFrame(() => requestAnimationFrame(() => {
    document.querySelectorAll('.tour-spot').forEach(el => el.classList.remove('tour-spot'));
    const el = s.spot && document.querySelector(s.spot);
    if (el) el.classList.add('tour-spot');
    card.querySelector('[data-tour="next"]')?.focus({ preventScroll: true });
  }));
}
