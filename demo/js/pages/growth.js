/* Marketing: five pages (Joseph, relayed by Matt 2026-12-22: "the idea of having a marketing section. social media, paid
   ads, SEO, even things like Clay or Klaviyo or Mailchimp kind of marketing").

   One question runs through all of them: what did a new customer cost, and where did they come from. Ad spend is a
   share of the ledger's own marketing line, and every list (campaigns, web pages, emails) adds up to its channel, so
   Marketing and Finance cannot give two answers. Words are plain on purpose: "position on Google", never "SERP rank". */
import * as F from '../fmt.js?v=d33d7d47ef';
import * as U from '../ui.js?v=d33d7d47ef';
import * as M from '../calm.js?v=d33d7d47ef';
import * as C from '../chart.js?v=d33d7d47ef';
import { esc, icon, connTile } from '../icons.js?v=d33d7d47ef';
import { readMarketing, readBefore, move, per } from '../mktmath.js?v=d33d7d47ef';

const N = v => F.num(v);
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
/* a cost reads in cents while it is small and in whole dollars once it is not */
export const cost = v => (Number.isFinite(v) ? F.exact(v, v < 100 ? 2 : 0) : 'none yet');
const a = w => `${/^[aeiou]/i.test(w) ? 'an' : 'a'} ${w}`;
const col = (name, n = false, w) => ({ name, n, w });
const softly = t => `<span class="muted">${t}</span>`;

function read(ctx) {
  const { q, s, cfg } = ctx, k = q.data.mkt;
  if (!k) return null;
  /* every month any connected part speaks for */
  const have = new Set([k.monthly, ...['web', 'search', 'social', 'email', 'outreach'].map(p => k[p] && k[p].monthly)].flatMap(l => (l || []).map(r => r.m))), only = ms => ms.filter(m => have.has(m));
  const months = only(q.window()), before = only(q.sameMonthsLastYear());
  const upto = [...have].sort().filter(m => m <= q.view.month).slice(-12);
  const name = id => ((cfg.connectors.connectors || []).find(c => c.id === id) || { name: id }).name;
  return { k, name, r: readMarketing(k, months.length ? months : upto.slice(-1)), upto,
    was: before.length === months.length ? readBefore(k, before) : null,
    when: F.windowPhrase(q.view.basis), lead: k.lead, won: k.won, group: q.view.entity && q.view.entity !== '*' && q.data.entities.length > 1, s, q };
}
const none = () => M.page(M.head({ eyebrow: 'Marketing', title: 'Marketing', line: 'No marketing software is connected yet.' }));
const stampOf = x => (x.group ? 'For the whole company' : '');
const page = fn => ctx => { const x = read(ctx); return x ? M.page(fn(x, ctx)) : none(); };
const head = (x, title, line) => M.head({ eyebrow: 'Marketing', title, line, stamp: stampOf(x) });
const grid = html => `<div class="cm-ops-grid">${html}</div>`;
const sec = (c, o) => M.section(o).replace('<section class="cm-card"', `<section class="cm-card cm-ops-c${c}"`);
/* against the same months last year, and good or bad by which way it should go */
function vs(now, was, down = false) {
  if (!was || !Number.isFinite(now)) return '';
  const d = (now - was) / was * 100, good = down ? d <= 0 : d >= 0;
  return Math.abs(d) < 0.5 ? 'about the same as last year' : `<span class="delta ${good ? 'up' : 'down'}">${d > 0 ? 'up' : 'down'} ${N(Math.abs(d))}%</span> on last year`;
}
const label = ms => ms.map(m => F.monthName(m));
const pick = (rows, c, ms, key) => ms.map(m => rows.filter(r => r.m === m && (!c || r.c === c || r.a === c)).reduce((t, r) => t + (r[key] || 0), 0));

