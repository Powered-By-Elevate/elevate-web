/* The shell: load the configuration, mount the rail, the tab column and the
   top bar, then route to a page.

   Two measured rules are built in. The pickers are listboxes drawn in the page,
   never a native select, because a native popup is painted outside the document
   and a screenshot cannot capture it. And a basis button that would not change
   a single figure on the page is shown disabled with its reason, rather than
   offered and then doing nothing. */

import { Settings } from './settings.js?v=d33d7d47ef';
import * as Packs from './packs.js?v=d33d7d47ef';
import { Q, loadData } from './query.js?v=d33d7d47ef';
import * as F from './fmt.js?v=d33d7d47ef';
import * as C from './chart.js?v=d33d7d47ef';
import * as U from './ui.js?v=d33d7d47ef';
import { esc, icon, brandMark, connTile } from './icons.js?v=d33d7d47ef';
import { financePages } from './pages/finance.js?v=d33d7d47ef';
import { opsPages } from './pages/ops.js?v=d33d7d47ef';
import { miscPages } from './pages/misc.js?v=d33d7d47ef';
import { hrPages, HR_PAGES, payOf } from './pages/hr.js?v=d33d7d47ef';
import { booksPages, routes as booksRoutes } from './pages/books.js?v=d33d7d47ef';
import { staysPages } from './pages/stays.js?v=d33d7d47ef';
import { bookingsPages } from './pages/bookings.js?v=d33d7d47ef';
import { agencyPages } from './pages/agency.js?v=d33d7d47ef';
import { growthPages } from './pages/growth.js?v=d33d7d47ef';
import { settings as settingsPage, connectSheet, keySheet, requestRoute } from './cms.js?v=d33d7d47ef';
import * as Chooser from './chooser.js?v=d33d7d47ef';
import * as World from './world.js?v=d33d7d47ef';
import * as Gate from './gate.js?v=d33d7d47ef';
import * as Site from './site.js?v=d33d7d47ef';
import * as Tour from './tour.js?v=d33d7d47ef';
import * as Phone from './phone.js?v=d33d7d47ef';
import * as Ask from './ask.js?v=d33d7d47ef';

/* Every tab opens at the top, also when you come back to it with Back (Matt's standing rule,
   2026-11-18). The page scrolls to the top on every route, and the browser may not put an old
   position back afterwards. */
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

const BASIS = [
  { id: 'month', name: 'Month' }, { id: 'ytd', name: 'YTD' },
  { id: 'ttm', name: 'TTM' }, { id: 'fy', name: 'FY' },
];

const PAGES = { ...financePages, ...opsPages, ...miscPages, ...hrPages, ...booksPages, ...staysPages, ...bookingsPages, ...agencyPages, ...growthPages, settings: settingsPage };

const app = {
  cfg: null, s: null, q: null, data: {},
  page: 'home', arg: null, subtab: 'conns', menu: null, sheet: null, docsAt: '',
  detailFrom: null, docsBy: 'type', tasks: null,
};

/* --------------------------------------------------------------- bootstrap */

async function boot() {
  const base = document.body.dataset.base || '';
  const [product, brands, industries, connectors, roles] = await Promise.all(
    ['product', 'brands', 'industries', 'connectors', 'roles']
      .map(n => fetch(`${base}config/${n}.json`, { cache: 'no-cache' }).then(r => {
        if (!r.ok) throw new Error(`config/${n}.json: ${r.status}`);
        return r.json();
      })));

  app.cfg = { product, brands, industries, connectors, roles };
  fit();
  /* read before Settings.load() consumes it: a returning viewer keeps their
     demo, a first-time one is shown the front door */
  let firstVisit = true;
  try { firstVisit = !localStorage.getItem('hub.settings.v2'); } catch (err) { /* blocked store */ }
  if (!product.tenant) await Chooser.loadCards(base);
  app.s = new Settings(app.cfg).load();
  F.setHost(app.s.tenant);
  /* a product built on the Hub may wear its own ground instead of the sky and the trail (world.css) */
  if (app.s.tenant && /^[a-z]{1,20}$/.test(app.s.tenant.ground || '')) document.documentElement.dataset.ground = app.s.tenant.ground;
  app.s.apply();
  /* Matt, 2026-12-07: "when i refresh the settings page, it always resets back to brand and
     identity instead of resetting to where i was". The tab is kept for this browser tab. */
  try { app.subtab = sessionStorage.getItem('hub.subtab') || app.subtab; } catch (err) { /* blocked store */ }
  liveConnections();
  whoAmI();
  myCard();
  booksDesk();
  /* `#/demo/<industry>` opens that industry's demo on its Start here page, so
     a website can link straight to one company (elevatemanagedservices.com's
     industry chips do). It counts as a choice, so the front door stays shut. */
  const demo = demoHash();
  if (demo) { app.s.useIndustry(demo); app.s.save(); firstVisit = false; history.replaceState(null, '', '#/' + demoPage()); }
  if (Site.EMBED) {
    firstVisit = false;
    document.body.classList.add('embedded');
    addEventListener('message', ev => {
      /* only this site and the Elevate website may steer a framed copy (site.js) */
      if (ev.origin !== location.origin && !Site.FRAMERS.includes(ev.origin)) return;
      const m = ev.data;
      const id = v => typeof v === 'string' && /^[a-z0-9-]{1,40}$/.test(v);
      if (m && m.type === 'bi-show' && id(m.industry) && (m.page === undefined || id(m.page))) showFramed(m.industry, m.page);
    });
  }
  await useIndustry(app.s.data.industry, true);

  World.start();
  /* A row that sits level at 1440 can be wildly mismatched at 900 once the
     columns reflow, so the balance is re-measured on resize. Throttled to one
     frame: it reads geometry, and reading it per resize event is how a drag
     turns into a stutter. */
  let balanceFrame = 0;
  addEventListener('resize', () => {
    fit();
    if (balanceFrame) return;
    balanceFrame = requestAnimationFrame(() => { balanceFrame = 0; balanceRows(); });
  }, { passive: true });
  window.addEventListener('hashchange', async () => {
    closeRail(); Packs.close();
    const demo = demoHash();
    if (demo) {
      if (demo !== app.s.data.industry) { app.s.useIndustry(demo); await useIndustry(demo); } else app.s.save();
      go(demoPage()); return;
    }
    const gate = readHash();
    if (gate) { openGate(gate.kind, gate.arg); return; }
    if (Gate.open()) closeGate();
    render();
  });
  document.addEventListener('click', onClick);
  document.addEventListener('change', onChange);
  document.addEventListener('change', ev => {
    if (ev.target.id !== 'bk-file') return;
    const drop = document.getElementById('bk-drop'), n = ev.target.files.length;
    drop.classList.toggle('has', n > 0);
    drop.querySelector('b').textContent = n ? (n === 1 ? ev.target.files[0].name : `${n} files chosen`) : 'Choose files';
  });
  document.addEventListener('input', onInput);
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Enter' && ev.target.dataset && ev.target.dataset.person) {
      ev.preventDefault(); addPerson(ev.target.dataset.person); return;
    }
    if (ev.target.dataset && ev.target.dataset.bind === 'gate-search' && Gate.key(ev)) {
      ev.preventDefault(); return;
    }
    if (ev.target.matches('input, textarea, select')) return;
    if (ev.key === 'Escape') { closeMenu(); closeSheet(); Packs.close(); }
  });

  const gate = readHash();
  render();
  await reveal();
  window.__hub = api();
  Phone.watch(() => { if (app.s && app.q) render(); });
  /* A sign-in or console link opens on that screen and never on the front
     door: someone sent a client's sign-in should land on it. */
  if (gate) await openGate(gate.kind, gate.arg);
  /* the walkthrough opens settings pages the phone view does not draw, so it waits for a desktop visit */
  else if (product.tenant && product.tenant.level && !Phone.on(app.s)) Tour.maybeStart(tourHooks());
  else if (firstVisit || location.hash === '#/choose') openChooser(firstVisit);
}

/* The first thing anyone sees is the finished skin. index.html holds the shell hidden
   (`data-boot`) while the configuration loads and the brand is applied; this lets go
   once the brand's own typeface has arrived too, so the page does not open in the
   fallback face and then change. A slow or blocked font host costs at most 1.2s. */
