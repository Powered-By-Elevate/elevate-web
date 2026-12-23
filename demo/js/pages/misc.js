/* Start here, and the three lighter modules. Start here is the page a buyer
   lands on, so it carries the industry switch, the figures that matter today,
   and a door to each place. */

import { glance as stayGlance } from './stays.js?v=d33d7d47ef';
import { monthly as booksMonthly } from './books.js?v=d33d7d47ef';
import * as F from '../fmt.js?v=d33d7d47ef';
import * as C from '../chart.js?v=d33d7d47ef';
import * as U from '../ui.js?v=d33d7d47ef';
import * as M from '../calm.js?v=d33d7d47ef';
import { flags } from './ops.js?v=d33d7d47ef';
import { esc, icon, brandMark, connTile, INDUSTRY_ICON } from '../icons.js?v=d33d7d47ef';
import { scene, motif } from '../scenes.js?v=d33d7d47ef';
import { PROSPECT, bookLink } from '../site.js?v=d33d7d47ef';

/* ⛔ TRUNCATE WHERE THE INFORMATION IS NOT.

   A filing is named `<place> - <date> <type>`, and the row cut the END of the
   string, which is the type: "Summerton Middle School - 2026-10-22 Executed
   agreem\u2026". The publishing session measured it showing 196px of a needed
   371px at 1024 wide, so nearly half went, and what went was the only part
   that tells one filing from the next. Place and date survived, and those are
   the parts a reader can already see from the folder they are standing in.

   Protecting the tail alone was not enough: measured again, construction's
   longer types ("Request for information") still lost at 1024, because place
   AND date AND type genuinely do not fit a 300px column and something has to
   go. The date is what goes. The list is newest first and says so in its foot,
   so it is already ordered by date, and the date is the one fact a reader can
   infer from position. It moves to the meta line, which is its own row at 11px
   and has the room.

   So the name line carries the two identifying facts, place and type, with the
   type protected and the place taking the ellipsis. Nothing on that line
   competes with anything else, which is why it holds at every width rather
   than at the widths someone checked. A name that does not match the pattern
   is left whole and behaves as before. */
/* 2026-10-29 reads as a file stamp. A person reads Oct 29, 2026. */
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function dayOf(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  return m ? `${MON[+m[2] - 1]} ${+m[3]}, ${m[1]}` : String(iso || '');
}

function filedName(raw) {
  const name = String(raw).replace(/\.[a-z0-9]+$/i, '');
  const m = name.match(/^(.*?)\s*-\s*(\d{4}-\d{2}-\d{2})\s+(.+)$/);
  if (!m) return { line: `<span class="jf-h">${esc(name)}</span>`, when: '' };
  /* ⛔ THE SEPARATOR IS IN THE TEXT, NOT ONLY IN THE PAINT.

     It began as a `::before` on the tail, which paints a bullet but puts
     nothing in `textContent`, so the row read `Elmgrove Civic CenterRequest
     for information` to anything that takes the text rather than the pixels:
     a copy, a screen reader, a find-in-page. The old single-line name had a
     literal separator and this had quietly dropped it. */
  return {
    line: `<span class="jf-h">${esc(m[1])}</span>`
      + `<span class="jf-sep"> \u00b7 </span>`
      + `<span class="jf-t">${esc(m[3])}</span>`,
    when: dayOf(m[2]),
  };
}

