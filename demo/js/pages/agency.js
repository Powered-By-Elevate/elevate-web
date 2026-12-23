/* Agency: six pages for the people who run a marketing agency, one for each chair.

   Leadership (the pulse), account management (retainers, traffic and capacity), paid media, production,
   new business, and operations (what the AI and the software are worth). Everything is worked out from one
   block, data.agency (tenant/agency.py is its sample; the agency's own time, ad, CRM and accounting systems
   its real source). The pages exist only where the client is an agency (product.tenant.agency).

   Three paths run across the pages on purpose:
   a client that is amber on the pulse opens on its own line of the retainer table, which says why;
   the media page cuts a full roster down to the accounts that need a person, each naming the campaign;
   a proposal switched on in the pipeline adds its hours to next month's teams, so a win shows what it costs. */
import * as F from '../fmt.js?v=d33d7d47ef';
import * as U from '../ui.js?v=d33d7d47ef';
import * as M from '../calm.js?v=d33d7d47ef';
import * as C from '../chart.js?v=d33d7d47ef';
import { esc } from '../icons.js?v=d33d7d47ef';

const sum = (a, f) => a.reduce((t, x) => t + (f(x) || 0), 0);
const pc = (v, d = 0) => F.pct(v * 100, d);
const col = (name, n = false, w) => ({ name, n, w });
const TONE = { g: 'good', y: 'warn', r: 'bad', '': '' };
const WORD = { g: 'Healthy', y: 'Watch', r: 'Act now', '': 'Not managed' };
const dayWord = s => new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)))
  .toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });

let STAMP = '';
const head = (eyebrow, title, line) => M.head({ eyebrow, title, line, stamp: STAMP });
function panel({ title, note = '', right = '', body = '', col: c = 12, aside = '', src = '', id = '' }) {
  return M.section({ title, note, right, src, aside, body, id })
    .replace('<section class="cm-card"', `<section class="cm-card cm-ops-c${c >= 12 ? 12 : c}"`);
}
const grid = html => `<div class="cm-ops-grid">${html}</div>`;
/* the figures across the top: five at most, the first one the page's headline */
const tiles = figs => `<div class="st-tiles ag-tiles n${figs.length}">${figs.map(f => `<div class="cm-fig${f.tone ? ' ag-' + f.tone : ''}"${f.go
  ? ` data-act="go" data-arg="${esc(f.go)}" tabindex="0" role="button"` : ''}><span class="cm-eyebrow">${esc(f.label)}</span><span class="cm-v">${F.figure(f.value)}</span>${f.sub
  ? `<span class="cm-sub">${f.sub}</span>` : ''}</div>`).join('')}</div>`;
const dot = (k, title) => `<i class="ag-dot ${TONE[k] || 'none'}" title="${esc(title)}: ${esc(WORD[k || ''])}"></i>`;
const tag = (text, kind) => U.statusTag(text, kind);
/* a bar with a mark on it: how much is used against where it should be by now */
const pace = (used, mark, kind) => `<span class="ag-pace"><i class="${kind}" style="width:${Math.min(100, used * 100).toFixed(1)}%"></i><u style="left:${Math.min(100, mark * 100).toFixed(1)}%"></u></span>`;
const loadKind = v => v > 1 ? 'bad' : v >= 0.85 ? 'warn' : 'good';

function read(ctx) {
  const a = ctx.q.data.agency;
  const by = Object.fromEntries(a.clients.map(c => [c.id, c]));
  const view = ctx.agency || {};
  return { a, by, view, src: a.sources || {} };
}
/* the worst of a client's three lights */
const worst = h => ['r', 'y', 'g'].find(k => [h.margin, h.delivery, h.media].includes(k)) || 'g';
/* hours a set of proposals would add to each team in each week, spread evenly from the first week they could start */
function added(a, on) {
  const span = a.weeks.length - a.simFrom, out = {};
  for (const d of a.growth.deals) {
    if (!on[d.id]) continue;
    for (const [k, h] of Object.entries(d.hours)) out[k] = (out[k] || 0) + h / span;
  }
  return out;
}
function heat(a, extra = {}, from = 0, to = a.weeks.length) {
  const weeks = a.weeks.slice(from, to);
  return `<div class="ag-heat" style="--n:${weeks.length}"><span></span>${weeks.map(w => `<b>${esc(w)}</b>`).join('')}
    ${a.depts.map(d => `<span class="ag-heat-n">${esc(d.name)}<small>${F.num(d.weekly)} hrs a week</small></span>` + weeks.map((w, i) => {
    const wi = from + i, plus = wi >= a.simFrom ? (extra[d.id] || 0) : 0;
    const v = (a.load[d.id][wi] + plus) / d.weekly;
    return `<em class="${loadKind(v)}${plus ? ' plus' : ''}" title="${esc(d.name)}, week of ${esc(w)}: ${F.num(a.load[d.id][wi] + plus)} of ${F.plural(d.weekly, 'hour', 'hours')}">${pc(v)}${plus
      ? `<small>+${F.num(plus)} hrs</small>` : ''}</em>`;
  }).join('')).join('')}</div>
  <p class="ag-key"><span><i class="good"></i>Room</span><span><i class="warn"></i>Full (85% and up)</span><span><i class="bad"></i>Over 100%</span></p>`;
}


/* ------------------------------------------------------------- instruments
   Three pictures the pages share. A dial for a share against its target, a scope that sweeps a roster and
   holds the accounts in trouble near its centre, and an approach: proposals coming in to land by the days
   left to close. Each is drawn from the same rows the tables beside it list. */
function dial({ name, value, target, sub }) {
  const R = 40, L = 2 * Math.PI * R * 0.75, kind = value < target - 0.05 ? 'warn' : value > 0.95 ? 'bad' : 'good';
  const tick = -225 + 270 * target;
  return `<figure class="ag-dial ${kind}" style="--v:${(L * Math.min(1, value)).toFixed(1)};--l:${L.toFixed(1)}">
    <svg viewBox="0 0 100 100" role="img" aria-label="${esc(name)} ${pc(value)}, target ${pc(target)}">
      <circle class="tr" cx="50" cy="50" r="${R}" stroke-dasharray="${L.toFixed(1)} 400" transform="rotate(135 50 50)"/>
      <circle class="v" cx="50" cy="50" r="${R}" stroke-dasharray="${(L * Math.min(1, value)).toFixed(1)} 400" transform="rotate(135 50 50)"/>
      <line class="t" x1="50" y1="3" x2="50" y2="17" transform="rotate(${(tick + 90).toFixed(1)} 50 50)"/>
      <line class="n" x1="50" y1="50" x2="50" y2="20" style="--a:${(270 * Math.min(1, value) - 135).toFixed(1)}deg"/>
      <circle class="hub" cx="50" cy="50" r="4"/>
    </svg><b>${pc(value)}</b><figcaption>${esc(name)}<small>${sub || `target ${pc(target)}`}</small></figcaption></figure>`;
}
function scope(accounts, by, only) {
  const ring = { zero: 0.2, spike: 0.3, hot: 0.4, watch: 0.66, ok: 0.88 };
  const n = accounts.length;
  const blips = accounts.map((x, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2 + 0.26, r = ring[x.state] * 140;
    const cx = 160 + Math.cos(a) * r, cy = 160 + Math.sin(a) * r;
    const urgent = ['zero', 'spike', 'hot'].includes(x.state), kind = urgent ? 'bad' : x.state === 'watch' ? 'warn' : 'good';
    if (only && !urgent) return `<circle class="blip off" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="3"/>`;
    const right = cx > 160;
    return `<g class="blip ${kind}" style="--d:${(((a + Math.PI / 2) / (Math.PI * 2)) * 5).toFixed(2)}s"><title>${esc(by[x.client].name)}${x.alert ? ': ' + esc(x.alert.kind) : ': inside its limits'}</title>
      ${urgent ? `<circle class="ping" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="7"/>` : ''}<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${urgent ? 6 : 4}"/>
      ${urgent ? `<text x="${(cx + (right ? 11 : -11)).toFixed(1)}" y="${(cy + 4).toFixed(1)}" text-anchor="${right ? 'start' : 'end'}">${esc(by[x.client].name.split(' ').slice(0, 2).join(' '))}</text>` : ''}</g>`;
  }).join('');
  return `<div class="ag-scope"><svg viewBox="0 0 320 320" role="img" aria-label="Every account on one scope, the urgent ones nearest the centre">
    <defs><linearGradient id="ag-sweep" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="currentColor" stop-opacity="0"/><stop offset="1" stop-color="currentColor" stop-opacity=".55"/></linearGradient></defs>
    <circle class="dish" cx="160" cy="160" r="150"/>
    ${[140, 92, 46].map(r => `<circle class="ring" cx="160" cy="160" r="${r}"/>`).join('')}
    <line class="ring" x1="10" y1="160" x2="310" y2="160"/><line class="ring" x1="160" y1="10" x2="160" y2="310"/>
    <g class="sweep"><path d="M160 160 L160 12 A148 148 0 0 1 264.6 55.4 Z" fill="url(#ag-sweep)"/><line x1="160" y1="160" x2="264.6" y2="55.4"/></g>
    ${blips}<circle class="core" cx="160" cy="160" r="4"/></svg>
    <p class="ag-key"><span><i class="bad"></i>Needs a person</span><span><i class="warn"></i>Watch</span><span><i></i>Inside its limits</span></p></div>`;
}
function approach(deals) {
  const rows = [...deals].sort((x, y) => x.closeIn - y.closeIn);
  const big = Math.max(...rows.map(d => d.value));
  return `<div class="ag-approach" style="--rows:${rows.length}">
    <div class="ag-strip"><span>Signed</span></div>
    ${[30, 60, 90].map(d => `<i class="ag-mark" style="left:${(8 + d / 90 * 88).toFixed(1)}%"><em>${F.plural(d, 'day', 'days')}</em></i>`).join('')}
    ${rows.map((d, i) => { const stale = d.stage === 'Proposal sent' && d.age > 14, at = 8 + Math.min(90, d.closeIn) / 90 * 88; return `<div class="ag-flight${stale ? ' stale' : ''}" style="--at:${at.toFixed(1)}%;--row:${i};--s:${(0.62 + 0.5 * d.value / big).toFixed(2)};--o:${(0.4 + 0.6 * d.prob).toFixed(2)};--d:${(i * 0.09).toFixed(2)}s"
        title="${esc(d.who)}: ${esc(d.name)}, ${F.money(d.value)} at ${pc(d.prob)}, about ${F.plural(d.closeIn, 'day', 'days')} out">
        <span class="ag-trail"></span><i class="ag-craft"></i><span class="ag-tagline${at > 62 ? ' left' : ''}"><b>${esc(d.who)}</b><small>${F.money(d.value)} · ${pc(d.prob)}${stale ? ' · quiet ' + d.age + ' days' : ''}</small></span></div>`; }).join('')}
  </div><p class="ag-key"><span><i class="craft"></i>Bigger mark, bigger deal. Fainter mark, longer odds.</span><span><i class="bad"></i>Gone quiet</span></p>`;
}