/* ------------------------------------------------------------- 1. overview */
/* the ways in to the other pages, for the parts that are connected */
function doorsOf(x) {
  const { r, k, when, lead, s } = x;
  const doors = [
    r.paid.length && ['mkt-ads', 'Paid ads', r.paid.slice(0, 1), F.money(r.ads.spend), `spent on ads, ${cost(per(r.ads.spend, r.ads.leads))} for each ${esc(lead[0])}`],
    r.social && ['mkt-social', 'Social media', k.social.accounts.slice(0, 1), N(r.social.followers), `followers, ${N(r.social.gained)} of them new ${when}`],
    r.search && ['mkt-search', 'Search & SEO', [{ source: k.search.source }], N(r.search.clicks), 'visits from people searching on Google'],
    r.email && ['mkt-email', k.outreach ? 'Email & outreach' : 'Email', [{ source: k.email.source }], N(r.email.people === null ? r.email.sent : r.email.people), `${r.email.people === null ? 'emails sent' : 'people on the email list'}${r.email.sent ? `, ${F.pct(per(r.email.opened, r.email.sent) * 100, 0)} open what you send` : ''}`],
  ].filter(Boolean);
  const tile = id => { const c = s.connector(id); return c ? connTile(c) : ''; }, on = doors.filter(d => s.pages().some(p => p.id === d[0]));
  return on.length ? `<div class="cm-apps mk-doors">${on.map(([id, name, from, v, say]) => `<button class="cm-app" data-act="go" data-arg="${id}">
      <span class="h">${from.map(c => tile(c.source)).join('')}<span>${esc(name)}</span><span class="go">${icon('arrow', 14)}</span></span><span class="v">${v}</span><span class="s">${say}</span></button>`).join('')}</div>` : '';
}
function softwareOf(x, live) {
  return live.length ? M.section({ title: 'The software behind these pages', note: `${esc(F.host.name)} connects each one for you. It is read once a day, and nobody types a figure in.`,
    body: `<div class="mk-soft">${live.map(c => `<div>${connTile(c)}<span><b>${esc(c.name)}</b><small>${esc(GIVES[c.id] || 'Marketing results')}</small></span></div>`).join('')}</div>` }) : '';
}
/* a client's overview before their ad accounts are connected: who came to the website, what brought them, what they did */
function overviewLive(x, live) {
  const { r, was, k, lead, won, when } = x, w = r.web, e = r.email, g = r.search, sells = w && w.won > 0, does = w && w.leads > 0;
  const top = w && [...w.channels].sort((a, b) => b.visits - a.visits)[0], best = does && [...w.channels].filter(c => c.visits >= 100 && c.leads).sort((a, b) => b.leads / b.visits - a.leads / a.visits)[0];
  const line = [w && top ? `<b>${N(w.visits)}</b> visits to your website ${esc(when)}. <b>${esc(top.name)}</b> brought the most.` : '',
    !w && g ? `Google sent you <b>${N(g.clicks)}</b> visits ${esc(when)} without an ad.` : '', !w && e ? (e.people === null ? `You sent <b>${N(e.sent)}</b> emails ${esc(when)}.` : `<b>${N(e.people)}</b> people are on your email list.`) : ''].filter(Boolean).join(' ');
  const figs = [
    w && { label: 'Website visits', value: N(w.visits), sub: was && was.web ? vs(w.visits, was.web.visits) : esc(when) },
    does && { label: cap(lead[1]), value: N(w.leads), sub: was && was.web ? vs(w.leads, was.web.leads) : `about <b>1</b> in ${N(w.visits / w.leads)} visits` },
    sells && { label: 'Online sales', value: F.money(w.value), sub: `from <b>${N(w.won)}</b> orders` },
    g && { label: 'Visits from Google', value: N(g.clicks), sub: was && was.search ? vs(g.clicks, was.search.clicks) : 'none of them paid for' },
    e && (e.people === null ? { label: 'Emails sent', value: N(e.sent), sub: e.sent ? `<b>${F.pct(e.opened / e.sent * 100, 0)}</b> were opened` : '' } : { label: 'People on the email list', value: N(e.people), sub: e.sent ? `<b>${F.pct(e.opened / e.sent * 100, 0)}</b> open what you send` : 'nothing sent yet' })].filter(Boolean).slice(0, 4);
  return head(x, 'Marketing overview', line) + M.figures(figs) +
    (w ? M.section({ title: 'Where visitors come from', src: x.name(k.web.source), note: `Everyone who came to the website ${esc(when)}, by what brought them.`,
      body: `<div class="mk-bars">${C.hbars({ rows: [...w.channels].sort((a, b) => b.visits - a.visits).map(c => ({ name: c.name, value: c.visits, note: F.pct(c.visits / w.visits * 100, 0) })), fmt: v => N(v) })}</div>`,
      aside: best ? M.facts([{ k: 'Worth the most attention', v: F.pct(best.leads / best.visits * 100, 1), sub: `of visits became ${a(esc(lead[0]))}, from: ${esc(best.name)}`, hl: true }, { k: 'Across every visit', v: F.pct(w.leads / w.visits * 100, 1), sub: 'the same measure, all together' }]) : '',
      ...(does || sells ? { foldLabel: 'Every way in, start to finish',
        fold: U.table({ cols: [col('What brought them', false, '34%'), col('Visits', true), ...(does ? [col(cap(lead[1]), true), col('For every 100 visits', true)] : []), ...(sells ? [col('Orders', true), col('Sales', true)] : [])],
          rows: [...w.channels].sort((a, b) => b.visits - a.visits).map(c => ({ cells: [`<b>${esc(c.name)}</b>`, N(c.visits), ...(does ? [N(c.leads), F.num(c.leads / c.visits * 100, 1)] : []), ...(sells ? [N(c.won), F.money(c.value)] : [])] })) }) } : {}) }) +
    M.section({ title: 'Is the website getting busier', note: 'Visits each month, for the last twelve months.',
      body: C.line({ series: [{ name: 'Website visits', values: pick(k.web.monthly, '', x.upto, 'visits') }], labels: label(x.upto), fmt: v => N(v), height: 220, legend: false }) }) : '') +
    doorsOf(x) + softwareOf(x, live);
}
function overview(x, ctx) {
  const live = x.s.connectorsIn('marketing').filter(c => x.s.isOn(c.id));
  if (!x.r.paid.length) return overviewLive(x, live);
  const { r, was, k, lead, won, when, q } = x;
  const line = q.sum('sales', r.months), cheap = r.paid.filter(c => c.perWon).sort((a, b) => a.perWon - b.perWon)[0];
  const free = r.channels.filter(c => !c.spend), freeWon = free.reduce((t, c) => t + c.won, 0);
  const cpw = per(r.ads.spend, r.ads.won), ranked = [...r.channels].sort((a, b) => b.won - a.won);
  const perLead = x.upto.map(m => per(r.paid.reduce((t, c) => t + pick(k.monthly, c.id, [m], 'spend')[0], 0), r.paid.reduce((t, c) => t + pick(k.monthly, c.id, [m], 'leads')[0], 0)));
  return head(x, 'Marketing overview', `<b>${N(r.all.won)}</b> ${esc(r.all.won === 1 ? won[0] : won[1])} ${esc(when)} from <b>${F.money(r.ads.spend)}</b> of advertising.
      ${cheap ? `<b>${esc(cheap.name)}</b> finds them for the least.` : ''}`) +
    M.figures([
      { label: cap(won[1]), value: N(r.all.won), sub: `from <b>${N(r.all.leads)}</b> ${esc(lead[1])}` },
      { label: 'Ad spend', value: F.money(r.ads.spend), sub: line && !x.group ? `<b>${F.pct(r.ads.spend / line * 100, 0)}</b> of the marketing line on the P&amp;L` : '' },
      { label: `Ad cost per ${won[0]}`, value: cost(cpw), sub: was ? vs(cpw, per(was.ads.spend, was.ads.won), true) : 'ad spend divided by the customers ads brought' },
      r.all.value ? { label: `Sales from ${won[1]}`, value: F.money(r.all.value), sub: `ads brought back <b>${F.exact(r.ads.value / r.ads.spend, 2)}</b> for each $1 spent` }
        : { label: 'Came for free', value: F.pct(freeWon / Math.max(1, r.all.won) * 100, 0), sub: `of ${esc(won[1])}, with no ad behind them` },
    ]) +
    M.section({ title: `Where ${won[1]} come from`, note: `Everyone who arrived ${esc(when)}, by what brought them in.`,
      body: `<div class="mk-bars">${C.hbars({ rows: ranked.map(c => ({ name: c.name, value: c.won, note: c.perWon ? `${cost(c.perWon)} each` : c.spend ? `${F.money(c.spend)} spent` : "no ad cost" })), fmt: v => N(v) })}</div>`,
      aside: M.facts([
        { k: 'Paid for with ads', v: N(r.ads.won), sub: `${F.pct(r.ads.won / Math.max(1, r.all.won) * 100, 0)} of the total` },
        { k: 'Came without an ad', v: N(freeWon), sub: free.map(c => esc(c.name)).join(', ') },
        cheap ? { k: 'Cheapest ad', v: cost(cheap.perWon), sub: `${esc(cheap.name)}, for each ${esc(won[0])}`, hl: true } : null]),
      foldLabel: 'Every channel, start to finish',
      fold: U.table({ cols: [col('Channel', false, '26%'), col('Ad spend', true), col(cap(lead[1]), true), col(cap(won[1]), true), col('Became customers', true), ...(r.all.value ? [col('Sales', true)] : [])],
        rows: ranked.map(c => ({ cells: [`<b>${esc(c.name)}</b>`, c.spend ? F.money(c.spend) : softly('free'), N(c.leads), N(c.won), F.pct(c.leads ? c.won / c.leads * 100 : 0, c.won / Math.max(1, c.leads) < .1 ? 1 : 0), ...(r.all.value ? [F.money(c.value)] : [])] })) }) }) +
    M.section({ title: `What each ${lead[0]} costs`, note: 'Ad spend divided by what it brought in, month by month. Lower is better.',
      body: C.line({ series: [{ name: `Cost of ${a(lead[0])}`, values: perLead }], labels: label(x.upto), fmt: v => cost(v), height: 220, area: false, zeroBase: false, legend: false }),
      aside: M.facts([
        { k: cap(when), v: cost(per(r.ads.spend, r.ads.leads)), sub: was ? vs(per(r.ads.spend, r.ads.leads), per(was.ads.spend, was.ads.leads), true) : '', hl: true },
        { k: 'Cheapest month', v: cost(Math.min(...perLead)), sub: esc(F.monthName(x.upto[perLead.indexOf(Math.min(...perLead))], true)) },
        { k: 'Dearest month', v: cost(Math.max(...perLead)), sub: esc(F.monthName(x.upto[perLead.indexOf(Math.max(...perLead))], true)) }]) }) +
    doorsOf(x) + softwareOf(x, live);
}
const GIVES = { 'google-ads': 'Ad spend and leads', 'meta-ads': 'Facebook and Instagram ads', 'linkedin-ads': 'Ads to other businesses', 'tiktok-ads': 'Video ads', 'google-analytics': 'Website visits',
  'search-console': 'Google searches and position', instagram: 'Followers and posts', 'facebook-pages': 'Followers and posts', 'linkedin-pages': 'Followers and posts', tiktok: 'Followers and videos',
  klaviyo: 'Emails and the orders after them', mailchimp: 'Emails, opens and clicks', clay: 'New contacts and replies' };