export function start(ctx) {
  /* ⚖️ Matt, 2026-11-16, on the whole Hub: *"i would never use the current
     financial dashboard we have because it is so overwhelming that it doesnt
     feel useful"*, *"this goes for the entire thing"*. Start here repeated the
     dashboard (a revenue banner, a figure strip, a twelve-month chart) and then
     added a door grid, an industry strip and a wall of connectors. It is now a
     briefing: how the company stands in four figures, what needs a look today,
     and where to go next. The revenue chart lives on the dashboard. */
  const { q, s } = ctx;
  const ind = s.industry, role = s.role;
  const kpis = (ctx.strip || ind.kpis).slice(0, 4);
  const month = esc(F.monthName(q.view.month, true));
  const status = q.reconClose ? (q.closed ? `Reconciled through ${esc(F.monthName(q.closed, true))}` : 'Not reconciled yet')
    : q.calendarClose ? (q.view.month > q.closed ? 'Month in progress' : `Books through ${esc(F.monthName(q.closed, true))}`)
    : !q.closed ? 'No month is signed off yet'
    : q.view.month > q.closed ? `Signed off through ${esc(F.monthName(q.closed, true))}` : 'Signed off';

  const head = M.head({
    mark: s.data.brand.logo ? `<img src="${esc(s.data.brand.logo)}" alt="">` : brandMark(s.data.brand, 46),
    eyebrow: s.data.session && s.data.session.named
      ? `${greeting()}, ${s.data.session.name.split(' ')[0]} · ${s.data.session.title}`
      : PROSPECT ? greeting() : `${greeting()} · ${role.name} view`,
    title: s.data.company,
    line: esc(F.inWindow((ind.headline.says || '{v}'), q.view.basis).replace('{v}', U.display(q.kpi(ind.headline.metric)))) + '.',
    stamp: `Books as of ${month}<br>${status}`,
  });

  /* The bright look opens on the client's own photograph, the way their
     website does, with the figures as cards over its foot. */
  const bright = s.data.brand.look === 'bright';
  const hero = bright && s.data.brand.hero;
  const KICO = { revenue: 'wallet', grossMargin: 'scale', cashDays: 'clock', netIncome: 'wallet', capex: 'wallet', jobs: 'people',
    activeProjects: 'target', roomNights: 'compass', hotelOcc: 'gauge', perStudent: 'scale', enrolled: 'school',
    fillRate: 'gauge', staffRatio: 'people' };
  const figs = `<div class="cm-strip${hero ? ' bx-over' : ''}">` + U.strip(kpis.map((id, slot) => {
    const k = q.kpi(id);
    /* a figure with no trend of its own draws itself, month by month, so no card is a number over empty space */
    if (!k.spark && k.display !== 'profitable') {
      const pts = q.months.slice(-12).map(m => q.kpi(id, 'month', m).value);
      if (pts.length > 1 && pts.every(Number.isFinite) && Math.max(...pts) - Math.min(...pts) > 1e-9) Object.assign(k, { spark: pts, sparkOf: `${k.label} by month` });
    }
    const options = q.kpiIds().map(oid => {
      const ok = q.kpi(oid);
      return { id: oid, label: ok.label, value: U.display(ok), note: ok.note || '' };
    });
    /* what the small chart draws, and its range, so it is never a line with no meaning */
    let sparkNote = '';
    const pts = (k.spark || []).filter(Number.isFinite);
    if (k.sparkOf && pts.length > 1) {
      const fmt = v => U.display({ value: v, display: k.sparkDisplay || k.display });
      sparkNote = `${k.sparkOf}, last ${F.plural(pts.length, 'month', 'months')}. Low ${fmt(Math.min(...pts))}, high ${fmt(Math.max(...pts))}.`;
    }
    /* green is better and red is worse: a cost reads the other way round, and stock or backlog is neither */
    const rose = pts[pts.length - 1] >= pts[0];
    const sparkColor = ['stockTurn', 'backlog'].includes(id) ? 'var(--ink-soft)' : k.invert ? (rose ? 'var(--bad)' : 'var(--good)') : null;
    return { id, slot, options, label: k.label, value: U.display(k), note: k.note ? esc(k.note) : '', spark: k.spark, sparkNote, sparkColor,
      ico: bright ? (KICO[id] || 'bars') : '' };
  })) + `</div>`;
  /* State the exact window the headline tiles cover so nobody mistakes them for the brief's finished-month window */
  const win = q.window();
  const winName = { month: 'One month', ytd: 'Year to date', ttm: 'Trailing twelve months', fy: 'Fiscal year' }[q.view.basis] || 'Window';
  const winSpan = win.length > 1 ? `${F.monthName(win[0], true)} to ${F.monthName(win[win.length - 1], true)}` : F.monthName(win[0], true);
  const winNote = q.closed && q.view.month > q.closed
    ? `<p class="cm-reads">${esc(`${winName}: ${winSpan}, including ${F.monthName(q.view.month, true)} (${q.openWord(q.view.month)})`)}.</p>`
    : '';

  const found = needsALook(ctx);
  const row = f => `<div class="cm-task" ${f.go ? `data-act="go" data-arg="${esc(f.go)}"` : `data-click="unit:${esc(f.id)}"`} tabindex="0">
      ${U.statusTag(f.tag, f.kind)}
      <span class="t"><b>${esc(f.name)}</b><span>${f.why}</span></span>
      <span class="o">${bright && f.owner ? `<i class="av">${esc(f.owner.split(' ').map(w => w[0]).join('').slice(0, 2))}</i>` : ''}${esc(f.owner || (s.industry.unitList || f.go ? '' : 'Unassigned'))}</span><span class="go">${icon('arrow', 14)}</span></div>`;
  const needs = M.section({
    title: 'What needs a look',
    note: found.length
      ? (found.some(f => f.card) ? `${F.countWord(found.length, true)} ${found.length === 1 ? 'thing' : 'things'}, the most at stake first.`
        : ind.focus === 'tourism' ? `${F.countWord(found.length, true)} ${found.length === 1 ? 'thing' : 'things'} across tourism, the most at stake first.`
        : `${F.countWord(found.length, true)} of your ${esc(ind.unit.many)}, the most at stake first.`)
      /* a client with no operations pages has no contracts, stores or clients to speak of */
      : s.pages().some(p => p.module === 'ops') ? `Nothing on your ${esc(ind.unit.many)} needs attention this month.` : 'Nothing needs your attention this month.',
    right: found.length && s.pages().some(p => p.id === 'ops-watch') ? U.btn('See them all', { act: 'go', arg: 'ops-watch', sm: true, ico: 'arrow' }) : '',
    body: found.length ? `<div class="cm-tasks">${found.slice(0, 5).map(row).join('')}</div>` : '',
    fold: found.length > 5 ? `<div class="cm-tasks">${found.slice(5).map(row).join('')}</div>` : '',
    foldLabel: `${found.length - 5} more`,
  });

  const offered = s.pages().filter(p => !['home', 'settings', 'ops-detail', 'hr-person'].includes(p.id));
  const appsRow = softwareCards(ctx, offered);
  const seen = new Set();
  /* a prospect's demo has a handful of pages, so every one of them gets a door */
  const firsts = PROSPECT ? offered.filter(p => !p.tabOf) : offered.filter(p => !seen.has(p.module) && seen.add(p.module));
  const go = M.section({
    title: 'Where to go',
    note: PROSPECT ? 'Each one opens on its answer.' : `What the ${esc(role.name.toLowerCase())} level can open.`,
    body: `<div class="cm-doors" style="--n:${firsts.length > 5 ? Math.ceil(firsts.length / 2) : firsts.length}">${firsts.map(p => `<button class="cm-door" data-act="go" data-arg="${esc(p.id)}">
        <span class="i">${icon(p.icon || 'grid', 16)}</span><b>${esc(p.name)}</b><span>${esc(doorWhy(p.id, ind))}</span></button>`).join('')}</div>`,
  });

  const wm = s.data.brand.watermark;
  const goBand = bright ? go.replace('<section class="cm-card"',
    `<section class="cm-card bx-band${wm ? ' has-wm' : ''}"${wm ? ` style="--wm:url('${esc(wm)}')"` : ''}`) : go;
  const connected = Object.keys(s.data.connectors).filter(id => s.isOn(id)).map(id => s.connector(id)).filter(Boolean);
  const reads = connected.length
    ? `<p class="cm-reads">Every figure is read from ${connected.slice(0, 4).map(c => `<b>${esc(c.name)}</b>`).join(', ')}${connected.length > 4 ? ` and ${connected.length - 4} more` : ''}.${PROSPECT ? '' : ' <button class="cm-link" data-act="conns">See every connection</button>'}</p>`
    : '';

  /* the demo's way back to the other industries (the probe reopens the chooser from here) */
  const other = s.tenant ? '' : `<p class="cm-reads">The same build runs ${F.countWord(ctx.cfg.industries.industries.length)} industries. <button class="cm-link" data-act="chooser">${icon('grid', 13)} See the other industries</button></p>`;
  const top = hero ? `<section class="bx-hero" style="background-image:url('${esc(hero)}')">${head}</section>` : head;
  /* ⚖️ Matt, 2026-12-09, on a host's Hub: "the start here page feels empty, it needs to basically be the dashboard
     with her rentals on it and also some financial KPI's and important financial information", "a highlight with
     everything someone would need in a nice quick glance", the Finance and Rentals tabs being the depth. So where
     the client is a host, Start here is the glance: the rentals as cards, their figures, who is coming, what
     needs them, the books in a strip and the year by month. Every piece is the Rentals or Finance page's own. */
  const g = s.tenant && s.tenant.stays ? stayGlance(ctx) : null;
  if (g) {
    const can = id => s.pages().some(p => p.id === id);
    const waiting = ctx.cfg.connectors.connectors.filter(c => s.waiting && s.waiting(c.id));
    const todo = [
      ...waiting.map(c => `<div class="cm-task" data-act="conns" tabindex="0">${U.statusTag('Connect', '')}<span class="t"><b>${esc(c.name)} is not connected yet</b><span>${c.cat === 'finance' ? 'Your finance figures are samples until it is.' : 'Its pages fill once it is.'}</span></span><span class="o"></span><span class="go">${icon('arrow', 14)}</span></div>`),
      ...found.slice(0, 3).map(row),
    ].filter(Boolean);
    const head2 = M.head({
      mark: s.data.brand.logo ? `<img src="${esc(s.data.brand.logo)}" alt="">` : brandMark(s.data.brand, 46),
      eyebrow: s.data.session && s.data.session.named ? `${greeting()}, ${s.data.session.name.split(' ')[0]}` : greeting(),
      title: s.data.company, line: g.line, stamp: `${g.stamp}<br>Books as of ${month}` });
    /* Matt, the same day: "so you dont think a kpi strip at the top would be worth it?" It is. Six figures before
       anything else: three from the rentals, three from the books, each saying which and opening its own tab. */
    const ledgerWaits = waiting.some(c => c.cat === 'finance');
    const strip = g.strip(kpis.slice(0, 3).map(id => { const k = q.kpi(id); return { from: ledgerWaits ? 'Books · sample' : 'Books', go: can('fin-dash') ? 'fin-dash' : '',
      label: esc(k.label), value: U.display(k), sub: k.note ? esc(k.note) : '' }; }));
    const period = g.period ? `<p class="cm-reads">${esc(`These tiles cover ${g.period}. The stamp above shows how far the data runs.`)}</p>` : '';
    const rentals = M.section({ title: 'Your rentals', src: g.source, note: g.tonight,
      right: can('stay-home') ? U.btn('Open rentals', { act: 'go', arg: 'stay-home', sm: true, ico: 'arrow' }) : '', body: g.cards });
    const two = `<div class="st-two">${M.section({ title: 'This week', note: 'Check-ins and check-outs over the next seven days.',
        right: can('stay-calendar') ? U.btn('Calendar', { act: 'go', arg: 'stay-calendar', sm: true, ico: 'arrow' }) : '', body: g.soon })}
      ${M.section({ title: 'What needs you', note: todo.length ? '' : 'Nothing needs you right now.', body: todo.length ? `<div class="cm-tasks">${todo.join('')}</div>` : '' })}</div>`;
    const books = M.section({ title: 'The books', src: ledgerWaits ? '' : (connected.find(c => c.cat === 'finance') || {}).name || '',
      note: ledgerWaits ? 'Sample figures until your accounting is connected.' : `Year to date through ${month}, from your accounting.`,
      right: can('fin-dash') ? U.btn('Open finance', { act: 'go', arg: 'fin-dash', sm: true, ico: 'arrow' }) : '', body: figs });
    const year = M.section({ title: 'Bookings by month', note: 'By the month the nights fall in. Lighter bars are what is already booked ahead.', body: g.months });
    const bk = booksMonthly(ctx);
    return M.page(head2 + (bk && bk.due ? bk.strip : '') + strip + period + (ledgerWaits ? '' : briefSection(ctx, todo.length)) + rentals + two + fitSection(ctx) + (bk && !bk.due ? bk.card : '') + books + year + reads);
  }
  const bkm = booksMonthly(ctx);
  return M.page(top + (bkm && bkm.due ? bkm.strip : '') + figs + winNote + briefSection(ctx, found.length) + salesSection(ctx) + needs + workSection(ctx) + fitSection(ctx) + (bkm && !bkm.due ? bkm.card : '') + appsRow + goBand + invite(s) + (PROSPECT ? '' : reads) + other);
}

/* The one ask in a prospect's demo, at the foot of the page they land on. */
function invite(s) {
  if (!PROSPECT) return '';
  return `<section class="cm-invite"><div><h2>Would you like this with your own numbers?</h2>
    <p>We connect the software you already use, read only. Thirty minutes is enough to see what it would show you.</p></div>
    <a class="btn" href="${esc(bookLink(s))}" target="_blank" rel="noopener">Book a call</a></section>`;
}

/* Card spend, read off what the card program sent. One place computes it, for the home card and
   for What needs a look, so the two can never disagree. */
function cardFacts(q, sp) {
  const tx = ((sp && sp.tx) || []).filter(t => t && typeof t.d === 'string' && Number.isFinite(t.amt));
  if (!tx.length) return null;
  const cur = q.view.month, i = q.months.indexOf(cur), prev = i > 0 ? q.months[i - 1] : '';
  const of = m => tx.filter(t => t.d.slice(0, 7) === m);
  const sum = rows => rows.reduce((a, t) => a + t.amt, 0);
  const year = tx.filter(t => q.months.slice(Math.max(0, i - 11), i + 1).includes(t.d.slice(0, 7)));
  const noReceipt = year.filter(t => t.receipt === false);
  const used = new Set(year.map(t => String(t.card || '')));
  const idle = (sp.cardList || []).filter(c => !used.has(String(c.last4 || ''))).length;
  return { n: of(cur).length, now: sum(of(cur)), before: prev ? sum(of(prev)) : null, prev,
    noReceipt: noReceipt.length, noReceiptAmt: sum(noReceipt), idle, cards: (sp.cardList || []).length };
}

/* Matt, 2026-12-07: "maybe there is a way to have it on the home page and you can click in and
   view it". What a connected tool has to say, as one row of cards, each a door to its own page.
   A card shows only for a page this level is offered, and only while the tool sends something. */
