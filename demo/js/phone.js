/* The phone view: the same company, read on a phone as an app and not as a squeezed desktop.

   Matt, 2026-12-10: "we kinda need to do a full redesign of the mobile view ... super mobile vibes and
   just have it be pretty high level and condensed, design forward, mobile app vibes, and not be nearly
   as intense as the desktop version". One layout for every client: a bottom tab bar, one scroll of
   cards per tab, a sheet that slides up for the detail. What differs per client is what their data
   carries (a host gets a Rentals tab, a client with a bookkeeping desk gets To do) and their brand.
   Statements, tie-outs and reconciliation detail stay on the desktop, and the page says so.

   It is drawn only under 640px, and only where the client's file turns it on (tenant.phone) or the
   address carries ?phone=1, which is how a build is looked at before a client sees it. */
import * as F from './fmt.js?v=d33d7d47ef';
import { mount as tideMount } from './tide.js?v=d33d7d47ef';
import { mount as compassMount } from './compass.js?v=d33d7d47ef';
import { mount as partsMount } from './parts.js?v=d33d7d47ef';
import { mount as cameraMount } from './camera.js?v=d33d7d47ef';
import * as U from './ui.js?v=d33d7d47ef';
import { esc, icon, brandMark } from './icons.js?v=d33d7d47ef';
import { measure, span, photo } from './pages/stays.js?v=d33d7d47ef';
import { bookingsOf, measure as bkMeasure } from './pages/bookings.js?v=d33d7d47ef';
import { agencyPhone, agencySheet, AG_PHONE } from './pages/agency.js?v=d33d7d47ef';
import { growthPhone } from './pages/growth.js?v=d33d7d47ef';
import { countUp } from './world.js?v=d33d7d47ef';
import { available as askOn } from './ask.js?v=d33d7d47ef';
import { brief, watchFlags } from './pages/misc.js?v=d33d7d47ef';
import { PROSPECT, bookLink } from './site.js?v=d33d7d47ef';