/* ------------------------------------------------------------- 2. paid ads */
function ads(x) {
  const { r, was, k, lead, won, when } = x, avg = per(r.ads.spend, r.ads.leads), mv = move(r.campaigns);
  const cheap = r.paid.filter(c => c.perLead).sort((a, b) => a.perLead - b.perLead);
  const bare = r.paid.filter(c => !k.campaigns.some(x => x.c === c.id));
  const verdict = c => c.perLead === null ? U.statusTag('Nobody yet', '') : c.perLead < avg * .85 ? U.statusTag('Worth more money', 'good') : c.perLead > avg * 1.2 ? U.statusTag('Costs too much', 'bad') : U.statusTag('On track', '');
  const list = [...r.campaigns].sort((a, b) => b.spend - a.spend);
  return head(x, 'Paid ads', `${cap(a(esc(lead[0])))} costs <b>${cost(avg)}</b> on average ${esc(when)}.${cheap.length > 1 ? ` It is <b>${cost(cheap[0].perLead)}</b> on ${esc(cheap[0].name)} and <b>${cost(cheap[cheap.length - 1].perLead)}</b> on ${esc(cheap[cheap.length - 1].name)}.` : ''}`) +
    M.figures([
      { label: 'Ad spend', value: F.money(r.ads.spend), sub: was ? vs(r.ads.spend, was.ads.spend).replace(/<\/?span[^>]*>/g, '') : `across ${r.paid.length} platforms` },
      { label: `${cap(lead[1])} from ads`, value: N(r.ads.leads), sub: was ? vs(r.ads.leads, was.ads.leads) : `of <b>${N(r.all.leads)}</b> in all` },
      { label: `Cost per ${lead[0]}`, value: cost(avg), sub: was ? vs(avg, per(was.ads.spend, was.ads.leads), true) : '' },
      { label: `Cost per ${won[0]}`, value: cost(per(r.ads.spend, r.ads.won)), sub: `<b>${N(r.ads.won)}</b> ${esc(r.ads.won === 1 ? won[0] : won[1])} came from an ad` }]) +
    M.section({ title: 'What each platform brings', src: r.paid.map(c => x.name(c.source)).join(' · '), note: 'The same question asked of each one: what went in, who came out, and what each cost.',
      body: U.table({ cols: [col('Platform', false, '24%'), col('Spend', true), col(cap(lead[1]), true), col(`Cost per ${lead[0]}`, true), col(cap(won[1]), true), col(`Cost per ${won[0]}`, true)],
        rows: r.paid.map(c => ({ cells: [`<b>${esc(c.name)}</b>`, F.money(c.spend), N(c.leads), cost(c.perLead), N(c.won), cost(c.perWon)] })) }) }) +
    M.section({ title: 'Every campaign, and what to do about it', note: `Each one against the average of ${cost(avg)} for ${a(esc(lead[0]))}. ${bare.length ? `${esc(bare.map(c => c.name).join(' and '))} ${bare.length > 1 ? 'have' : 'has'} no campaigns to compare.` : 'They add up to the spend above.'}`,
      body: U.table({ cols: [col('Campaign', false, '30%'), col('Platform'), col('Spend', true), col(cap(lead[1]), true), col(`Cost per ${lead[0]}`, true), col('Verdict')],
        rows: list.map(c => ({ cells: [`<b>${esc(c.name)}</b>`, `<span class="mk-nw">${esc(c.on)}</span>`, F.money(c.spend), N(c.leads), cost(c.perLead), verdict(c)] })) }),
      aside: mv ? M.facts([
        { k: 'Best value', v: cost(mv.best.perLead), sub: esc(mv.best.name) },
        { k: 'Worst value', v: cost(mv.worst.perLead), sub: esc(mv.worst.name) },
        { k: 'If that money had done as well', v: `+${N(mv.more)}`, sub: `more ${esc(lead[1])} from the same ${F.money(mv.worst.spend)}`, hl: true }]) : '' }) +
    M.section({ title: 'Ad spend by month', note: 'The last twelve months, by platform.',
      body: C.stack({ rows: x.upto.map(m => Object.fromEntries(r.paid.map(c => [c.id, pick(k.monthly, c.id, [m], 'spend')[0]]))), keys: r.paid.map(c => c.id), names: Object.fromEntries(r.paid.map(c => [c.id, c.name])), labels: label(x.upto), fmt: v => F.money(v), height: 230 }) });
}