async function reveal() {
  const type = app.s.data.brand.type || {};
  const faces = [type.display, type.body].map(f => (f || '').split(',')[0].replace(/["']/g, '').trim()).filter(Boolean);
  const fontsIn = (async () => {
    const link = document.getElementById('brand-fonts');
    if (link && !link.sheet) {
      await new Promise(done => {
        link.addEventListener('load', done, { once: true });
        link.addEventListener('error', done, { once: true });
      });
    }
    if (document.fonts && document.fonts.load) {
      await Promise.all([...new Set(faces)].flatMap(f => [document.fonts.load(`400 1em "${f}"`), document.fonts.load(`600 1em "${f}"`)]));
    }
  })().catch(() => {});
  await Promise.race([fontsIn, new Promise(done => setTimeout(done, 1200))]);
  document.documentElement.removeAttribute('data-boot');
}

/* How much larger the Hub draws on a window wider than its design (hub.css, fit). The
   square root shares the extra width between a larger Hub and a wider column, so a
   big monitor is used without anything on it being stretched or blown up. */
function fit() {
  const w = window.innerWidth;
  const s = w <= 1456 ? 1 : Math.min(1.4, Math.sqrt(w / 1456));
  document.documentElement.style.setProperty('--fit', s.toFixed(3));
}

async function useIndustry(id, first = false) {
  if (!app.data[id]) app.data[id] = await loadData(id, document.body.dataset.base || '');
  const ind = app.cfg.industries.industries.find(i => i.id === id);
  app.q = new Q(app.data[id], ind);
  const d = app.s.data;
  const months = app.q.months;
  if (!d.month || !months.includes(d.month)) d.month = months[months.length - 1];
  app.q.setView({ role: app.s.role, entity: d.entity, basis: d.basis, month: d.month });
  F.setMoneyLevel(app.s.role.money);
  if (!first) app.s.save();
}

/* The industry named by `#/demo/<industry>`, or null. A client's own Hub
   (a tenant) has no other demos, so it never takes one. */
function demoHash() {
  const m = location.hash.match(/^#\/?demo\/([a-z-]+)/);
  if (!m || (app.cfg.product && app.cfg.product.tenant)) return null;
  return app.cfg.industries.industries.some(i => i.id === m[1]) ? m[1] : null;
}

/* `#/demo/<industry>/<page>` lands on that page rather than Start here. */
function demoPage() {
  const m = location.hash.match(/^#\/?demo\/[a-z-]+\/([a-z-]+)/);
  return m && PAGES[m[1]] ? m[1] : 'home';
}

/* Framed (site.js EMBED): the owner of the frame picks the industry and the
   page with a message, so switching never reloads the frame. */
async function showFramed(industry, page) {
  /* a company this build does not hold is not looked for, whoever asked */
  if (industry && !app.cfg.industries.industries.some(i => i.id === industry)) industry = null;
  if (industry && industry !== app.s.data.industry) { app.s.useIndustry(industry); await useIndustry(industry); }
  const ids = app.s.pages().map(p => p.id);
  go(ids.includes(page) ? page : 'home');
  scrollTo(0, 0);
}

/* A page route sets the page. `#/signin`, `#/signin/<industry>` and
   `#/console` are the two doors (gate.js): they are returned rather than
   routed, so they sit in front of the Hub without changing which page is
   under them, and no page route is ever gated behind them. */
function readHash() {
  const h = location.hash.replace(/^#\/?/, '');
  if (!h) return null;
  const [page, arg] = h.split('/');
  if (page === 'console' && Site.PUBLIC) { history.replaceState(null, '', '#/choose'); return { kind: 'choose' }; }
  /* a client's build of one view has no sign-in of its own: the host signed the person in */
  if ((page === 'signin' || page === 'console') && app.cfg.product.tenant && app.cfg.product.tenant.level) return null;
  if (page === 'signin' || page === 'console') {
    return { kind: page, arg: arg ? decodeURIComponent(arg) : null };
  }
  if (PAGES[page]) { app.page = page; app.arg = arg ? decodeURIComponent(arg) : null; }
  return null;
}

/* ------------------------------------------------------------------ doors */

function toGate(kind, arg = null) {
  const hash = `#/${kind}${arg ? '/' + encodeURIComponent(arg) : ''}`;
  if (location.hash !== hash) location.hash = hash; else openGate(kind, arg);
}

async function openGate(kind, arg = null, note = false) {
  closeMenu(); closeSheet(); Chooser.hide();
  if (kind === 'choose') { Gate.hide(); openChooser(); return; }
  /* the public copy on the Elevate website has no staff console (site.js) */
  if (kind === 'console' && Site.PUBLIC) { Gate.hide(); openChooser(); return; }
  const inds = app.cfg.industries.industries;
  if (kind === 'console') {
    /* one client's own Hub has no other clients to show */
    if (app.s.tenant) { go('home'); return; }
    const base = document.body.dataset.base || '';
    await Promise.all(inds.filter(i => !app.data[i.id])
      .map(i => loadData(i.id, base).then(d => { app.data[i.id] = d; })));
    const rows = Gate.clients(app.cfg, app.data, app.s.data.roles);
    /* Elevate's screen wears Elevate's own brand, not whichever client is loaded */
    const b = app.cfg.brands.brands;
    app.s.apply(b.elevate || b.default || app.s.data.brand);
    document.title = `Elevate console · ${app.s.data.productName}`;
    Gate.show(Gate.console_({ cfg: app.cfg, rows, display: U.display }), 'console');
    return;
  }
  const id = arg && inds.find(i => i.id === arg) ? arg : app.s.data.industry;
  if (id !== app.s.data.industry) { app.s.useIndustry(id); await useIndustry(id); }
  app.s.apply();
  Gate.show(Gate.signin({ cfg: app.cfg, s: app.s, q: app.q, ind: app.s.industry,
    tenant: !!app.s.tenant, note }), 'signin');
}

function closeGate() {
  Gate.hide();
  app.s.apply();
}

/* Into the Hub as someone. Only the view level and the session are set here:
   which pages, which units and whether money shows are still settings.js,
   query.js and fmt.js. A landing page the level is not offered falls back to
   the first page it is. */
async function enterAs(industry, roleId, session, lands) {
  if (industry && industry !== app.s.data.industry) {
    app.s.useIndustry(industry);
    await useIndustry(industry);
  }
  app.s.data.role = roleId;
  app.s.data.entity = '*';
  app.s.data.session = session;
  app.s.save();
  closeGate();
  const ids = app.s.pages().map(p => p.id);
  go(ids.includes(lands) ? lands : (ids[0] || 'home'));
}

function openChooser(firstTime = false) {
  if (app.s.tenant) return;   /* one client's Hub has no other companies to choose */
  Chooser.show(app.cfg, async id => {
    if (id !== app.s.data.industry) {
      app.s.useIndustry(id);
      await useIndustry(id);
    } else {
      /* Picking the demo that is already loaded still has to be remembered.
         Construction is the default, so a first-time viewer who picks the
         first card used to leave no record of having chosen at all, and every
         reload put the front door back over whatever page they were on
         (measured on the live site 2026-10-31). Choosing is the event worth
         saving, not changing. */
      app.s.save();
    }
    /* ⛔ Start here, on EVERY pick, including the company already loaded.
       Matt, 2026-11-02: *"when i click on a new company type from start here,
       it doesnt take me to the new start here, it links to the financial
       dashboard screen...i dont like that flow"*. The navigation used to sit
       inside the changed-industry branch, so picking the card you were already
       on dropped you back wherever you had been, usually the dashboard. A card
       on the front door promises that company's front door, and it should keep
       that promise whichever card you press. */
    go('home');
    render();
  }, firstTime ? null : app.s.data.industry);
}

/* what the welcome walkthrough may do: open a page, or a tab of Settings */
function tourHooks() {
  const t = app.cfg.product.tenant;
  return { id: t.id, company: t.company || app.s.data.productName,
    go: (page, tab) => { if (tab) { app.subtab = tab; keepTab(); } if (PAGES[page]) go(page); } };
}

function closeRail() { const r = document.getElementById('rail'); if (r) r.classList.remove('open'); }

/* On a phone the side menu covers the page, so picking a page puts it away. */
function go(page, arg = null) {
  closeRail();
  app.page = page; app.arg = arg;
  const hash = `#/${page}${arg ? '/' + encodeURIComponent(arg) : ''}`;
  if (location.hash !== hash) location.hash = hash; else render();
}

/* ------------------------------------------------------------------ render */

/* A demo takes no data entry (site.js). Searches and
   filters still work, because finding something is reading, not entering. */
function readOnly(host) {
  host.querySelectorAll('input, textarea, select').forEach(el => {
    if (el.type === 'search' || el.dataset.filter) return;
    el.disabled = true;
    el.title = 'Read only in the demo. Every figure comes from connected software.';
  });
}

/* What the owner has let read their figures from outside (Claude, ChatGPT and the like). The portal answers only
   when the connector is switched on and the person is the owner, so anywhere else the card is simply not drawn. */
function loadAi() {
  fetch('/me/ai', { cache: 'no-store', credentials: 'same-origin' }).then(x => (x.ok ? x.json() : null))
    .then(d => { if (d && d.ok && typeof d.address === 'string' && /^https:\/\/[a-z0-9.-]+\/mcp$/.test(d.address) && Array.isArray(d.list)) {
      app.s.ai = { address: d.address, list: d.list.filter(x => x && typeof x.g === 'string').slice(0, 20).map(x => ({ g: x.g, name: String(x.name || 'An assistant').slice(0, 60), at: String(x.at || '').slice(0, 10) })) };
      if (app.page) render(); } }).catch(() => { /* no card */ });
}

function render() {
  const s = app.s, q = app.q;
  F.setMoneyLevel(s.role.money);
  q.setView({ role: s.role, entity: s.data.entity, basis: s.data.basis, month: s.data.month });

  const pages = s.pages();
  /* the employee profile is a drill-down too, offered to whoever can open the directory */
  const drill = app.page === 'ops-detail' || (app.page === 'hr-person' && pages.find(p => p.id === 'hr-people'));
  if (!pages.find(p => p.id === app.page) && !drill) {
    app.page = pages[0] ? pages[0].id : 'home';
  }

  document.getElementById('rail').innerHTML = rail(pages);
  document.getElementById('tabs').innerHTML = tabs(pages);
  document.getElementById('bar').innerHTML = bar();

  const ctx = { q, s, cfg: app.cfg, arg: app.arg, subtab: app.subtab, go,
    strip: stripIds(), docsAt: app.docsAt, docsBy: app.docsBy, tasks: taskState(),
    detailFrom: app.detailFrom, mine: app.mine, books: app.books, booksSent: app.booksSent, staysAt: app.staysAt, agency: app.agency };
  Ask.keep(ctx);
  const host = document.getElementById('page');
  /* on a phone the same company is drawn as an app: a tab bar and cards, not this page squeezed (phone.js) */
  const phone = Phone.on(s) && (!Site.locked(s) || Site.PROSPECT);   // a prospect often opens the email on a phone
  document.documentElement.toggleAttribute('data-phone', phone);
  /* ⚖️ the masthead is the build, for every brand (Matt, 2026-12-11: "why does everyone's dashboards feel bland compared
     to mighty 8th? it doesn't even look like the same build"). Only the brand's own artwork in it is the brand's. */
  document.documentElement.toggleAttribute('data-mast', phone);
  if (phone) {
    try { host.innerHTML = Phone.draw(ctx, app, PAGES); Phone.arm(host); }
    catch (err) { console.error(err); host.innerHTML = `<section class="panel"><div class="empty"><b>That page could not be drawn.</b><br>${esc(err.message)}</div></section>`; }
    window.scrollTo({ top: 0 });
    return;
  }
  Phone.off();
  let html = '';
  try {
    const gap = unconnected(app.page);
    html = gap ? notConnected(gap) : (PAGES[app.page] || PAGES.home)(ctx);
  } catch (err) {
    html = `<section class="panel"><div class="empty">
      <b>That page could not be drawn.</b><br>${esc(err.message)}</div></section>`;
    console.error(err);
  }
  html = inWords(withSource(pageTabs(html)));
  host.innerHTML = (s.data.showDemoNote && app.q.data.meta.notice ? inWords(demoNote()) : '') + html;
  C.wire(host);
  U.wireStrip(host, (slot, id) => { placeKpi(slot, id); render(); });
  World.arm(host);
  if (Site.locked(s)) readOnly(host);
  /* a cold demo carries a handful of pages, so a button to one it leaves out is not drawn */
  if (Site.PROSPECT) host.querySelectorAll('[data-act="go"]').forEach(el => { if (!pages.some(p => p.id === el.dataset.arg)) el.remove(); });
  /* After the markup is in and the charts are wired, so the measurement sees
     real geometry. Again on resize, because a row that fits at 1440 can be
     wildly mismatched at 900 once the columns reflow. */
  balanceRows();
  /* framed, scrollIntoView would scroll the page around the frame as well */
  if (!Site.EMBED) host.scrollIntoView({ block: 'start' });
  window.scrollTo({ top: 0 });
}

/* A page whose source sends nothing says so, and never draws a sample figure in
   its place. The demo carries every section, so this only ever fires on a real
   company's build (build.py --tenant), where budget, unit facts, people and
   documents stay empty until a source supplies them. */
const NEEDS = {
  'fin-budget': ['budget', 'a budget', 'finance'],
  'fin-spend': ['spend', 'card transactions', 'finance'],
  ...Object.fromEntries(HR_PAGES.map(id => [id, ['people', 'employee records', 'people']])),
  'pipeline-home': ['pipeline', 'the pipeline', 'crm'],
  'docs-home': ['docs', 'documents', 'docs'],
  'fin-close': ['closedThrough', 'a close record', 'finance'],
};

/* Where this page's figures come from, said under its title (Matt, 2026-11-10:
   *"we need to really think hard about where all this information is coming
   from. we need to be able to derive everything from outside softwares with
   no manual entry"*). Finance, operations and pipeline are read from the
   company's own software. Documents are hosted inside the Hub, so they say
   that instead. HR pages draw their own line, naming the HR system with a way
   into it (pages/hr.js), and a page that already names its sources keeps its own. */
const SOURCE_CATS = { start: ['finance', 'systems'], finance: ['finance'], ops: ['systems', 'projects', 'inventory'],
  pipeline: ['crm'], marketing: ['marketing'] };

function sourceLine(page) {
  const mod = (app.cfg.product.pages[page] || {}).module;
  /* card spend is read from the card program, never the ledger the rest of Finance reads */
  if (page === 'fin-spend' || page === 'fin-mycard') {
    const from = app.q.data.spend && app.q.data.spend.source;
    return from ? `Read from ${esc(String(from))}.` : '';
  }
  if (mod === 'people') {
    const on = app.s.connectedIn('people').map(k => k.name);
    return on.length ? `From ${esc(on.join(' · '))}, read only.` : '';
  }
  if (mod === 'docs') {
    /* An index over a connected store copies nothing, and the page said both that and
       "stored and filed here" (2026-12-04). Stored here only when nothing is connected. */
    const on = app.s.connectedIn('docs').map(k => k.name);
    return on.length ? `Indexed from ${esc(on.join(' \u00b7 '))}. The files stay where they are.`
      : `Hosted in ${esc(app.s.data.productName)}: documents are stored and filed here.`;
  }
  /* each marketing page names its own tools, not the whole list */
  if (page.startsWith('mkt-') && page !== 'mkt-home' && app.q.data.mkt) {
    /* a client may have connected one of them and not the rest */
    const k = app.q.data.mkt, of = l => (l || []).map(c => c.source), se = k.search || {}, em = k.email || {};
    const ids = { 'mkt-ads': of((k.channels || []).filter(c => c.kind === 'paid')), 'mkt-social': of((k.social || {}).accounts),
      'mkt-search': [se.source, se.fixes && 'google-analytics'], 'mkt-email': [em.source, (k.outreach || {}).source] }[page] || [];
    const on = ids.map(id => id && app.s.isOn(id) && app.s.connector(id)).filter(Boolean).map(c => c.name);
    return on.length ? `Read from ${esc(on.join(' \u00b7 '))}.` : '';
  }
  const cats = SOURCE_CATS[mod];
  if (!cats) return '';
  /* On a client's own Hub, software the portal can connect by itself is named only once it IS connected: the
     settings a client starts from list their industry's usual software, and the header once said a builder's
     figures were "Read from Xero · Square" when only Procore was connected (Momo's walk, 2026-12-14). */
  const flows = (app.s.tenant && app.s.tenant.connect && app.s.tenant.connect.flows) || {};
  const really = k => !(app.s.tenant && app.s.live && flows[k.id]) || !!app.s.live[k.id];
  const names = [...new Set(cats.flatMap(c => app.s.connectedIn(c).filter(really).map(k => k.name)))];
  if (!names.length) return '';
  return `Read from ${esc(names.join(' · '))}.`;
}

function withSource(html) {
  if (html.includes('class="src-line')) return html;
  const line = sourceLine(app.page);
  if (line && html.includes('<!--src-->')) return html.replace('<!--src-->', `<span class="cm-src"><i class="dot"></i>${line}</span>`);
  const at = html.indexOf('</header>');
  if (!line || at < 0) return html;
  const cut = at + '</header>'.length;
  return html.slice(0, cut) + `<div class="src-line">${icon('link', 14)}<span>${line}</span></div>` + html.slice(cut);
}

/* A construction client whose job system is connected before its ledger: these pages are read from
   earned revenue, billing and cost, which only the ledger sends, so they wait for it rather than print $0. */
const LEDGER_PAGES = ['ops-units', 'ops-grid', 'ops-people'];

function unconnected(page) {
  const d = app.q.data;
  const ind = app.s.industry;
  if (LEDGER_PAGES.includes(page) && ind.id === 'construction' && !(ind.measures || []).some(m => m.id === 'earned')) {
    return { what: 'earned revenue, billing and cost', cat: 'finance' };
  }
  const need = NEEDS[page] || (page.startsWith('ops-') ? ['unitFacts', `the ${app.s.industry.unit.many}`, 'systems'] : null);
  if (!need) return null;
  const v = need[0] in d ? d[need[0]] : d.meta[need[0]];
  const empty = !v || (typeof v === 'object' && !Object.keys(v).length)
    || (need[0] === 'unitFacts' && !(d.units || []).length);
  return empty ? { what: need[1], cat: need[2] } : null;
}

function notConnected({ what, cat }) {
  const c = (app.cfg.connectors.categories || []).find(x => x.id === cat);
  const name = (app.cfg.product.pages[app.page] || {}).name || 'This page';
  return U.pageHead({ eyebrow: 'Not connected', title: name,
    answer: `Nothing is connected that sends ${esc(what)}, so this page shows no figures rather than a guess.` }) +
    `<div class="grid">` + U.panel({
      col: 12, title: 'What fills this page', ico: 'link',
      note: c ? esc(c.name) : '',
      right: U.btn('Integrations', { act: 'go', arg: 'settings', sm: true }),
      body: `<div class="empty"><b>Not connected.</b><br>${c ? esc(c.blurb) : ''}
        Once a source sends ${esc(what)}, the next build draws it here.</div>`,
    }) + `</div>`;
}

/* A client's own words for its books (industry `words`: [[from, to], ...], longest first).
   A nonprofit has no gross profit or EBITDA and is not "the business", and the pages say
   those words in forty places. Only text between tags is touched, never a tag or attribute. */
function inWords(html) {
  const words = app.s.industry.words;
  if (!words || !words.length) return html;
  return html.replace(/>([^<]+)</g, (m, text) => {
    let t = text;
    for (const [from, to] of words) { const f = esc(from); if (t.includes(f)) t = t.split(f).join(esc(to)); }
    return '>' + t + '<';
  });
}

function demoNote() {
  return `<div id="demo-note">${icon('flag', 15)}
    <span>${esc(app.q.data.meta.notice)}</span>
    <button data-act="hide-note" aria-label="Hide">×</button></div>`;
}

function rail(pages) {
  const s = app.s;
  const who = s.data.session;
  /* Matt, 2026-12-07: a feed from one connected tool (card spend from Ramp) "feels random" beside
     the books, and he does not want it hidden either. Connected software gets its own short list
     under the modules, named for the tool and wearing its logo, and only while it sends something. */
  const all = s.modulesWithPages();
  const mods = all.filter(m => m.id !== 'apps');
  const apps = ((all.find(m => m.id === 'apps') || {}).pages || []).filter(p => !unconnected(p.id)).map(p => {
    const from = p.source && app.q && app.q.data[p.source] && app.q.data[p.source].source;
    const conn = from && (app.cfg.connectors.connectors || []).find(c => c.name === from);
    return { ...p, label: p.tabOf ? p.name : String(from || p.name), conn };
  });
  const open = (PAGES[app.page] && app.cfg.product.pages[app.page])
    ? app.cfg.product.pages[app.page].module
    : (app.page === 'ops-detail' ? 'ops' : app.page === 'hr-person' ? 'people' : 'start');
  const wide = s.data.brand.look === 'bright' && s.data.brand.logoWide;
  return `${wide ? `<div class="rail-head is-wide${s.data.brand.logoWideOn === 'accent' ? ' on-accent' : ''}"><img class="rail-logo" src="${esc(s.data.brand.logoWide)}"
      alt="${esc(s.data.company)}"><div class="rail-sub${String(s.data.productName).length > 16 ? ' is-long' : ''}">${esc(s.data.productName)}</div></div>` : `<div class="rail-head">
      <span class="rail-mark">${s.data.brand.logo
      ? `<img src="${esc(s.data.brand.logo)}" alt="">` : brandMark(s.data.brand, 34)}</span>
      <div><div class="rail-name">${esc(s.data.company)}</div>
        <div class="rail-sub">${esc(s.data.productName)}</div></div>
    </div>`}
    <div class="rail-places">
      ${mods.map(m => `<button class="place" data-act="go" data-arg="${esc(m.pages[0].id)}"
        aria-current="${m.id === open}" aria-expanded="${m.id === open && m.pages.length > 1}">
        <span class="place-ico">${icon(m.pages[0].icon || 'grid', 18)}</span>
        <span>${esc(m.name)}</span>
        ${m.pages.length > 1 ? `<span class="place-count">${m.pages.length}</span>` : ''}
      </button>${m.id === open && (m.pages.length > 1 || openUnit()) ? `<div class="place-sub">${openUnit()}${m.pages.map(p =>
        `<button class="sub-tab" data-act="go" data-arg="${esc(p.id)}" aria-current="${p.id === app.page || (pages.find(x => x.id === app.page) || {}).tabOf === p.id}">${esc(p.name)}</button>`).join('')}</div>` : ''}`).join('')}
      ${apps.length ? `<div class="rail-label">Connected software</div>${apps.map(p => `<button class="place place-app" data-act="go" data-arg="${esc(p.id)}"
        aria-current="${p.id === app.page || (pages.find(x => x.id === app.page) || {}).tabOf === p.id}" title="${esc(p.name)}">
        ${p.conn ? connTile(p.conn) : `<span class="place-ico">${icon(p.icon || 'link', 18)}</span>`}
        <span>${esc(p.label)}</span><span class="place-what">${esc(p.label === p.name ? '' : p.name)}</span></button>`).join('')}` : ''}
    </div>
    <div class="rail-foot">
      ${Site.PROSPECT ? '' : `${who && who.kind === 'person' ? `<b>${esc(who.name)}</b><br>${who.email && who.email !== who.name
    ? `<span class="rail-mail">${esc(who.email)}</span><br>` : ''}` : ''}
      ${who && who.titled ? `<span class="rail-title">${esc(who.title)}</span><br>` : `<b>${esc(s.role.name)}</b><br>`}
      ${esc(Gate.scopeWord(s.role, s.entityWord))} · ${esc(Gate.moneyWord(s.role))}`}
      ${s.tenant && s.tenant.level
    ? (who && who.admin ? `<a class="rail-switch" href="/admin/">${icon('shield', 14)} Switch company</a>` : '')
      /* the client's own status page: its connections and every outage update (Matt, 2026-12-10) */
      + (/^\/[A-Za-z0-9/_-]*$/.test(s.tenant.signout || '') ? `<a class="rail-switch" href="/status/">${icon('pulse', 14)} System status</a>` : '')
      + (/^\/[A-Za-z0-9/_-]*$/.test(s.tenant.signout || '') ? `<a class="rail-switch" href="${esc(s.tenant.signout)}">${icon('lock', 14)} Sign out</a>` : '')
      + (/^[^@\s<>"']+@[^@\s<>"']+$/.test(s.tenant.help || '') ? `<a class="rail-help" href="mailto:${esc(s.tenant.help)}">Need help? ${esc(s.tenant.help)}</a>` : '')
      /* whose product this is, said once and quietly (Matt, 2026-12-09: the name under the logo says what it
         is, "and then some copyright in ... one of the corners that says something about Knowles Collective") */
      + `<span class="rail-credit">© ${new Date().getFullYear()} ${esc(F.host.name)}</span>`
    : Site.PROSPECT ? `<span class="rail-credit">Sample figures. Made for you by Elevate Managed Services.</span>`
    : `<button class="rail-switch" data-act="${who && who.kind === 'staff' ? 'console' : who ? 'sign-out' : 'signin'}">
        ${icon(who && who.kind === 'staff' ? 'shield' : 'lock', 14)}
        ${who && who.kind === 'staff' ? 'Back to the Elevate console' : who ? 'Sign out' : 'Demo sign-in'}</button>`}
    </div>`;
}

/* ⚖️ One menu (Matt, 2026-11-16: the Hub was "a throw-up of data"; the second
   white column of page names beside the navy rail was half of that on every
   screen). The open module's pages now sit under it in the rail, and the
   white column is gone. A drill-down (a unit, a person) is a place, so it
   shows as the first item under its module with a close on it. */
function tabs() { return ''; }

/* The tabs of a page grouped with others (tabOf), set under its header, so
   Margin is a tab on Profit & loss rather than a page of its own. */
function pageTabs(html) {
  const group = app.s.tabsOf(app.page);
  if (!group.length) return html;
  const strip = `<nav class="cm-tabs" aria-label="Views of this page">${group.map(p =>
    `<button class="cm-tab" data-act="go" data-arg="${esc(p.id)}" aria-current="${p.id === app.page}">${esc(p.name)}</button>`).join('')}</nav>`;
  const at = html.indexOf('</header>');
  return at < 0 ? strip + html : html.slice(0, at + 9) + strip + html.slice(at + 9);
}

function openUnit() {
  if (app.page === 'ops-detail' && app.arg && app.q) {
    const u = (app.q.units || []).find(x => x.id === app.arg) || (app.q.allUnits || []).find(x => x.id === app.arg);
    if (u) {
      const firstOps = (app.s.pages().find(p => p.module === 'ops') || {}).id;
      const back = app.detailFrom && app.cfg.product.pages[app.detailFrom] ? app.detailFrom : firstOps;
      return `<span class="sub-tab open-unit" aria-current="true"><span>${esc(u.short || u.name)}</span>
        <button class="tab-x" data-act="go" data-arg="${esc(back)}" aria-label="Close ${esc(u.short || u.name)}">${icon('close', 12)}</button></span>`;
    }
  }
  if (app.page === 'hr-person' && app.arg && app.q) {
    const hr = (app.q.data.people || {}).hr;
    const r = hr && hr.roster.find(x => x.id === app.arg);
    if (r) {
      const back = app.detailFrom && app.cfg.product.pages[app.detailFrom] && app.detailFrom !== 'hr-person' ? app.detailFrom : 'hr-people';
      return `<span class="sub-tab open-unit" aria-current="true"><span>${esc(r.n)}</span>
        <button class="tab-x" data-act="go" data-arg="${esc(back)}" aria-label="Close ${esc(r.n)}">${icon('close', 12)}</button></span>`;
    }
  }
  return '';
}

function bar() {
  const s = app.s, q = app.q;
  /* One company has nothing to choose between. It used to open on "The whole company"
     with the company itself as a second choice, and a level scoped to one company could
     pick the company and then never get back. It is named, and it is not a menu. */
  const one = q.entities.length === 1;
  const ents = one ? q.entities : [{ id: '*', name: allLabel(q) }, ...q.entities];
  const ent = ents.find(e => e.id === (s.data.entity || '*')) || ents[0];
  const moves = q.basisMoves(app.page);

  const who = s.data.session;
  /* nothing on Settings answers to a company, a month or a window, so the bar does not offer them there */
  const off = app.page === 'settings' ? 'hidden' : '';
  return `<button class="btn ghost sm menu-toggle" data-act="rail-toggle">${icon('menu', 18)}</button>
    ${who && who.kind === 'staff' ? `<button class="pill pill-back" data-act="console"
      title="Back to every client">${icon('arrow', 14)}<span class="pill-label">Elevate</span><b>Console</b></button>` : ''}
    ${one ? `<span class="pill pill-still" ${off}>
      <span class="pill-mark">${s.data.brand.logo ? `<img src="${esc(s.data.brand.logo)}" alt="">` : brandMark(s.data.brand, 18)}</span>
      <span class="pill-label">${esc(s.entityWord.One)}</span><b title="${esc(ent.name)}">${esc(short(ent.name))}</b>
    </span>` : `<button class="pill" ${off} data-act="menu" data-arg="entity" aria-expanded="${app.menu === 'entity'}">
      <span class="pill-mark">${s.data.brand.logo ? `<img src="${esc(s.data.brand.logo)}" alt="">` : brandMark(s.data.brand, 18)}</span>
      <span class="pill-label">${esc(s.entityWord.One)}</span><b title="${esc(ent.name)}">${esc(short(ent.name))}</b>${caret()}
    </button>`}
    <button class="pill" ${off} data-act="menu" data-arg="month" aria-expanded="${app.menu === 'month'}">
      <span class="pill-label">As of</span><b>${esc(F.monthName(s.data.month, true))}</b>
      ${s.data.month > q.closed ? `<span class="tag warn" style="padding:1px 7px">${q.openWord(s.data.month)}</span>` : ''}
      ${caret()}
    </button>
    ${moves ? `<div class="basis" role="group" aria-label="Basis" ${off}>
      ${BASIS.filter(b => !Site.PROSPECT || b.id === 'month' || b.id === 'ytd').map(b => `<button data-act="basis" data-arg="${b.id}" aria-pressed="${s.data.basis === b.id}">${b.name}</button>`).join('')}
    </div>` : Site.PROSPECT ? '' : `<button class="basis basis-off" ${off} data-act="menu" data-arg="basis-why" aria-expanded="${app.menu === 'basis-why'}"
      aria-label="Month, YTD, TTM and FY do not apply on this page. Tap for why." title="${esc(basisWhy())}">
      ${BASIS.map(b => `<span>${b.name}</span>`).join('')}<span class="basis-q" aria-hidden="true">?</span>
    </button>`}
    ${!moves && String(app.page).startsWith('stay-') ? '<span class="basis-note">Read day by day. Periods apply to Finance.</span>' : ''}
    <span class="bar-gap"></span>
    ${Site.PROSPECT ? `<span class="pill pill-still pill-sample">Sample figures</span>
    <a class="btn bar-book" href="${esc(Site.bookLink(s))}" target="_blank" rel="noopener">Book a call</a>` : `<button class="pill" data-act="menu" data-arg="role" aria-expanded="${app.menu === 'role'}">
      ${who && who.kind === 'person'
    ? `<span class="pill-label">Signed in</span><b>${esc(who.name)}</b>`
    : `<span class="pill-label">Viewing as</span><b>${esc(s.role.name)}</b>`}${caret()}
    </button>`}
    <span class="bar-tools">
      <button class="btn ghost sm" data-act="theme-toggle" title="Light or dark">
        ${icon(s.data.theme === 'dark' ? 'sun' : 'moon', 17)}</button>
      <button class="btn ghost sm" data-act="print" title="Print this page">${icon('print', 17)}</button>
      ${Site.PROSPECT ? '' : `<button class="btn ghost sm" data-act="go" data-arg="settings" title="Settings">${icon('gear', 17)}</button>`}
    </span>`;
}

/* One company is not "all 1 companies". */
function allLabel(q) {
  const n = q.entities.length;
  const w = app.s.entityWord;
  return n === 1 ? `The whole ${w.one}` : `All ${n} ${w.many}`;
}

function short(name) {
  return name.length > 42 ? name.slice(0, 40) + '…' : name;
}

function caret() {
  return `<svg class="caret" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.6">
    <path d="M2 4l3 3 3-3"/></svg>`;
}

/* ------------------------------------------------------------------ menus */

/* What the viewer has marked done or snoozed on What needs you.

   Wrapped because a private window throws on localStorage rather than
   returning null, and a page that cannot read a convenience must still draw. */
const TASK_KEY = 'hub.tasks.v1';
/* several builds share one host, so the key carries this build's own store name */
const taskKey = () => `${TASK_KEY}.${app.s ? app.s.key : ''}`;
function taskState() {
  if (app.tasks) return app.tasks;
  try { app.tasks = JSON.parse(localStorage.getItem(taskKey()) || '{}') || {}; }
  catch { app.tasks = {}; }
  return app.tasks;
}

/* Un-stretch a panel that cannot honestly fill its row.

   `.grid` stretches its children so a row's cards share one bottom edge, which
   is what removes the gap Matt kept seeing. But a card stretched far past its
   own content is a worse defect than the gap: it is the 830px hole the Core BI
   audit found, and this build has rows 1,792px apart.

   ⛔ MEASURE FROM THE LEAVES, NEVER FROM A CONTAINER. The panel's body is
   stretched too, so asking it how tall its content is returns the stretched
   height and the check can never fire. The lowest bottom edge of any element
   that actually draws something is the only honest answer.

   The threshold is a screenful: a card with more than 320px of nothing under
   its content reads as broken, and below that reads as a card. */
function balanceRows() {
  const host = document.getElementById('page');
  if (!host) return;
  const panels = [...host.querySelectorAll('.grid > .panel')];
  for (const panel of panels) panel.classList.remove('unstretch', 'roomy', 'go-wide');

  /* ⛔ A PANEL FAR TALLER THAN ITS NEIGHBOUR TAKES THE WHOLE ROW.

     Margin & drivers was fixed by a rule in the page: past eighteen rows, the
     list and the chart stop sharing a row. The publishing session measured the
     next page over and found the same defect wearing a different shape:
     logistics' ops-grid pairs a 2,284px small-multiples GRID with a 591px
     table, and "past eighteen rows" never fires on it because it is not a row
     list at all.

     A rule written in terms of what a panel CONTAINS only ever covers the
     shapes someone thought of. This one is written in terms of what a panel
     MEASURES, so it covers the next shape too: if a row's tallest panel is
     more than twice its shortest and over 900px, it takes the full width and
     the others fall below it. Nothing is stretched to fill, because that is
     the dishonest fill the un-stretch guard exists to refuse. */
  const byTop = new Map();
  for (const panel of panels) {
    const top = Math.round(panel.getBoundingClientRect().top);
    let key = [...byTop.keys()].find(k => Math.abs(k - top) < 8);
    if (key === undefined) { key = top; byTop.set(key, []); }
    byTop.get(key).push(panel);
  }

  /* ⛔ MEASURE NATURAL HEIGHTS, NOT STRETCHED ONES.

     `.grid` stretches its children, so every panel in a row already reports
     the row's height and a comparison between them can never find a mismatch.
     The first cut of this rule looked correct, ran on every page, and fired
     exactly zero times: logistics' ops-grid reported 2,284 against 2,284 for a
     pair that is really 2,284 against 591. Un-stretch everything first, read
     the heights the content actually wants, then put the stretch back. */
  for (const panel of panels) panel.classList.add('unstretch');
  void host.offsetHeight;
  const natural = new Map(panels.map(p => [p, p.getBoundingClientRect().height]));
  for (const panel of panels) panel.classList.remove('unstretch');

  let widened = false;
  for (const row of byTop.values()) {
    if (row.length < 2) continue;
    const hs = row.map(p => natural.get(p) || 0);
    const tall = Math.max(...hs), short = Math.min(...hs);
    /* ⛔ The trigger is a PROPORTION AND A GAP, not a shape and not a size.

       It began as "taller than 900px and more than twice the shortest", which
       caught the one catastrophic row and left six ordinary ones: a 1,110px
       grid beside a 591px table at 1.88x, a 632px list beside a 241px scatter
       that is nowhere near 900px. Every one of the six is the same thing, a
       list whose length follows the unit count sitting beside a chart whose
       height is fixed, and a per-unit list can never match a fixed chart.

       ⚠️ The first version of this comment claimed the two numbers separate "a
       row with some room in it" from "a row with a hole in it". That reading
       was wrong, and the publishing session was right to attack it: the gaps
       in the build stop at 233px against a 250px floor, which is the shape of
       a constant fitted to its own data. What the measurement actually shows
       is that the HOLE is closed somewhere else entirely, by the centre-or-end
       rule below, at every size and regardless of this bound. Of 43 ragged
       rows, 34 are centred and 9 end at their content, none leaving more than
       134px of white.

       So this rule is not the dead-space rule and must not be justified as
       one. It answers a narrower question: a list whose length follows the
       unit count makes a fixed-height chart beside it look like a footnote,
       whatever the white space does. Measured against three candidates derived
       from the viewport instead of the data, this bound selects five rows and
       all five are that shape (1.88x to 3.86x, 550px to 2,284px); the derived
       bounds select one or two and leave the 2.3x cases paired. A bound that
       picks the right set is worth keeping even when its origin was a fitted
       number, as long as the comment says which it is. Lowering it further is
       now a question of taste, not a defect, because nothing depends on it to
       close a hole. */
    if (tall - short < 250 || tall < short * 1.6) continue;
    row[hs.indexOf(tall)].classList.add('go-wide');
    widened = true;
  }
  /* The widened panel reflows everything under it, so the stretch decisions
     below are made against the layout the reader will actually see. */
  if (widened) void host.offsetHeight;
  for (const panel of panels) {
    /* ⛔ Measure the BODY against its own content, not the panel against its
       lowest child.

       The panel's foot is pinned to the bottom edge by `margin-top: auto`, so
       the lowest drawing child of a stretched panel IS its bottom edge and the
       slack reads zero however empty the card is. I wrote the warning about
       measuring from leaves and then walked into it anyway: the first cut of
       this guard never fired once, and left 1,810px of empty body on
       logistics' Margin & drivers while every measurement said the page was
       clean. The body is the part that is actually asked to stretch, so the
       body is the part to measure. */
    const body = panel.querySelector('.panel-body');
    if (!body) continue;
    const box = body.getBoundingClientRect();
    if (box.height < 40) continue;
    let low = box.top;
    for (const kid of body.querySelectorAll('*')) {
      const k = kid.getBoundingClientRect();
      if (!k.height && !k.width) continue;
      if (k.bottom > low) low = k.bottom;
    }
    /* Three states, because two were not enough. A card stretched a long way
       past its content should shrink; a card stretched a little is fine; and
       in between, the content should sit in the MIDDLE of the room it was
       given rather than clinging to the top with all the empty space pooled
       underneath. A bar chart with 280px of white below it is what Matt keeps
       pointing at, and it reads as a hole. The same 280px split above and
       below the chart reads as a card with room in it.

       ⛔ BUT NOT EVERY BODY CAN BE CENTRED, AND THE ONES THAT CANNOT HAVE NO
          THIRD OPTION, SO THEY GET THE SECOND ONE EARLY.

       A table or a row list has to start at the top: a table floating in the
       middle of its card reads as a mistake, which is why the stylesheet
       refuses to centre one. The refusal was silent, so those cards took the
       `roomy` class, ignored it, and kept the whole gap pooled underneath.
       Measured across the 120 combinations: of 43 ragged rows, 34 were
       centred and absorbed (worst residue 134px) and the nine the stylesheet
       excluded held 152px to 251px of pooled white, which is the hole Matt
       raised three times. The 250px widen bound never came into it.

       So the question is not how big the gap is but whether the room can be
       SHARED. Where it can, share it. Where it cannot, end the card where its
       content ends and let the row sit honestly ragged. The stylesheet stays
       the only list of what cannot be centred, and this reads the answer back
       off the computed style rather than keeping a copy of the list, because
       two mechanisms deciding one question is how they drift apart. */
    const gap = box.bottom - low;
    if (gap <= 70) continue;
    if (gap > 320) { panel.classList.add('unstretch'); continue; }
    panel.classList.add('roomy');
    const cs = getComputedStyle(body);
    if (cs.display !== 'flex' || cs.justifyContent !== 'center') {
      panel.classList.remove('roomy');
      panel.classList.add('unstretch');
    }
  }
}

/* Put a menu where it fits.

   The first cut set `top` to the anchor's bottom, clamped so the menu's whole
   height stayed on screen. With thirty months in a list that is 570px tall,
   the clamp dragged the menu UP until it covered the control that opened it
   and most of the page behind it, which is what made these read as unfinished.

   A menu belongs under its control. If there is not enough room under it, it
   goes above it; if neither side has room, it takes the larger side and
   SCROLLS inside itself rather than growing. So the height is set from the
   space actually available, never from the number of rows. */
function place(el, anchor) {
  /* A menu hangs off the body, outside the scaled shell, so on a wide window it is
     drawn at the Hub's own scale (hub.css, fit) or it would open smaller than the
     control it belongs to. `scale` leaves top and left in window pixels, which is what
     the anchor's box is measured in; only the menu's own size is multiplied. */
  const z = parseFloat(getComputedStyle(document.body).getPropertyValue('--fit')) || 1;
  el.style.transformOrigin = 'left top';
  el.style.scale = z === 1 ? '' : String(z);
  const box = anchor.getBoundingClientRect();
  const gap = 6, edge = 10;
  const below = window.innerHeight - box.bottom - gap - edge;
  const above = box.top - gap - edge;
  const down = below >= Math.min(el.scrollHeight, 260) * z || below >= above;
  const room = Math.max(140, Math.floor(down ? below : above));
  el.style.maxHeight = `${Math.min(room / z, 440)}px`;
  el.style.top = down ? `${Math.round(box.bottom + gap)}px`
    : `${Math.round(box.top - gap - Math.min(el.offsetHeight * z, room))}px`;
  el.style.left = `${Math.round(Math.max(edge,
    Math.min(box.left, window.innerWidth - el.offsetWidth * z - edge)))}px`;
}

function openMenu(kind, anchor) {
  closeMenu();
  app.menu = kind;
  const el = document.createElement('div');
  el.className = 'menu';
  el.id = 'menu';
  el.innerHTML = menuBody(kind);
  document.body.appendChild(el);
  place(el, anchor);
  const first = el.querySelector('.menu-item');
  if (first) first.focus();
  document.getElementById('bar').innerHTML = bar();
}

/* The five ids the strip carries. A client's choice wins, the industry's own
   list is the default, and an id the current industry cannot resolve is
   dropped rather than rendered as a dash: switching industries leaves stale
   ids behind, and a strip of dashes reads as a broken build. */
/* Put a metric in a slot. ⛔ If it already sits in another slot the two SWAP
   rather than the metric appearing twice: a strip showing the same figure in
   two places is a worse strip than the one the client started with, and
   nothing about "pick what goes here" implies "and lose what you had". Both
   routes into this choice, the strip's own picker and the settings console,
   go through here so they cannot behave differently. */
function placeKpi(slot, id) {
  const next = stripIds();
  const already = next.indexOf(id);
  if (already > -1 && already !== slot) next[already] = next[slot];
  next[slot] = id;
  app.s.data.kpiStrip = next;
  app.s.save();
}

/* Put a person at a level. Shared by the Add button and the Enter key, so the
   two cannot behave differently. */
function keepTab() { try { sessionStorage.setItem('hub.subtab', app.subtab); } catch (err) { /* blocked store */ } }

/* A client's Hub served behind the portal can connect its own software. The portal says what is
   really connected (names and dates, never a key), and that answer, once it arrives, is what the
   Integrations page shows for the software the portal can connect. */
function connectRoutes() {
  const c = (app.s && app.s.tenant && app.s.tenant.connect) || {};
  const ok = v => typeof v === 'string' && /^\/[a-z0-9/_-]+$/.test(v);
  const pick = o => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => ok(v)));
  return { status: ok(c.status) ? c.status : '', flows: pick(c.flows), off: pick(c.off) };
}
/* Matt, 2026-12-07: "there is no personal greeting or anything saying i am who i say i am". A
   Hub served behind the portal asks the portal who signed in, greets them by name and shows the
   address they signed in with beside Sign out. The portal's answer is the only source: nothing
   typed in Settings can make the Hub call you someone else. */
/* the signed-in person's own card, sent by the portal for that person alone */
function myCard() {
  const at = app.s && app.s.tenant && app.s.tenant.mycard;
  if (typeof at !== 'string' || !/^\/[a-z0-9/_-]+$/.test(at)) return;
  fetch(at, { cache: 'no-store', credentials: 'same-origin' })
    .then(x => (x.ok ? x.json() : { none: true, why: 'Your card could not be read just now.' }))
    .then(d => { app.mine = d && typeof d === 'object' ? d : { none: true }; if (app.page === 'fin-mycard') render(); })
    .catch(() => { app.mine = { none: true, why: 'Your card could not be read just now.' }; if (app.page === 'fin-mycard') render(); });
}

/* The bookkeeping desk (pages/books.js): what the bookkeeper asked and what the client has sent, read
   from the host. Read again after every answer and upload, so the page shows what the host holds. */
function booksDesk() {
  const r = booksRoutes(app.s);
  if (!r) return;
  if (r.sample) { app.books = app.books || JSON.parse(JSON.stringify(r.sample)); if (app.page === 'books-home') render(); return; }
  /* this host has no desk (Matt, 2026-12-15: the desk belongs to the bookkeeping site, this portal is the setup
     stop before it): the page leaves the menu, and is remembered so the next load never draws it */
  const noDesk = () => { try { localStorage.setItem('hub-no-desk', '1'); } catch (e) { /* private window */ }
    if (app.s.tenant) app.s.tenant.books = null; app.books = null;
    if (app.page === 'books-home') go('home'); else render(); };
  try { if (localStorage.getItem('hub-no-desk') === '1') { if (app.s.tenant) app.s.tenant.books = null; } } catch (e) { /* none */ }
  if (!booksRoutes(app.s)) { if (app.page === 'books-home') go('home'); return; }
  fetch(r.inbox, { cache: 'no-store', credentials: 'same-origin' })
    /* a host with no desk answers the route with its sign-in page or a 404: that is "not set up", not a failure
       (Momo, 2026-12-15: a client read "could not be read just now" on a desk that was never switched on) */
    .then(x => (x.ok && /json/.test(x.headers.get('content-type') || '') ? x.json() : (x.ok || x.status === 404 ? { off: true } : { none: true })))
    .then(d => { if (d && d.off) return noDesk(); try { localStorage.removeItem('hub-no-desk'); } catch (e) { /* none */ } app.books = d && typeof d === 'object' ? d : { none: true }; })
    .catch(() => { app.books = { none: true }; })
    /* drawn apart from the read: an answer that lands before the first draw used to throw inside the read's own
       chain and be recorded as "the desk could not be read" (seen on a phone, one load in two, 2026-12-10) */
    .then(() => { if (app.s && app.q && (app.page === 'books-home' || app.page === 'home')) render(); })
    .catch(err => console.error(err));
}

function booksAnswer(id, btn) {
  const r = booksRoutes(app.s), row = btn.closest('[data-q]');
  if (!r || !row) return;
  const cat = row.querySelector('[data-bk="cat"]').value, note = row.querySelector('[data-bk="note"]').value.trim();
  if (!cat || (cat === '__other' && !note)) { row.classList.add('bad'); row.querySelector(cat ? '[data-bk="note"]' : '[data-bk="cat"]').focus(); return; }
  if (r.sample) {
    const x = app.books.questions.find(y => y.id === id);
    if (x) x.answer = { category: cat === '__other' ? '' : cat, note, by: 'you' };
    render(); return;
  }
  btn.disabled = true; btn.textContent = 'Saving';
  fetch(r.answer, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, category: cat === '__other' ? '' : cat, note }) })
    .then(x => { if (!x.ok) throw new Error(); booksDesk(); })
    .catch(() => { btn.disabled = false; btn.textContent = 'Try again'; });
}

async function booksUpload(btn) {
  const r = booksRoutes(app.s), box = document.getElementById('bk-file'), say = document.getElementById('bk-status');
  if (!r || !box) return;
  const files = [...box.files];
  if (!files.length) { say.textContent = 'Choose a file first.'; box.focus(); return; }
  const big = files.find(f => f.size > 20 * 1024 * 1024);
  if (big) { say.textContent = `${big.name} is over 20 MB. Send it in parts, or email it.`; return; }
  if (r.sample) {
    const kind = document.getElementById('bk-kind').value, period = document.getElementById('bk-period').value;
    app.books.files = files.map(f => ({ name: f.name, kind, period, at: new Date().toISOString(), size: f.size })).concat(app.books.files || []);
    app.booksSent = `${files.length === 1 ? files[0].name : `${files.length} files`} would go to your bookkeeper. This is a demo, so nothing left your computer.`;
    render(); return;
  }
  btn.disabled = true;
  const meta = { kind: document.getElementById('bk-kind').value, period: document.getElementById('bk-period').value, note: document.getElementById('bk-note').value.trim() };
  let sent = 0;
  for (const f of files) {
    say.textContent = `Sending ${f.name} (${sent + 1} of ${files.length})`;
    const q = new URLSearchParams({ name: f.name, ...meta });
    const x = await fetch(`${r.upload}?${q}`, { method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': f.type || 'application/octet-stream' }, body: f }).catch(() => null);
    if (!x || !x.ok) { say.textContent = `${f.name} did not send. ${sent ? `${sent} went through. ` : ''}Try again.`; btn.disabled = false; return; }
    sent++;
  }
  app.booksSent = `${sent === 1 ? files[0].name : `${sent} files`} sent to your bookkeeper.`;
  booksDesk();
}

function whoAmI() {
  const me = app.s && app.s.tenant && app.s.tenant.me;
  if (typeof me !== 'string' || !/^\/[a-z0-9/_-]+$/.test(me)) return;
  fetch(me, { cache: 'no-store', credentials: 'same-origin' })
    .then(x => (x.ok ? x.json() : null))
    .then(d => {
      if (!d || !d.email) return;
      app.s.data.session = { kind: 'person', name: d.name || d.email, email: d.email,
        /* their own job title where the portal has one ("make his title correct and not just say owner/board") */
        title: d.title || app.s.role.name, titled: !!d.title, named: !!d.name, admin: d.admin === true };
      render();
    })
    .catch(() => { /* the Hub still opens, unnamed */ });
}

function liveConnections() {
  const r = connectRoutes();
  const q = new URLSearchParams(location.search);
  let justMade = '';
  if (q.has('connect')) {
    const v = q.get('connect');
    if (/^[a-z-]+$/.test(v) && !['cancelled', 'failed'].includes(v)) justMade = v.replace(/-install$/, '');
    app.s.flash = v === 'cancelled' ? 'The connection was cancelled. Nothing changed.'
      : v === 'failed' ? `That did not connect. Try again, and if it fails twice tell ${F.host.name}.`
      /* Procore lets a person sign in before their company has installed the app; reads wait on that one step */
      : v === 'procore-install' ? 'Procore is connected, and your Procore admin needs to add Elevate Hub to your company once before figures can be read. In Procore: Company Admin, App Management, Install App, Install Custom App, and paste the key Elevate sends you. Use Request on Procore below and Elevate will walk them through it.'
      /* a company that has not approved Elevate Hub: only its Microsoft admin can, once, for everyone */
      : v === 'microsoft-admin' ? 'Your Microsoft 365 needs its admin to approve Elevate Hub once before anyone can connect. Ask your Microsoft admin to click Connect on Microsoft 365 here and approve it for your organization, or use Request and Elevate will walk them through it.' : '';
    if (v === 'microsoft-admin') justMade = '';
    app.subtab = 'conns'; keepTab();
    app.s.connView = v === 'cancelled' || v === 'failed' ? 'add' : 'mine';
    history.replaceState(null, '', location.pathname + location.hash);
  }
  if (!r.status) return;
  loadAi();
  fetch(r.status, { cache: 'no-store', credentials: 'same-origin' })
    .then(x => (x.ok ? x.json() : null))
    /* every page that shows a connection redraws when the answer lands: the sidebar and Start here
       too, and a page drawn before it arrived once kept Connect on software just connected (2026-12-08) */
    /* a connection made a moment ago counts at once: the store can take a minute to show it everywhere */
    .then(d => { if (d && d.connected) { if (justMade && !d.connected[justMade]) d.connected[justMade] = { company: '', at: new Date().toISOString() };
      /* one Microsoft connection serves SharePoint and Outlook, which the catalog lists apart */
      if (d.connected.microsoft) { d.connected.sharepoint ||= d.connected.microsoft; d.connected.outlook ||= d.connected.microsoft; d.connected['ms-teams'] ||= d.connected.microsoft; d.connected['ms-planner'] ||= d.connected.microsoft; }
      /* software the portal can connect by itself (connect/status `ready`) gets its Connect button with no
         per-client setting: the address is the same for every vendor */
      const cn = app.s.tenant.connect;
      (Array.isArray(d.ready) ? d.ready : []).filter(id => /^[a-z0-9-]{1,40}$/.test(id)).forEach(id => {
        cn.flows = cn.flows || {}; cn.off = cn.off || {};
        const v = d.via && /^[a-z0-9-]{1,40}$/.test(d.via[id] || '') ? d.via[id] : id;
        /* software reached through Zapier connects by a key the Hub makes here, not a sign-in elsewhere */
        const keyed = (app.s.connector(id) || {}).key === true;
        cn.flows[id] = cn.flows[id] || `/connect/${v}/${keyed ? 'key' : 'start'}`; cn.off[id] = cn.off[id] || `/connect/${v}/disconnect`; });
      /* turned on by Elevate and not connected yet: it waits under My connections, ready for the client's own sign-in */
      const add = (Array.isArray(d.added) ? d.added : []).filter(id => /^[a-z0-9-]{1,40}$/.test(id));
      app.s.added = new Set(add); app.s.canTurnOn = new Set(d.admin === true && Array.isArray(d.canTurnOn) ? d.canTurnOn : []); app.s.staff = d.admin === true; app.s.via = d.via || {};
      if (add.length) app.s.tenant.waiting = [...new Set([...(app.s.tenant.waiting || []), ...add])];
      app.s.live = d.connected; if (app.page) render(); } })
    .catch(() => { /* the page keeps what the build says */ });
}

function addPerson(roleId) {
  const box = document.querySelector(`[data-person="${roleId}"]`);
  const mailBox = document.querySelector(`[data-person-email="${roleId}"]`);
  const name = (box?.value || '').trim();
  const mail = (mailBox?.value || '').trim().toLowerCase();
  if (!name) { box?.focus(); return; }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) { mailBox?.focus(); mailBox?.classList.add('bad'); return; }
  const who = `${name} <${mail}>`;
  const r = app.s.data.roles.find(x => x.id === roleId);
  if (!r) return;
  r.people = [...(r.people || []), who];
  app.s.save(); render();
}

function stripIds() {
  const q = app.q, ok = new Set(q.kpiIds());
  const want = (app.s.data.kpiStrip || []).filter(id => ok.has(id));
  /* in the order kpiIds() gives, which already stands net income where a gross margin would say nothing */
  const fill = [...ok].filter(id => !want.includes(id) && ((app.q.ind.kpis || []).includes(id) || id === 'netIncome'));
  return [...want, ...fill].slice(0, 5);
}

/* Why the period buttons are off on this page. A greyed button with only a hover title
   told a phone nothing (Claire, walk 12), so the off group is one button that opens this. */
function basisWhy() {
  return String(app.page).startsWith('stay-')
    ? 'Rentals pages read the booking system day by day, so Month, YTD, TTM and FY apply to the Finance pages.'
    : 'This page shows where things stand as of the month picked, so a period would not change a figure on it.';
}

function menuBody(kind) {
  const s = app.s, q = app.q;
  if (kind === 'basis-why') {
    return `<div class="menu-head">Periods</div><div class="menu-who">${esc(basisWhy())}</div>` +
      (String(app.page).startsWith('stay-') ? `<div class="menu-sep"></div>
      <button class="menu-item" data-act="go" data-arg="fin-dash"><span>Open Finance<small>Where the periods apply</small></span></button>` : '');
  }
  if (kind && kind.startsWith('kpi:')) {
    /* Which figure sits in this slot. A client swaps any of the five for any
       metric their industry resolves, and the choice exports with the rest of
       the configuration, so the next deployment opens on their figures and not
       on ours. */
    const slot = Number(kind.slice(4));
    const chosen = stripIds();
    return `<div class="menu-head">Show in this slot</div>` + q.kpiIds().map(id => {
      const k = q.kpi(id);
      const elsewhere = chosen.indexOf(id);
      return `<button class="menu-item" data-act="pick-kpi" data-arg="${slot}:${esc(id)}"
        aria-selected="${chosen[slot] === id}">
        <span>${esc(k.label)}<small>${esc(U.display(k))}${
        elsewhere > -1 && elsewhere !== slot ? ` · swaps with slot ${elsewhere + 1}` : ''}</small></span>
      </button>`;
    }).join('');
  }
  if (kind === 'entity') {
    const rows = [{ id: '*', name: allLabel(q), kind: 'Consolidated' }, ...q.entities];
    const allowed = s.role.scope === 'all';
    return `<div class="menu-head">${esc(s.entityWord.One)}</div>` + rows.map(e => {
      const dead = !allowed && e.id === '*';
      return `<button class="menu-item" data-act="pick-entity" data-arg="${esc(e.id)}"
        aria-selected="${(s.data.entity || '*') === e.id}" ${dead ? 'disabled' : ''}>
        <span class="pill-mark">${s.data.brand.logo ? `<img src="${esc(s.data.brand.logo)}" alt="">` : brandMark(s.data.brand, 18)}</span>
        <span>${esc(e.name)}<small>${esc(dead ? 'Not at this view level' : (e.kind || ''))}</small></span>
      </button>`;
    }).join('');
  }
  if (kind === 'month') {
    /* Thirty months as thirty identical two-line rows is a wall, not a list:
       nothing tells you where you are in it, and the sign-off state repeated
       thirty times is noise on every row but the few that differ. Grouped by
       year with a heading that sticks while you scroll, one line per month,
       and the state as a short tag on the right. */
    const months = q.months.slice().reverse();
    let out = `<div class="menu-head">As of</div>`;
    let year = null;
    for (const m of months) {
      const y = m.slice(0, 4);
      if (y !== year) { year = y; out += `<div class="menu-year">${esc(y)}</div>`; }
      const open = m > q.closed;
      out += `<button class="menu-item tight" data-act="pick-month" data-arg="${m}"
        aria-selected="${s.data.month === m}">
        <span class="mi-n">${esc(F.monthName(m, true).replace(` ${y}`, ''))}</span>
        <span class="mi-tag${open ? ' warn' : ''}">${open ? q.openWord(m) : q.reconClose ? 'reconciled' : q.calendarClose ? '' : 'signed off'}</span>
      </button>`;
    }
    return out;
  }
  if (kind === 'role' && s.data.session && s.data.session.kind === 'person') {
    /* A signed-in person is their level. Seeing another means signing in as
       someone else, the way it would in a deployment. */
    const who = s.data.session;
    return `<div class="menu-head">Signed in</div>
      <div class="menu-who"><b>${esc(who.name)}</b><small>${esc(who.title)}</small>
        <small>${esc(s.role.name)} · ${esc(Gate.scopeWord(s.role, s.entityWord))} · ${esc(Gate.moneyWord(s.role))}</small></div>
      <div class="menu-sep"></div>
      <button class="menu-item" data-act="sign-out"><span>Sign out<small>Back to the sign-in, to pick someone else</small></span></button>`;
  }
  if (kind === 'role') {
    return `<div class="menu-head">View level</div>` + s.data.roles.map(r =>
      `<button class="menu-item" data-act="pick-role" data-arg="${esc(r.id)}"
        aria-selected="${s.data.role === r.id}">
        <span>${esc(r.name)}<small>${esc((r.titles || []).slice(0, 3).join(', '))}</small></span>
      </button>`).join('') +
      `<div class="menu-sep"></div>
       <button class="menu-item" data-act="go" data-arg="settings"><span>Edit the levels…</span></button>`;
  }
  return '';
}

function closeMenu() {
  const el = document.getElementById('menu');
  if (el) el.remove();
  app.menu = null;
}

function openSheet(html) {
  let wrap = document.getElementById('sheet-wrap');
  if (!wrap) {
    wrap = document.createElement('div');
    wrap.id = 'sheet-wrap';
    document.body.appendChild(wrap);
  }
  wrap.hidden = false;
  wrap.innerHTML = html;
}

function closeSheet() {
  const wrap = document.getElementById('sheet-wrap');
  if (wrap) { wrap.hidden = true; wrap.innerHTML = ''; }
}

/* ----------------------------------------------------------------- events */

async function onClick(ev) {
  const row = ev.target.closest('[data-click]');
  const el = ev.target.closest('[data-act]');

  if (!ev.target.closest('#rail') && !ev.target.closest('.menu-toggle')) closeRail();
  if (!el && !row) {
    if (app.menu && !ev.target.closest('#menu')) closeMenu();
    if (ev.target.id === 'sheet-wrap') closeSheet();
    return;
  }

  if (row && !el) {
    const [kind, arg] = row.dataset.click.split(':');
    if (kind === 'unit') { app.detailFrom = app.page; go('ops-detail', arg); }
    if (kind === 'ag-client') { app.agency = { ...(app.agency || {}), at: arg }; go('ag-retainers'); }
    if (kind === 'person') { if (app.page !== 'hr-person') app.detailFrom = app.page; go('hr-person', arg); }
    return;
  }

  const act = el.dataset.act, arg = el.dataset.arg;
  switch (act) {
    case 'go': closeMenu(); closeSheet(); go(arg); break;
    /* straight to Settings, Integrations */
    case 'conns': closeMenu(); closeSheet(); app.subtab = 'conns'; keepTab(); go('settings'); scrollTo(0, 0); break;
    case 'chooser':
      closeMenu(); closeSheet();
      /* from the console, the front door replaces it rather than sitting on it */
      if (Gate.open()) { closeGate(); history.replaceState(null, '', `#/${app.page}`); render(); }
      openChooser(); break;
    case 'ec-ind': Gate.only(arg); break;
    case 'ec-sort': Gate.sort(arg); break;
    case 'console': closeMenu(); closeSheet(); if (Site.PUBLIC) { Gate.hide(); openChooser(); } else toGate('console'); break;
    case 'signin': closeMenu(); closeSheet(); toGate('signin', arg || app.s.data.industry); break;
    case 'ms-signin': openGate('signin', app.s.data.industry, true); break;
    case 'signin-as': {
      const p = Gate.people(app.cfg, app.s.data.roles, app.s.industry)[Number(arg)];
      if (p) await enterAs(null, p.role, { kind: 'person', name: p.name, title: p.title, named: p.named }, p.lands);
      break;
    }
    case 'staff-enter': {
      Gate.remember(arg);
      const top = Gate.topRole(app.s.data.roles);
      await enterAs(arg, top.id, { kind: 'staff' }, 'fin-dash');
      break;
    }
    case 'sign-out':
      delete app.s.data.session; app.s.save(); closeMenu(); Phone.off();
      toGate('signin', app.s.data.industry); break;
    /* Clicking the control that opened a menu CLOSES it. Matt: *"when i click
       this dropdown, reclicking the line doesnt collapse it....and it should"*.
       It never could: this called openMenu, which closes and immediately
       reopens, so the menu blinked and stayed. (Measured in the harness as a
       click that never lands at all, because the open menu covers its own
       trigger and swallows the pointer.) */
    case 'menu':
      if (app.menu === arg) { closeMenu(); document.getElementById('bar').innerHTML = bar(); break; }
      openMenu(arg, el); break;
    case 'ptab': case 'pag': case 'psheet': case 'psheet-close': if (Phone.act(act, arg)) render(); break;
    case 'rail-toggle': document.getElementById('rail').classList.toggle('open'); break;
    case 'pick-entity': app.s.data.entity = arg; app.s.save(); closeMenu(); render(); break;
    case 'pick-month': app.s.data.month = arg; app.s.save(); closeMenu(); render(); break;
    case 'pick-role': app.s.data.role = arg; app.s.save(); closeMenu(); render(); break;
    case 'pick-kpi': {
      const [slot, id] = arg.split(':');
      placeKpi(Number(slot), id);
      closeMenu(); render(); break;
    }
    case 'try-role': app.s.data.role = arg; app.s.save(); go('fin-dash'); break;
    case 'basis': app.s.data.basis = arg; app.s.save(); render(); break;
    /* Where the Documents browser is standing. It is view state, not a setting,
       so it lives on the app rather than in the saved deployment: a client's
       config file should not remember which folder somebody had open. */
    case 'docs-open': app.docsAt = arg || ''; render(); break;
    case 'stays-pick': app.staysAt = arg || ''; render(); break;
    /* An agency's view state: the media page cut to what needs a person, the proposals switched on in the
       capacity what-if, the client opened from the pulse. Not saved: it is where somebody is looking. */
    case 'ag-only': app.agency = { ...(app.agency || {}), only: !!arg }; render(); break;
    case 'ag-sim': { const sim = { ...((app.agency || {}).sim || {}) }; if (sim[arg]) delete sim[arg]; else sim[arg] = true;
      app.agency = { ...(app.agency || {}), sim }; render(); break; }
    case 'stays-open': app.staysAt = arg || ''; go('stay-home'); break;
    /* Which level is the root of the browser. View state, like docsAt: a
       client's saved configuration should not remember how somebody last
       sorted their folders. Changing the order returns to the root, because a
       path in one order means nothing in the other. */
    case 'docs-by': app.docsBy = arg; app.docsAt = ''; render(); break;
    /* Done and Snooze on What needs you.

       ⛔ This is the ONE place in the build that keeps state the data does not
       produce, and it keeps it in the viewer's own browser because a static
       page has nowhere else. The page says so in as many words. It is NOT in
       the saved deployment: a client's configuration file must not carry one
       person's half-worked task list, and a second viewer must not inherit it.
       A real deployment writes this where every viewer reads the same list. */
    case 'task': {
      const [what, id, tag] = arg.split(':');
      const key = `${id}:${tag}`;
      const next = { ...taskState() };
      if (next[key] === what) delete next[key]; else next[key] = what;
      try { localStorage.setItem(taskKey(), JSON.stringify(next)); } catch { /* private window */ }
      app.tasks = next;
      render();
      break;
    }
    case 'theme': app.s.data.theme = arg; app.s.save().apply(); render(); break;
    case 'theme-toggle':
      app.s.data.theme = app.s.data.theme === 'dark' ? 'light' : 'dark';
      app.s.save().apply(); render(); break;
    case 'print': window.print(); break;
    case 'ask': Ask.open(); break;
    case 'level-add': {
      /* A new level starts between the two least senior, because a level
         someone adds is nearly always a narrower one, and it must not land
         above the owner by accident. */
      const rs = app.s.data.roles.slice().sort((a, b) => b.rank - a.rank);
      const low = rs[rs.length - 1], above = rs[rs.length - 2] || low;
      app.s.data.roles.push({
        id: `level-${Date.now().toString(36)}`,
        name: 'New level', titles: [],
        rank: Math.max(1, Math.round((low.rank + above.rank) / 2)),
        scope: low.scope, money: low.money, people: [],
      });
      app.s.save(); render(); break;
    }
    case 'level-del': {
      app.s.data.roles = app.s.data.roles.filter(r => r.id !== arg);
      if (app.s.data.role === arg) app.s.data.role = app.s.data.roles[0].id;
      app.s.save(); render(); break;
    }
    case 'level-up':
    case 'level-down': {
      /* Seniority is the ORDER, so moving a level swaps its rank with its
         neighbour's. The number exists for the engine and is never shown. */
      const rs = app.s.data.roles.slice().sort((a, b) => b.rank - a.rank);
      const at = rs.findIndex(r => r.id === arg);
      const to = at + (act === 'level-up' ? -1 : 1);
      if (at < 0 || to < 0 || to >= rs.length) break;
      const a = rs[at], b = rs[to];
      const keep = a.rank; a.rank = b.rank; b.rank = keep;
      app.s.save(); render(); break;
    }
    case 'person-add': addPerson(arg); break;
    case 'person-del': {
      const [rid, idx] = arg.split(':');
      const r = app.s.data.roles.find(x => x.id === rid);
      if (r && r.people) { r.people.splice(Number(idx), 1); app.s.save(); render(); }
      break;
    }
    case 'print-pack': Packs.print(app.q, app.s, arg); break;
    case 'open-pack': Packs.open(app.q, app.s, arg); break;
    case 'close-pack': Packs.close(); break;
    case 'pack-to': Packs.to(arg); break;
    case 'hide-note': app.s.data.showDemoNote = false; app.s.save(); render(); break;
    case 'industry':
      app.s.useIndustry(arg);
      await useIndustry(arg);
      go('fin-dash'); render(); break;
    case 'settab': app.subtab = arg; keepTab(); render(); break;
    case 'tour': Tour.start(tourHooks()); break;
    case 'books-answer': booksAnswer(arg, ev.target.closest('button')); break;
    case 'books-upload': booksUpload(ev.target.closest('button')); break;
    case 'conn-off': {
      const off = connectRoutes().off[arg], c = app.s.connector(arg);
      if (!off || !confirm(`Disconnect ${c ? c.name : 'this'}? The Hub keeps the figures it already has and stops reading new ones.`)) break;
      fetch(off, { method: 'POST', credentials: 'same-origin' }).then(async r => {
        if (r.ok) return liveConnections();
        const d = await r.json().catch(() => null);
        if (r.status === 403 && d && d.error === 'passkey_required') {
          if (confirm('For your security, add a passkey before connecting or disconnecting software. Add a passkey now?')) location.href = d.setup && /^\/[A-Za-z0-9/_-]*$/.test(d.setup) ? d.setup : '/auth/passkey';
        } else if (r.status === 403 && d && d.error === 'fresh_signin') {
          if (confirm('For your security, sign in again before changing a connection. Sign in again now?')) location.href = d.signout && /^\/[A-Za-z0-9/_-]*$/.test(d.signout) ? d.signout : '/auth/signout';
        } else alert('That did not disconnect. Please try again.');
      }).catch(() => { alert('That did not disconnect. Please try again.'); liveConnections(); });
      break;
    }
    /* an Elevate administrator, inside a client's Hub, turns software on for that client or takes it back (portal connect/allow) */
    case 'conn-allow': case 'conn-unallow': {
      const on = act === 'conn-allow', c = app.s.connector(arg);
      if (!c || !app.s.staff || !confirm(on ? `Turn on ${c.name} for ${app.s.data.company || 'this client'}? They will be able to connect it themselves. Agree the price first.` : `Take ${c.name} back? They will have to request it again.`)) break;
      fetch('/connect/allow', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: arg, on }) })
        .then(r => { if (!r.ok) throw 0;
          /* shown at once: the store can take a minute to read back what was just written. One sign-in's software moves together */
          const t = app.s.tenant, via = app.s.via || {}, v = via[arg] || arg, ids = [...(on ? app.s.canTurnOn : app.s.added)].filter(x => (via[x] || x) === v);
          for (const id of ids) {
            const [a, b] = on ? [app.s.added, app.s.canTurnOn] : [app.s.canTurnOn, app.s.added]; a.add(id); b.delete(id);
            t.connect.flows = t.connect.flows || {};
            if (on) t.connect.flows[id] = `/connect/${v}/${(app.s.connector(id) || {}).key === true ? 'key' : 'start'}`; else delete t.connect.flows[id];
            t.waiting = (t.waiting || []).filter(x => x !== id).concat(on ? id : []);
          }
          app.s.connView = on ? 'mine' : 'add'; render(); }).catch(() => alert('That did not save. Please try again.'));
      break;
    }
    /* a connection key (Zapier): made by the portal, shown once in a sheet, never kept by the Hub */
    case 'conn-key': {
      const to = connectRoutes().flows[arg], c = app.s.connector(arg);
      if (!c || !c.key || !/^\/connect\/[a-z0-9-]+\/key$/.test(to || '')) break;
      if (app.s.live && app.s.live[arg] && !confirm(`Make a new ${c.name} key? The one you have now stops working, so paste the new one into ${c.name} too.`)) break;
      fetch(to, { method: 'POST', credentials: 'same-origin', headers: { Accept: 'application/json' } }).then(async r => {
        const d = await r.json().catch(() => null);
        if (r.ok && d && typeof d.key === 'string') { openSheet(keySheet(c, d.key)); liveConnections(); return; }
        if (r.status === 403 && d && d.error === 'passkey_required') {
          if (confirm('For your security, add a passkey before connecting or disconnecting software. Add a passkey now?')) location.href = d.setup && /^\/[A-Za-z0-9/_-]*$/.test(d.setup) ? d.setup : '/auth/passkey';
        } else if (r.status === 403 && d && d.error === 'fresh_signin') {
          if (confirm('For your security, sign in again before changing a connection. Sign in again now?')) location.href = d.signout && /^\/[A-Za-z0-9/_-]*$/.test(d.signout) ? d.signout : '/auth/signout';
        } else alert('That did not make a key. Please try again.');
      }).catch(() => alert('That did not make a key. Please try again.'));
      break;
    }
    case 'key-copy': { const b = el, v = document.getElementById('conn-key-val'); if (v && navigator.clipboard) navigator.clipboard.writeText(v.textContent).then(() => { b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 1600); }).catch(() => {}); break; }
    case 'connect': if (Site.locked(app.s)) break; {
      const c = app.s.connector(arg);
      if (c) openSheet(connectSheet(c, app.s));
      break;
    }
    case 'connect-go': app.s.setConnector(arg, true); closeSheet(); render(); break;
    /* the owner's own assistant (tenant/portal/functions/_mcp.js): copy the address it is given, or end a connection */
    case 'ai-copy': { const b = el; if (app.s.ai && navigator.clipboard) navigator.clipboard.writeText(app.s.ai.address).then(() => { b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 1600); }).catch(() => {}); break; }
    case 'ai-end': {
      if (!/^[A-Za-z0-9_-]{8,40}$/.test(arg || '')) break;
      fetch('/me/ai', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ end: arg }) })
        .then(x => (x.ok ? x.json() : null)).then(d => { if (d && d.ok && app.s.ai) { app.s.ai.list = app.s.ai.list.filter(x => x.g !== arg); render(); } }).catch(() => {});
      break;
    }
    case 'connview': app.s.connView = arg === 'add' ? 'add' : 'mine'; render(); break;
    case 'conn-request': {
      const c = app.s.connector(arg), to = requestRoute(app.s);
      const btn = ev.target.closest('button'), err = document.getElementById('req-err');
      if (!c || !to || !btn || btn.disabled) break;
      const how = (document.querySelector('input[name="req-how"]:checked') || {}).value || 'email';
      btn.disabled = true; btn.textContent = 'Sending';
      fetch(to, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: c.id, name: c.name, how,
          phone: (document.getElementById('req-phone') || {}).value || '', note: (document.getElementById('req-note') || {}).value || '' }) })
        .then(r => r.json().catch(() => ({})).then(d => ({ ok: r.ok && d.ok, why: d.why })))
        .then(d => {
          if (!d.ok) throw new Error(d.why || `The request could not be sent. Email ${F.host.help} instead.`);
          document.getElementById('req-body').innerHTML = `<div class="req-done">${icon('check', 22)}<p><b>Request sent.</b><br>${esc(F.host.name)} will ${how === 'call' ? 'call you' : 'email you the steps'} to set up ${esc(c.name)}, usually within one business day.</p></div>`;
          document.getElementById('req-foot').innerHTML = U.btn('Done', { act: 'sheet-close', kind: 'primary' });
        })
        .catch(e => { if (err) { err.hidden = false; err.textContent = e.message; } btn.disabled = false; btn.textContent = 'Send request'; });
      break;
    }
    case 'disconnect': if (Site.locked(app.s)) break; app.s.setConnector(arg, false); render(); break;
    case 'sheet-close': closeSheet(); break;
    case 'module':
      app.s.data.modules[arg] = !app.s.data.modules[arg];
      app.s.save(); render(); break;
    case 'usebrand': {
      const b = app.cfg.brands.brands[arg];
      if (b) {
        app.s.data.brand = {
          ...app.s.data.brand, name: b.name, mono: b.mono, shape: b.shape,
          palette: { ...b.palette }, type: { ...b.type },
        };
        app.s.data.brandKey = arg;
        app.s.save().apply(); render();
      }
      break;
    }
    case 'reset-settings':
      app.s.reset(app.s.data.industry);
      await useIndustry(app.s.data.industry);
      render(); break;
    case 'export-config':
      download(`${F.slug(app.s.data.company)}-hub-config.json`, app.s.exportJSON(), 'application/json');
      break;
    case 'import-config': {
      const box = document.getElementById('import-json');
      try {
        app.s.importJSON(box.value);
        await useIndustry(app.s.data.industry);
        render();
      } catch (err) {
        box.value = `Could not read that: ${err.message}\n\n` + box.value;
      }
      break;
    }
    case 'export-units': exportUnits(); break;
    case 'export-quarters': exportQuarters(); break;
    case 'export-pack': exportPack(arg); break;
    case 'sign': {
      const name = (app.q.entities.find(e => e.id === arg) || {}).name || arg;
      openSheet(`<div class="sheet">
        <div class="sheet-head"><div style="flex:1"><h3 style="font-size:17px">Sign off ${esc(name)}</h3>
          <div class="muted small">${esc(F.monthName(app.s.data.month, true))}</div></div></div>
        <div class="sheet-body">
          <p style="margin-top:0">In a live deployment this records your name, your role and the
          time against this company and this month, and the month stops being tentative for
          everyone the moment it is in.</p>
          <p class="muted small">A signature is not a filter: a reopening in the ledger voids it,
          and the page says so rather than carrying on as though the month were closed.</p>
        </div>
        <div class="sheet-foot"><button class="btn ghost" data-act="sheet-close">Close</button>
        ${U.btn('Understood', { act: 'sheet-close', kind: 'primary' })}</div></div>`);
      break;
    }
    default: break;
  }
}