/* ------------------------------------------------------------ 1. the pulse */
function pulse(ctx) {
  const { a, src } = read(ctx);
  const now = a.revenue[a.revenue.length - 1], total = now.retainer + now.project;
  const hours = sum(a.depts, d => d.weekly), util = sum(a.depts, d => d.util * d.weekly) / hours;
  const fee = c => c.retainer + c.project;
  const rev = sum(a.clients, fee), ehr = sum(a.clients, c => c.ehr * fee(c)) / rev, margin = sum(a.clients, c => c.margin * fee(c)) / rev;
  const onTime = sum(a.clients, c => c.onTime) / a.clients.length;
  const on = a.goals.filter(g => g.state === 'on').length;
  const amber = a.clients.filter(c => worst(c.health) !== 'g').sort((x, y) => 'ryg'.indexOf(worst(x.health)) - 'ryg'.indexOf(worst(y.health)) || x.margin - y.margin);
  const rest = a.clients.filter(c => worst(c.health) === 'g');
  const row = c => ({ click: `ag-client:${c.id}`, cells: [`<b>${esc(c.name)}</b><small class="ag-sub">${esc(c.industry)} · ${esc(c.lead)}</small>`,
    dot(c.health.margin, 'Margin'), dot(c.health.delivery, 'Delivery'), dot(c.health.media, 'Media'),
    pc(c.margin), F.exact(c.ehr, 0), c.why ? esc(c.why) : '<span class="muted">On plan</span>'] });
  const fc = a.forecast;
  return head('Leadership', 'Executive pulse', `<b>${F.money(total)}</b> this month, <b>${pc(now.retainer / total)}</b> of it on retainer.
      <b>${amber.length}</b> of ${F.plural(a.clients.length, 'client', 'clients')} need a look, and the teams are <b>${pc(util)}</b> billable.`) +
    tiles([
      { label: 'Retainer vs project', value: `${pc(now.retainer / total)} / ${pc(now.project / total)}`, sub: `${F.money(now.retainer)} retainer, ${F.money(now.project)} project` },
      { label: 'Billable utilization', value: pc(util), sub: `Dev highest at ${pc(Math.max(...a.depts.map(d => d.util)))}, Video lowest at ${pc(Math.min(...a.depts.map(d => d.util)))}` },
      { label: 'Effective hourly rate', value: F.exact(ehr, 0), sub: `${pc(margin)} margin across clients` },
      { label: 'Quarterly goals on track', value: `${on} of ${a.goals.length}`, sub: `${a.goals.filter(g => g.state === 'off').length} off track` },
      { label: 'On-time delivery', value: pc(onTime), sub: 'Against a 95% goal' },
    ]) + grid(
    panel({ title: 'Client health', src: [src.time, src.books, src.ads].filter(Boolean).join(' · '),
      note: 'Three lights for each client: what the work earns, whether it ships on time, and how the media is running. Open a client to see its retainer.',
      body: U.table({ cols: [col('Client', false, '24%'), col('Margin'), col('Delivery'), col('Media'), col('Margin %', true), col('Rate / hr', true), col('What is going on', false, '34%')],
        rows: amber.map(row) }) + M.details(`${F.plural(rest.length, 'client', 'clients')} with three green lights`, U.table({
        cols: [col('Client', false, '24%'), col('Margin'), col('Delivery'), col('Media'), col('Margin %', true), col('Rate / hr', true), col('', false, '34%')], rows: rest.map(row) })) }) +
    panel({ col: 7, title: 'The next 90 days', src: [src.crm, src.time].filter(Boolean).join(' · '),
      note: 'Revenue already signed, plus proposals weighted by their odds, beside how full the teams are.',
      body: C.stack({ rows: fc.map(f => ({ retainer: f.retainer, booked: f.booked, weighted: f.weighted })), keys: ['retainer', 'booked', 'weighted'],
        names: { retainer: 'Retainers', booked: 'Projects signed', weighted: 'Proposals, weighted' }, labels: fc.map(f => F.monthName(f.m)), fmt: v => F.money(v), height: 230 }),
      aside: M.facts(fc.map(f => ({ k: F.monthName(f.m, true), v: pc(f.capacity), sub: `of team hours booked, ${F.money(f.retainer + f.booked)} signed`, hl: f.capacity > 0.85 }))) }) +
    panel({ col: 5, title: 'Billable time by team', src: src.time, note: 'This quarter. The notch on each dial is that team\'s own target.',
      body: `<div class="ag-dials">${a.depts.map(d => dial({ name: d.name, value: d.util, target: d.target })).join('')}</div>` }) +
    panel({ col: 7, title: 'Quarterly goals', note: 'Where each goal stands today.',
      body: `<div class="ag-goals">${a.goals.map(g => `<div><span class="ag-goal-n"><b>${esc(g.name)}</b><small>${esc(g.owner)} · ${esc(g.now)}</small></span>
        ${pace(g.done, 1, g.state === 'on' ? 'good' : g.state === 'risk' ? 'warn' : 'bad')}${tag(g.state === 'on' ? 'On track' : g.state === 'risk' ? 'At risk' : 'Off track', g.state === 'on' ? 'good' : g.state === 'risk' ? 'warn' : 'bad')}</div>`).join('')}</div>` }) +
    panel({ col: 5, title: 'Stalled priorities', note: 'Internal work nobody has moved in more than two weeks.',
      body: `<ul class="ag-list">${a.stalled.sort((x, y) => y.days - x.days).map(s => `<li><span><b>${esc(s.name)}</b><small>${esc(s.owner)} · ${esc(s.why)}</small></span><span class="n">${F.plural(s.days, 'day', 'days')}</span></li>`).join('')}</ul>` }));
}