const DAY = 86400000;
const D = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
const iso = t => new Date(t).toISOString().slice(0, 10);
const shortDay = s => new Date(D(s)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const state = { tab: 'home', ag: 'pulse', fresh: true };

try {
  const qs = new URLSearchParams(location.search);
  if (qs.has('phone')) sessionStorage.setItem('hub.phone', qs.get('phone') === '0' ? 'off' : '1');
} catch (err) { /* a blocked store: the client's own setting still decides */ }

/* Beth, 2026-12-10, still saw "the web looking thing" from an old home screen shortcut. Matt the
   same day: "i dont think there should be a 'full version' button". So a phone always gets the
   phone view, and a touch screen whose short side is a phone's is a phone whichever way it is
   held and whatever width a browser set to "desktop site" claims. */
const MQ = '(max-width: 640px)';
function narrow() {
  if (window.matchMedia(MQ).matches) return true;
  const sc = window.screen || {};
  const side = Math.min(sc.width || 9999, sc.height || 9999);
  return (navigator.maxTouchPoints || 0) > 0 && side <= 640;
}

export function on(s) {
  if (!narrow()) return false;
  let pref = null;
  try { pref = sessionStorage.getItem('hub.phone'); } catch (err) { /* blocked store */ }
  if (pref === 'off') return false;
  if (pref === '1') return true;
  /* Matt, 2026-12-10: "phone view for all clients". Every client's Hub gets it, and a client's
     file can still say phone: false. The public demo has no client, so it stays a preview. */
  return !!(s && s.tenant && s.tenant.phone !== false);
}

/* its stylesheet rides with the module, so no page shell has to name it */
function style() {
  /* the page runs to the edges of the glass, so the notch, the home bar and a rounded corner are ours to leave room for */
  const vp = document.querySelector('meta[name="viewport"]');
  if (vp && !/viewport-fit/.test(vp.content)) vp.content += ', viewport-fit=cover';
  if (document.getElementById('phone-css')) return;
  const l = document.createElement('link');
  l.id = 'phone-css'; l.rel = 'stylesheet';
  l.href = new URL('../phone.css', import.meta.url).href + (new URL(import.meta.url).search || '');
  document.head.appendChild(l);
}

/* ------------------------------------------------------------------ motion
   Matt, 2026-12-10, asked whether the phone's movement and detail were "up to snuff". They were not: the
   desktop had the scene, the charms and the counting, and the phone had none of it. A phone has no hover,
   so here the same details answer a touch.

   - the hero card carries the brand's scene: its mark in formation, arriving, then holding station. It
     leans with the phone where the browser lets a page read the tilt without asking, and climbs on scroll.
   - a figure counts up when its view opens, and a view that was just opened settles in card by card.
   - the brand's charm answers a tap: across a tile, in beside a row, and perched on the tab that is on.
   - pulling down at the top of a page draws the charm out, and letting go past the line plays the view in again.
   Nothing here for anyone who asked for less motion, and never for a robot. */
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.webdriver;
let wired = false, redraw = null, pagerOn = false;

/* a finger across an Agency view turns to the next one. The page leans with the finger, a short or slow
   drag falls back, and the first and last views resist. The edges of the glass are left to the browser's
   own back gesture, and anything that scrolls sideways itself keeps its own drag. */
function pager(root) {
  let x0 = null, y0 = 0, dx = 0, on = false, t0 = 0;
  const page = () => document.querySelector('.ph');
  const at = () => AG_PHONE.findIndex(t => t[0] === state.ag);
  addEventListener('touchstart', ev => {
    x0 = null; on = false;
    if (!root.hasAttribute('data-phone') || state.tab !== 'agency' || document.getElementById('psheet') || ev.touches.length !== 1) return;
    const t = ev.touches[0], el = ev.target;
    if (t.clientX < 28 || t.clientX > innerWidth - 28) return;
    if (el.closest && el.closest('.ph-chips, #ptabs, .ag-heat, .ag-sim-deals, input, select, textarea')) return;
    x0 = t.clientX; y0 = t.clientY; dx = 0; t0 = performance.now();
  }, { passive: true });
  addEventListener('touchmove', ev => {
    if (x0 == null) return;
    const t = ev.touches[0], mx = t.clientX - x0, my = t.clientY - y0, el = page();
    if (!el) { x0 = null; return; }
    if (!on) {
      if (Math.abs(my) > 10 && Math.abs(my) >= Math.abs(mx)) { x0 = null; return; }
      if (Math.abs(mx) < 14 || Math.abs(mx) < Math.abs(my) * 1.6) return;
      on = true; el.classList.add('swipe');
    }
    const i = at(), wall = (mx > 0 && i <= 0) || (mx < 0 && i >= AG_PHONE.length - 1);
    dx = mx;
    el.style.setProperty('--dx', (mx * (wall ? .12 : .45)).toFixed(1) + 'px');
  }, { passive: true });
  const end = ev => {
    if (x0 == null || !on) { x0 = null; return; }
    const el = page(), i = at(), to = i + (dx < 0 ? 1 : -1), fast = Math.abs(dx) / Math.max(1, performance.now() - t0) > .5;
    x0 = null; on = false;
    if (el) { el.classList.remove('swipe'); el.style.removeProperty('--dx'); }
    if ((Math.abs(dx) > 72 || (fast && Math.abs(dx) > 36)) && AG_PHONE[to] && redraw) { state.ag = AG_PHONE[to][0]; state.fresh = true; state.dir = dx < 0 ? 1 : -1; redraw(); }
  };
  addEventListener('touchend', end, { passive: true }); addEventListener('touchcancel', end, { passive: true });
}
export function arm(host) {
  /* the scene is for a brand with its own mark in motion (brand.motif): a charm alone does not float in the header */
  const root = document.documentElement, has = root.dataset.motif;
  const hero = host.querySelector('.ph-hero');
  if (hero && has && !hero.querySelector('.m-sky')) {
    const sky = document.createElement('div'); sky.className = 'm-sky'; sky.setAttribute('aria-hidden', 'true');
    sky.innerHTML = '<span class="m-cloud c1"></span><span class="m-cloud c2"></span><div class="m-wing"><i class="m-plane p3"><b></b></i><i class="m-plane p2"><b></b></i><i class="m-plane p1"><b></b></i></div>';
    hero.appendChild(sky);
    if (root.dataset.layers) root.dataset.scene === 'camera' ? cameraMount(sky.querySelector('.m-plane.p1 b'), sky) : (root.dataset.mark ? partsMount : root.dataset.scene === 'compass' ? compassMount : tideMount)(sky.querySelector('.m-plane.p1 b'));
  }
  /* every brand gets the masthead: the pieces that open a view run together as one dark block,
     edge to edge, and what follows reads as numbered sections on the page */
  const ph = host.querySelector('.ph');
  if (ph) {
    let last = null;
    for (const el of ph.children) { if (!el.matches('.ph-top, .ph-seg, .ph-chips, .ph-hero, .ph-grid')) break; el.classList.add('mast'); last = el; }
    if (last) last.classList.add('mast-end');
    let tc = document.querySelector('meta[name="theme-color"]');
    if (!tc) { tc = document.createElement('meta'); tc.name = 'theme-color'; document.head.appendChild(tc); }
    const navy = getComputedStyle(root).getPropertyValue('--navy').trim(); if (navy) tc.content = navy;
  }
  if (!pagerOn) { pagerOn = true; pager(root); }
  if (calm()) return;
  countUp(host);
  if (wired) return;
  wired = true;
  /* a tap plays the charm where the finger landed */
  document.addEventListener('pointerdown', ev => {
    if (!root.hasAttribute('data-phone') || !root.dataset.charm) return;
    const el = ev.target.closest && ev.target.closest('.ph-tile, .ph-list li, .ph-line');
    if (!el || el.classList.contains('tapped')) return;
    el.classList.add('tapped');
    setTimeout(() => el.classList.remove('tapped'), 1700);
  }, { passive: true });
  /* the scene climbs as the page scrolls, and leans with the phone where tilt is free to read */
  const lean = (x, y) => document.querySelectorAll('.ph-hero .m-sky').forEach(k => { k.style.setProperty('--mx', x.toFixed(3)); k.style.setProperty('--my', y.toFixed(3)); });
  addEventListener('scroll', () => { const y = Math.min(400, scrollY); document.querySelectorAll('.ph-hero .m-sky').forEach(k => k.style.setProperty('--sy', y.toFixed(0))); }, { passive: true });
  if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission !== 'function') {
    addEventListener('deviceorientation', ev => { if (ev.gamma == null) return; lean(Math.max(-.5, Math.min(.5, ev.gamma / 50)), Math.max(-.5, Math.min(.5, (ev.beta - 40) / 60))); }, { passive: true });
  }
  /* pull down at the top: the charm comes out with the finger, and past the line the view plays in again */
  let y0 = null, pull = 0, tag = null;
  const tagEl = () => tag || (tag = Object.assign(document.createElement('div'), { id: 'ppull' }), tag.setAttribute('aria-hidden', 'true'), tag.innerHTML = '<i></i>', document.body.appendChild(tag), tag);
  addEventListener('touchstart', ev => { y0 = root.hasAttribute('data-phone') && scrollY <= 0 && !document.getElementById('psheet') ? ev.touches[0].clientY : null; pull = 0; }, { passive: true });
  addEventListener('touchmove', ev => {
    if (y0 == null) return;
    pull = Math.max(0, Math.min(120, (ev.touches[0].clientY - y0) * .55));
    if (scrollY > 0) { pull = 0; y0 = null; }
    const t = tagEl(); t.style.setProperty('--p', pull.toFixed(0)); t.classList.toggle('ready', pull >= 78); t.classList.toggle('show', pull > 6);
  }, { passive: true });
  addEventListener('touchend', () => {
    if (y0 == null || !tag) return;
    const go = pull >= 78; y0 = null; pull = 0;
    tag.classList.remove('ready'); tag.classList.toggle('away', go); tag.style.setProperty('--p', 0);
    setTimeout(() => tag && tag.classList.remove('show', 'away'), go ? 520 : 0);
    if (go && redraw) { state.fresh = true; setTimeout(redraw, 260); }
  }, { passive: true });
}