function softwareCards(ctx, offered) {
  const { q, s } = ctx;
  const can = id => offered.some(p => p.id === id);
  const sp = q.data.spend, cards = [];
  const tile = name => { const c = (ctx.cfg.connectors.connectors || []).find(x => x.name === name); return c ? connTile(c) : ''; };
  const month = F.monthName(q.view.month, true);
  if (can('fin-spend') && sp) {
    const f = cardFacts(q, sp);
    if (f) {
      const d = f.before ? (f.now - f.before) / f.before * 100 : null;
      const say = f.noReceipt ? `<b>${F.num(f.noReceipt)}</b> ${f.noReceipt === 1 ? 'charge is' : 'charges are'} missing a receipt`
        : f.idle ? `<b>${F.num(f.idle)}</b> of ${F.plural(f.cards, 'card', 'cards')} not used this year` : 'Every charge has a receipt';
      cards.push(`<button class="cm-app" data-act="go" data-arg="fin-spend"><span class="h">${tile(sp.source)}<span>Card spend · ${esc(String(sp.source || ''))}${sp.test ? ' test company' : ''}</span><span class="go">${icon('arrow', 14)}</span></span>
        <span class="v">${F.money(f.now)}</span><span class="s">${esc(month)}, ${F.num(f.n)} ${f.n === 1 ? 'charge' : 'charges'}${Number.isFinite(d) ? `, ${d >= 0 ? 'up' : 'down'} ${F.num(Math.abs(d), 0)}% on ${esc(F.monthName(f.prev))}` : ''}</span>
        <span class="f">${say}</span></button>`);
    }
  }
  if (can('fin-mycard')) {
    const route = s.tenant && s.tenant.mycard;
    const mine = route ? (ctx.mine && !ctx.mine.none ? ctx.mine : null)
      : (sp && sp.tx && sp.tx[0] ? { source: sp.source, who: sp.tx[0].who, tx: sp.tx.filter(t => t.who === sp.tx[0].who), cardList: [] } : null);
    const f = mine && cardFacts(q, mine);
    if (f) {
      cards.push(`<button class="cm-app" data-act="go" data-arg="fin-mycard"><span class="h">${tile(mine.source)}<span>My card${route ? '' : ` · ${esc(mine.who)}`}</span><span class="go">${icon('arrow', 14)}</span></span>
        <span class="v">${F.money(f.now)}</span><span class="s">${esc(month)}, ${F.num(f.n)} ${f.n === 1 ? 'charge' : 'charges'} on your card</span>
        <span class="f">${f.noReceipt ? `<b>${F.num(f.noReceipt)}</b> of your charges ${f.noReceipt === 1 ? 'needs' : 'need'} a receipt` : 'Nothing is waiting on you'}</span></button>`);
    }
  }
  if (!cards.length) return '';
  return M.section({ title: 'From your connected software', note: 'What it has to say this month. Open one for the detail.',
    body: `<div class="cm-apps">${cards.slice(0, 4).join('')}</div>` });
}

/* One sentence that reads the twelve months, so the band has a verdict rather
   than only a picture. Never invents a comparison it does not have. */
function yearRead(q, rev, prior, bRev, n = 12) {
  const bits = [`<b>${F.money(rev)}</b> of revenue over the ${F.monthsWord(n)}`];
  if (Number.isFinite(prior) && prior > 0) {
    const d = (rev - prior) / prior * 100;
    bits.push(`${Math.abs(d) < 0.5 ? 'level with' : (d > 0 ? 'up' : 'down')}
      ${Math.abs(d) < 0.5 ? '' : `<b>${F.pct(Math.abs(d), 1)}</b>`} on the twelve before`);
  }
  if (Number.isFinite(bRev) && bRev > 0) {
    bits.push(`${rev >= bRev ? 'ahead of' : 'behind'} plan by <b>${F.money(Math.abs(rev - bRev))}</b>`);
  }
  return bits.join(', ') + '.';
}

function doorWhy(id, ind) {
  return {
    'fin-dash': 'The one page a chief executive opens',
    'fin-pl': 'The statement, line by line, against last year',
    'fin-margin': 'Which work is carrying the company and which is diluting it',
    'fin-budget': 'The plan against what happened, over the months the plan covers',
    'fin-cash': 'Cash, what customers owe, and what is owed out',
    'fin-balance': 'The position as of the month',
    'fin-statements': 'The packs, generated from the same facts',
    'fin-close': 'What is signed off and what is waiting',
    'ops-home': ind.focus === 'tourism' ? 'How tourism is running, at a glance'
      : ind.focus === 'bizdev' ? 'Projects, recruitment, retention and events, at a glance' : `How the ${ind.unit.many} are running`,
    'ops-units': `Every ${ind.unit.one}, with the money on it`,
    'ops-second': 'The operational read behind the revenue',
    'pipeline-home': 'What is coming, and what it is worth weighted',
    'mkt-home': 'What a new customer cost, and what brought them in',
    'mkt-ads': 'Every campaign, and whether it is worth the money',
    'mkt-social': 'Who follows you, and which posts they liked',
    'mkt-search': 'How people find you on Google',
    'mkt-email': 'Which emails bring people in',
    'docs-home': 'The paperwork behind the figures',
    'books-home': 'Questions on your transactions, and where your statements go',
    'stay-home': 'Bookings, occupancy and nightly rate, with who is checking in next',
    'bk-home': 'Sessions booked ahead, open inquiries, and what is paid and owed',
  }[id] || '';
}

/* A tourism office's attention list comes from its own systems: the soft month
   in the hotels, the channel that costs the most to reach a thousand people,
   group business sitting too long without a decision. */
function tourismFlags(q) {
  const t = q.data.tourism, last = t.monthly.slice(-12), out = [];
  const avg = last.reduce((a, r) => a + r.occupancy, 0) / last.length;
  const low = last.slice().sort((a, b) => a.occupancy - b.occupancy)[0];
  if (low && low.occupancy < avg - 4) out.push({ id: 'occ', go: 'ops-hotels', name: `Hotel occupancy in ${F.monthName(low.m, true)}`, tag: 'Soft month', kind: 'warn',
    why: `<b>${F.pct(low.occupancy, 1)}</b> full against <b>${F.pct(avg, 1)}</b> for the year, a month worth a campaign`, value: (avg - low.occupancy) * 1000 });
  const ms = new Set(last.map(r => r.m)), ch = {};
  for (const c of t.channels || []) if (ms.has(c.m) && c.impressions) { const o = (ch[c.channel] ||= { imp: 0, sp: 0 }); o.imp += c.impressions; o.sp += c.spend; }
  const cpm = Object.entries(ch).map(([n, o]) => ({ n, v: o.sp / o.imp * 1000 })).sort((a, b) => b.v - a.v);
  const mean = cpm.reduce((a, x) => a + x.v, 0) / (cpm.length || 1);
  if (cpm[0] && cpm[0].v > mean * 1.5) out.push({ id: 'cpm', go: 'ops-marketing', name: `${cpm[0].n} costs the most to reach people`, tag: 'Spend', kind: 'warn',
    why: `<b>${F.exact(cpm[0].v, 2)}</b> per thousand impressions against <b>${F.exact(mean, 2)}</b> across channels`, value: cpm[0].v * 100 });
  const stale = (q.data.pipeline.rows || []).filter(r => r.age > 120 && r.weight < 1).sort((a, b) => b.value - a.value)[0];
  if (stale) out.push({ id: 'pipe', go: 'pipeline-home', name: stale.name, tag: 'Stalled lead', kind: 'bad',
    why: `<b>${F.money(stale.value)}</b> of group business at ${esc(stale.stage.toLowerCase())} for <b>${F.num(stale.age)}</b> ${F.noun(stale.age, 'day', 'days')}`, value: stale.value });
  return out;
}

/* what the card program puts on the attention list, for a level that is offered the company view */
/* Watch (Matt, 2026-12-13: "fully AI-driven", "easy to digest"): a headline figure that has moved outside its own
   history is raised here, with the history it broke, so nobody has to notice it on a chart. No model reads these:
   each is arithmetic on the same engine the tiles use, so a line here can never disagree with the page it opens.
   The month judged is the last one the books are reconciled through, never a month still filling in. */
/* The brief (Matt, 2026-12-13: "fully AI-driven business intelligence dashboard", "easy to digest"; 2026-12-14: "a
   constantly evolving build"). The home page opens by saying, in a few plain sentences, how the last finished month
   went: what came in against the month before and the same month last year, what was kept, how the year compares,
   and how long the cash would last. No model writes it. Every figure is the engine's own, so the brief can never
   disagree with the page it sits on, and it changes when the books do. Shown only to a level that sees the
   company's money, and only once there are books to speak of. */