/* ----------------------------------------- 2. retainers, traffic, capacity */
function retainers(ctx) {
  const { a, by, view, src } = read(ctx);
  const el = a.monthElapsed;
  const rows = a.clients.filter(c => c.hours).map(c => ({ c, burn: c.used / c.hours, gap: c.used / c.hours - el })).sort((x, y) => y.gap - x.gap);
  const over = rows.filter(r => r.gap > 0.1), under = rows.filter(r => r.gap < -0.1);
  const stuck = a.review.filter(r => r.days > 5).sort((x, y) => y.days - x.days);
  const rounds = sum(a.clients, c => c.rounds) / a.clients.length;
  const next = [0, 1, 2].map(i => sum(a.depts, d => a.load[d.id][i]) / sum(a.depts, d => d.weekly));
  const hot = rows[0];
  const state = r => r.gap > 0.1 ? ['Over pace', 'bad'] : r.gap < -0.1 ? ['Under pace', 'warn'] : ['On pace', 'good'];
  return head('Account management', 'Retainers, traffic & capacity', `The month is <b>${pc(el)}</b> gone. <b>${esc(hot.c.name)}</b> has used
      <b>${pc(hot.burn)}</b> of its hours, and <b>${stuck.length}</b> pieces of work have sat with a client for more than five days.`) +
    tiles([
      { label: 'Retainer burn', value: pc(sum(rows, r => r.c.used) / sum(rows, r => r.c.hours)), sub: `of hours used, ${pc(el)} of the month gone` },
      { label: 'Over pace', value: F.num(over.length), sub: `${F.num(under.length)} under pace`, tone: over.length ? 'warnfig' : '' },
      { label: 'Team load', value: pc(next[0]), sub: `this week, then ${pc(next[1])} and ${pc(next[2])}` },
      { label: 'Stuck in client review', value: F.num(stuck.length), sub: 'waiting more than five days' },
      { label: 'Revision rounds', value: rounds.toFixed(1), sub: 'average for each piece of work, goal 2.0' },
    ]) + grid(
    panel({ title: 'Retainer pacing', src: src.time, id: 'ag-pacing',
      note: `Hours used against the month. The mark on each bar is today, ${pc(el)} of the way through.`,
      body: U.table({ cols: [col('Client', false, '22%'), col('Hours', true), col('Used', true), col('Pace', false, '22%'), col('Against the month', true), col('Rounds', true), col('', false, '14%')],
        rows: rows.map(r => ({ cls: view.at === r.c.id ? 'ag-at' : '', cells: [`<b>${esc(r.c.name)}</b><small class="ag-sub">${esc(r.c.lead)} · ${F.money(r.c.retainer)} a month</small>${view.at === r.c.id && r.c.why
          ? `<small class="ag-why">${esc(r.c.why)}</small>` : ''}`,
          `${F.num(r.c.used)} of ${F.num(r.c.hours)}`, pc(r.burn), pace(r.burn, el, state(r)[1]),
          `<span class="delta ${r.gap > 0.1 ? 'down' : ''}">${r.gap >= 0 ? '+' : ''}${F.num(r.gap * 100)} pts</span>`,
          `<span class="${r.c.rounds > 3 ? 'ag-hot' : ''}">${r.c.rounds.toFixed(1)}</span>`, tag(...state(r))] })) }) }) +
    panel({ col: 7, title: 'Team capacity', src: src.time, note: 'Hours booked against hours available, this week and the next two.',
      body: heat(a, {}, 0, 3) }) +
    panel({ col: 5, title: 'Where the rounds go', src: src.time, note: 'Average revision rounds by client, highest first. More than three eats the margin.',
      body: C.hbars({ rows: [...a.clients].sort((x, y) => y.rounds - x.rounds).slice(0, 7).map(c => ({ name: c.name, value: c.rounds,
        color: c.rounds > 3 ? 'var(--bad)' : c.rounds > 2.3 ? 'var(--warn)' : undefined })), fmt: v => v.toFixed(1), max: 5 }) }) +
    panel({ title: 'Waiting on a client', src: src.time, note: 'Work sent for approval and not yet answered, longest wait first.',
      body: U.table({ cols: [col('Work', false, '30%'), col('Client'), col('Team'), col('With'), col('Rounds so far', true), col('Waiting', true), col('')],
        rows: [...a.review].sort((x, y) => y.days - x.days).map(r => ({ cells: [`<b>${esc(r.item)}</b>`, esc(by[r.client].name), esc(r.dept), esc(r.with), F.num(r.rounds),
          `${F.plural(r.days, 'day', 'days')}`, r.days > 5 ? tag('Stuck', r.days > 8 ? 'bad' : 'warn') : tag('In review', 'good')] })) }) }));
}

/* ------------------------------------------------- 3. digital & paid media */
function media(ctx) {
  const { a, by, view, src } = read(ctx);
  const m = a.media, el = a.monthElapsed;
  const spend = sum(m.accounts, x => x.spend), conv = sum(m.accounts, x => x.conv), goal = sum(m.accounts, x => x.convTarget);
  const off = m.accounts.filter(x => Math.abs(x.spend / x.budget - el) > 0.1);
  const urgent = m.accounts.filter(x => ['zero', 'spike', 'hot'].includes(x.state));
  const flagged = m.accounts.filter(x => x.alert);
  const order = { zero: 0, spike: 1, hot: 2, watch: 3, ok: 4 };
  const shown = (view.only ? urgent : [...m.accounts]).sort((x, y) => order[x.state] - order[y.state] || y.spend - x.spend);
  const kind = x => x.state === 'ok' ? 'good' : x.state === 'watch' ? 'warn' : 'bad';
  const total = sum(m.channels, c => c.conv);
  return head('Digital & SEO', 'Digital & paid media command', `<b>${F.money(spend)}</b> spent of a <b>${F.money(m.budget)}</b> month across
      ${F.plural(m.accounts.length, 'account', 'accounts')}. <b>${urgent.length}</b> need a person today, and each one names the campaign behind it.`) +
    tiles([
      { label: 'Managed ad spend', value: F.money(spend), sub: `${pc(spend / m.budget)} of budget, ${pc(el)} of the month gone` },
      { label: 'Accounts off pace', value: F.num(off.length), sub: 'more than 10% over or under' },
      { label: 'Blended cost per lead', value: F.exact(spend / conv, 0), sub: `${F.num(conv)} conversions, goal ${F.num(goal)} by now` },
      { label: 'Active anomalies', value: F.num(flagged.length), sub: 'against each account\'s 90 day baseline', tone: 'warnfig' },
      { label: 'Technical SEO health', value: `${m.seo.score}`, sub: `out of 100 across ${F.plural(m.seo.sites, 'site', 'sites')}` },
    ]) + grid(
    panel({ title: view.only ? 'Needs attention' : 'Every account', src: src.ads,
      note: view.only ? `${urgent.length} of ${F.plural(m.accounts.length, 'account', 'accounts')}. The rest are running inside their limits.` : 'Spend against budget and cost per lead against target, the urgent ones first.',
      right: `<div class="seg ag-seg"><button class="${view.only ? '' : 'on'}" data-act="ag-only" data-arg="">All ${m.accounts.length}</button><button class="${view.only ? 'on' : ''}" data-act="ag-only" data-arg="1">Needs attention · ${urgent.length}</button></div>`,
      aside: scope(m.accounts, by, view.only),
      body: view.only ? `<div class="ag-alerts">${shown.map(x => `<article class="ag-alert ${kind(x)}"><header>${tag(x.alert.kind, kind(x))}<b>${esc(by[x.client].name)}</b><span class="ag-swing">${esc(x.alert.swing)}</span></header>
          <p>${esc(x.alert.text)}.</p><footer><span>Campaign</span><b>${esc(x.alert.campaign)}</b></footer></article>`).join('')}</div>`
        : U.table({ cols: [col('Account', false, '24%'), col('Spend', true), col('Budget pace', false, '16%'), col('Cost per lead', true), col('What changed', false, '32%')],
          rows: shown.map(x => ({ cells: [`<b>${esc(by[x.client].name)}</b>`, `${F.money(x.spend)}<small class="ag-sub">of ${F.money(x.budget)}</small>`,
            pace(x.spend / x.budget, el, Math.abs(x.spend / x.budget - el) > 0.1 ? 'bad' : 'good'),
            `<span class="${x.cpa > x.cpaTarget * 1.15 ? 'ag-hot' : ''}">${F.exact(x.cpa, 0)}</span><small class="ag-sub">target ${F.exact(x.cpaTarget, 0)} · ${F.plural(x.conv, 'lead', 'leads')}</small>`,
            x.alert ? `${tag(x.alert.kind, kind(x))}<small class="ag-sub">${esc(x.alert.campaign)}</small>` : '<span class="muted">Inside its limits</span>'] })) }) }) +
    panel({ col: 7, title: 'Where the leads come from', src: [src.ads, src.web].filter(Boolean).join(' · '), note: 'Conversions this month by channel, with what each paid lead cost.',
      body: C.hbars({ rows: m.channels.map(c => ({ name: c.name, value: c.conv, note: c.spend ? `${F.exact(c.spend / c.conv, 0)} each` : 'no ad cost' })), fmt: v => F.num(v) }),
      aside: M.facts(m.channels.map(c => ({ k: c.name, v: pc(c.conv / total), sub: c.spend ? `${F.money(c.spend)} spent` : 'earned, not bought' }))) }) +
    panel({ col: 5, title: 'Data sync', note: 'When each platform last answered. A late one means its numbers above are yesterday\'s.',
      body: `<ul class="ag-list">${m.sync.map(s => `<li><span><b>${esc(s.name)}</b><small>${F.plural(s.accounts, 'account', 'accounts')} · ${esc(s.last)}</small></span>${tag(s.state === 'ok' ? 'Current' : 'Late', s.state === 'ok' ? 'good' : 'warn')}</li>`).join('')}</ul>` }) +
    panel({ title: 'Technical SEO', src: src.web, note: `${m.seo.sites} managed sites score ${m.seo.score} of 100 together. These are the open problems.`,
      body: `<ul class="ag-list">${m.seo.issues.map(i => `<li><span><b>${esc(i.site)}</b><small>${esc(i.what)}</small></span>${tag(i.kind === 'bad' ? 'Fix this week' : 'Plan it', i.kind)}</li>`).join('')}</ul>` }));
}