/* turning the phone, or dragging a window across 640px, redraws in the layout that now fits */
export function watch(render) {
  redraw = render;
  const mm = window.matchMedia(MQ);
  const go = () => { closeSheet(); render(); };
  if (mm.addEventListener) mm.addEventListener('change', go); else if (mm.addListener) mm.addListener(go);
}

export function off() {
  const t = document.getElementById('ptabs'); if (t) t.remove();
  closeSheet();
}

/* ------------------------------------------------------------------ pieces */

const pctWord = v => Number.isFinite(v) ? Math.round(v * 100) + '%' : '—';
const chip = d => !Number.isFinite(d) ? '' : `<span class="ph-chip ${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '▲' : '▼'} ${Math.abs(d).toFixed(0)}%</span>`;
const tile = (label, value, sub = '') => `<div class="ph-tile"><span class="ph-l">${esc(label)}</span><b>${value}</b>${sub ? `<span class="ph-s">${sub}</span>` : ''}</div>`;

function periodWord(q) {
  const m = q.view.month;
  return q.view.basis === 'month' ? F.monthName(m, true) : `${m.slice(0, 4)} so far`;
}

/* Matt, 2026-12-10: "have a last month trump a this month, when this month is 0 but also have a small
   subscript showing 'this month: $0'". Early in a month nothing is in the books yet, and a page of
   zeros reads as broken. So an empty month shows the last month that has figures, and says so. */
function period(q) {
  const w = q.window(), m = q.view.month;
  if (q.view.basis !== 'month' || Math.abs(q.sum('rev', w)) >= 1 || Math.abs(q.sum('ni', w)) >= 1) return { w, month: m, label: periodWord(q), note: '' };
  const last = q.months.filter(x => x < m).reverse().find(x => Math.abs(q.sum('rev', [x])) >= 1 || Math.abs(q.sum('ni', [x])) >= 1);
  if (!last) return { w, month: m, label: periodWord(q), note: '' };
  return { w: [last], month: last, label: F.monthName(last, true), note: `This month: ${F.money(0)}` };
}

function seg(q) {
  const b = q.view.basis === 'month' ? 'month' : 'ytd';
  return `<div class="ph-seg" role="tablist">
    <button class="${b === 'ytd' ? 'on' : ''}" data-act="basis" data-arg="ytd">This year</button>
    <button class="${b === 'month' ? 'on' : ''}" data-act="basis" data-arg="month">This month</button></div>`;
}