/* --------------------------------------------------------- 3. social media */
function social(x) {
  const { r, was, k, lead, when } = x, so = r.social, top = [...so.accounts].sort((a, b) => b.gained / b.followers - a.gained / a.followers)[0];
  const base = a => pick(k.social.monthly, a.id, x.upto, 'followers');
  const latest = F.monthName([...new Set(k.social.monthly.map(m => m.m))].sort().pop(), true);
  return head(x, 'Social media', `<b>${N(so.followers)}</b> people follow you, <b>${N(so.gained)}</b> more ${esc(when)}. <b>${esc(top.name)}</b> is growing fastest.`) +
    M.figures([
      { label: 'Followers', value: N(so.followers), sub: was ? vs(so.followers, was.social.followers) : `across ${so.accounts.length} accounts` },
      { label: 'Times your posts were seen', value: N(so.reach), sub: `from <b>${N(so.posts)}</b> posts` },
      { label: 'Likes, comments and shares', value: N(so.acts), sub: `<b>${F.pct(so.acts / so.reach * 100, 1)}</b> of the times a post was seen` },
      ...(r.channels.some(c => c.kind === 'social') ? [{ label: `${cap(lead[1])} from posts`, value: N(so.leads), sub: 'with no ad behind them' }] : [])]) +
    M.section({ title: 'Are you being followed by more people', src: so.accounts.map(a => a.name).join(' · '), note: 'Followers on each account at the end of each month.',
      body: C.line({ series: so.accounts.map(a => ({ name: a.name, values: base(a) })), labels: label(x.upto), fmt: v => N(v), height: 240, area: false }),
      aside: M.facts(so.accounts.map(a => ({ k: a.name, v: N(a.followers), sub: `${N(a.gained)} new, ${F.pct(a.acts / a.reach * 100, 1)} react to a post` }))) }) +
    M.section({ title: 'The posts that did best', note: `The five most seen posts in ${esc(latest)}. More like the top two is the easiest win here.`,
      body: U.table({ cols: [col('Post', false, '38%'), col('Account'), col('Times seen', true), col('Likes, comments, shares', true), col('Reacted', true)],
        rows: [...k.social.posts].sort((a, b) => b.reach - a.reach).map(p => ({ cells: [`<b>${esc(p.text)}</b>`, esc((k.social.accounts.find(a => a.id === p.a) || {}).name || ''), N(p.reach), N(p.acts), F.pct(p.acts / p.reach * 100, 1)] })) }) });
}