/* ------------------------------------------- 4. creative, web & video work */
function production(ctx) {
  const { a, src } = read(ctx);
  const p = a.production;
  const wip = sum(p.lanes, l => l.wip), late = sum(p.lanes, l => l.late);
  const bad = s => s.up < 99.9 || s.lcp > 2.5 || s.inp > 200 || s.cls > 0.1 || s.ssl < 30 || s.a11y < 90;
  const down = p.sites.filter(bad);
  const slow = p.turnaround.filter(t => t.days > t.target);
  const cell = (v, ok, text) => `<span class="${ok ? '' : 'ag-hot'}">${text}</span>`;
  return head('Production leads', 'Creative, web & video production', `<b>${F.num(wip)}</b> ${F.noun(wip, 'job', 'jobs')} are open across five lanes and <b>${F.num(late)}</b> are late.
      <b>${pc(p.qa)}</b> pass our own review the first time, and <b>${F.num(down.length)}</b> client sites need attention.`) +
    tiles([
      { label: 'Work in progress', value: F.num(wip), sub: `${F.num(sum(p.lanes, l => l.due))} due this week, ${F.num(late)} late` },
      { label: 'Turnaround', value: `${p.turnaround.length - slow.length} of ${p.turnaround.length}`, sub: 'kinds of work inside their target' },
      { label: 'First-pass internal QA', value: pc(p.qa), sub: `goal ${pc(p.qaTarget)}` },
      { label: 'Website health', value: `${p.sites.length - down.length} of ${p.sites.length}`, sub: 'sites passing every check' },
      { label: 'Video attach rate', value: pc(p.attach), sub: `${p.attachJobs[0]} of ${p.attachJobs[1]} brand and web jobs, goal ${pc(p.attachTarget)}` },
    ]) + grid(
    panel({ col: 5, title: 'Open work by lane', src: src.time, note: 'Jobs in each lane today.',
      body: C.hbars({ rows: p.lanes.map(l => ({ name: l.name, value: l.wip, note: l.late ? `${l.late} late` : `${l.due} due`, color: l.late > 1 ? 'var(--warn)' : undefined })), fmt: v => F.num(v) }) }) +
    panel({ col: 7, title: 'How long the work takes', src: src.time, note: 'Working days from brief to delivery, against the target for each kind of work.',
      body: U.table({ cols: [col('Deliverable', false, '38%'), col('Average', true), col('Target', true), col('', false, '26%'), col('')],
        rows: p.turnaround.map(t => ({ cells: [`<b>${esc(t.name)}</b>`, `${F.plural(t.days, 'day', 'days')}`, `${F.plural(t.target, 'day', 'days')}`, pace(Math.min(1, t.days / (t.target * 1.25)), 0.8, t.days > t.target ? 'warn' : 'good'),
          t.days > t.target ? tag('Slow', 'warn') : tag('Inside', 'good')] })) }) }) +
    panel({ col: 7, title: 'Launches and shoots, next 30 days', src: src.time, note: 'What ships and what films, in date order.',
      body: `<ul class="ag-cal">${p.calendar.map(e => `<li class="${e.kind}"><time>${esc(dayWord(e.d))}</time><span><b>${esc(e.name)}</b><small>${esc(e.client)}</small></span>${tag(e.kind === 'shoot' ? 'Shoot' : 'Launch', e.kind === 'shoot' ? 'warn' : 'good')}</li>`).join('')}</ul>` }) +
    panel({ col: 5, title: 'What drives revisions', src: src.time, note: 'Why work came back, tagged on every round this quarter.',
      body: C.hbars({ rows: p.drivers.map(d => ({ name: d.name, value: d.share * 100 })), fmt: v => F.pct(v, 0), max: 40 }) }) +
    panel({ title: 'Client website health', src: src.sites, note: 'Uptime over 30 days, Core Web Vitals from real visitors, the days left on each certificate and the accessibility score.',
      body: U.table({ cols: [col('Site', false, '24%'), col('Uptime', true), col('Load (LCP)', true), col('Response (INP)', true), col('Layout shift', true), col('SSL', true), col('Accessibility', true), col('')],
        rows: [...p.sites].sort((x, y) => bad(y) - bad(x)).map(s => ({ cells: [`<b>${esc(s.client)}</b>`, cell(s.up, s.up >= 99.9, `${s.up.toFixed(2)}%`), cell(s.lcp, s.lcp <= 2.5, `${s.lcp.toFixed(1)} s`),
          cell(s.inp, s.inp <= 200, `${s.inp} ms`), cell(s.cls, s.cls <= 0.1, s.cls.toFixed(2)), cell(s.ssl, s.ssl >= 30, `${F.plural(s.ssl, 'day', 'days')}`), cell(s.a11y, s.a11y >= 90, `${s.a11y}`),
          bad(s) ? tag('Needs work', s.ssl < 30 || s.up < 99.9 ? 'bad' : 'warn') : tag('Passing', 'good')] })) }) }));
}

/* ------------------------------------------- 5. pipeline and client growth */
function growth(ctx) {
  const { a, view, src } = read(ctx);
  const g = a.growth, on = view.sim || {};
  const within = n => sum(g.deals.filter(d => d.closeIn <= n), d => d.value * d.prob);
  const stale = g.deals.filter(d => d.stage === 'Proposal sent' && d.age > 14);
  const extra = added(a, on);
  const picked = g.deals.filter(d => on[d.id]);
  const overNow = a.depts.filter(d => a.weeks.slice(a.simFrom).some((w, i) => (a.load[d.id][a.simFrom + i] + (extra[d.id] || 0)) / d.weekly > 1));
  const first = a.weeks[a.simFrom];
  return head('New business', 'Sales pipeline & client growth', `<b>${F.money(within(90))}</b> of weighted pipeline closes inside 90 days.
      We win <b>${pc(g.winRate)}</b> of what we propose, and <b>${stale.length}</b> proposals have gone quiet for more than two weeks.`) +
    tiles([
      { label: 'Weighted pipeline', value: F.money(within(90)), sub: `${F.money(within(30))} in 30 days, ${F.money(within(60))} in 60` },
      { label: 'Proposal win rate', value: pc(g.winRate), sub: `up from ${pc(g.winRatePrior)}, average deal ${F.money(g.avgDeal)}` },
      { label: 'Sales cycle', value: `${F.plural(g.cycle, 'day', 'days')}`, sub: `down from ${g.cyclePrior} last quarter` },
      { label: 'Client expansion', value: pc(g.expansion), sub: 'of this year\'s new work came from current clients' },
      { label: 'Inbound leads', value: F.num(g.leads[g.leads.length - 1]), sub: `this month so far, ${F.num(g.leads[g.leads.length - 2])} last month` },
    ]) + grid(
    panel({ title: 'If these close', src: [src.crm, src.time].filter(Boolean).join(' · '), id: 'ag-sim',
      note: `Switch a proposal on and its hours land on the teams from the week of ${esc(first)}. A win that turns a team red needs a start date or a freelancer before it is signed.`,
      body: `<div class="ag-sim"><div class="ag-sim-deals">${g.deals.map(d => `<button class="ag-deal${on[d.id] ? ' on' : ''}" data-act="ag-sim" data-arg="${esc(d.id)}" aria-pressed="${!!on[d.id]}">
          <i></i><span><b>${esc(d.who)}</b><small>${esc(d.name)} · ${Object.entries(d.hours).map(([k, h]) => `${(a.depts.find(x => x.id === k) || { name: k }).name} ${h}`).join(', ')} hrs</small></span><em>${F.money(d.value)}</em></button>`).join('')}</div>
        <div class="ag-sim-out"><p class="ag-sim-say ${overNow.length ? 'bad' : picked.length ? 'good' : ''}">${picked.length
          ? `${F.money(sum(picked, d => d.value))} of new work. ${overNow.length ? `<b>${overNow.map(d => esc(d.name)).join(' and ')}</b> ${overNow.length > 1 ? 'go' : 'goes'} over 100% in January.` : 'Every team still has room.'}`
          : 'Nothing switched on. This is the load already booked.'}</p>${heat(a, extra, a.simFrom)}</div></div>` }) +
    panel({ title: 'On approach', src: src.crm, note: 'Every open proposal by the days left until it should close. The nearer the left edge, the nearer it is to signed.',
      body: approach(g.deals) }) +
    panel({ title: 'Active proposals', src: src.crm, note: 'Everything open, oldest first. A proposal with no reply in 14 days is flagged.',
      body: U.table({ cols: [col('Prospect', false, '22%'), col('Work', false, '22%'), col('Industry'), col('Stage'), col('Value', true), col('Odds', true), col('Weighted', true), col('Age', true), col('')],
        rows: [...g.deals].sort((x, y) => y.age - x.age).map(d => ({ cells: [`<b>${esc(d.who)}</b><small class="ag-sub">${d.new ? 'New client' : 'Current client'}</small>`, esc(d.name), esc(d.industry), esc(d.stage),
          F.money(d.value), pc(d.prob), F.money(d.value * d.prob), `${F.plural(d.age, 'day', 'days')}`, d.stage === 'Proposal sent' && d.age > 14 ? tag('Stale', 'bad') : tag('Moving', 'good')] })) }) }) +
    panel({ col: 5, title: 'Revenue by industry', src: src.books, note: 'Share of this year\'s revenue.',
      body: C.hbars({ rows: g.mix.map(x => ({ name: x.name, value: x.share * 100 })), fmt: v => F.pct(v, 0), max: 40 }) }) +
    panel({ col: 7, title: 'Inbound leads', src: src.crm, note: 'New enquiries each month this year.',
      body: C.bars({ values: g.leads, labels: a.revenue.map(r => F.monthName(r.m)), fmt: v => F.num(v), height: 200 }),
      aside: M.facts(g.leadSources.map(s => ({ k: s.name, v: F.num(s.n) }))) }));
}