export function brief(ctx, needing) {
  const { q, s } = ctx;
  if (q.unitScoped || s.role.money === 'none' || !s.pages().some(p => p.id === 'fin-dash')) return null;
  const closed = q.data.meta.closedThrough, at = closed && q.months.includes(closed) && closed <= q.view.month ? closed : q.view.month;
  const i = q.months.indexOf(at);
  if (i < 1) return null;
  const rev = q.sum('rev', [at]), ni = q.sum('ni', [at]);
  if (!(Math.abs(rev) > 0.005)) return null;
  const name = F.monthName(at, true), prev = q.months[i - 1];
  /* the same month a year earlier by its name, never by counting back twelve rows, which a missing month would shift */
  const yago = (() => { const m = `${Number(at.slice(0, 4)) - 1}${at.slice(4)}`; return q.months.includes(m) ? m : null; })();
  const pct = (now, was) => (Math.abs(was) > 0.005 ? (now - was) / Math.abs(was) * 100 : null);
  const moved = (p, than) => (p === null ? '' : Math.abs(p) < 1 ? `level with ${than}` : `${p > 0 ? 'up' : 'down'} <b>${F.num(Math.abs(p), Math.abs(p) < 10 ? 1 : 0)}%</b> on ${than}`);
  const out = [];
  const a = moved(pct(rev, q.sum('rev', [prev])), esc(F.monthName(prev, true).split(' ')[0])), b = yago ? moved(pct(rev, q.sum('rev', [yago])), `${esc(F.monthName(yago, true).split(' ')[0])} last year`) : '';
  out.push(`${esc(name)} brought in <b>${F.money(rev)}</b>${a || b ? ', ' + [a, b].filter(Boolean).join(' and ') : ''}.`);
  /* cents of every dollar only where that is a thing: money came in and what was kept is part of it */
  const kept = rev > 0 && ni >= 0 && ni <= rev ? ni / rev * 100 : null;
  out.push(ni >= 0 ? (kept !== null ? `You kept <b>${F.money(ni)}</b> of it, about <b>${F.num(Math.round(kept))} ${Math.round(kept) === 1 ? 'cent' : 'cents'}</b> of every dollar.` : `The month ended <b>${F.money(ni)}</b> ahead.`)
    : `The month ran at a loss of <b>${F.money(-ni)}</b>.`);
  try {
    const w = q.window('ytd', at), ya = q.sameMonthsLastYear('ytd', at), yr = q.sum('rev', w), ly = ya.length ? q.sum('rev', ya) : 0, p = pct(yr, ly);
    if (w.length > 1 && ya.length && p !== null) out.push(`From ${esc(F.monthName(w[0], true).split(' ')[0])} through ${esc(F.monthName(at, true).split(' ')[0])} that is <b>${F.money(yr)}</b>, ${Math.abs(p) < 1 ? 'level with' : `<b>${F.num(Math.abs(p), Math.abs(p) < 10 ? 1 : 0)}%</b> ${p > 0 ? 'ahead of' : 'behind'}`} the same months last year.`);
  } catch (e) { /* no year to compare */ }
  try {
    if (s.role.money === 'full' && q.kpiIds().includes('cashDays')) { const k = q.kpi('cashDays', 'ttm', at), cash = q.bal('cash', at);
      if (cash < -0.005) out.push(`The bank was overdrawn by <b>${F.money(-cash)}</b>.`);
      else if (cash > 0.005) out.push(`Cash stood at <b>${F.money(cash)}</b>${Number.isFinite(k.value) && k.value >= 1 ? `, about <b>${F.plural(Math.round(k.value), 'day', 'days')}</b> of running costs` : ''}.`); }
  } catch (e) { /* no cash in this view */ }
  if (needing) out.push(`${F.countWord(needing, true)} ${needing === 1 ? 'thing needs' : 'things need'} a look, listed below.`);
  const open = at !== q.view.month ? ` ${esc(F.monthName(q.view.month, true))} is still ${esc(q.openWord(q.view.month))}, so it is left out.` : '';
  /* figures that are samples say so here too, wherever the brief is shown (AG: the phone home narrated sample
     books with no caveat) */
  let sample = false; try { sample = !!(s.tenant && (ctx.cfg.connectors.connectors || []).some(c => c.cat === 'finance' && s.waiting && s.waiting(c.id))); } catch (e) { sample = false; }
  return { text: out.join(' '), foot: `${sample ? 'Sample figures until your accounting is connected. ' : ''}From the books through ${esc(name)}.${open}` };
}
function briefSection(ctx, needing) {
  const b = brief(ctx, needing);
  return b ? `<section class="cm-brief" aria-label="The brief"><h2>${icon('bolt', 15)}The brief</h2><p>${b.text}</p><p class="cm-brief-as">${b.foot}</p></section>` : '';
}

/* everything the home page lists under "What needs a look", in its order: the page and Elevate AI read this one list */
export function needsALook(ctx) {
  const { q, s } = ctx, ind = s.industry;
  /* a demo without the operations pages (a broker has no trucks) has nothing to open a unit in */
  const units = !PROSPECT || s.pages().some(p => p.module === 'ops');
  return (ind.focus === 'tourism' && q.data.tourism ? tourismFlags(q) : units ? flags(q, q.unitRows(), ind) : [])
    .concat(cardFlags(ctx)).concat(workFlags(ctx)).concat(watchFlags(ctx))
    .sort((x, y) => (y.value || 0) - (x.value || 0));
}
export function watchFlags(ctx) {
  const { q, s } = ctx;
  if (q.unitScoped || s.role.money === 'none' || !s.pages().some(p => p.id === 'fin-dash')) return [];   // a level with no money sees no money said
  const closed = q.data.meta.closedThrough, at = closed && q.months.includes(closed) && closed <= q.view.month ? closed : q.view.month;
  const i = q.months.indexOf(at), hist = q.months.slice(Math.max(0, i - 12), i);
  if (i < 0 || hist.length < 8) return [];
  const out = [], name = F.monthName(at, true);
  const stats = xs => { const m = xs.reduce((a, b) => a + b, 0) / xs.length; return { m, sd: Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length), lo: Math.min(...xs), hi: Math.max(...xs) }; };
  const judge = (id, label, now, xs, bad, tag) => {
    const st = stats(xs);
    if (!(st.sd > 0) || !(Math.abs(st.m) > 0)) return;
    const z = (now - st.m) / st.sd, out_ = bad === 'low' ? now < st.lo && z < -1.8 : now > st.hi && z > 1.8;
    if (!out_) return;
    out.push({ id, card: true, go: 'fin-dash', name: `${label} ${bad === 'low' ? 'below' : 'above'} anything in the last year`, tag, kind: 'warn',
      why: `<b>${F.money(now)}</b> in ${esc(name)}, against <b>${F.money(st.lo)}</b> to <b>${F.money(st.hi)}</b> over the ${F.plural(hist.length, 'month', 'months')} before`, value: Math.abs(now - st.m) });
  };
  const rev = q.sum('rev', [at]), ni = q.sum('ni', [at]), oh = q.sum('oh', [at]);
  judge('watch-rev', 'Revenue', rev, hist.map(m => q.sum('rev', [m])), 'low', 'Revenue');
  judge('watch-oh', 'Overhead', oh, hist.map(m => q.sum('oh', [m])), 'high', 'Costs');
  const nis = hist.map(m => q.sum('ni', [m]));
  if (ni < 0 && nis.filter(v => v < 0).length <= 2) out.push({ id: 'watch-ni', card: true, go: 'fin-dash', name: `${name} lost money`, tag: 'Profit', kind: 'bad',
    why: `A loss of <b>${F.money(-ni)}</b>, in a year where ${nis.filter(v => v < 0).length ? 'only ' + F.countWord(nis.filter(v => v < 0).length) + ' other month' + (nis.filter(v => v < 0).length === 1 ? ' did' : 's did') : 'no other month did'}`, value: -ni });
  if (rev > 0) {
    const gm = m => { const r = q.sum('rev', [m]); return r > 0 ? (r - q.cost([m])) / r * 100 : null; };
    const past = hist.map(gm).filter(v => v !== null), now = gm(at);
    if (past.length >= 8 && q.months.some(m => Math.abs(q.cost([m])) > 0.005)) { const st = stats(past); if (st.m - now > 8 && now < st.lo) out.push({ id: 'watch-gm', card: true, go: 'fin-dash', name: 'Margin well under its usual level', tag: 'Margin', kind: 'warn',
      why: `<b>${F.num(now, 1)}%</b> in ${esc(name)}, against a usual <b>${F.num(st.m, 1)}%</b>`, value: (st.m - now) / 100 * rev }); }
  }
  try { if (s.role.money === 'full' && q.kpiIds().includes('cashDays')) {
    const k = q.kpi('cashDays', 'ttm', at), cash = q.bal('cash', at);
    /* an overdrawn bank is the loudest thing on the list, and "thin" needs a real count of days: no spend at all
       gives zero days and is not thin (AG, 2026-12-15). Both sort to the top, since little cash is the urgent end. */
    if (cash < -0.005) out.push({ id: 'watch-cash', card: true, go: 'fin-dash', name: 'The bank is overdrawn', tag: 'Cash', kind: 'bad',
      why: `Overdrawn by <b>${F.money(-cash)}</b> at the end of ${esc(name)}`, value: Number.MAX_SAFE_INTEGER });
    else if (Number.isFinite(k.value) && k.value > 0 && k.value < 30) out.push({ id: 'watch-cash', card: true, go: 'fin-dash', name: 'Cash is thin', tag: 'Cash', kind: 'bad',
      why: k.value < 1 ? `Less than a day of running costs in the bank at the end of ${esc(name)}`
        : `About <b>${F.num(Math.round(k.value))} ${Math.round(k.value) === 1 ? 'day' : 'days'}</b> of running costs in the bank at the end of ${esc(name)}`, value: Number.MAX_SAFE_INTEGER - 1 });
  } } catch (e) { /* no cash balance in this view */ }
  return out.sort((a, b) => (b.value || 0) - (a.value || 0));
}

function cardFlags(ctx) {
  const { q, s } = ctx;
  if (!q.data.spend || !s.pages().some(p => p.id === 'fin-spend')) return [];
  const f = cardFacts(q, q.data.spend), out = [];
  if (!f) return out;
  /* a test company's charges never read as the client's own */
  const test = q.data.spend.test ? ` <i>(${esc(String(q.data.spend.source))} test company, not your cards)</i>` : '';
  if (f.noReceipt) out.push({ id: 'receipts', card: true, go: 'fin-spend', name: 'Card charges missing a receipt', tag: 'Receipts', kind: 'warn',
    why: `<b>${F.num(f.noReceipt)}</b> ${f.noReceipt === 1 ? 'charge' : 'charges'} worth <b>${F.money(f.noReceiptAmt)}</b> over the last twelve months${test}`, value: f.noReceiptAmt });
  if (f.idle >= 3) out.push({ id: 'idle-cards', card: true, go: 'fin-spend', name: 'Cards nobody is using', tag: 'Cards', kind: '',
    why: `<b>${F.num(f.idle)}</b> of <b>${F.num(f.cards)}</b> issued cards had no charge in twelve months${test}`, value: f.idle });
  return out;
}

/* The team's tasks from its task system (tenant/sources.py asana, the `work` block). A link leaves the page only
   to the task system's own address. */