function onChange(ev) {
  const el = ev.target;
  const bind = el.dataset.bind;
  if (!bind) return;
  if (bind.startsWith('kpi.')) {
    /* A slot in the Start here strip, set from the settings console. The same
       store the strip's own picker writes, so the two cannot disagree. */
    placeKpi(Number(bind.split('.')[1]), el.value);
    render();
    return;
  }
  if (bind.startsWith('role.')) {
    const [, id, field] = bind.split('.');
    const role = app.s.roleById(id);
    if (role) {
      role[field] = field === 'rank' ? Number(el.value) : el.value;
      app.s.save(); render();
    }
    return;
  }
}

function onInput(ev) {
  const bind = ev.target.dataset.bind;
  if (!bind) return;
  if (bind === 'gate-search') { Gate.filter(ev.target.value); return; }
  if (bind === 'conn-search') {
    /* hide what does not match, in place: no re-render, so the caret stays where it is */
    const q = ev.target.value.trim().toLowerCase();
    let shown = 0;
    document.querySelectorAll('.conn-cats .cat').forEach(cat => {
      let n = 0;
      cat.querySelectorAll('.conn').forEach(c => {
        const hit = !q || (c.querySelector('.conn-name')?.textContent || '').toLowerCase().includes(q)
          || (c.querySelector('.conn-meta')?.textContent || '').toLowerCase().includes(q);
        c.hidden = !hit; if (hit) n++;
      });
      cat.hidden = !n; shown += n;
    });
    const count = document.querySelector('.conn-count'), none = document.querySelector('.conn-none');
    if (count) count.textContent = q ? `${shown} found` : '';
    if (none) {
      none.hidden = !(q && !shown);
      none.textContent = q && !shown ? `Nothing called "${ev.target.value.trim()}" is on the list yet. If you use it, tell us and we will look at adding it.` : '';
    }
    return;
  }
}