/* --------------------------------------------------- 6. AI and automation */
function ai(ctx) {
  const { a, src } = read(ctx);
  const x = a.ai;
  const value = x.savedMtd * x.rate, net = value - x.spend;
  const idle = x.tools.filter(t => t.used / t.seats < 0.6);
  const waste = sum(idle, t => t.monthly * (1 - t.used / t.seats));
  const kinds = [...new Set(x.tools.map(t => t.kind))].map(k => ({ name: k, value: sum(x.tools.filter(t => t.kind === k), t => t.monthly) })).sort((p, q) => q.value - p.value);
  return head('Operations & innovation', 'AI & automation ROI', `The team saved <b>${F.plural(x.savedMtd, 'hour', 'hours')}</b> this month with AI, worth <b>${F.money(value)}</b>
      at our blended rate against <b>${F.money(x.spend)}</b> of AI spend. <b>${F.num(idle.length)}</b> tools have seats nobody uses.`) +
    tiles([
      { label: 'Team adoption', value: pc(x.adoption), sub: `${x.active} of ${F.plural(x.staff, 'person', 'people')} used it this week` },
      { label: 'Hours saved', value: F.num(x.savedMtd), sub: `this month, ${F.num(x.savedYtd)} this year` },
      { label: 'Net AI return', value: F.money(net), sub: `${(value / x.spend).toFixed(1)} times what it costs` },
      { label: 'Software & AI spend', value: F.money(x.softwareSpend), sub: `${pc(x.softwareSpend / x.budget)} of a ${F.money(x.budget)} monthly budget` },
      { label: 'Workflows running', value: F.num(x.workflows), sub: `${x.workflowsNew} new this quarter` },
    ]) + grid(
    panel({ col: 5, title: 'Adoption by team', src: src.tools, note: 'Share of each team that used an AI tool this week.',
      body: C.hbars({ rows: x.byDept.map(d => ({ name: d.name, value: d.share * 100, color: d.share < 0.6 ? 'var(--warn)' : undefined })), fmt: v => F.pct(v, 0), max: 100 }) }) +
    panel({ col: 7, title: 'Hours saved by kind of work', src: src.time, note: 'This month, from the time each workflow logs against the manual way.',
      body: C.hbars({ rows: x.byWorkflow.map(w => ({ name: w.name, value: w.hours, note: F.money(w.hours * x.rate) })), fmt: v => `${F.num(v)} hrs` }) }) +
    panel({ title: 'Hours saved, month by month', src: src.time, note: 'December is the month so far.',
      body: C.bars({ values: x.savedByMonth, labels: a.revenue.map(r => F.monthName(r.m)), fmt: v => F.num(v), height: 200 }) }) +
    panel({ title: 'Software spend', src: src.tools, note: `Every tool, what it costs a month and how many seats are in use. Unused seats cost about ${F.money(waste)} a month.`,
      aside: M.facts(kinds.map(k => ({ k: k.name, v: F.money(k.value) }))),
      body: U.table({ cols: [col('Tool', false, '34%'), col('Kind'), col('Monthly', true), col('Seats in use', false, '22%'), col('')],
        rows: [...x.tools].sort((p, q) => p.used / p.seats - q.used / q.seats).map(t => ({ cells: [`<b>${esc(t.name)}</b>`, esc(t.kind), F.money(t.monthly),
          `${pace(t.used / t.seats, 1, t.used / t.seats < 0.6 ? 'warn' : 'good')}<small class="ag-sub">${t.used} of ${t.seats}</small>`,
          t.used / t.seats < 0.6 ? tag('Underused', 'warn') : tag('In use', 'good')] })) }) }));
}

/* ------------------------------------------------------------------ on a phone
   The same six chairs, laid out for a thumb (phone.js draws the frame and the chips). One answer at the top
   of each, four figures, then the lists that chair would open first. Read from the same block with the same
   arithmetic as the pages above, and the same switches: the media cut and the proposals.

   A phone has no wide table to cross-read, so every row opens. A client, an ad account, a proposal and a
   website each slide up as a sheet that carries the whole story for that one thing and the way on to the
   next: the client that is amber says why, shows the campaign behind it and the work it is sitting on, and
   a proposal says what winning it would do to January before anyone signs it. */
export const AG_PHONE = [['pulse', 'Pulse'], ['retainers', 'Retainers'], ['media', 'Media'], ['production', 'Production'], ['growth', 'Pipeline'], ['ai', 'AI']];
const pTile = (label, value, sub = '') => `<div class="ph-tile"><span class="ph-l">${esc(label)}</span><b>${value}</b>${sub ? `<span class="ph-s">${sub}</span>` : ''}</div>`;
const pHero = (eyebrow, big, line, extra = '') => `<section class="ph-hero"><span class="ph-eyebrow">${esc(eyebrow)}</span><strong>${big}</strong><p>${line}</p>${extra}</section>`;
const pCard = (title, body, note = '') => `<section class="ph-card"><h3>${esc(title)}</h3>${note ? `<p class="ag-pnote">${note}</p>` : ''}${body}</section>`;
const go = '<svg class="ag-go" viewBox="0 0 8 14" aria-hidden="true"><path d="M1 1l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const pRows = rows => rows.length ? `<ul class="ph-list ag-plist">${rows.map(r => `<li${r.open ? ` data-act="psheet" data-arg="${esc(r.open)}" role="button" tabindex="0"` : ''}>${r.lead || ''}<div><b>${r.name}</b><span>${r.sub || ''}</span>${r.under || ''}</div>${r.tail || ''}${r.open ? go : ''}</li>`).join('')}</ul>` : '<p class="ag-pnote">Nothing here today.</p>';
const pLine = (k, v, cls = '') => `<div class="ph-line ${cls}"><span>${k}</span><b>${v}</b></div>`;
const pJump = (act, arg, label) => `<button class="ph-btn" data-act="${act}" data-arg="${esc(arg)}">${label}</button>`;
const siteBad = s => s.up < 99.9 || s.lcp > 2.5 || s.inp > 200 || s.cls > 0.1 || s.ssl < 30 || s.a11y < 90;
const urgentAd = x => ['zero', 'spike', 'hot'].includes(x.state);
const adKind = x => x.state === 'ok' ? 'good' : x.state === 'watch' ? 'warn' : 'bad';
const alertCard = (x, by, open = true) => `<article class="ag-alert ${adKind(x)}"${open ? ` data-act="psheet" data-arg="agm:${esc(x.client)}" role="button" tabindex="0"` : ''}><header>${tag(x.alert.kind, adKind(x))}<b>${esc(by[x.client].name)}</b><span class="ag-swing">${esc(x.alert.swing)}</span></header>
  <p>${esc(x.alert.text)}.</p><footer><span>Campaign</span><b>${esc(x.alert.campaign)}</b></footer></article>`;
/* what a set of switched-on proposals does to the teams from the first week they could start */
function strain(a, on) {
  const extra = added(a, on);
  const over = a.depts.filter(d => a.weeks.slice(a.simFrom).some((w, i) => (a.load[d.id][a.simFrom + i] + (extra[d.id] || 0)) / d.weekly > 1));
  return { extra, over };
}
const overWord = over => `<b>${over.map(d => esc(d.name)).join(' and ')}</b> ${over.length > 1 ? 'go' : 'goes'} over 100% in January.`;