const taskLink = u => (typeof u === 'string' && /^https:\/\/app\.asana\.com\/[\w\-./?=&%#]*$/.test(u) ? u : '');
const dayWord = (d, today) => { const n = Math.round((Date.parse(d) - Date.parse(today)) / 86400000);
  return n < -1 ? `${F.plural(-n, 'day', 'days')} late` : n === -1 ? 'due yesterday' : n === 0 ? 'due today' : n === 1 ? 'due tomorrow' : `due ${new Date(Date.parse(d)).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })}`; };

function workFlags(ctx) {
  const w = ctx.q.data.work;
  if (!w || !(w.tasks || []).length) return [];
  const late = w.tasks.filter(t => !t.done && t.due && t.due < w.asOf);
  if (!late.length) return [];
  const oldest = late.slice().sort((a, b) => a.due.localeCompare(b.due))[0];
  return [{ id: 'late-tasks', card: true, go: 'home', name: `${F.num(late.length)} ${late.length === 1 ? 'task is' : 'tasks are'} past due`, tag: 'Tasks', kind: late.length > 4 ? 'bad' : 'warn',
    why: `The oldest is <b>${esc(oldest.name)}</b>, ${esc(dayWord(oldest.due, w.asOf))}${oldest.owner ? `, with ${esc(oldest.owner)}` : ''}`, value: late.length }];
}

function workSection(ctx) {
  const w = ctx.q.data.work;
  if (!w || !(w.projects || []).length) return '';
  const open = w.tasks.filter(t => !t.done), week = new Date(Date.parse(w.asOf) + 7 * 86400000).toISOString().slice(0, 10);
  const soon = open.filter(t => t.due && t.due <= week).sort((a, b) => a.due.localeCompare(b.due));
  const late = soon.filter(t => t.due < w.asOf).length, undated = open.filter(t => !t.due).length, done = w.tasks.length - open.length;
  const row = t => { const u = taskLink(t.url), lateOne = t.due < w.asOf;
    return `<${u ? `a href="${esc(u)}" target="_blank" rel="noopener"` : 'div'} class="cm-task${lateOne ? '' : ' cm-task--due'}">
      ${U.statusTag(lateOne ? 'Late' : 'Due', lateOne ? 'bad' : '')}
      <span class="t"><b>${esc(t.name)}</b><span>${esc(t.project)} · ${esc(dayWord(t.due, w.asOf))}</span></span>
      <span class="o">${esc(t.owner || 'Unassigned')}</span><span class="go">${u ? icon('arrow', 14) : ''}</span></${u ? 'a' : 'div'}>`; };
  const facts = M.facts([
    { k: 'Open tasks', v: F.num(open.length), hl: true, sub: `across ${F.num(w.projects.length)} ${w.projects.length === 1 ? 'project' : 'projects'}` },
    { k: 'Past due', v: F.num(late), sub: late ? 'oldest first, on the left' : 'nothing late' },
    { k: `Finished, last ${F.plural(w.doneDays || 30, 'day', 'days')}`, v: F.num(done) },
    ...(undated ? [{ k: 'With no due date', v: F.num(undated) }] : []),
  ]);
  return M.section({ title: 'The team\u2019s tasks', src: w.source || '',
    note: soon.length ? `Due in the next seven days, and anything already late.` : 'Nothing is due in the next seven days.',
    body: soon.length ? `<div class="cm-tasks">${soon.slice(0, 8).map(row).join('')}</div>` : '',
    fold: soon.length > 8 ? `<div class="cm-tasks">${soon.slice(8, 60).map(row).join('')}</div>` : '', foldLabel: `${Math.min(soon.length, 60) - 8} more`,
    aside: facts });
}

/* What the tills took (tenant/sources.py square, the `sales` block): the last thirty days by day, the week against
   the one before, what the payment company kept, and what sold most. */
function salesSection(ctx) {
  const sl = ctx.q.data.sales;
  if (!sl || !(sl.days || []).length) return '';
  const day = n => new Date(Date.parse(sl.asOf) - n * 86400000).toISOString().slice(0, 10);
  const sum = (from, to, k) => sl.days.filter(r => r.d > from && r.d <= to).reduce((t, r) => t + (r[k] || 0), 0);
  const wk = sum(day(7), day(0), 'gross'), prev = sum(day(14), day(7), 'gross'), mo = sum(day(30), day(0), 'gross');
  const n = sum(day(30), day(0), 'count'), fees = sum(day(30), day(0), 'fees'), back = sum(day(30), day(0), 'refunds'), net = sum(day(30), day(0), 'net');
  const labels = [], vals = [];
  for (let i = 29; i >= 0; i--) { const d = day(i); labels.push(new Date(Date.parse(d)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }));
    vals.push(sl.days.filter(r => r.d === d).reduce((t, r) => t + r.gross, 0)); }
  const up = prev ? (wk / prev - 1) * 100 : NaN;
  const facts = M.facts([
    { k: 'Last 7 days', v: F.money(wk), hl: true, sub: Number.isFinite(up) ? `${up >= 0 ? 'up' : 'down'} ${Math.abs(up).toFixed(1)}% on the week before` : 'no week before to compare' },
    { k: 'Last 30 days', v: F.money(mo), sub: `${F.num(n)} ${n === 1 ? 'sale' : 'sales'}${n ? `, ${F.exact(mo / n, 2)} each on average` : ''}` },
    { k: `Kept by ${esc(sl.source || 'the processor')}`, v: F.money(fees), sub: mo ? `${(fees / mo * 100).toFixed(1)}% of sales` : '' },
    ...(back ? [{ k: 'Refunded', v: F.money(back) }] : []),
    { k: 'Reached you', v: F.money(net), sub: 'sales and tips, less fees and refunds' },
  ]);
  const top = (sl.items || []).slice(0, 6);
  return M.section({ title: 'Sales', src: sl.source || '',
    note: `Taken each day over the last thirty days${(sl.locations || []).length > 1 ? `, across ${F.plural(sl.locations.length, 'location', 'locations')}` : ''}. Revenue is the books' figure, on Finance.`,
    body: C.line({ series: [{ name: 'Sales', values: vals }], labels, fmt: v => F.money(v), height: 210, legend: false }),
    aside: facts,
    fold: top.length ? U.table({ cols: [{ name: 'Item' }, { name: 'Sold', n: true }, { name: 'Sales', n: true }],
      rows: top.map(i => ({ cells: [esc(i.name), F.num(i.qty), F.money(i.gross)] })) }) : '', foldLabel: 'What sold most' });
}

/* How the connected software agrees (tenant/harmony.py, the `fit` block). Start here carries one line per check;
   the page under Finance carries the months and the rule each check is judged by. */
const FIT_WORD = { agree: ['Agree', 'good'], apart: ['Apart', 'bad'], info: ['Compared', ''] };
function fitSection(ctx) {
  const f = ctx.q.data.fit;
  if (!f || !(f.checks || []).length) return '';
  const can = ctx.s.pages().some(p => p.id === 'fin-fit');
  return M.section({ title: 'Do the systems agree', note: 'Where two of your systems describe the same money, one laid over the other.',
    right: can ? U.btn('See the months', { act: 'go', arg: 'fin-fit', sm: true, ico: 'arrow' }) : '',
    body: `<div class="cm-tasks">${f.checks.map(c => `<div class="cm-task${c.verdict === 'apart' ? '' : ' cm-task--due'}${can ? '' : ' is-static'}" ${can ? 'data-act="go" data-arg="fin-fit" tabindex="0"' : ''}>
      ${U.statusTag(FIT_WORD[c.verdict][0], FIT_WORD[c.verdict][1])}
      <span class="t"><b>${esc(c.title)}</b><span>${esc(c.line)}</span></span>
      <span class="o">${esc(c.a.source)} · ${esc(c.b.source)}</span><span class="go">${can ? icon('arrow', 14) : ''}</span></div>`).join('')}</div>` });
}

export function fitPage(ctx) {
  const f = ctx.q.data.fit;
  const head = line => M.head({ eyebrow: 'Finance', title: 'Do the systems agree', line, stamp: f ? `As of ${esc(new Date(Date.parse(f.asOf)).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }))}` : '' });
  if (!f || !((f.checks || []).length || f.names)) return M.page(head('When two connected systems describe the same thing, this page lays one over the other.'));
  const apart = (f.checks || []).filter(c => c.verdict === 'apart').length;
  const rules = `<ol class="steps"><li><b>One owner per number.</b> Revenue, profit and cash are the books' figures. A sales system, a pipeline and a task list say what they saw and never restate them.</li>
    <li><b>The same money in two systems is compared, by month.</b> Only months that have ended, and only where both sides sent something.</li>
    <li><b>The same thing under two names is matched on the whole name</b>, never on part of it.</li>
    <li><b>What cannot be shown is not claimed.</b></li></ol>`;
  const checks = (f.checks || []).map(c => {
    const rows = [...c.months].reverse(), ta = c.months.reduce((t, r) => t + r.a, 0), tb = c.months.reduce((t, r) => t + r.b, 0);
    const open = c.go && ctx.s.pages().some(p => p.id === c.go) ? U.btn('Open', { act: 'go', arg: c.go, sm: true, ico: 'arrow' }) : '';
    const say = `<p class="fit-line">${U.statusTag(FIT_WORD[c.verdict][0], FIT_WORD[c.verdict][1])} <span>${esc(c.line)}</span></p>`;
    /* a check of one list against another has no months: it names what one side has and the other does not */
    if (!rows.length) return M.section({ title: esc(c.title), src: `${c.a.source} · ${c.b.source}`, note: esc(c.rule), right: open,
      body: say + ((c.items || []).length ? `<span class="cm-eyebrow">${esc(c.itemsTitle || 'Not matched')}</span><ul class="fit-items">${c.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : '') });
    return M.section({ title: esc(c.title), src: `${c.a.source} · ${c.b.source}`, note: esc(c.rule), right: open,
      body: say + U.table({
        cols: [{ name: 'Month' }, { name: `${c.a.label} (${c.a.source})`, n: true }, { name: `${c.b.label} (${c.b.source})`, n: true }, { name: c.id === 'won' ? 'Won per dollar earned' : 'Share', n: true }],
        rows: rows.map(r => ({ cells: [esc(F.monthName(r.m, true)), F.money(r.a), F.money(r.b), r.b ? (c.id === 'won' ? (r.a / r.b).toFixed(2) : F.pct(r.a / r.b * 100, 0)) : '—'] })),
        foot: `<tr><td><b>All of them</b></td><td class="n"><b>${F.money(ta)}</b></td><td class="n"><b>${F.money(tb)}</b></td><td class="n"><b>${tb ? (c.id === 'won' ? (ta / tb).toFixed(2) : F.pct(ta / tb * 100, 0)) : '—'}</b></td></tr>` }) });
  }).join('');
  const nm = f.names;
  const names = nm ? M.section({ title: 'The same thing in more than one system', note: `Looked for across your ${esc(nm.sources.join(', '))}.`,
    body: nm.matches.length ? U.table({ cols: [{ name: 'Name' }, { name: 'Found in' }],
      rows: nm.matches.map(m => ({ cells: [`<b>${esc(m.name)}</b>`, esc(m.in.join(', '))] })) })
      : '<p class="cm-quiet">Nothing carries the same name in two systems yet. When a deal, a job and a project of tasks are named alike, they are joined here.</p>' }) : '';
  return M.page(head(!(f.checks || []).length ? 'No two connected systems describe the same money yet.'
    : apart ? `<b>${F.num(apart)}</b> of <b>${F.num(f.checks.length)}</b> ${f.checks.length === 1 ? 'check is' : 'checks are'} apart.`
    : `${f.checks.length === 1 ? 'The one check' : `All ${F.plural(f.checks.length, 'check', 'checks')}`} made between your systems ${f.checks.length === 1 ? 'holds' : 'hold'}.`)
    + checks + names + M.section({ title: 'The rules these are judged by', body: rules }));
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export function statusWord(status) {
  return { live: 'Live', built: 'Adapter built', cataloged: 'Available' }[status] || status;
}

/* --------------------------------------------------- marketing & enrollment */

/* Matt, 2026-11-10: *"inside of the education demo, we need to focus in on
   marketing and enrollment"*. A school's pipeline is families, so its page is
   the enrollment funnel: what was spent, what it brought in, what it cost per
   student, and whether next year's seats are filling. Every panel names the
   software its figures are read from, because nothing here is typed in. */
function srcNames(cfg, ids) {
  const all = cfg.connectors.connectors || [];
  return ids.map(id => (all.find(c => c.id === id) || { name: id }).name).join(' · ');
}

function marketing(ctx) {
  const { q, cfg, s } = ctx;
  const mk = q.data.marketing;
  const rows = mk.monthly;
  const months = [...new Set(rows.map(r => r.m))].sort();
  const sum = (k, list = rows) => list.reduce((a, r) => a + r[k], 0);
  const spend = sum('spend'), inq = sum('inquiries'), tours = sum('tours'),
    apps = sum('applications'), enr = sum('enrolled');
  const cpe = enr ? spend / enr : 0;
  const camp = mk.campuses || [];
  const open = camp.reduce((a, c) => a + c.open, 0);
  const accepted = camp.reduce((a, c) => a + c.accepted, 0);
  const fillNext = open ? accepted / open * 100 : 0;
  const S = ids => `Source: ${esc(srcNames(cfg, ids))}`;

  const byCh = mk.channels.map(ch => {
    const mine = rows.filter(r => r.channel === ch);
    const e = sum('enrolled', mine), sp = sum('spend', mine), i = sum('inquiries', mine);
    return { ch, src: mine[0] ? mine[0].source : '', spend: sp, inq: i, enr: e,
      cpe: sp && e ? sp / e : null, conv: i ? e / i * 100 : 0 };
  });
  const best = byCh.filter(x => x.cpe).sort((a, b) => a.cpe - b.cpe)[0];
  const behind = camp.filter(c => c.open && c.accepted / c.open < 0.45);

  const steps = [['Inquiries', inq], ['Tours', tours], ['Applications', apps], ['Enrolled', enr]];
  const widest = Math.max(1, inq);

  /* ⚖️ The calm pass: will the campuses open full, and what does each new
     student cost to find. Six figures became four, the funnel and next year's
     campuses are the two pictures, the channel table sits in its own block. */
  const funnelHtml = `<div class="fun">${steps.map(([name, v], i) => {
    const prev = steps[i - 1];
    const keep = prev && prev[1] ? v / prev[1] * 100 : null;
    return `<div class="fun-row"><span class="fun-name">${esc(name)}</span>
      <span class="fun-track"><i style="width:${Math.max(2, v / widest * 100).toFixed(1)}%"></i></span>
      <span class="fun-val">${F.num(v)}</span>
      <span class="fun-drop">${keep === null ? '<i class="muted">entry</i>' : `<i class="${keep < 40 ? 'down' : ''}">${keep.toFixed(0)}%</i>`}</span></div>`;
  }).join('')}</div>`;
  const figs = M.figures([
    { label: 'Enrolled', value: F.num(enr), sub: `from <b>${F.num(inq)}</b> inquiries, last 12 months` },
    { label: 'Cost per enrollment', value: F.money(cpe), sub: `<b>${F.money(spend)}</b> of paid marketing` },
    { label: 'Next year filled', value: F.pct(fillNext, 0), sub: `of <b>${F.num(open)}</b> open seats have an accepted offer` },
    { label: 'Cheapest channel', value: best ? F.money(best.cpe) : 'n/a', sub: best ? `per student, <b>${esc(best.ch)}</b>` : '' },
  ]);
  const funnel = M.section({
    title: 'Where families drop off', src: srcNames(cfg, ['hubspot']),
    note: 'Every family from the first inquiry to a signed enrollment, over the last twelve months.',
    body: funnelHtml,
    aside: M.facts([
      { k: 'Inquiries', v: F.num(inq), sub: `${F.money(inq ? spend / inq : 0)} each` },
      { k: 'Toured', v: F.pct(inq ? tours / inq * 100 : 0, 0), sub: 'of inquiries' },
      { k: 'Applied', v: F.pct(tours ? apps / tours * 100 : 0, 0), sub: 'of tours' },
      { k: 'Enrolled', v: F.pct(apps ? enr / apps * 100 : 0, 0), sub: 'of applications', hl: true },
    ]),
    fold: C.bars({ values: months.map(m => sum('inquiries', rows.filter(r => r.m === m))), labels: months.map(m => F.monthName(m)), fmt: v => F.num(v), height: 200 }),
    foldLabel: 'Inquiries by month',
  });
  const U1 = (s.industry.unit && s.industry.unit.one) || 'campus', UN = (s.industry.unit && s.industry.unit.many) || 'campuses',
    UK = (s.industry.unit && s.industry.unit.key) || 'Campus';
  const campuses = M.section({
    title: `Will each ${U1} open full`, src: srcNames(cfg, ['hubspot']),
    note: `Open seats are seats less returning students. Accepted offers against them is how full each ${U1} will open.`,
    body: U.table({ cols: [{ name: UK, w: '24%' }, { name: 'Seats', n: true }, { name: 'Returning', n: true }, { name: 'Open', n: true },
      { name: 'Accepted', n: true }, { name: 'Filled', n: true }, { name: 'Waitlist', n: true }],
      rows: camp.map(c => { const f = c.open ? c.accepted / c.open * 100 : 100;
        return { cells: [`<b>${esc(c.name)}</b>`, F.num(c.seats), F.num(c.returning), F.num(c.open), F.num(c.accepted),
          `<span class="${f >= 60 ? 'delta up' : f < 45 ? 'delta down' : 'delta flat'}">${F.pct(f, 0)}</span>`,
          c.waitlist ? F.num(c.waitlist) : '<span class="muted">none</span>'] }; }) }),
  });
  const channels = M.section({
    title: 'What each channel brings in', src: srcNames(cfg, ['google-ads', 'meta-ads', 'google-analytics']),
    note: 'Free channels carry no cost per student.',
    body: U.table({ cols: [{ name: 'Channel', w: '28%' }, { name: 'Spend', n: true }, { name: 'Inquiries', n: true },
      { name: 'Enrolled', n: true }, { name: 'Inquiry to enrolled', n: true }, { name: 'Cost per student', n: true }],
      rows: byCh.map(x => ({ cells: [`<b>${esc(x.ch)}</b>`, x.spend ? F.money(x.spend) : '<span class="muted">free</span>', F.num(x.inq), F.num(x.enr),
        F.pct(x.conv, 1), x.cpe ? F.money(x.cpe) : '<span class="muted">n/a</span>'] })) }),
  });
  return M.page(M.head({ eyebrow: 'Marketing & enrollment', title: 'Marketing & enrollment',
    line: `<b>${F.pct(fillNext, 0)}</b> of next year's open seats are filled${behind.length ? `, and ${behind.length === 1 ? esc(behind[0].name) + ' is' : behind.length + ' ' + UN + ' are'} behind` : ''}.`,
    stamp: `Spend ties to ${esc(srcNames(cfg, ['sage-intacct']))}` }) + figs + funnel + campuses + channels);
}

/* ---------------------------------------------------------------- pipeline */

export function pipeline(ctx) {
  const { q, s } = ctx;
  if (q.data.marketing) return marketing(ctx);
  const p = q.data.pipeline;
  const total = p.rows.reduce((a, r) => a + r.value, 0);
  const weighted = p.rows.reduce((a, r) => a + r.weighted, 0);
  const target = p.target || 0;

  /* The one question a pipeline page has to answer. Coverage is weighted
     pipeline against what is left of the plan, and the convention every sales
     organisation uses is that under 3x is thin. The page states the rule it is
     judging by rather than colouring a number and leaving the reader to
     guess. */
  /* The plan is for the year, so what is booked against it is the year to date
     whatever window the top bar last held: the switch is greyed on this page. */
  const w = q.window('ytd');
  /* What this company chases, in its own word (config "pursuit"): accounts, bids,
     deals. Builders and anyone unnamed keep "pursuits". */
  const named = s.industry.pursuit, noun = named || { one: 'pursuit', many: 'pursuits' };
  const title = ((s.industry.pages || {})['pipeline-home'] || {}).name || 'Pipeline';
  /* A pipeline measured in something other than the company's own revenue
     (an economic developer's capital investment, a retailer's new accounts)
     books what it won. */
  const inW = new Set(w);
  const booked = p.booked === 'won'
    ? (p.closed || []).filter(c => c.won && inW.has(c.m)).reduce((a, c) => a + c.value, 0)
    : q.sum('rev', w);
  const gap = Math.max(0, target - booked);
  const coverage = gap > 0 ? total / gap : null;
  const thin = coverage !== null && coverage < 3;

  const closed = p.closed || [];
  const won = closed.filter(c => c.won);
  const winRate = closed.length ? won.length / closed.length * 100 : null;

  /* Stage counts and values, in the funnel's own order so the drop-off between
     one stage and the next is the thing you see first. */
  const byStage = p.stages.map(st => {
    const mine = p.rows.filter(r => r.stage === st);
    return {
      name: st,
      n: mine.length,
      value: mine.reduce((a, r) => a + r.value, 0),
      weight: (mine[0] && mine[0].weight) || 0,
      stuck: mine.filter(r => r.age > 120).length,
    };
  });
  const widest = Math.max(1, ...byStage.map(x => x.value));

  const ageRows = p.rows.slice().sort((a, b) => b.age - a.age).slice(0, 5);
  /* a profile may name where its pipeline lives (a tourism office's group
     leads are in its sales CRM, not the first marketing tool in the list) */
  const ps = s.industry.pipelineSource && s.connector(s.industry.pipelineSource);
  /* the pipeline's own word for where it came from wins: a sample says it is one */
  const crm = p.source || (ps && s.isOn(ps.id) ? ps : s.connectedIn('crm')[0] || {}).name || '';
  const lostRows = (() => {
    const why = {};
    for (const c of closed.filter(c => !c.won)) why[c.why] = (why[c.why] || 0) + c.value;
    return Object.entries(why).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  })();
  const byMonth = {};
  for (const r of p.rows) byMonth[r.close] = (byMonth[r.close] || 0) + r.weighted;
  const landMonths = Object.keys(byMonth).sort();

  /* ⚖️ The calm pass (Matt, 2026-11-16). One question: will the pipeline land
     the plan. The funnel is the picture, coverage sits beside it, and the
     stalled pursuits, the owners and the full list follow, each its own block. */
  const figs = M.figures([
    { label: 'Open opportunity', value: F.money(total), sub: `<b>${p.rows.length}</b> ${noun.many}` },
    { label: 'Weighted', value: F.money(weighted), sub: 'by stage' },
    { label: 'Coverage', value: !target ? '—' : coverage === null ? 'Covered' : `${coverage.toFixed(1)}×`,
      sub: !target ? 'no plan is set for the year' : coverage === null ? (named ? `plan for new ${noun.many} already met` : 'plan already covered by booked work') : thin ? '<b class="cm-down">thin</b>, under the usual 3×' : 'at or above the usual 3×' },
    { label: 'Win rate', value: winRate === null ? 'n/a' : F.pct(winRate, 0), sub: `<b>${won.length}</b> of ${closed.length} closed` },
  ]);
  const funnel = M.section({
    title: 'Is there enough to land the plan', src: crm,
    note: `Each stage is its open value. The step down from one to the next is where ${named ? noun.many + ' are' : 'work is'} lost.`,
    body: `<div class="fun">${byStage.map((st, i) => {
      const prev = byStage[i - 1];
      const drop = prev && prev.value ? (1 - st.value / prev.value) * 100 : null;
      return `<div class="fun-row">
        <span class="fun-name">${esc(st.name)}<i>${Math.round(st.weight * 100)}% weight</i></span>
        <span class="fun-track"><i style="width:${Math.max(2, st.value / widest * 100).toFixed(1)}%"></i></span>
        <span class="fun-val">${F.money(st.value)}<i>${F.num(st.n)} open${st.stuck ? ` · ${F.num(st.stuck)} stalled` : ''}</i></span>
        <span class="fun-drop">${drop === null ? '<i class="muted">entry</i>'
          : `<i class="${drop > 55 ? 'down' : ''}">${drop > 0 ? '−' : '+'}${Math.abs(drop).toFixed(0)}%</i>`}</span></div>`;
    }).join('')}</div>`,
    aside: M.facts([
      { k: named ? 'New business plan' : 'Plan for the year', v: target ? F.money(target) : 'Not set', sub: named ? 'for the year, not total revenue' : '' },
      { k: named ? 'Won so far' : 'Booked so far', v: F.money(booked), sub: q.data.cohorts ? 'booked as new ARR on Operations' : '' },
      { k: 'Gap to plan', v: target ? F.money(gap) : '—', hl: true },
      { k: 'Open against the gap', v: !target ? '—' : coverage === null ? 'Covered' : `${coverage.toFixed(1)}×`, sub: !target ? 'set a plan to measure against' : 'a pipeline usually needs 3×' },
    ]),
  });
  const stuck = M.section({
    title: 'What has stopped moving', src: crm,
    note: `${p.rows.filter(r => r.age > 120).length} of ${p.rows.length} ${noun.many} are past 120 days. The slowest are below, the oldest first.`,
    body: `<div class="cm-tasks">${ageRows.map(r => `<div class="cm-task is-static">
      ${U.statusTag(`${F.plural(r.age, 'day', 'days')}`, r.age > 120 ? 'bad' : r.age > 60 ? 'warn' : '')}
      <span class="t"><b>${esc(r.name)}</b><span>${esc(r.stage)} · ${F.money(r.value)}</span></span>
      <span class="o">${esc(r.owner)}</span><span></span></div>`).join('')}</div>`,
  });
  const owners = M.section({
    title: 'Who is carrying it', src: crm,
    note: 'Open value is what they carry. Win rate is what they have closed.',
    body: U.table({ cols: [{ name: 'Owner', w: '28%' }, { name: 'Open', n: true }, { name: 'Weighted', n: true, wide: true }, { name: 'Won', n: true }, { name: 'Win rate', n: true }],
      rows: (p.owners || []).map(o => ({ cells: [`<b>${esc(o.name)}</b><div class="sub">${F.num(o.open)} open · ${F.num(Number(o.won) + Number(o.lost))} closed</div>`,
        F.money(o.openValue), F.money(o.weighted), F.money(o.wonValue),
        `<span class="${o.winRate >= 40 ? 'delta up' : o.winRate < 25 ? 'delta down' : 'delta flat'}">${F.pct(o.winRate, 0)}</span>`] })) }),
    fold: lostRows.length ? C.hbars({ rows: lostRows, fmt: v => F.money(v) }) : '',
    foldLabel: 'Why we lose',
  });
  const lands = M.section({
    title: 'When it lands', src: crm, note: `Weighted value by the month each ${noun.one} is expected to close.`,
    body: C.bars({ values: landMonths.map(m => byMonth[m]), labels: landMonths.map(m => F.monthName(m)), fmt: v => F.money(v), height: 200 }),
    fold: U.table({
      cols: [{ name: named ? noun.one[0].toUpperCase() + noun.one.slice(1) : 'Opportunity' }, { name: 'Stage' }, { name: 'Owner' }, { name: 'Source' }, { name: 'Age', n: true },
        { name: 'Value', n: true }, { name: 'Weighted', n: true }, { name: 'Expected', n: true }],
      rows: p.rows.slice().sort((a, b) => b.weighted - a.weighted).map(r => ({ cells: [`<b>${esc(r.name)}</b>`,
        U.statusTag(r.stage, r.weight >= 1 ? 'good' : ''), esc(r.owner), esc(r.source),
        `<span class="${r.age > 120 ? 'delta down' : ''}">${F.num(r.age)}d</span>`, F.money(r.value), F.money(r.weighted), esc(F.monthName(r.close, true))] })) }),
    foldLabel: `Every ${noun.one} (${p.rows.length})`,
  });
  return M.page(M.head({ eyebrow: 'Pipeline', title,
    /* with no plan there is nothing to be covered against: saying "covered" was a claim nobody made */
    line: !target ? `<b>${F.money(total)}</b> is open across <b>${F.num(p.rows.length)}</b> ${noun.many}, worth <b>${F.money(weighted)}</b> weighted by stage. No plan is set for the year, so there is no gap to measure it against.`
      : coverage === null ? (named ? `The plan for new ${noun.many} is already met, so everything open is upside.` : 'The plan is already covered by booked work, so the pipeline is upside.')
      : `<b>${F.money(total)}</b> open against a <b>${F.money(gap)}</b> gap to plan, ${thin ? '<b class="cm-down">thin</b>' : 'enough'} at <b>${coverage.toFixed(1)}×</b>.`,
    stamp: `As of ${esc(F.monthName(q.view.month, true))}` }) + figs + funnel + stuck + owners + lands);
}

/* --------------------------------------------------------------- documents */

/* The Documents browser.

   Matt, 2026-11-02: *"your documents section looks like shit. there are no
   folders....just documents"*, and then, on the first attempt:
   *"what the fuck is this? are you fucking broken? can you not just make
   normal folders?"*

   He was right and the second complaint is the more useful one. The first cut
   put the UNIT OF WORK at the root, which reads fine for twenty-two named
   construction contracts and is nonsense for forty-eight trucks: a wall of
   folders called 2187, 2160, 2241. Nobody files that way and nobody looks that
   way either. The question a person brings to a filing system is "where are
   the insurance certificates", not "what is inside truck 2187".

   ⛔ So the ROOT IS THE FILING SCHEME: six to nine named folders, the same
   ones on every unit, and the unit numbers live one level down where they mean
   something. A company-wide folder sits beside them.

   The other order is still real: True North's own construction convention is
   project first, and someone who thinks that way can switch. The toggle sets
   which level is the root; the data underneath is the same. */
export function docs(ctx) {
  const { q, s } = ctx;
  const d = q.data.docs;
  const ind = s.industry;
  const folders = d.folders || [];
  const by = ctx.docsBy === 'unit' ? 'unit' : 'type';
  const at = String(ctx.docsAt || '');
  const [first, second] = at ? at.split('/') : [null, null];
  const unitName = id => id === '~' ? s.entityWord.One
    : ((q.units.find(u => u.id === id) || {}).short
      || (folders.find(f => f.unit === id) || {}).unitName || id);

  /* a connected document store (tenant/sources.py sets live): the folders are the ones in use lately, each
     with its own true count, and the total is the store's, not the sum of what is shown */
  const live = !!d.live;
  const link = u => { try { const x = new URL(u); return x.protocol === 'https:' && /\.sharepoint\.com$/.test(x.hostname) ? x.href : ''; } catch (e) { return ''; } };
  const total = live && d.count ? d.count : folders.reduce((a, f) => a + f.n, 0);
  /* What the two levels are, in this order. Everything below reads these
     rather than branching twice, so the two orders cannot drift apart. */
  const keyOf = f => by === 'type' ? f.disc : (f.unit || '~');
  const nameOf = k => by === 'type' ? k : unitName(k);
  const subKeyOf = f => by === 'type' ? (f.unit || '~') : f.disc;
  const subNameOf = k => by === 'type' ? unitName(k) : k;

  const crumbs = [{ label: 'All documents', to: '' }];
  if (first) crumbs.push({ label: nameOf(first), to: first });
  if (second) crumbs.push({ label: subNameOf(second), to: at });

  const group = (pick, keyFn, nameFn) => {
    const map = new Map();
    for (const f of folders) {
      if (pick && !pick(f)) continue;
      const k = keyFn(f);
      const g = map.get(k) || { key: k, name: nameFn(k), n: 0, size: 0, updated: '' };
      g.n += f.n; g.size += f.size; if (f.atLeast) g.more = true;
      if (f.updated > g.updated) g.updated = f.updated;
      map.set(k, g);
    }
    return [...map.values()];
  };

  const card = (g, href, ico) => `
    <button class="fold-item${g.key === '~' ? ' is-co' : ''}" data-act="docs-open" data-arg="${esc(href)}">
      ${icon(ico, 19)}
      <span class="fo-name">${esc(g.name)}</span>
      <span class="fo-meta">${F.num(g.n)}${g.more ? '+' : ''} documents · ${sizeOf(g.size)}</span>
      <span class="fo-when">last filed ${esc(dayOf(g.updated))}</span>
    </button>`;

  let body = '';
  let heading = '';
  if (!first) {
    const groups = group(null, keyOf, nameOf).sort((a, b) =>
      by === 'type' ? d.disciplines.indexOf(a.key) - d.disciplines.indexOf(b.key)
        : (a.key === '~' ? -1 : b.key === '~' ? 1 : b.n - a.n));
    heading = by === 'type'
      ? (live ? `${groups.length} folders with something filed lately` : `${groups.length} folders, the same ones on every ${esc(ind.unit.one)}`)
      : (live ? `${groups.length} places with something filed lately` : `${groups.length} places, ${F.num(total)} documents`);
    body = `<div class="fold">${groups.map(g =>
      card(g, g.key, by === 'type' ? 'folder' : (g.key === '~' ? 'ledger' : 'folder'))).join('')}</div>`;
  } else if (!second) {
    const mine = group(f => keyOf(f) === first, subKeyOf, subNameOf)
      .sort((a, b) => (a.key === '~' ? -1 : b.key === '~' ? 1 : b.n - a.n));
    heading = `${esc(nameOf(first))} · ${F.num(mine.reduce((a, g) => a + g.n, 0))} documents
      across ${mine.length} ${mine.length === 1 ? 'place' : 'places'}`;
    body = `<div class="fold">${mine.map(g =>
      card(g, `${first}/${g.key}`, g.key === '~' ? 'ledger' : 'folder')).join('')}</div>`;
  } else {
    const f = folders.find(x => keyOf(x) === first && subKeyOf(x) === second);
    const shown = (f && f.docs) || [];
    heading = `${esc(nameOf(first))} › ${esc(subNameOf(second))}`;
    body = (shown.length ? `<div class="rows">${shown.map(r => `
      <div class="row-item">${icon('doc', 17)}
        <span class="grow"><b>${esc(r.name)}</b>
          <div class="sub">filed ${esc(dayOf(r.when))} by ${esc(r.by)} · ${sizeOf(r.size)}</div></span>
        ${link(r.url) ? `<a class="btn sm ghost" href="${esc(link(r.url))}" target="_blank" rel="noopener noreferrer">${icon('link', 14)}Open</a>` : `<span class="btn sm ghost">${icon('link', 14)}Open</span>`}
      </div>`).join('')}</div>` : '')
      + `<div class="empty">${f ? (f.n > shown.length
        ? (live ? `These are the newest ${shown.length}. ${F.num(f.n - shown.length)} more sit in this folder.${link(f.url) ? ` <a href="${esc(link(f.url))}" target="_blank" rel="noopener noreferrer">Open the folder in ${esc(d.source || 'its store')}</a>` : ''}`
          : `${F.num(f.n - shown.length)} more documents sit in this folder. A connected
           document store serves the whole folder; the sample set carries ${shown.length}.`)
        : 'That is the whole folder.')
        : 'Nothing here.'}</div>`;
  }

  const store = (s.connectedIn('docs')[0] || {}).name || '';
  const order = `<div class="fold-order" role="group" aria-label="Folder order">
      <button class="${by === 'type' ? 'on' : ''}" data-act="docs-by" data-arg="type">By type</button>
      <button class="${by === 'unit' ? 'on' : ''}" data-act="docs-by" data-arg="unit">By ${esc(ind.unit.one)}</button></div>`;
  const crumbNav = `<nav class="crumbs cm-crumbs">${crumbs.map((c, i) => i === crumbs.length - 1
    ? `<span aria-current="page">${esc(c.label)}</span>`
    : `<button data-act="docs-open" data-arg="${esc(c.to)}">${esc(c.label)}</button>${icon('chevron', 12)}`).join('')}</nav>`;
  const recent = `<span class="cm-eyebrow">Just filed</span><div class="jf">${(d.recent || []).slice(0, 6).map(r => `
      <div class="jf-row" data-r="${esc(r.name)} · ${esc(r.unitName)} › ${esc(r.disc)} · filed ${esc(r.when)} by ${esc(r.by)}">
        ${icon('doc', 15)}<span class="jf-n">${filedName(r.name).line}</span>
        <span class="jf-m">${[esc(dayOf(r.when)), esc(r.disc), esc(r.by)].filter(Boolean).join(' · ')}</span></div>`).join('')}</div>`;
  const browse = M.section({
    title: 'Where is it', src: store, note: heading, right: order,
    body: crumbNav + body, aside: recent,
    fold: `<ol class="steps">
      <li><b>Read, never copy.</b> The index records a pointer and the file stays where it is.</li>
      ${live ? `<li><b>What is in use.</b> The folders here are the ones with something filed lately, each with its own full count.</li>`
        : `<li><b>One scheme everywhere.</b> The same ${d.disciplines.length} folders sit on every ${esc(ind.unit.one)}.</li>`}
      <li><b>Either way round.</b> Look by kind of document, or ${esc(ind.unit.one)} first. It is the same filing underneath.</li>
      <li><b>The page trims itself.</b> Two people see different rows, which is a permission decision, not a filter.</li>
    </ol>`,
    foldLabel: 'How the index works',
  });
  return M.page(M.head({ eyebrow: 'Documents', title: 'Documents',
    line: live ? `<b>${F.num(total)}</b> documents in ${esc(d.source || 'your document store')}, read where they are.`
      : `<b>${F.num(total)}</b> documents filed under the same <b>${d.disciplines.length}</b> folders on every ${esc(ind.unit.one)}.`,
    stamp: live ? 'Read in place, no copies' : `${d.sizeGb}GB indexed, no copies` }) + browse);
}

function sizeOf(mb) {
  if (!Number.isFinite(mb)) return '—';
  return mb >= 1024 ? `${(mb / 1024).toFixed(1)}GB` : `${Math.round(mb)}MB`;
}

function connectorNote(s, cat, fallback) {
  const on = s.connectedIn(cat);
  if (!on.length) return `<div class="empty">${esc(fallback)}</div>`;
  return `<div class="rows">${on.map(c => `
    <div class="row-item">${connTile(c)}
      <span class="grow"><b>${esc(c.name)}</b><div class="sub">${esc(c.auth)} · ${esc(c.api)}</div></span>
      <span class="tag ${c.status === 'live' ? 'good' : c.status === 'built' ? 'warn' : ''}">
        <i class="dot"></i>${esc(statusWord(c.status))}</span>
    </div>`).join('')}</div>`;
}

export const miscPages = {
  home: start, 'fin-fit': fitPage, 'pipeline-home': pipeline, 'docs-home': docs,
};