/* ---------------------------------------------------------------- exports */

function download(name, text, type = 'text/plain') {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csv(rows) {
  return rows.map(r => r.map(c => {
    let v = c === null || c === undefined ? '' : String(c);
    /* a name from a source system that begins like a formula is text, and is made to stay text */
    if (typeof c !== 'number' && /^[=+\-@\t\r]/.test(v) && !/^-?\d[\d,.]*%?$/.test(v)) v = "'" + v;
    return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  }).join(',')).join('\n');
}

function exportUnits() {
  const q = app.q, ind = app.s.industry;
  const keys = ind.measures.map(m => m.id);
  const head = [ind.unit.key, 'Name', 'Status', 'Owner', app.s.entityWord.One, ...ind.measures.map(m => m.name)];
  const rows = q.unitRows().map(r => [r.id, r.name, r.status, r.owner, r.entity,
    ...keys.map(k => r.f[k] ?? '')]);
  download(`${F.slug(app.s.data.company)}-${ind.unit.many}-${app.s.data.month}.csv`,
    csv([head, ...rows]), 'text/csv');
}

function exportQuarters() {
  const q = app.q;
  const months = q.months;
  const t = app.s.totals;
  const rows = [['Quarter', t.rev, t.gp, `${t.gm} %`, t.ebitda, t.ni]];
  for (let i = months.length - 1; i >= 2 && rows.length <= 8; i -= 3) {
    const win = months.slice(i - 2, i + 1);
    const rev = q.sum('rev', win), gp = q.sum('gp', win);
    rows.splice(1, 0, [`Q${Math.ceil(Number(win[2].slice(5)) / 3)} ${win[2].slice(0, 4)}`,
      rev, gp, rev ? (gp / rev * 100).toFixed(2) : '', q.sum('ebitda', win), q.sum('ni', win)]);
  }
  download(`${F.slug(app.s.data.company)}-quarters.csv`, csv(rows), 'text/csv');
}

/* A pack has two honest doors (Matt, 2026-11-02): "Print or save as PDF" is the document (packs.js), and "Figures as
   CSV" is the same pages for a reader who wants the numbers in a spreadsheet. */
function exportPack(id) {
  const x = Packs.rows(app.q, app.s, id);
  if (x) download(`${F.slug(app.s.data.company)}-${id}-pack-${x.month}.csv`, csv(x.rows), 'text/csv');
}

/* ------------------------------------------------------------------- probe */

/* A script route for a walk: a browser agent that cannot land a click can
   drive the page through these, and a test can assert on what they return. */
function api() {
  return {
    niceMax: C.niceMax,
    strip: () => stripIds(),
    go, render,
    page: () => app.page,
    pages: () => app.s.pages().map(p => p.id),
    industries: () => app.cfg.industries.industries.map(i => i.id),
    cards: () => Chooser.cardsNow(),
    cardValue: id => {
      const c = (Chooser.cardsNow() || []).find(x => x.id === id);
      return c ? Chooser.fmtValue(c) : null;
    },
    chooser: open => {
      if (open === false) { Chooser.hide(); return false; }
      openChooser();
      return true;
    },
    choosing: () => {
      const el = document.getElementById('chooser');
      return !!el && !el.hidden;
    },
    roles: () => app.s.data.roles.map(r => r.id),
    months: () => app.q.months,
    pick: (what, value) => {
      if (what === 'industry') return app.s.useIndustry(value), useIndustry(value).then(render);
      if (what === 'role') { app.s.data.role = value; app.s.save(); render(); return true; }
      if (what === 'entity') { app.s.data.entity = value; app.s.save(); render(); return true; }
      if (what === 'month') { app.s.data.month = value; app.s.save(); render(); return true; }
      if (what === 'basis') { app.s.data.basis = value; app.s.save(); render(); return true; }
      if (what === 'theme') { app.s.data.theme = value; app.s.save().apply(); render(); return true; }
      if (what === 'tab') { app.subtab = value; render(); return true; }
      return false;
    },
    kpi: id => app.q.kpi(id),
    kpis: () => app.s.industry.kpis.map(id => ({ id, ...app.q.kpi(id) })),
    sum: (line, basis) => app.q.sum(line, app.q.window(basis || app.s.data.basis)),
    bal: line => app.q.bal(line),
    unitCount: () => app.q.units.length,
    packs: () => Packs.packs(app.q, app.s).map(p => ({ id: p.id, pages: p.pages.map(x => x.id) })),
    packLocks: () => Packs.locks(app.q, app.s),
    connected: () => Object.keys(app.s.data.connectors),
    /* switch one connector, as the settings console does, so a test can see a page with it off */
    connector: (id, on) => { app.s.setConnector(id, !!on); render(); return app.s.isOn(id); },
    settings: () => app.s.data,
    config: () => JSON.parse(app.s.exportJSON()),
    ties: () => ties(),
    /* the two doors (gate.js) */
    gate: () => Gate.open(),
    openGate: (kind, arg) => openGate(kind, arg),
    session: () => app.s.data.session || null,
    people: () => Gate.people(app.cfg, app.s.data.roles, app.s.industry)
      .map(p => ({ name: p.name, title: p.title, role: p.role, lands: p.lands })),
    search: text => Gate.filter(text),
  };
}

/* The checks the close page claims. Run from a test, not asserted on trust. */
function ties() {
  const q = app.q;
  const out = [];
  const arrAt = m => q.factSum('arr', [m], q.allUnits);
  const closed = (q.data.pipeline || {}).closed || [], last12 = q.months.slice(-12);
  for (const m of q.months) {
    const before = q.months[q.months.indexOf(m) - 1];
    const a = ['cash', 'ar', 'inv', 'oca', 'fa', 'ooa'].reduce((t, l) => t + q.bal(l, m, q.entities.map(e => e.id)), 0);
    const le = ['ap', 'accr', 'cd', 'ltd', 'ocl', 'cap', 're', 'cy'].reduce((t, l) => t + q.bal(l, m, q.entities.map(e => e.id)), 0);
    const rev = q.sum('rev', [m], q.entities.map(e => e.id));
    const urev = q.factSum('rev', [m], q.allUnits);
    out.push({
      month: m,
      balance: Math.round((a - le) * 100) / 100,
      unitsVsRevenue: Math.round((urev - rev) * 100) / 100,
      /* the units' cost against the statement's, so the margin they add up to is the statement's */
      unitsVsCost: Math.round((q.factSum('cor', [m], q.allUnits) - q.sum('cor', [m], q.entities.map(e => e.id))) * 100) / 100,
      /* ARR is last month's plus new less churned (0 where an industry has no ARR) */
      arrRoll: before ? Math.round((arrAt(m) - arrAt(before) - q.factSum('newArr', [m], q.allUnits) + q.factSum('churn', [m], q.allUnits)) * 100) / 100 : 0,
      /* the deals the pipeline won that month are the new ARR the products added (0 with no ARR) */
      wonVsNew: arrAt(m) && last12.includes(m)
        ? Math.round((closed.filter(c => c.won && c.m === m).reduce((t, c) => t + c.value, 0) - q.factSum('newArr', [m], q.allUnits)) * 100) / 100 : 0,
    });
  }
  return {
    worstBalance: Math.max(...out.map(o => Math.abs(o.balance))),
    worstUnits: Math.max(...out.map(o => Math.abs(o.unitsVsRevenue))),
    worstCost: Math.max(...out.map(o => Math.abs(o.unitsVsCost))),
    worstRoll: Math.max(...out.map(o => Math.abs(o.arrRoll))),
    worstWon: Math.max(...out.map(o => Math.abs(o.wonVsNew))),
    deals: ((q.data.pipeline || {}).rows || []).length,   // open in the pipeline, for the gate
    /* people paid at or above the person they report to (0: a manager out-earns their team) */
    overBoss: (() => {
      const r = (q.data.people || {}).hr ? q.data.people.hr.roster : [], by = new Map(r.map(x => [x.n, x]));
      return r.filter(x => x.mgr && by.has(x.mgr) && payOf(q, x).base >= payOf(q, by.get(x.mgr)).base).length;
    })(),
    months: out.length,
  };
}

boot().catch(err => {
  document.getElementById('page').innerHTML =
    `<section class="panel"><div class="empty"><b>BI could not start.</b><br>
     ${esc(err.message)}<br><br><span class="muted">Serve this folder over http rather than
     opening the file directly: the configuration and the data are fetched.</span></div></section>`;
  console.error(err);
});