/* one thing, opened: kind is agc (a client), agm (its ad account), agd (a proposal) or ags (a website) */
export function agencySheet(ctx, kind, id) {
  const a = ctx.q.data.agency;
  if (!a) return '';
  const { by, view } = read(ctx), el = a.monthElapsed;
  if (kind === 'agc') {
    const c = by[id]; if (!c) return '';
    const acct = a.media.accounts.find(x => x.client === id), waits = a.review.filter(r => r.client === id).sort((x, y) => y.days - x.days);
    const site = a.production.sites.find(s => s.client === c.name), deals = a.growth.deals.filter(d => d.who === c.name);
    const w = worst(c.health), gap = c.hours ? c.used / c.hours - el : 0;
    return `<h2>${esc(c.name)}</h2><p class="ph-sub">${esc(c.industry)} · ${esc(c.lead)}${c.retainer ? ` · ${F.money(c.retainer)} a month` : ' · project work'}</p>
      ${c.why ? `<p class="ag-say ${TONE[w]}">${esc(c.why)}.</p>` : '<p class="ag-say good">On plan. Nothing here needs a decision.</p>'}
      <div class="ag-lights">${[['margin', 'Margin'], ['delivery', 'Delivery'], ['media', 'Media']].map(([k, n]) => `<span class="${TONE[c.health[k]] || 'none'}">${dot(c.health[k], n)}<small>${n}</small><b>${esc(WORD[c.health[k] || ''])}</b></span>`).join('')}</div>
      <div class="ph-grid">${pTile('Margin', pc(c.margin))}${pTile('Rate an hour', F.exact(c.ehr, 0))}${pTile('On time', pc(c.onTime), 'goal 95%')}${pTile('Revision rounds', c.rounds.toFixed(1), 'goal 2.0')}</div>
      ${c.hours ? `<h3>Retainer this month</h3><div class="ph-lines">${pLine('Hours used', `${F.num(c.used)} of ${F.num(c.hours)}`)}<div class="ag-pbar">${pace(c.used / c.hours, el, gap > 0.1 ? 'bad' : 'good')}</div>
        ${pLine('Against the month', `<span class="${gap > 0.1 ? 'ag-hot' : ''}">${gap >= 0 ? '+' : ''}${F.num(gap * 100)} pts</span>`)}</div>` : ''}
      ${acct ? `<h3>Paid media</h3>${acct.alert ? alertCard(acct, by) : `<div class="ph-lines">${pLine('Spend', `${F.money(acct.spend)} of ${F.money(acct.budget)}`)}${pLine('Cost per lead', `${F.exact(acct.cpa, 0)}, target ${F.exact(acct.cpaTarget, 0)}`)}</div>`}` : ''}
      ${waits.length ? `<h3>Waiting on them</h3>${pRows(waits.map(r => ({ name: esc(r.item), sub: `${esc(r.dept)} · with their ${esc(r.with.toLowerCase())} · round ${r.rounds}`, tail: `<span class="n ${r.days > 5 ? 'ag-hot' : ''}">${F.plural(r.days, 'day', 'days')}</span>` })))}` : ''}
      ${site && siteBad(site) ? `<h3>Their website</h3>${pRows([{ name: 'Failing a check', sub: esc(siteWhy(site)), open: 'ags:' + a.production.sites.indexOf(site), tail: tag('Fix', site.ssl < 30 || site.up < 99.9 ? 'bad' : 'warn') }])}` : ''}
      ${deals.length ? `<h3>Open proposals</h3>${pRows(deals.map(d => ({ name: esc(d.name), sub: `${esc(d.stage)} · ${pc(d.prob)} odds`, open: 'agd:' + d.id, tail: `<span class="n">${F.money(d.value)}</span>` })))}` : ''}
      <div class="ph-acts">${c.hours ? pJump('pag', 'retainers', 'See every retainer') : ''}${acct ? pJump('pag', 'media', 'See every ad account') : ''}</div>`;
  }
  if (kind === 'agm') {
    const x = a.media.accounts.find(k => k.client === id), c = by[id]; if (!x || !c) return '';
    const end = x.spend / el, off = end - x.budget;
    return `<h2>${esc(c.name)}</h2><p class="ph-sub">Ad account · ${esc(c.lead)}</p>
      ${x.alert ? alertCard(x, by, false) : '<p class="ag-say good">Inside its limits. Nothing changed against its 90 day baseline.</p>'}
      <div class="ph-grid">${pTile('Spent', F.money(x.spend), `of ${F.money(x.budget)}`)}${pTile('Cost per lead', F.exact(x.cpa, 0), `target ${F.exact(x.cpaTarget, 0)}`)}${pTile('Leads', F.num(x.conv), `goal ${F.num(x.convTarget)} by now`)}${pTile('On pace to end at', F.money(end), Math.abs(off) < x.budget * 0.05 ? 'on budget' : `${F.money(Math.abs(off))} ${off > 0 ? 'over' : 'under'}`)}</div>
      <h3>Budget pace</h3><div class="ph-lines">${pLine('Budget used', pc(x.spend / x.budget))}<div class="ag-pbar">${pace(x.spend / x.budget, el, Math.abs(x.spend / x.budget - el) > 0.1 ? 'bad' : 'good')}</div>${pLine('Month gone', pc(el))}</div>
      <div class="ph-acts">${pJump('psheet', 'agc:' + id, `Open ${esc(c.name)}`)}</div>`;
  }
  if (kind === 'agd') {
    const d = a.growth.deals.find(k => k.id === id); if (!d) return '';
    const on = view.sim || {}, isOn = !!on[d.id], alone = strain(a, { [d.id]: true }), all = strain(a, { ...on, [d.id]: true });
    const stale = d.stage === 'Proposal sent' && d.age > 14;
    const name = k => (a.depts.find(t => t.id === k) || { name: k }).name;
    return `<h2>${esc(d.who)}</h2><p class="ph-sub">${esc(d.name)} · ${d.new ? 'New client' : 'Current client'} · ${esc(d.industry)}</p>
      <p class="ag-say ${alone.over.length ? 'bad' : 'good'}">${alone.over.length ? `If this closes on its own, ${overWord(alone.over)} It needs a start date or a freelancer before it is signed.` : 'The teams have room for this one on its own.'}${!alone.over.length && all.over.length ? ` With the others switched on, ${overWord(all.over)}` : ''}</p>
      <div class="ph-grid">${pTile('Value', F.money(d.value), `${F.money(d.value * d.prob)} weighted`)}${pTile('Odds', pc(d.prob), esc(d.stage))}${pTile('Should close in', d.closeIn + ' days')}${pTile('Open for', d.age + ' days', stale ? 'no reply in two weeks' : '')}</div>
      <h3>Hours it would add</h3><div class="ph-lines">${Object.entries(d.hours).sort((p, q) => q[1] - p[1]).map(([k, h]) => pLine(esc(name(k)), `${F.num(h)} hrs`)).join('')}${pLine('In all', `${F.num(sum(Object.values(d.hours), h => h))} hrs`, 'total')}</div>
      <div class="ph-acts"><button class="ph-btn${isOn ? '' : ' go'}" data-act="ag-sim" data-arg="${esc(d.id)}">${isOn ? 'Take it out of January' : 'Add it to January'}</button>${pJump('pag', 'growth', 'See the whole pipeline')}</div>`;
  }
  if (kind === 'ags') {
    const s = a.production.sites[+id]; if (!s) return '';
    const checks = [['Uptime, 30 days', `${s.up.toFixed(2)}%`, s.up >= 99.9, '99.9% or better'], ['Load (LCP)', `${s.lcp.toFixed(1)} s`, s.lcp <= 2.5, '2.5 s or faster'], ['Response (INP)', `${s.inp} ms`, s.inp <= 200, '200 ms or faster'],
      ['Layout shift', s.cls.toFixed(2), s.cls <= 0.1, '0.10 or less'], ['Certificate', `${F.plural(s.ssl, 'day', 'days')} left`, s.ssl >= 30, '30 days or more'], ['Accessibility', `${s.a11y}`, s.a11y >= 90, '90 or better']];
    const c = a.clients.find(k => k.name === s.client), fails = checks.filter(k => !k[2]).length;
    return `<h2>${esc(s.client)}</h2><p class="ph-sub">Website health · ${checks.length - fails} of ${F.plural(checks.length, 'check', 'checks')} pass</p>
      <p class="ag-say ${fails ? (s.ssl < 30 || s.up < 99.9 ? 'bad' : 'warn') : 'good'}">${fails ? esc(siteWhy(s).replace(/^./, m => m.toUpperCase())) + '.' : 'Passing every check.'}</p>
      ${pRows(checks.map(([n, v, ok, want]) => ({ name: n, sub: want, tail: `<span class="n ${ok ? '' : 'ag-hot'}">${v}</span>${tag(ok ? 'Pass' : 'Fail', ok ? 'good' : 'bad')}` })))}
      ${c ? `<div class="ph-acts">${pJump('psheet', 'agc:' + c.id, `Open ${esc(c.name)}`)}</div>` : ''}`;
  }
  return '';
}
const siteWhy = s => [s.up < 99.9 && `uptime ${s.up.toFixed(2)}%`, s.lcp > 2.5 && `loads in ${s.lcp.toFixed(1)} s`, s.inp > 200 && 'slow to respond', s.cls > 0.1 && 'layout shifts', s.ssl < 30 && `certificate ends in ${F.plural(s.ssl, 'day', 'days')}`, s.a11y < 90 && `accessibility ${s.a11y}`].filter(Boolean).join(', ');