/* --------------------------------------------------------- 4. search & SEO */
function search(x) {
  const { r, was, k, lead, when } = x, se = r.search, asks = se.pages.some(p => p.leads !== undefined), up = k.search.terms.filter(t => t.now < t.was).length, page1 = k.search.terms.filter(t => t.now <= 10).length;
  const moved = t => t.was === null ? '<span class="delta up">new</span>' : t.now < t.was ? `<span class="delta up">up ${t.was - t.now}</span>` : t.now > t.was ? `<span class="delta down">down ${t.now - t.was}</span>` : softly('no change');
  return head(x, 'Search & SEO', `Google sent you <b>${N(se.clicks)}</b> visits ${esc(when)} without an ad. ${k.search.terms.length ? `You are on the first page for <b>${page1}</b> of the ${k.search.terms.length} searches that ${asks ? 'matter most' : 'bring the most people'}.` : ''}`) +
    M.figures([
      { label: 'Visits from Google', value: N(se.clicks), sub: was && was.search ? vs(se.clicks, was.search.clicks) : 'none of them paid for' },
      { label: 'Times you were shown', value: N(se.shown), sub: 'in someone\u2019s Google results' },
      { label: 'Clicked through', value: se.shown ? F.pct(se.rate * 100, 1) : 'none yet', sub: 'of the times you were shown' },
      asks ? { label: `${cap(lead[1])} from Google`, value: N(se.leads), sub: `about <b>1</b> in ${N(se.clicks / Math.max(1, se.leads))} visits` }
        : { label: 'On the first page', value: `${page1} of ${k.search.terms.length}`, sub: 'of your busiest searches' }]) +
    M.section({ title: 'Is Google sending more people', src: x.name(k.search.source), note: 'Visits each month from unpaid Google results.',
      body: C.line({ series: [{ name: 'Visits from Google', values: pick(k.search.monthly, '', x.upto, 'clicks') }], labels: label(x.upto), fmt: v => N(v), height: 220, legend: false }) }) +
    grid(sec(6, { title: 'Where you show up', note: `Position on Google today against three months ago. The first page is 1 to 10, and <b>${up}</b> of these ${up === 1 ? 'has' : 'have'} moved up.`,
      body: U.table({ cols: [col('What people type', false, '50%'), col('Position', true), col('Moved', true)], rows: k.search.terms.map(t => ({ cells: [`<b>${esc(t.q)}</b>`, t.now > 10 ? `<span class="mk-off">${t.now}</span>` : String(t.now), moved(t)] })) }) }) +
    sec(6, { title: 'Where they land', note: asks ? 'The pages Google sends people to, and how many of them get in touch.' : 'The pages Google sends the most people to.',
      body: U.table({ cols: [col('Page', false, '44%'), col('Visits', true), ...(asks ? [col(cap(lead[1]), true)] : [])], rows: [...se.pages].sort((a, b) => b.visits - a.visits).slice(0, 8).map(p => ({ cells: [`<b>${esc(p.name)}</b>`, N(p.visits), ...(asks ? [N(p.leads)] : [])] })) }) })) +
    (k.search.fixes ? M.section({ title: 'What to fix on the website', note: `The site scores <b>${k.search.health}</b> out of 100 for how easily Google can read it. These are what hold it back.`,
      body: `<ul class="mk-fix">${k.search.fixes.map(f => `<li>${U.statusTag(f.kind === 'bad' ? 'Fix first' : 'Fix next', f.kind)}<span><b>${esc(f.what)}</b><small>${esc(f.why)}</small></span></li>`).join('')}</ul>` }) : '');
}