function top(ctx, title) {
  const s = ctx.s, brand = s.data.brand;
  const who = s.data.session && s.data.session.named ? String(s.data.session.name).split(' ')[0] : '';
  const h = new Date().getHours();
  const hello = (h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening') + (who ? ', ' + who : '');
  return `<header class="ph-top"><span class="ph-mark">${brand.logo ? `<img src="${esc(brand.logo)}" alt="">` : brandMark(brand, 36)}</span>
    <div><small>${title ? esc(brand.name || '') : esc(hello)}${PROSPECT ? ' · Sample figures' : ''}</small><b>${esc(title || brand.name || '')}</b></div>
    ${askOn(ctx.s) ? `<button class="ph-me ph-ask" data-act="ask" aria-label="Open Elevate AI"><i class="eai-dot"></i></button>` : ''}
    ${PROSPECT ? '' : `<button class="ph-me" data-act="psheet" data-arg="me" aria-label="Your account">${icon('people', 20)}</button>`}</header>`;
}

function bars(q) {
  const months = q.months.slice(Math.max(0, q.months.indexOf(q.view.month) - 11), q.months.indexOf(q.view.month) + 1);
  const vals = months.map(m => Math.max(0, q.sum('rev', [m])));
  const max = Math.max(1, ...vals);
  return `<div class="ph-bars">${months.map((m, i) => `<div class="ph-bar${m === q.view.month ? ' now' : ''}">
    <i style="height:${Math.max(2, vals[i] / max * 100).toFixed(1)}%"></i><span>${F.monthName(m).slice(0, 1)}</span></div>`).join('')}</div>`;
}

function stays(ctx) {
  const st = ctx.q.data.stays;
  return st && Array.isArray(st.properties) && st.properties.length ? st : null;
}

function openQuestions(app) {
  const b = app.books;
  return b && Array.isArray(b.questions) ? b.questions.filter(x => !x.answer).length : 0;
}

/* -------------------------------------------------------------------- home */

/* A company whose books are not connected has no profit to lead with, and "$0" would read as a bad year (True
   North, 2026-12-13: its job system is connected, its ledger is not). Its home leads with what it does have: the
   headline of its work, the figures beside it, and the work itself. */
function workHome(ctx) {
  const q = ctx.q, ind = q.ind, money = new Set(['revenue', 'grossMargin', 'netIncome', 'cashDays']);
  const ks = []; for (const id of q.kpiIds()) { if (money.has(id)) continue; try { const k = q.kpi(id, 'ytd'); if (k && Number.isFinite(k.value) && k.value) ks.push(k); } catch (e) { /* not in this view */ } }
  if (!ks.length) return null;
  const lead = ks[0], many = (ind.unit && ind.unit.many) || 'work';
  const rows = q.unitRows().filter(u => !/complete|closed|lost/i.test(u.status || '')).slice(0, 6);
  return `${top(ctx)}
    <section class="ph-hero"><span class="ph-eyebrow">${esc(lead.label)}</span>
      <strong>${esc(U.display(lead))}</strong><p>${esc(lead.note || '')}</p></section>
    ${ks.length > 1 ? `<div class="ph-grid${ks.length === 4 ? ' three' : ''}">${ks.slice(1, 5).map(k => tile(k.label, esc(U.display(k)), esc(k.note || ''))).join('')}</div>` : ''}
    ${rows.length ? `<section class="ph-card"><h3>Your ${esc(many)}</h3><div class="ph-lines">${rows.map(u => `<div class="ph-line"><span>${esc(u.short || u.name)}</span><b>${esc(u.status || '')}</b></div>`).join('')}</div></section>` : ''}
    <section class="ph-card ph-status"><span class="ph-dot"></span><div><b>Your books are not connected yet</b><span>Income, costs and cash appear here once your accounting is connected on a computer.</span></div></section>`;
}

function home(ctx, app) {
  const q = ctx.q, per = period(q), w = per.w;
  if (!q.months.some(m => Math.abs(q.sum('rev', [m])) > 0.005 || Math.abs(q.sum('ni', [m])) > 0.005)) { const alt = workHome(ctx); if (alt) return alt; }
  const rev = q.sum('rev', w), ni = q.sum('ni', w), cost = rev - ni;
  const ya = q.sameMonthsLastYear(), ago = ya.length ? q.sum('rev', ya) : 0;
  const kept = rev > 0 && ni >= 0 && ni <= rev ? ni / rev : NaN;
  const closed = q.data.meta.closedThrough || '';
  const open = per.month > closed;
  const cents = Number.isFinite(kept) ? Math.round(kept * 100) : null;
  const line = !(rev > 0) ? 'No income has been recorded for this period yet.'
    : ni >= 0 ? (cents !== null ? `You kept ${F.money(ni)} of the ${F.money(rev)} that came in, about ${cents} ${cents === 1 ? 'cent' : 'cents'} of every dollar.` : `This period ended ${F.money(ni)} ahead on ${F.money(rev)} of income.`)
      : `You spent ${F.money(-ni)} more than the ${F.money(rev)} that came in.`;
  const st = stays(ctx);
  let fourth = tile('Kept per dollar', Number.isFinite(kept) ? Math.round(kept * 100) + '¢' : '—');
  let soon = '';
  if (st) {
    const sp = span(ctx, st), m = measure(st, st.properties, sp.from, sp.to);
    fourth = tile('Occupancy', pctWord(m.occ), `${F.plural(m.nights, 'night', 'nights')}`);
    const today = st.asOf;
    const next = st.bookings.filter(b => b.status !== 'cancelled' && b.in >= today).sort((a, b) => a.in < b.in ? -1 : 1).slice(0, 3);
    const name = id => (st.properties.find(p => p.id === id) || {}).name || '';
    if (next.length) soon = `<section class="ph-card"><h3>Coming up</h3><ul class="ph-list">${next.map(b => `<li>
      <span class="ph-date"><b>${esc(shortDay(b.in).split(' ')[1])}</b>${esc(shortDay(b.in).split(' ')[0])}</span>
      <div><b>${esc(b.guest || 'Guest')}</b><span>${esc(name(b.p))} · ${F.plural(Math.max(1, Math.round((D(b.out) - D(b.in)) / DAY)), 'night', 'nights')}</span></div></li>`).join('')}</ul></section>`;
  }
  const todo = openQuestions(app);
  return `${top(ctx)}${seg(q)}
    <section class="ph-hero"><span class="ph-eyebrow">Profit · ${esc(per.label)}</span>
      <strong>${F.money(ni)}</strong>${per.note ? `<sub class="ph-sub0">${esc(per.note)}</sub>` : ''}<p>${line}</p>
      ${Number.isFinite(kept) ? `<div class="ph-meter"><i style="width:${Math.max(0, Math.min(100, kept * 100)).toFixed(0)}%"></i></div>` : ''}
      ${open ? `<span class="ph-tag">${per.note ? esc(F.monthName(per.month)) : 'This month'} is still being reconciled</span>` : ''}</section>
    <div class="ph-grid">
      ${tile('Income', F.money(rev), q.view.basis !== 'month' && ago > 0 ? chip((rev - ago) / ago * 100) + ' vs last year' : '')}
      ${tile('Costs', F.money(cost))}
      ${tile('Cash in the bank', F.money(q.bal('cash')))}
      ${fourth}
    </div>
    ${(() => { let b = null; try { b = brief(ctx, 0); } catch (e) { b = null; } return b ? `<section class="ph-card ph-brief"><h3>The brief</h3><p>${b.text}</p><span>${b.foot}</span></section>` : ''; })()}
    ${(() => { /* Watch on the phone: a figure outside its own last year is said here too, in the page's own words */
      let fl = []; try { fl = watchFlags(ctx) || []; } catch (e) { fl = []; }
      return fl.slice(0, 3).map(f => `<section class="ph-card ph-status ph-watch"><span class="ph-dot warn"></span><div><b>${esc(f.name)}</b><span>${f.why}</span></div></section>`).join(''); })()}
    <section class="ph-card"><h3>Income by month</h3>${bars(q)}</section>
    ${todo ? `<button class="ph-card ph-nudge" data-act="ptab" data-arg="todo"><span class="ph-dot warn"></span>
      <div><b>${todo} ${todo === 1 ? 'question needs' : 'questions need'} your answer</b><span>It takes a minute and keeps the books moving</span></div>${icon('chevron', 18)}</button>` : ''}
    ${closed ? `<section class="ph-card ph-status"><span class="ph-dot good"></span><div><b>Books reconciled through ${esc(F.monthName(closed, true))}</b>
      <span>Every account checked against its statement</span></div></section>` : ''}
    ${soon}`;
}

/* ----------------------------------------------------------------- rentals */

function profitOf(st, id, w) {
  const row = st.profit && Array.isArray(st.profit.rows) ? st.profit.rows.find(r => r.p === id) : null;
  if (!row) return null;
  const t = { income: 0, costs: 0, net: 0 };
  for (const m of w) { const x = row.months[m]; if (x) { t.income += x.income || 0; t.costs += x.costs || 0; t.net += x.net || 0; } }
  return t;
}

function nextGuest(st, id) {
  return st.bookings.filter(b => b.status !== 'cancelled' && b.p === id && b.out > st.asOf).sort((a, b) => a.in < b.in ? -1 : 1);
}

/* The totals show the exact dollar figure, the way the cards under them do. Display only, no figure
   changes. A card of $10K or more is still compacted by money(), so the note says what the cards add to. */
const cardShown = v => {
  const a = Math.abs(v), s = v < 0 ? -1 : 1;
  if (a >= 1e6) return s * Math.round(a / (a >= 1e8 ? 1e6 : 1e5)) * (a >= 1e8 ? 1e6 : 1e5);
  if (a >= 1e4) return s * Math.round(a / 1e3) * 1e3;
  return s * Math.round(a);
};
/* The tiles are exact; each card is rounded on its own, so the cards can add to a little less or more. When they
   do, one line under both tiles says what each row of cards adds to. */
function totalTile(income, profit, incomeParts, profitParts) {
  const adds = (total, parts) => { const t = parts.reduce((a, v) => a + cardShown(v), 0); return Math.round(t) !== Math.round(total) ? t : null; };
  const i = adds(income, incomeParts), p = profit === null ? null : adds(profit, profitParts);
  const note = i !== null && p !== null ? `Each card is rounded, so the Income cards add to ${F.money(i)} and the Profit cards to ${F.money(p)}.`
    : i !== null ? `Each card is rounded, so the Income cards add to ${F.money(i)}.` : p !== null ? `Each card is rounded, so the Profit cards add to ${F.money(p)}.` : '';
  return `<div class="ph-grid">${tile('Income', F.exact(income, 0))}${tile('Profit', profit === null ? '\u2014' : F.exact(profit, 0))}</div>${note ? `<p class="ph-foot">${note}</p>` : ''}`;
}

function rentals(ctx) {
  const st = stays(ctx), q = ctx.q, w = q.window(), sp = span(ctx, st);
  const all = measure(st, st.properties, sp.from, sp.to);
  const base = document.body.dataset.base || '';
  let incomeTotal = 0, profitTotal = 0, profitMissing = 0;
  const shown = [], shownProfit = [];
  const cards = st.properties.map(p => {
    const m = measure(st, [p], sp.from, sp.to), pr = profitOf(st, p.id, w), ph = photo(p), ng = nextGuest(st, p.id)[0];
    incomeTotal += pr ? pr.income : m.gross;
    if (pr) profitTotal += pr.net; else profitMissing++;
    shown.push(pr ? pr.income : m.gross);
    if (pr) shownProfit.push(pr.net);
    const here = ng && ng.in <= st.asOf;
    return `<button class="ph-prop" data-act="psheet" data-arg="prop:${esc(p.id)}">
      <div class="ph-photo"${ph ? ` style="background-image:url('${esc(ph.startsWith('data:') ? ph : base + ph)}')"` : ''}>
        <span class="ph-occ">${pctWord(m.occ)} booked</span><h3>${esc(p.name)}</h3></div>
      <div class="ph-nums"><div><b>${F.num(m.nights)}</b><span>Nights</span></div>
        <div><b>${F.money(pr ? pr.income : m.gross)}</b><span>Income</span></div>
        <div><b class="${pr && pr.net < 0 ? 'neg' : ''}">${pr ? F.money(pr.net) : '—'}</b><span>Profit</span></div></div>
      <div class="ph-next">${ng ? `<span class="ph-dot ${here ? 'good' : ''}"></span>${here ? `${esc(ng.guest || 'A guest')} is here until ${esc(shortDay(ng.out))}` : `Next: ${esc(ng.guest || 'a guest')}, ${esc(shortDay(ng.in))}`}` : 'Nothing booked ahead'}</div>
    </button>`;
  }).join('');
  const mn = F.monthName(q.view.month, true);
  const when = q.view.basis === 'month' ? mn : `January to ${mn}`;
  return `${top(ctx, 'Rentals')}${seg(q)}
    <p class="ph-sub">${esc(when)}</p>
    <div class="ph-grid three">${tile('Booked', pctWord(all.occ))}${tile('Nights', F.num(all.nights))}${tile('Per night', Number.isFinite(all.adr) ? F.exact(all.adr, 0) : '—')}</div>
    ${totalTile(incomeTotal, profitMissing ? null : profitTotal, shown, shownProfit)}
    <p class="ph-foot">Income and profit come from the books, counted on the day each payout landed.</p>
    ${cards}
    <p class="ph-foot">The calendar, bookings and books tie-out are there when you open this on a computer.</p>`;
}

function propSheet(ctx, id) {
  const st = stays(ctx); if (!st) return '';
  const p = st.properties.find(x => x.id === id); if (!p) return '';
  const q = ctx.q, w = q.window(), sp = span(ctx, st), m = measure(st, [p], sp.from, sp.to), pr = profitOf(st, id, w);
  const ahead = nextGuest(st, id).slice(0, 5);
  const row = (a, b, cls = '') => `<div class="ph-line ${cls}"><span>${a}</span><b>${b}</b></div>`;
  return `<h2>${esc(p.name)}</h2><p class="ph-sub">${esc(p.detail || '')} · ${esc(periodWord(q))}</p>
    <div class="ph-grid three">${tile('Booked', pctWord(m.occ))}${tile('Nights', F.num(m.nights))}${tile('Per night', Number.isFinite(m.adr) ? F.exact(m.adr, 0) : '—')}</div>
    ${pr ? `<div class="ph-lines">${row('Income', F.money(pr.income))}${row('Costs', F.money(pr.costs))}${row('Profit', F.money(pr.net), 'total')}</div>` : ''}
    <h3>Booked ahead</h3>
    ${ahead.length ? `<ul class="ph-list">${ahead.map(b => `<li><span class="ph-date"><b>${esc(shortDay(b.in).split(' ')[1])}</b>${esc(shortDay(b.in).split(' ')[0])}</span>
      <div><b>${esc(b.guest || 'Guest')}</b><span>${F.plural(Math.max(1, Math.round((D(b.out) - D(b.in)) / DAY)), 'night', 'nights')} · ${esc(b.ch || '')}</span></div></li>`).join('')}</ul>` : '<p class="ph-sub">Nothing booked ahead.</p>'}`;
}

/* ---------------------------------------------------------------- bookings */

/* a studio's sessions and money from HoneyBook through Zapier (pages/bookings.js), the same figures as the page */
function studio(ctx) {
  const b = bookingsOf(ctx), m = bkMeasure(b);
  const next = m.ahead.slice(0, 6);
  return `${top(ctx, 'Bookings')}
    <section class="ph-hero"><span class="ph-eyebrow">${m.ahead.length === 1 ? 'Session' : 'Sessions'} in the next 90 days</span>
      <strong>${F.num(m.ahead.length)}</strong><p>Worth ${F.money(m.aheadValue)}, from ${esc(b.source || 'HoneyBook')} through ${esc(b.via || 'Zapier')}.</p></section>
    <div class="ph-grid three">${tile(`Paid in ${m.year}`, F.money(m.received))}${tile('Still owed', F.money(m.stillOwed))}${tile('Inquiries', F.num(m.inquiries.length), 'not booked yet')}</div>
    <section class="ph-card"><h3>Coming up</h3>${next.length ? `<ul class="ph-list">${next.map(x => `<li>
      <span class="ph-date"><b>${esc(shortDay(x.date).split(' ')[1])}</b>${esc(shortDay(x.date).split(' ')[0])}</span>
      <div><b>${esc(x.client || 'A client')}</b><span>${esc(x.type || x.name || '')}${Number.isFinite(x.total) && x.total - (x.paid || 0) > 0.005 ? ` · ${F.money(x.total - (x.paid || 0))} owed` : ' · paid'}</span></div></li>`).join('')}</ul>` : '<p class="ph-sub">Nothing booked over the next 90 days.</p>'}</section>
    <p class="ph-foot">Every payment, invoice and inquiry is there when you open this on a computer.</p>`;
}

/* ------------------------------------------------------------------- money */

const LINES = [['cor', 'Direct costs'], ['labor', 'Payroll'], ['facility', 'Facilities'], ['equip', 'Equipment'], ['sales', 'Marketing'],
  ['admin', 'Office & admin'], ['int', 'Interest'], ['dep', 'Depreciation'], ['other', 'Other']];

function money(ctx) {
  const q = ctx.q, per = period(q), w = per.w, own = ctx.s.industry.lines || {};
  const rev = q.sum('rev', w), ni = q.sum('ni', w);
  const rows = LINES.map(([id, name]) => ({ name: own[id] || name, v: q.sum(id, w) })).filter(r => Math.abs(r.v) >= 1).sort((a, b) => b.v - a.v);
  const max = Math.max(1, ...rows.map(r => r.v));
  const rec = Array.isArray(q.data.meta.reconciled) ? q.data.meta.reconciled : [];
  const fit = q.data.fit && Array.isArray(q.data.fit.checks) ? q.data.fit.checks[0] : null;
  let agree = '';
  if (fit && Array.isArray(fit.months)) {
    const ms = fit.months.filter(x => w.includes(x.m)), a = ms.reduce((t, x) => t + x.a, 0), b = ms.reduce((t, x) => t + x.b, 0);
    if (a > 0 && b > 0) {
      const gap = Math.abs(a - b) / Math.max(a, b) * 100;
      agree = `<section class="ph-card ph-status"><span class="ph-dot ${gap <= 5 ? 'good' : 'warn'}"></span><div><b>${esc(fit.a.source)} and ${esc(fit.b.source)} are ${gap.toFixed(1)}% apart</b>
        <span>${esc(fit.a.label)} ${F.money(a)}, ${esc(fit.b.label.toLowerCase())} ${F.money(b)}</span></div></section>`;
    }
  }
  return `${top(ctx, 'Money')}${seg(q)}
    <section class="ph-card"><h3>Where it went · ${esc(per.label)}</h3>${per.note ? `<sub class="ph-sub0">${esc(per.note)}</sub>` : ''}
      <div class="ph-line big"><span>Income</span><b>${F.money(rev)}</b></div>
      ${rows.map(r => `<div class="ph-spend"><div class="ph-line"><span>${esc(r.name)}</span><b>${F.money(r.v)}</b></div><div class="ph-track"><i style="width:${Math.max(2, r.v / max * 100).toFixed(1)}%"></i></div></div>`).join('')}
      <div class="ph-line total"><span>Profit</span><b class="${ni < 0 ? 'neg' : ''}">${F.money(ni)}</b></div></section>
    <section class="ph-card"><h3>Cash</h3><div class="ph-line big"><span>In the bank today</span><b>${F.money(q.bal('cash'))}</b></div>
      ${rec.map(r => `<div class="ph-line"><span>${esc(r.account)}</span><b>${F.exact(r.balance, 0)}</b></div>`).join('')}</section>
    ${agree}
    <p class="ph-foot">The full statements, the month by month detail and the account by account checks are there when you open this on a computer.</p>`;
}

/* ------------------------------------------------------------------- shell */

function tabsFor(ctx, app, pages) {
  const t = [['home', 'Home', 'compass']];
  if (stays(ctx)) t.push(['stays', (ctx.s.pages().find(p => p.id === 'stay-home') || {}).name || 'Rentals', 'store']);
  if (bookingsOf(ctx) && ctx.s.pages().find(p => p.id === 'bk-home')) t.push(['bookings', 'Bookings', 'clock']);
  /* an agency: its six chairs behind one tab, picked from a row of chips */
  if (ctx.q.data.agency && ctx.s.pages().find(p => p.id === 'ag-pulse')) t.push(['agency', 'Agency', 'gauge']);
  t.push(['money', 'Money', 'wallet']);
  if (ctx.q.data.mkt && ctx.s.pages().find(p => p.id.startsWith('mkt-'))) t.push(['growth', 'Marketing', 'target']);
  if (pages['books-home'] && ctx.s.pages().find(p => p.id === 'books-home')) t.push(['todo', 'To do', 'check']);
  return t;
}

export function draw(ctx, app, pages) {
  style();
  const tabs = tabsFor(ctx, app, pages);
  if (!tabs.find(t => t[0] === state.tab)) state.tab = 'home';
  let body;
  if (state.tab === 'stays') body = rentals(ctx);
  else if (state.tab === 'bookings') body = studio(ctx);
  else if (state.tab === 'agency') body = `${top(ctx, 'Agency')}<div class="ph-chips" role="tablist">${AG_PHONE.map(([id, name]) =>
    `<button class="${id === state.ag ? 'on' : ''}" data-act="pag" data-arg="${id}" role="tab" aria-selected="${id === state.ag}">${esc(name)}</button>`).join('')}</div>${agencyPhone(ctx, state.ag)}`;
  else if (state.tab === 'money') body = money(ctx);
  else if (state.tab === 'growth') body = `${top(ctx, 'Marketing')}${growthPhone(ctx)}`;
  else if (state.tab === 'todo') body = `${top(ctx, 'To do')}<div class="ph-desk">${pages['books-home'](ctx)}</div>`;
  else body = home(ctx, app);

  let bar = document.getElementById('ptabs');
  if (!bar) { bar = document.createElement('nav'); bar.id = 'ptabs'; bar.setAttribute('aria-label', 'Sections'); document.body.appendChild(bar); }
  const todo = openQuestions(app);
  bar.innerHTML = tabs.map(([id, name, ic]) => `<button class="${id === state.tab ? 'on' : ''}" data-act="ptab" data-arg="${id}">
    <span class="ph-ic">${icon(ic, 22)}${id === 'todo' && todo ? `<em>${todo}</em>` : ''}</span>${esc(name)}</button>`).join('');
  state.ctx = ctx;
  /* a sheet that is open reads the page's switches, so it is drawn again with the page under it */
  const open = state.sheet && document.querySelector('#psheet .ph-sheet');
  if (open) { const html = sheetHtml(state.sheet), body = open.querySelector('.ph-sbody'); if (html && body) body.innerHTML = html; }
  /* the chip that is on stays in sight: the row is drawn again from its start with every page */
  if (state.tab === 'agency') requestAnimationFrame(() => { const row = document.querySelector('.ph-chips'), on = row && row.querySelector('.on');
    if (on) row.scrollLeft = Math.max(0, on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2); });
  const enter = state.fresh; state.fresh = false;
  const dir = enter && state.dir ? (state.dir > 0 ? ' dir-next' : ' dir-prev') : ''; state.dir = 0;
  /* a view that was not on the screen a moment ago opens at its top */
  const key = state.tab + (state.tab === 'agency' ? '-' + state.ag : '');
  if (state.key && state.key !== key) requestAnimationFrame(() => { if (!document.body.dataset.lock) scrollTo({ top: 0, behavior: 'instant' }); });
  state.key = key;
  if (PROSPECT) body += `<section class="ph-card ph-invite"><b>Would you like this with your own numbers?</b><span>We connect the software you already use, read only.</span><a class="ph-btn" href="${esc(bookLink(ctx.s))}" target="_blank" rel="noopener">Book a call</a></section>`;
  return `<div class="ph${enter ? ' enter' : ''}${dir}" data-ptab="${state.tab}" data-pview="${state.tab}${state.tab === 'agency' ? '-' + state.ag : ''}">${body}</div>`;
}

function meSheet(ctx) {
  const s = ctx.s, me = s.data.session || {}, out = s.tenant && s.tenant.signout;
  const named = me.name && me.name !== me.email;
  /* served by the portal (it has a sign-out address): the two places the desktop rail links to are here too
     (Matt, 2026-12-11: "a way for me to get back to the admin console from mobile", "a way to get to the system status page") */
  const portal = typeof out === 'string' && /^\/[A-Za-z0-9/_-]*$/.test(out);
  return `<h2>${esc(named ? me.name : 'Your account')}</h2><p class="ph-sub">${esc(me.email || s.data.brand.name || '')}</p>
    ${portal ? `<div class="ph-links">${me.admin ? '<a class="ph-link" href="/admin/"><b>Admin console</b><span>Switch company</span></a>' : ''}<a class="ph-link" href="/status/"><b>System status</b><span>Every connection, up or down</span></a></div>` : ''}
    <div class="ph-acts">${portal ? `<a class="ph-btn" href="${esc(out)}">Sign out</a>` : '<button class="ph-btn" data-act="sign-out">Sign out</button>'}</div>
    <p class="ph-foot">Every statement and setting is there when you open this on a computer.</p>`;
}

/* ------------------------------------------------------------------- sheets
   A sheet comes up from the bottom edge and goes back the way it came. It follows a finger pulled down on
   its handle, or on its content once that is scrolled to its top, and lets go past a third of its height
   or on a quick flick. The page behind it is held still while it is up, and the sheet keeps clear of the
   home bar, the notch and the corners. */
let lockY = 0;
function lock(on) {
  const b = document.body;
  if (on) { if (b.dataset.lock) return; lockY = scrollY; b.dataset.lock = '1'; Object.assign(b.style, { position: 'fixed', top: -lockY + 'px', left: '0', right: '0' }); }
  else if (b.dataset.lock) { delete b.dataset.lock; Object.assign(b.style, { position: '', top: '', left: '', right: '' }); scrollTo({ top: lockY, behavior: 'instant' }); }
}
function closeSheet(slide) {
  const w = document.getElementById('psheet');
  state.sheet = null;
  if (!w) return;
  lock(false);
  if (!slide || matchMedia('(prefers-reduced-motion: reduce)').matches) { w.remove(); return; }
  w.removeAttribute('id'); w.classList.add('psheet', 'out');
  setTimeout(() => w.remove(), 280);
}
function openSheet(html) {
  const w = document.createElement('div');
  w.id = 'psheet'; w.className = 'psheet';
  w.innerHTML = `<div class="ph-back" data-act="psheet-close"></div><div class="ph-sheet" role="dialog" aria-modal="true">${GRAB}<div class="ph-sbody">${html}</div></div>`;
  document.body.appendChild(w);
  lock(true);
  const sh = w.querySelector('.ph-sheet'), back = w.querySelector('.ph-back');
  let y0 = null, x0 = 0, dy = 0, drag = false, ly = 0, lt = 0, v = 0;
  sh.addEventListener('touchstart', ev => {
    const t = ev.touches[0], body = sh.querySelector('.ph-sbody');
    y0 = ev.touches.length === 1 && (!body.contains(ev.target) || body.scrollTop <= 0) ? t.clientY : null;
    x0 = t.clientX; dy = 0; drag = false; ly = t.clientY; lt = performance.now(); v = 0;
  }, { passive: true });
  sh.addEventListener('touchmove', ev => {
    if (y0 == null) return;
    const t = ev.touches[0]; dy = t.clientY - y0;
    if (!drag) {
      if (dy < -4) { y0 = null; return; }
      if (dy < 8 || Math.abs(t.clientX - x0) > dy) return;
      drag = true; w.classList.add('drag');
    }
    if (ev.cancelable) ev.preventDefault();
    if (performance.now() > lt) { v = (t.clientY - ly) / (performance.now() - lt); ly = t.clientY; lt = performance.now(); }
    const d = Math.max(0, dy);
    sh.style.transform = `translate3d(0, ${d.toFixed(1)}px, 0)`;
    back.style.opacity = Math.max(0, 1 - d / sh.offsetHeight).toFixed(3);
  }, { passive: false });
  const end = () => {
    if (!drag) { y0 = null; return; }
    drag = false; y0 = null; w.classList.remove('drag');
    if (dy > Math.min(160, sh.offsetHeight * .33) || (v > .5 && dy > 24)) { closeSheet(true); return; }
    sh.style.transform = ''; back.style.opacity = '';
  };
  sh.addEventListener('touchend', end, { passive: true }); sh.addEventListener('touchcancel', end, { passive: true });
  back.addEventListener('touchmove', ev => { if (ev.cancelable) ev.preventDefault(); }, { passive: false });
}
function sheetHtml(arg) {
  const [kind, id] = String(arg).split(':');
  return !state.ctx ? '' : kind === 'prop' ? propSheet(state.ctx, id) : kind === 'me' ? meSheet(state.ctx) : /^ag[cmds]$/.test(kind) ? agencySheet(state.ctx, kind, id) : '';
}
const GRAB = '<button class="ph-grab" data-act="psheet-close" aria-label="Close"></button>';

/* true when the page should be drawn again */
export function act(what, arg) {
  if (what === 'ptab') { closeSheet(); state.fresh = state.tab !== arg; state.tab = arg; return true; }
  if (what === 'pag') { closeSheet(); if (state.tab !== 'agency') { state.tab = 'agency'; state.fresh = true; } const to = AG_PHONE.some(t => t[0] === arg) ? arg : 'pulse'; const ix = k => AG_PHONE.findIndex(t => t[0] === k);
    if (to !== state.ag) { state.dir = state.fresh ? 0 : Math.sign(ix(to) - ix(state.ag)); state.fresh = true; } state.ag = to; return true; }
  if (what === 'psheet-close') { closeSheet(true); return false; }
  if (what === 'psheet') {
    closeSheet();
    const html = sheetHtml(arg);
    if (!html) return false;
    openSheet(html);
    state.sheet = String(arg);
  }
  return false;
}