export function agencyPhone(ctx, which) {
  const a = ctx.q.data.agency;
  if (!a) return '';
  const { by, view } = read(ctx), el = a.monthElapsed;
  if (which === 'retainers') {
    const rows = a.clients.filter(c => c.hours).map(c => ({ c, burn: c.used / c.hours, gap: c.used / c.hours - el })).sort((x, y) => y.gap - x.gap);
    const over = rows.filter(r => r.gap > 0.1), stuck = a.review.filter(r => r.days > 5), hot = rows[0];
    const load = sum(a.depts, d => a.load[d.id][0]) / sum(a.depts, d => d.weekly);
    return pHero('Retainers · ' + pc(el) + ' of the month gone', `${over.length} over pace`, `<b>${esc(hot.c.name)}</b> has used ${pc(hot.burn)} of its hours. ${hot.c.why ? esc(hot.c.why) + '.' : ''}`) +
      `<div class="ph-grid">${pTile('Hours used', pc(sum(rows, r => r.c.used) / sum(rows, r => r.c.hours)))}${pTile('Team load', pc(load), 'this week')}${pTile('Stuck in review', F.num(stuck.length), 'over five days')}${pTile('Revision rounds', (sum(a.clients, c => c.rounds) / a.clients.length).toFixed(1), 'goal 2.0')}</div>` +
      pCard('Retainer pacing', pRows(rows.map(r => ({ name: esc(r.c.name), sub: `${F.num(r.c.used)} of ${F.num(r.c.hours)} hrs · ${r.c.rounds.toFixed(1)} rounds`, open: 'agc:' + r.c.id,
        under: pace(r.burn, el, r.gap > 0.1 ? 'bad' : 'good'), tail: `<span class="n ${r.gap > 0.1 ? 'ag-hot' : ''}">${pc(r.burn)}</span>` }))), `The mark on each bar is today, ${pc(el)} of the way through the month.`) +
      pCard('Team capacity', heat(a, {}, 0, 3)) +
      pCard('Waiting on a client', pRows([...a.review].sort((x, y) => y.days - x.days).map(r => ({ name: esc(r.item), sub: `${esc(by[r.client].name)} · round ${r.rounds}`, open: 'agc:' + r.client, tail: `<span class="n ${r.days > 5 ? 'ag-hot' : ''}">${F.plural(r.days, 'day', 'days')}</span>` }))), 'Sent for approval and not yet answered, longest wait first.');
  }
  if (which === 'media') {
    const m = a.media, spend = sum(m.accounts, x => x.spend), conv = sum(m.accounts, x => x.conv);
    const urgent = m.accounts.filter(urgentAd), watch = m.accounts.filter(x => x.state === 'watch');
    const list = view.only ? urgent : [...urgent, ...watch];
    const order = { zero: 0, spike: 1, hot: 2, watch: 3, ok: 4 }, total = sum(m.channels, c => c.conv);
    return pHero('Paid media · this month', `${urgent.length} need you`, `<b>${F.money(spend)}</b> spent of ${F.money(m.budget)} across ${F.plural(m.accounts.length, 'account', 'accounts')}. The rest are inside their limits.`) +
      `<div class="ph-grid">${pTile('Ad spend', F.money(spend), pc(spend / m.budget) + ' of budget')}${pTile('Cost per lead', F.exact(spend / conv, 0), F.num(conv) + ' leads')}${pTile('Off pace', F.num(m.accounts.filter(x => Math.abs(x.spend / x.budget - el) > 0.1).length), 'accounts')}${pTile('SEO health', String(m.seo.score), 'of 100')}</div>` +
      `<div class="ph-seg"><button class="${view.only ? '' : 'on'}" data-act="ag-only" data-arg="">Everything flagged · ${urgent.length + watch.length}</button><button class="${view.only ? 'on' : ''}" data-act="ag-only" data-arg="1">Urgent only · ${urgent.length}</button></div>` +
      `<div class="ag-alerts">${list.map(x => alertCard(x, by)).join('')}</div>` +
      pCard('Every account', pRows([...m.accounts].sort((x, y) => order[x.state] - order[y.state] || y.spend - x.spend).map(x => ({ lead: `<i class="ag-dot ${adKind(x)}"></i>`, name: esc(by[x.client].name), open: 'agm:' + x.client,
        sub: `${F.money(x.spend)} of ${F.money(x.budget)} · ${F.exact(x.cpa, 0)} a lead`, under: pace(x.spend / x.budget, el, Math.abs(x.spend / x.budget - el) > 0.1 ? 'bad' : 'good'), tail: `<span class="n">${pc(x.spend / x.budget)}</span>` }))), 'Budget used against the month, the urgent ones first.') +
      pCard('Where the leads come from', pRows(m.channels.map(c => ({ name: esc(c.name), sub: c.spend ? `${F.exact(c.spend / c.conv, 0)} each · ${F.money(c.spend)} spent` : 'earned, not bought', under: pace(c.conv / m.channels[0].conv, 1, 'good'), tail: `<span class="n">${pc(c.conv / total)}</span>` })))) +
      pCard('Data sync', pRows(m.sync.map(s => ({ name: esc(s.name), sub: esc(s.last), tail: tag(s.state === 'ok' ? 'Current' : 'Late', s.state === 'ok' ? 'good' : 'warn') }))));
  }
  if (which === 'production') {
    const p = a.production, wip = sum(p.lanes, l => l.wip), late = sum(p.lanes, l => l.late);
    const down = p.sites.filter(siteBad), most = Math.max(...p.lanes.map(l => l.wip));
    return pHero('Production · today', `${F.plural(wip, 'job', 'jobs')} open`, `<b>${F.num(late)}</b> are late and ${F.num(sum(p.lanes, l => l.due))} are due this week. ${F.num(down.length)} client sites need attention.`) +
      `<div class="ph-grid">${pTile('First-pass QA', pc(p.qa), 'goal ' + pc(p.qaTarget))}${pTile('Sites passing', `${p.sites.length - down.length} of ${p.sites.length}`)}${pTile('Video attach', pc(p.attach), 'goal ' + pc(p.attachTarget))}${pTile('Slow kinds of work', F.num(p.turnaround.filter(t => t.days > t.target).length), 'of ' + p.turnaround.length)}</div>` +
      pCard('Open work by lane', pRows(p.lanes.map(l => ({ name: esc(l.name), sub: `${l.due} due this week${l.late ? ` · ${l.late} late` : ''}`, under: pace(l.wip / most, 1, l.late > 1 ? 'bad' : 'good'), tail: `<span class="n ${l.late > 1 ? 'ag-hot' : ''}">${l.wip}</span>` })))) +
      pCard('Launches and shoots', pRows(p.calendar.slice(0, 7).map(e => ({ lead: `<span class="ph-date"><b>${esc(dayWord(e.d).split(' ')[2])}</b>${esc(dayWord(e.d).split(' ')[1])}</span>`, name: esc(e.name), sub: esc(e.client), tail: tag(e.kind === 'shoot' ? 'Shoot' : 'Launch', e.kind === 'shoot' ? 'warn' : 'good') })))) +
      pCard('Client websites', pRows([...p.sites].sort((x, y) => siteBad(y) - siteBad(x)).map(s => ({ lead: `<i class="ag-dot ${siteBad(s) ? (s.ssl < 30 || s.up < 99.9 ? 'bad' : 'warn') : 'good'}"></i>`, name: esc(s.client), open: 'ags:' + p.sites.indexOf(s),
        sub: siteBad(s) ? esc(siteWhy(s)) : `up ${s.up.toFixed(2)}% · loads in ${s.lcp.toFixed(1)} s`, tail: siteBad(s) ? tag('Fix', s.ssl < 30 || s.up < 99.9 ? 'bad' : 'warn') : '' }))), 'Uptime, speed, certificate and accessibility. Open one for every check.') +
      pCard('How long the work takes', pRows(p.turnaround.map(t => ({ name: esc(t.name), sub: `target ${F.plural(t.target, 'day', 'days')}`, under: pace(Math.min(1, t.days / (t.target * 1.25)), 0.8, t.days > t.target ? 'warn' : 'good'), tail: `<span class="n ${t.days > t.target ? 'ag-hot' : ''}">${F.plural(t.days, 'day', 'days')}</span>` }))));
  }
  if (which === 'growth') {
    const g = a.growth, on = view.sim || {}, picked = g.deals.filter(d => on[d.id]), { extra, over } = strain(a, on);
    const within = n => sum(g.deals.filter(d => d.closeIn <= n), d => d.value * d.prob);
    const isStale = d => d.stage === 'Proposal sent' && d.age > 14, stale = g.deals.filter(isStale);
    return pHero('Pipeline · next 90 days', F.money(within(90)), `Weighted by the odds. We win <b>${pc(g.winRate)}</b> of what we propose, and ${stale.length} proposals have gone quiet.`) +
      `<div class="ph-grid">${pTile('Win rate', pc(g.winRate), 'was ' + pc(g.winRatePrior))}${pTile('Average deal', F.money(g.avgDeal))}${pTile('Sales cycle', g.cycle + ' days', 'was ' + g.cyclePrior)}${pTile('Inbound leads', F.num(g.leads[g.leads.length - 1]), 'this month')}</div>` +
      pCard('If these close', `<p class="ag-sim-say ${over.length ? 'bad' : picked.length ? 'good' : ''}">${picked.length
        ? `${F.money(sum(picked, d => d.value))} of new work. ${over.length ? overWord(over) : 'Every team still has room.'}`
        : 'Switch a proposal on to see what it does to January.'}</p>${heat(a, extra, a.simFrom)}
        <div class="ag-sim-deals">${g.deals.map(d => `<button class="ag-deal${on[d.id] ? ' on' : ''}" data-act="ag-sim" data-arg="${esc(d.id)}" aria-pressed="${!!on[d.id]}"><i></i><span><b>${esc(d.who)}</b><small>${esc(d.name)}</small></span><em>${F.money(d.value)}</em></button>`).join('')}</div>`) +
      pCard('Every open proposal', pRows([...g.deals].sort((x, y) => x.closeIn - y.closeIn).map(d => ({ lead: `<i class="ag-dot ${isStale(d) ? 'bad' : d.prob >= 0.6 ? 'good' : 'none'}"></i>`, name: esc(d.who), open: 'agd:' + d.id,
        sub: `${esc(d.name)} · ${isStale(d) ? `quiet ${F.plural(d.age, 'day', 'days')}` : `about ${F.plural(d.closeIn, 'day', 'days')} out`}`, under: pace(d.prob, 1, isStale(d) ? 'bad' : 'good'), tail: `<span class="n">${F.money(d.value)}</span>` }))), 'Nearest to signed first. The bar is the odds.');
  }
  if (which === 'ai') {
    const x = a.ai, value = x.savedMtd * x.rate, peak = Math.max(...x.savedByMonth);
    return pHero('AI & automation · this month', `${F.plural(x.savedMtd, 'hour', 'hours')}`, `Saved with AI, worth <b>${F.money(value)}</b> at our rate against ${F.money(x.spend)} of AI spend.`) +
      `<div class="ph-grid">${pTile('Team adoption', pc(x.adoption), `${x.active} of ${F.plural(x.staff, 'person', 'people')}`)}${pTile('Net return', F.money(value - x.spend), (value / x.spend).toFixed(1) + ' times cost')}${pTile('Software spend', F.money(x.softwareSpend), pc(x.softwareSpend / x.budget) + ' of budget')}${pTile('Workflows', F.num(x.workflows), x.workflowsNew + ' new')}</div>` +
      pCard('Hours saved, month by month', `<div class="ph-bars">${x.savedByMonth.map((v, i) => `<div class="ph-bar${i === x.savedByMonth.length - 1 ? ' now' : ''}"><i style="height:${(v / peak * 100).toFixed(1)}%"></i><span>${F.monthName(a.revenue[i].m).slice(0, 1)}</span></div>`).join('')}</div>`, `${F.plural(x.savedYtd, 'hour', 'hours')} this year. December is the month so far.`) +
      pCard('Hours saved by kind of work', pRows(x.byWorkflow.map(w => ({ name: esc(w.name), sub: F.money(w.hours * x.rate), under: pace(w.hours / x.byWorkflow[0].hours, 1, 'good'), tail: `<span class="n">${w.hours} hrs</span>` })))) +
      pCard('Adoption by team', pRows(x.byDept.map(d => ({ name: esc(d.name), under: pace(d.share, 1, d.share < 0.6 ? 'warn' : 'good'), tail: `<span class="n">${pc(d.share)}</span>` })))) +
      pCard('Software and seats', pRows([...x.tools].sort((p, q) => p.used / p.seats - q.used / q.seats).map(t => ({ name: esc(t.name), sub: `${t.used} of ${F.plural(t.seats, 'seat', 'seats')} · ${F.money(t.monthly)} a month`, under: pace(t.used / t.seats, 1, t.used / t.seats < 0.6 ? 'warn' : 'good'), tail: t.used / t.seats < 0.6 ? tag('Underused', 'warn') : '' }))), 'Least used first.');
  }
  /* the pulse */
  const now = a.revenue[a.revenue.length - 1], total = now.retainer + now.project;
  const util = sum(a.depts, d => d.util * d.weekly) / sum(a.depts, d => d.weekly);
  const fee = c => c.retainer + c.project, rev = sum(a.clients, fee);
  const rank = c => 'ryg'.indexOf(worst(c.health));
  const amber = a.clients.filter(c => worst(c.health) !== 'g').sort((x, y) => rank(x) - rank(y) || x.margin - y.margin);
  const top = Math.max(...a.forecast.map(f => f.retainer + f.booked + f.weighted));
  return pHero('Executive pulse · this month', F.money(total), `<b>${pc(now.retainer / total)}</b> of it on retainer. ${amber.length} of ${F.plural(a.clients.length, 'client', 'clients')} need a look.`,
      `<div class="ph-meter"><i style="width:${(now.retainer / total * 100).toFixed(0)}%"></i></div><span class="ag-split"><em>Retainer ${F.money(now.retainer)}</em><em>Project ${F.money(now.project)}</em></span>`) +
    `<div class="ph-grid">${pTile('Billable', pc(util), 'across the teams')}${pTile('Rate per hour', F.exact(sum(a.clients, c => c.ehr * fee(c)) / rev, 0), pc(sum(a.clients, c => c.margin * fee(c)) / rev) + ' margin')}${pTile('On time', pc(sum(a.clients, c => c.onTime) / a.clients.length), 'goal 95%')}${pTile('Goals on track', `${a.goals.filter(g => g.state === 'on').length} of ${a.goals.length}`)}</div>` +
    pCard('Clients that need a look', pRows(amber.map(c => ({ lead: dot(worst(c.health), 'Health'), name: esc(c.name), sub: esc(c.why || ''), tail: `<span class="n">${pc(c.margin)}</span>`, open: 'agc:' + c.id })))) +
    pCard('The whole roster', `<div class="ag-board">${[...a.clients].sort((x, y) => rank(x) - rank(y) || x.margin - y.margin).map(c => `<button class="${TONE[worst(c.health)]}" data-act="psheet" data-arg="agc:${esc(c.id)}"><i></i><b>${esc(c.name)}</b><span>${pc(c.margin)}</span></button>`).join('')}</div>`, 'Every client by its worst light, with its margin. Open any one.') +
    pCard('Billable time by team', `<div class="ag-dials">${a.depts.map(d => dial({ name: d.name, value: d.util, target: d.target })).join('')}</div>`) +
    pCard('The next 90 days', a.forecast.map(f => `<div class="ag-fc"><div class="ph-line"><span>${esc(F.monthName(f.m, true))} · ${pc(f.capacity)} of hours booked</span><b>${F.money(f.retainer + f.booked)}</b></div>
      <div class="ag-stack"><i class="a" style="width:${(f.retainer / top * 100).toFixed(1)}%"></i><i class="b" style="width:${(f.booked / top * 100).toFixed(1)}%"></i><i class="c" style="width:${(f.weighted / top * 100).toFixed(1)}%"></i></div></div>`).join('') +
      '<p class="ag-key"><span><i class="k-a"></i>Retainers</span><span><i class="k-b"></i>Projects signed</span><span><i class="k-c"></i>Proposals, weighted</span></p>', 'Signed revenue for each month, with weighted proposals on top.') +
    pCard('Quarterly goals', pRows(a.goals.map(g => ({ name: esc(g.name), sub: `${esc(g.owner)} · ${esc(g.now)}`, under: pace(g.done, 1, g.state === 'on' ? 'good' : g.state === 'risk' ? 'warn' : 'bad'),
      tail: tag(g.state === 'on' ? 'On track' : g.state === 'risk' ? 'At risk' : 'Off track', g.state === 'on' ? 'good' : g.state === 'risk' ? 'warn' : 'bad') }))));
}

function page(fn) {
  return ctx => {
    const a = ctx.q.data.agency;
    if (!a) return M.page(M.head({ eyebrow: 'Agency', title: 'Nothing to show yet', line: 'These pages fill in when the agency\'s systems are connected.' }));
    STAMP = `As of ${esc(dayWord(a.asOf))}`;
    return M.page(fn(ctx));
  };
}
export const agencyPages = {
  'ag-pulse': page(pulse), 'ag-retainers': page(retainers), 'ag-media': page(media),
  'ag-production': page(production), 'ag-growth': page(growth), 'ag-ai': page(ai),
};