/* ------------------------------------------------------ 5. email & outreach */
/* a client's own email software: every email it sent, and what people did with it */
function emailLive(x) {
  const { r, was, k, when } = x, e = r.email, em = k.email.monthly, sells = e.value > 0, rate = f => f.sent ? f.clicked / f.sent * 100 : 0;
  const list = [...e.flows].sort((a, b) => b.clicked - a.clicked || b.sent - a.sent), big = list.filter(f => f.sent >= Math.max(50, e.sent * .01)), best = [...big].sort((a, b) => rate(b) - rate(a))[0];
  const autos = list.filter(f => f.auto), autoSent = autos.reduce((t, f) => t + f.sent, 0);
  return head(x, 'Email', `${e.people === null ? (e.sent ? `You sent <b>${N(e.sent)}</b> emails ${esc(when)}, and <b>${F.pct(e.opened / e.sent * 100, 0)}</b> were opened` : `Nothing was sent ${esc(when)}`) : `<b>${N(e.people)}</b> people are on the email list${e.sent ? `, and <b>${F.pct(e.opened / e.sent * 100, 0)}</b> open what you send` : ''}`}.${best ? ` <b>${esc(best.name)}</b> gets the most clicks for its size.` : ''}`) +
    M.figures([
      ...(e.people === null ? [] : [{ label: 'People on the list', value: N(e.people), sub: e.left ? `<b>${N(e.left)}</b> left ${esc(when)}` : 'as of the last reading' }]),
      { label: 'Emails sent', value: N(e.sent), sub: was && was.email ? vs(e.sent, was.email.sent).replace(/<\/?span[^>]*>/g, '') : esc(when) },
      { label: 'Opened', value: e.sent ? F.pct(e.opened / e.sent * 100, 0) : 'none yet', sub: 'Apple Mail opens some by itself, so read this as a guide' },
      ...(sells ? [{ label: 'Sales from email', value: F.money(e.value), sub: was && was.email ? vs(e.value, was.email.value) : esc(when) }] : []),
      ...(sells && e.people !== null ? [] : [{ label: 'Clicked a link', value: e.sent ? F.pct(e.clicked / e.sent * 100, 1) : 'none yet', sub: `<b>${N(e.clicked)}</b> clicks in all` }])]) +
    M.section({ title: 'Which emails do the work', src: x.name(k.email.source), note: (list.length > 12 ? `The twelve with the most clicks, of ${N(list.length)} sent ${esc(when)}.` : `Every email sent ${esc(when)}, the most clicked first.`) + (k.email.note ? ` ${esc(k.email.note)}` : ''),
      body: list.length ? U.table({ cols: [col('Email', false, '34%'), col('How it sends'), col('Sent', true), col('Opened', true), col('Clicked', true), ...(sells ? [col('Sales', true)] : [])],
        rows: list.slice(0, 12).map(f => ({ cells: [`<b>${esc(f.name)}</b>`, f.auto ? 'By itself' : 'By hand', N(f.sent), F.pct(f.opened / f.sent * 100, 0), F.pct(rate(f), 1), ...(sells ? [F.money(f.value)] : [])] })) }) : softly('Nothing was sent in this period.'),
      aside: best ? M.facts([{ k: 'Works hardest', v: F.pct(rate(best), 1), sub: `clicked a link in ${esc(best.name)}`, hl: true }, autoSent ? { k: 'Sent by themselves', v: N(autoSent), sub: 'with nobody pressing send' } : null]) : '' }) +
    (em.some(m => m.people) ? M.section({ title: 'Is the list growing', note: 'People on the email list at the end of each month.',
      body: C.line({ series: [{ name: 'People on the list', values: pick(em, '', x.upto, 'people') }], labels: label(x.upto), fmt: v => N(v), height: 210, legend: false }) }) : '');
}
function email(x) {
  const { r, was, k, lead, when } = x, e = r.email, o = r.outreach, em = k.email.monthly, open = e.opened / e.sent * 100;
  if (e.live) return emailLive(x);
  const autos = e.flows.filter(f => f.auto), autoLeads = autos.reduce((t, f) => t + f.leads, 0), autoSent = autos.reduce((t, f) => t + f.sent, 0), has = r.channels.some(c => c.kind === 'email');
  const best = [...autos].sort((a, b) => b.leads / b.sent - a.leads / a.sent)[0];
  const steps = o && [['People found', o.found], ['Written to', o.wrote], ['Wrote back', o.replied], [cap(lead[1]), o.leads]];
  return head(x, o ? 'Email & outreach' : 'Email', has ? `Emails that send themselves are <b>${F.pct(autoSent / e.sent * 100, 0)}</b> of what goes out and bring <b>${F.pct(autoLeads / Math.max(1, e.leads) * 100, 0)}</b> of the ${esc(lead[1])}.`
      : `<b>${N(e.people)}</b> people are on the email list, and <b>${F.pct(open, 0)}</b> open what you send.`) +
    M.figures([
      { label: 'People on the list', value: N(e.people), sub: `<b>${N(e.joined)}</b> joined and <b>${N(e.left)}</b> left ${esc(when)}` },
      { label: 'Emails sent', value: N(e.sent), sub: was ? vs(e.sent, was.email.sent).replace(/<\/?span[^>]*>/g, '') : '' },
      { label: 'Opened', value: F.pct(open, 0), sub: `<b>${F.pct(e.clicked / e.sent * 100, 1)}</b> clicked a link` },
      ...(has ? [{ label: `${cap(lead[1])} from email`, value: N(e.leads), sub: was ? vs(e.leads, was.email.leads) : '' }] : [])]) +
    M.section({ title: 'Which emails do the work', src: x.name(k.email.source), note: 'A series sends itself when someone does something, like leaving a form half finished. The newsletter goes to everyone.',
      body: U.table({ cols: [col('Email', false, '34%'), col('How it sends'), col('Sent', true), ...(has ? [col(cap(lead[1]), true), col('For every 1,000 sent', true)] : [])],
        rows: [...e.flows].sort((a, b) => b.leads - a.leads || b.sent - a.sent).map(f => ({ cells: [`<b>${esc(f.name)}</b>`, f.auto ? 'By itself' : 'By hand', N(f.sent), ...(has ? [N(f.leads), F.num(f.leads / f.sent * 1000, 1)] : [])] })) }),
      aside: has && best ? M.facts([{ k: 'Works hardest', v: F.num(best.leads / best.sent * 1000, 1), sub: `${esc(lead[1])} for every 1,000 sent, from ${esc(best.name)}`, hl: true },
        { k: 'Sent by themselves', v: N(autoSent), sub: 'with nobody pressing send' }]) : '' }) +
    (o ? M.section({ title: 'Reaching people who have not heard of you', src: x.name(k.outreach.source), note: 'The right people at the right companies, found and written to one at a time.',
      body: `<div class="fun">${steps.map(([n, v], i) => `<div class="fun-row"><span class="fun-name">${esc(n)}</span><span class="fun-track"><i style="width:${Math.max(1.5, v / steps[0][1] * 100).toFixed(1)}%"></i></span>
        <span class="fun-val">${N(v)}</span><span class="fun-drop">${i ? `<i>${F.pct(v / steps[i - 1][1] * 100, v / steps[i - 1][1] < .1 ? 1 : 0)}</i>` : '<i class="muted">start</i>'}</span></div>`).join('')}</div>`,
      aside: M.facts([{ k: 'Write back', v: F.pct(o.replied / o.wrote * 100, 1), sub: 'of the people written to' }, { k: `Emails it takes for one ${lead[0]}`, v: N(o.wrote / Math.max(1, o.leads)), sub: 'on average', hl: true }]) }) : '') +
    M.section({ title: 'Is the list growing', note: 'People on the email list at the end of each month.',
      body: C.line({ series: [{ name: 'People on the list', values: pick(em, '', x.upto, 'people') }], labels: label(x.upto), fmt: v => N(v), height: 210, legend: false }) });
}

export const growthPages = { 'mkt-home': page(overview), 'mkt-ads': page(ads), 'mkt-social': page(social), 'mkt-search': page(search), 'mkt-email': page(email) };

/* the phone's one page: the same answers, shorter */
export function growthPhone(ctx) {
  const x = read(ctx); if (!x) return '';
  const { r, lead, won, when } = x, ranked = [...r.channels].sort((a, b) => b.won - a.won), max = Math.max(1, ...ranked.map(c => c.won)), mv = move(r.campaigns);
  const card = (t, rows, foot = '') => `<section class="ph-card"><h3>${esc(t)}</h3>${rows.map(([a, b]) => `<div class="ph-line"><span>${esc(a)}</span><b>${b}</b></div>`).join('')}${foot ? `<p class="ph-foot">${foot}</p>` : ''}</section>`;
  const w = r.web, ge = [r.search && ['Visits from Google', N(r.search.clicks)], r.email && r.email.people !== null && ['On the email list', N(r.email.people)], r.email && r.email.sent && ['Open what you send', F.pct(r.email.opened / r.email.sent * 100, 0)]].filter(Boolean);
  const bars = (t, list, key) => `<section class="ph-card"><h3>${esc(t)}</h3>${list.map(c => `<div class="ph-spend"><div class="ph-line"><span>${esc(c.name)}</span><b>${N(c[key])}</b></div><div class="ph-track"><i style="width:${Math.max(2, c[key] / Math.max(1, list[0][key]) * 100).toFixed(1)}%"></i></div></div>`).join('')}</section>`;
  if (!r.paid.length) return (w ? card(cap(when), [['Website visits', N(w.visits)], ...(w.leads ? [[cap(lead[1]), N(w.leads)]] : []), ...(w.won ? [['Online sales', F.money(w.value)]] : [])]) + bars('Where visitors come from', [...w.channels].sort((a, b) => b.visits - a.visits), 'visits') : '') +
    (r.social ? card('Social media', r.social.accounts.map(a => [`${a.name} followers`, N(a.followers)])) : '') + (ge.length ? card('Google and email', ge) : '') + '<p class="ph-foot">Every search, page and email is there when you open this on a computer.</p>';
  return `<section class="ph-card"><h3>${esc(cap(when))}</h3><div class="ph-line big"><span>${esc(cap(won[1]))}</span><b>${N(r.all.won)}</b></div>
      <div class="ph-line"><span>Ad spend</span><b>${F.money(r.ads.spend)}</b></div><div class="ph-line"><span>Ad cost per ${esc(won[0])}</span><b>${cost(per(r.ads.spend, r.ads.won))}</b></div>
      ${r.all.value ? `<div class="ph-line"><span>Sales for each $1 of ads</span><b>${F.exact(r.ads.value / r.ads.spend, 2)}</b></div>` : ''}</section>
    <section class="ph-card"><h3>Where they came from</h3>${ranked.map(c => `<div class="ph-spend"><div class="ph-line"><span>${esc(c.name)}</span><b>${N(c.won)}</b></div><div class="ph-track"><i style="width:${Math.max(2, c.won / max * 100).toFixed(1)}%"></i></div></div>`).join('')}</section>` +
    card('Paid ads', r.paid.map(c => [c.name, `${cost(c.perLead)} a lead`]), mv ? `Best value is ${esc(mv.best.name)} at ${cost(mv.best.perLead)}. The dearest is ${esc(mv.worst.name)} at ${cost(mv.worst.perLead)}.` : '') +
    (r.social ? card('Social media', r.social.accounts.map(a => [`${a.name} followers`, N(a.followers)])) : '') + (ge.length ? card('Google and email', ge) : '') +
    `<p class="ph-foot">A lead here is ${/^[aeiou]/.test(lead[0]) ? 'an' : 'a'} ${esc(lead[0])}. Every campaign, post and page is there when you open this on a computer.</p>`;
}
