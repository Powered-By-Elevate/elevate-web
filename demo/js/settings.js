/* The configuration a client owns, and the one function that applies it.

   Everything a company changes about a Hub without a build lives in this
   object: its name, its logo, its colors, its typefaces, which software is
   connected, which modules are on, and what the view levels are called. It
   persists to this browser and exports as a JSON file, which is the file a
   real deployment is built from. That is the CMS: one object, one apply(). */

import { brandVars } from './color.js?v=d33d7d47ef';
import { set as setTide } from './tide.js?v=d33d7d47ef';
import { set as setCompass } from './compass.js?v=d33d7d47ef';
import { set as setParts } from './parts.js?v=d33d7d47ef';
import { set as setCamera } from './camera.js?v=d33d7d47ef';
import * as Safe from './safe.js?v=d33d7d47ef';


/* ⚖️ Brand charms (Matt, 2026-12-10: "using planes and brand specific little niche details goes a long way.
   when you hover and little movements or little icons in places you dont expect when hovering ... turtles on
   my mom's stuff. a little camera on mal's stuff. a little hard hat on TNC stuff"). One small white glyph per
   charm, used as a mask or a picture by modern.css wherever a hover has room for a wink. */
const glyph = d => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 34" fill="#fff" fill-rule="evenodd">${d}</svg>`);
export const CHARM = {
  plane: glyph('<path d="M3 18 30 14c8-1 14 1 14 3s-6 3-14 3l-10 1-8 9H8l5-9-7-1-3 4H1l1-6Z"/><path d="M20 14 14 4h4l10 9Z"/>'),
  turtle: glyph('<path d="M7 23C7 9 31 5 37 21l-1 2Z"/><circle cx="41" cy="18" r="4.4"/><rect x="11" y="22" width="6" height="8" rx="3"/><rect x="27" y="22" width="6" height="8" rx="3"/><path d="M8 21 2 23l6 2Z"/>'),
  camera: glyph('<path d="M8 9h8l3-5h10l3 5h8a4 4 0 0 1 4 4v15a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V13a4 4 0 0 1 4-4Zm16 3.500a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8Z"/>'),
  hardhat: glyph('<path d="M8 23C8 12 14 7 21 6v10h6V6c7 1 13 6 13 17Z"/><rect x="3" y="24" width="42" height="6" rx="3"/>'),
};

const KEY = 'hub.settings.v2';

/* The modern look is every Hub's look unless its brand names another (Matt, 2026-12-10: "Make it live").
   `?look=classic` shows the look before it, for that tab only, and `?look=modern` puts it back. */
function previewLook() {
  try {
    const q = new URLSearchParams(location.search);
    if (q.has('look')) sessionStorage.setItem('hub.look', q.get('look') === 'classic' ? 'classic' : 'modern');
    return sessionStorage.getItem('hub.look') === 'classic' ? '' : 'modern';
  } catch (err) { return 'modern'; }
}

export const SERIES_FALLBACK = {
  light: ['#2B7CC4', '#B87D0C', '#0093A1', '#8B5CD6', '#C2408B', '#A2551F'],
  dark: ['#4A93D6', '#C08611', '#00A8BA', '#8A63D4', '#D9548C', '#B8642A'],
};

/* What a legal entity is called in an industry (config "entity": { one, many }). A school
   network is two organizations, not two companies (2026-12-04). */
export function entityWord(ind) {
  const e = (ind && ind.entity) || {}, one = e.one || 'company';
  return { one, many: e.many || 'companies', One: one[0].toUpperCase() + one.slice(1) };
}

export class Settings {
  constructor(cfg) {
    this.cfg = cfg;                 /* product, brands, industries, connectors, roles */
    /* a tenant build (build.py --tenant) is one client's own Hub: its own store,
       so a demo saved in the same browser can never dress it in a sample */
    this.tenant = cfg.product.tenant || null;
    this.key = this.tenant ? `${KEY}.${this.tenant.id}` : KEY;
    this.data = this.defaults(cfg.industries.industries[0].id);
    this.listeners = [];
  }

  defaults(industryId) {
    const ind = this.cfg.industries.industries.find(i => i.id === industryId)
      || this.cfg.industries.industries[0];
    const brand = this.cfg.brands.brands[ind.brand] || this.cfg.brands.brands.default;
    const on = {};
    for (const [cat, picked] of Object.entries(ind.connected || {})) {
      const ids = Array.isArray(picked) ? picked : (picked ? [picked] : []);
      for (const id of ids) on[id] = true;
    }
    return {
      industry: industryId,
      company: ind.company,
      brandKey: ind.brand,
      brand: {
        name: brand.name,
        mono: brand.mono,
        shape: brand.shape,
        palette: { ...brand.palette },
        type: { ...brand.type },
        logo: brand.logo || null,   /* a build may ship one; a client upload replaces it */
        logoDark: null,
        /* the bright look (white rail, photo hero, no dot grid or trail), a full
           wordmark for the rail, the hero photo, and the brand's own chart colours */
        look: brand.look || '',
        logoWide: brand.logoWide || null,
        logoWideOn: brand.logoWideOn || '',   /* 'accent': a white wordmark, set on the brand colour as their site header does */
        hero: brand.hero || null,
        series: brand.series || null,
        rider: !!brand.rider,                 /* the charm on line charts: off unless the brand asks */
        charm: brand.charm || '',             /* plane, turtle, camera or hardhat: a small detail that turns up on hover */
        motif: brand.motif || null,
        layers: brand.layers || null,         /* the mark's moving parts, for a scene that moves them one by one */
        scene: brand.scene || '',             /* the motion that belongs to the mark: '' flies it in formation, 'compass' settles it like a needle */           /* the brand's mark in motion across the band (modern look) */
        watermark: brand.watermark || null,   /* a one-colour silhouette of the mark, for the brand band */
      },
      theme: 'light',
      /* a prospect's build made for one named person opens as them, at their level */
      /* ... and a client's build of one view level (tenant/cut.py) opens at that level, the only one it carries */
      role: (this.tenant && ((this.tenant.viewer && this.tenant.viewer.role) || this.tenant.level)) || 'exec',
      ...(this.tenant && this.tenant.viewer ? { session: { kind: 'person', name: this.tenant.viewer.name,
        title: this.tenant.viewer.title, named: true } } : {}),
      entity: '*',
      basis: 'ytd',
      month: null,             /* null means the newest month in the extract */
      modules: Object.fromEntries(Object.keys(this.cfg.product.modules)
        .filter(m => !m.startsWith('$')).map(m => [m, true])),
      connectors: on,
      roles: JSON.parse(JSON.stringify(this.cfg.roles.roles)),
      showDemoNote: !this.tenant || !!this.tenant.sample,   /* a prospect's mock build keeps the sample note */
      /* Which figures the strip carries, and in what order. A client swaps any
         slot for any metric their industry resolves, and the choice exports
         with the rest of the configuration. Defaulted from the industry, and
         reset when the industry changes because the metric ids differ. */
      kpiStrip: (ind.kpis || []).slice(0, 5),
      productName: this.cfg.product.product.name,
    };
  }

  /* ------------------------------------------------------------ lifecycle */

  load() {
    try {
      const raw = localStorage.getItem(this.key);
      if (raw) {
        const saved = JSON.parse(raw);
        /* storage is shared by every page on this host and by whoever used this browser
           last, so what comes back is checked like any other outside input (safe.js) */
        /* a client's Hub moved to another industry keeps what this browser saved for it (people, tab, theme) */
        if (saved && this.tenant && !this.cfg.industries.industries.some(i => i.id === saved.industry)) saved.industry = this.cfg.industries.industries[0].id;
        if (saved && saved.industry) this.data = Safe.settings(saved, this.defaults(saved.industry), this.cfg);
        /* a client's own Hub takes its product name from its build, not from what this browser
           saved on an earlier visit: a rename has to reach the people who already use it */
        if (this.tenant) this.data.productName = this.cfg.product.product.name;
        /* the brand is the build's, never a browser's: one recolored while settings still offered it goes back */
        const own = this.defaults(this.data.industry);
        this.data.brand = own.brand; this.data.company = own.company;
      }
    } catch (err) {
      /* a private window, cleared site data, or a blocked store: carry on with
         the defaults rather than failing to render */
    }
    return this;
  }

  save() {
    try { localStorage.setItem(this.key, JSON.stringify(this.data)); } catch (err) { /* ignore */ }
    return this;
  }

  reset(industryId = this.data.industry) {
    this.data = this.defaults(industryId);
    try { localStorage.removeItem(this.key); } catch (err) { /* ignore */ }
    this.apply();
    this.emit();
    return this;
  }

  /* Switch the whole demo to another industry: company, brand and connected
     software all move together, which is the swap the product is selling. */
  useIndustry(industryId) {
    /* an id this build does not hold is refused, not saved: a framed page was once sent a
       made-up one, saved it, and failed to start on every visit after */
    if (!this.cfg.industries.industries.some(i => i.id === industryId)) return this;
    const keepTheme = this.data.theme;
    const keepRole = this.data.role;
    const keepSession = this.data.session;
    this.data = this.defaults(industryId);
    this.data.theme = keepTheme;
    this.data.role = keepRole;
    /* who is signed in (gate.js) travels with them: an Elevate staff member
       moving between clients is still staff */
    if (keepSession) this.data.session = keepSession;
    this.save().apply();
    return this;
  }

  on(fn) { this.listeners.push(fn); return this; }
  emit() { for (const fn of this.listeners) fn(this.data); }

  /* what the next load paints with before it has read anything (boot.js, the portal's door) */
  keepPaint(root, p, tab) {
    try {
      /* the page's real ground, which a look's stylesheet may set: read it with the boot hold
         lifted for this one reading (no frame is painted in between) */
      const held = root.hasAttribute('data-boot');
      if (held) root.removeAttribute('data-boot');
      const bg = getComputedStyle(document.body).backgroundColor;
      if (held) root.setAttribute('data-boot', '');
      localStorage.setItem('hub.paint', JSON.stringify({ bg, ring: p.accent, title: document.title,
        icon: tab && tab.href.length < 60000 ? tab.href : '' }));
    } catch (err) { /* blocked store: the next load paints the house grey */ }
  }

  /* --------------------------------------------------------------- apply */

  /* `brand` is only ever passed by the Elevate console, which wears the house
     brand over whichever client is loaded. Everything else applies the
     client's own. */
  apply(given = this.data.brand) {
    const d = this.data;
    const brand = Safe.brand(given, this.cfg.brands.brands.default);
    const root = document.documentElement;
    const p = brand.palette;
    root.dataset.theme = d.theme;
    root.dataset.look = brand.look || previewLook();
    if (brand.type.caps) root.dataset.caps = '1'; else delete root.dataset.caps;
    /* ⚖️ A charm is the brand's own artwork or it is nothing (Matt, 2026-12-11, of the drawn turtle, hard hat and
       camera: "it looked bad ... something that looked a little less than"). The plane works because it is the
       agency's own mark (brand.motif) with a job on the page. A glyph we drew to stand in for a company is clip
       art, so a brand with no mark of its own gets no charm, whatever its settings say. */
    if (brand.charm && brand.motif) { root.dataset.charm = brand.charm; root.style.setProperty('--charm', `url("${brand.motif}")`); }
    else { delete root.dataset.charm; root.style.removeProperty('--charm'); }
    /* ⚖️ Matt, 2026-12-11: the trinket on line charts and the marks afloat in the page band are one brand's own
       (the agency they were made for). Every other brand keeps the quiet details (the badge that turns over,
       the charm beside a hovered row, the tab icon) and gets these two only when he says so: brand.rider and brand.motif. */
    if (brand.rider && brand.charm) root.dataset.rider = '1'; else delete root.dataset.rider;
    /* the camera is drawn, not traced: it needs no motif, only the brand's own mark for the print it develops */
    const cam = brand.scene === 'camera' && brand.logo ? brand.logo : '';
    setCamera(cam);
    if ((brand.motif && brand.scene) || cam) root.dataset.scene = brand.scene; else delete root.dataset.scene;
    const lk = brand.layers && brand.layers.kind;
    const kind = lk === 'compass' ? 'compass' : lk === 'parts' ? brand.layers.play : 'tide';
    const L = brand.motif && brand.layers && brand.scene === kind ? brand.layers : null;
    setCompass(kind === 'compass' ? L : null);
    setTide(kind === 'tide' ? L : null);
    setParts(lk === 'parts' ? L : null);
    if (L && lk === 'parts') root.dataset.mark = L.box[0] / L.box[1] > 1.4 ? 'wide' : '1'; else delete root.dataset.mark;   /* the stylesheets seat every such mark the same way */
    if (L || cam) { root.dataset.layers = '1';
    } else delete root.dataset.layers;
    if (cam && !brand.motif) { root.dataset.motif = '1'; root.style.removeProperty('--motif'); }
    else if (brand.motif) { root.dataset.motif = '1'; root.style.setProperty('--motif', `url("${brand.motif}")`); } else { delete root.dataset.motif; root.style.removeProperty('--motif'); }
    /* a client's page was written before this look existed and does not name its stylesheet */
    if (root.dataset.look === 'modern' && !document.querySelector('link[href*="modern.css"]')) {
      const l = document.createElement('link'); l.rel = 'stylesheet';
      l.href = new URL('../modern.css', import.meta.url).href + (new URL(import.meta.url).search || '');
      document.head.appendChild(l);
    }
    root.style.setProperty('--accent', p.accent);
    root.style.setProperty('--accent-deep', p.accentDeep);
    root.style.setProperty('--accent-lift', p.accentLift);
    /* ⛔ Every brand-derived colour comes from `brandVars`, which the gate
       imports too. The tint used to be mixed right here, which made it a
       colour declared in CSS and computed in JavaScript with no single
       source: the publishing session's sweep reached dark by setting
       `dataset.theme` directly, skipped this function, and measured a light
       brand tint under dark-theme ink at 1.03:1 on the P&L subtotals. A state
       the product cannot reach, but the reason it could be reached at all is
       that the derivation lived in one branch of one method. */
    const derived = brandVars(p, d.theme);
    /* ⚠️ THE POSTCONDITION IS ONLY USEFUL WHERE IT IS READ.

       `missed` was read in exactly one place, the gate, which runs over
       `config/brands.json`. A deployment's own palette never passed through
       it, so the two failures the publishing session cornered (a light navy,
       a near-black tint) would have shipped silently to the client who
       authored them. `paletteFrom()` is clean across 1,080 colours, so the
       exposure is only reachable by hand-editing an exported config, which is
       exactly what the export invites. Saying so in the console is
       proportionate: it reaches the person editing the file. */
    if (derived.missed && derived.missed.length) {
      console.warn(`[hub] this brand's colours cannot all be made readable in the ${d.theme} theme:\n  `
        + derived.missed.join('\n  '));
    }
    for (const [k, v] of Object.entries(derived)) {
      if (k.startsWith('--')) root.style.setProperty(k, v);
    }
    root.style.setProperty('--navy', p.navy);
    root.style.setProperty('--font-display', brand.type.display);
    root.style.setProperty('--font-body', brand.type.body);

    const series = (brand.series && brand.series[d.theme])
      || (this.cfg.brands.series || SERIES_FALLBACK)[d.theme] || SERIES_FALLBACK.light;
    series.forEach((c, i) => root.style.setProperty(`--s${i}`, c));

    document.title = `${d.company} · ${d.productName}`;
    /* the browser tab wears the client's own mark: their logo on a white plate (so a dark mark
       reads on a dark tab), or their monogram on their accent when they have no logo */
    const tab = document.querySelector('link[rel="icon"]');
    if (tab) {
      const hex = v => (/^#[0-9a-fA-F]{6}$/.test(v) ? v : '#176599');
      const mono = String(brand.mono || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase();
      tab.href = 'data:image/svg+xml,' + encodeURIComponent(
        `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><rect width='24' height='24' rx='5' fill='${hex(p.accent)}'/>`
        + `<text x='12' y='16.4' text-anchor='middle' font-family='Georgia,serif' font-size='11' font-weight='700' fill='#fff'>${mono}</text></svg>`);
      const logo = d.brand && d.brand.logo;
      if (logo) {
        const im = new Image();
        im.onload = () => {
          const c = document.createElement('canvas'); c.width = c.height = 64;
          const x = c.getContext('2d');
          x.fillStyle = '#fff'; x.beginPath(); x.roundRect(0, 0, 64, 64, 13); x.fill();
          const k = Math.min(52 / im.width, 52 / im.height);
          x.drawImage(im, (64 - im.width * k) / 2, (64 - im.height * k) / 2, im.width * k, im.height * k);
          try { tab.href = c.toDataURL('image/png'); this.keepPaint(root, p, tab); } catch (e) { /* a logo from another host: keep the monogram */ }
        };
        im.src = logo;
      }
    }
    this.keepPaint(root, p, tab);
    this.fonts(brand.type.google);
    return this;
  }

  fonts(spec) {
    if (!spec) return;
    spec = Safe.fontSpec(spec);
    if (!spec) return;
    const href = `https://fonts.googleapis.com/css2?family=${spec}&display=swap`;
    let link = document.getElementById('brand-fonts');
    /* A client's build carries its own font files (tenant/fonts.py) and its policy names no
       font host, so a saved setup that asks for another family is left unanswered. */
    if (link && link.hasAttribute('data-own')) return;
    if (!link) {
      link = document.createElement('link');
      link.id = 'brand-fonts';
      link.rel = 'stylesheet';
      document.head.appendChild(link);
    }
    if (link.href !== href) link.href = href;
  }

  /* -------------------------------------------------------------- helpers */

  get industry() {
    return this.cfg.industries.industries.find(i => i.id === this.data.industry)
      || this.cfg.industries.industries[0];
  }

  /* The statement in this industry's own words (config "lines": { line id: name }). The ids,
     the order and the arithmetic are the product's. Only what a line is called changes, so a
     software company no longer reads "Equipment & vehicles" (2026-12-04). */
  get statement() {
    const st = this.cfg.product.statement, own = this.industry.lines || {};
    const named = l => (own[l.id] ? { ...l, name: own[l.id] } : l);
    return { pl: st.pl.map(named), bs: st.bs.map(named) };
  }

  /* What the computed totals are called here, for every label and sentence that names one.
     A school network reads "Net surplus" where a company reads "Net income" (2026-12-04).
     gm is the percent beside gp: its own name when the industry names gp. */
  get totals() {
    const n = Object.fromEntries(this.statement.pl.map(l => [l.id, l.name]));
    return { gp: n.gp, gm: (this.industry.lines || {}).gp || 'Gross margin', ebitda: n.ebitda, ni: n.ni,
      niLc: n.ni.toLowerCase(), rev: n.rev, cor: n.cor };
  }

  /* What a page is called here, whether or not this level is offered it (the printed pack
     names the statement for everyone). */
  pageName(id) {
    return ((this.industry.pages || {})[id] || {}).name || this.cfg.product.pages[id].name;
  }

  get entityWord() { return entityWord(this.industry); }

  get role() {
    return this.data.roles.find(r => r.id === this.data.role) || this.data.roles[0];
  }

  roleById(id) { return this.data.roles.find(r => r.id === id); }

  /* On a client's own Hub, software the portal connects by itself counts as on only when the portal says it is
     connected, everywhere a page asks (AG, 2026-12-15: the header was filtered and the Documents line, the card
     headers and Start here were not). Before the portal's answer lands, the settings decide as they always did. */
  isOn(connectorId) {
    const f = this.tenant && this.tenant.connect && this.tenant.connect.flows;
    if (f && f[connectorId] && this.live) return !!this.live[connectorId];
    return !!this.data.connectors[connectorId] && !this.waiting(connectorId);
  }

  /* software the client uses, set aside under My connectors before it sends anything: the shell is
     built for it, and its pages fill once it is connected (Matt, 2026-12-08) */
  waiting(connectorId) {
    const w = this.tenant && this.tenant.waiting;
    return Array.isArray(w) && w.includes(connectorId) && !(this.live && this.live[connectorId]);
  }

  setConnector(id, on) {
    if (on) this.data.connectors[id] = true;
    else delete this.data.connectors[id];
    this.save();
  }

  /* software the portal can connect for this client is always offered, whatever industry the
     catalog files it under (Matt could not find Procore in a retail Hub, 2026-12-08) */
  canConnect(id) {
    const f = this.tenant && this.tenant.connect && this.tenant.connect.flows;
    return !!(f && typeof f[id] === 'string');
  }

  connectorsIn(cat) {
    return this.cfg.connectors.connectors.filter(c =>
      c.cat === cat && (!c.industries || c.industries.includes(this.data.industry) || this.canConnect(c.id)));
  }

  connectedIn(cat) { return this.connectorsIn(cat).filter(c => this.isOn(c.id)); }

  connector(id) { return this.cfg.connectors.connectors.find(c => c.id === id); }

  /* Which pages this role is offered, in rail order. A module switched off
     removes its pages for everyone, a rank removes them for one person. */
  pages() {
    const out = [];
    const cat = this.cfg.product.pages;
    const role = this.role;
    const indPages = this.industry.pages || {};
    for (const [id, base] of Object.entries(cat)) {
      if (id.startsWith('$') || base.hidden) continue;
      if (!this.data.modules[base.module]) continue;
      if (indPages[id] === false) continue;
      if (base.only && !base.only.includes(this.industry.id)) continue;   /* a page only some industries carry */
      /* a page that exists only where the host answers for it (the bookkeeping desk needs tenant.books) */
      if (base.requires && !(this.tenant && this.tenant[base.requires])) continue;
      /* a page only a demo's sample fills: a client gets it once their own marketing software sends
         (tenant.marketing: the pages it can fill, by name) */
      if (base.sample && this.tenant) { const on = this.tenant[base.sample]; if (!on || (Array.isArray(on) && !on.includes(id))) continue; }
      /* its figures are the whole company's, so a level that sees one company never opens it (tenant/cut.py says the same) */
      if (base.sample && role.scope !== 'all') continue;
      const over = indPages[id] || {};
      if (role.deny && role.deny.includes(id) && !(role.allow || []).includes(id)) continue;
      /* an industry may open a page to every level (a prospect's read-only Integrations) */
      const allowed = (role.allow || []).includes(id) || (over.rank ?? base.rank) <= role.rank;
      if (!allowed) continue;
      out.push({ id, ...base, ...over, module: base.module });
    }
    /* an industry may order its pages (an economic developer's operations
       open on the overview, then tourism, hotels, marketing, projects) */
    const order = this.industry.pageOrder;
    if (order) {
      const mods = Object.keys(this.cfg.product.modules), ids = Object.keys(cat);
      const at = p => [mods.indexOf(p.module), order.includes(p.id) ? order.indexOf(p.id) : 999, ids.indexOf(p.id)];
      out.sort((a, b) => { const x = at(a), y = at(b); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; });
    }
    return out;
  }

  modulesWithPages() {
    const pages = this.pages();
    const mods = this.cfg.product.modules;
    const seen = new Map();
    /* A page with `tabOf` is a tab on its parent (Matt chose "fewer pages",
       2026-11-16): it keeps its address and its permissions, and the menu
       lists only the parent while the parent is offered. */
    const ids = new Set(pages.map(p => p.id));
    for (const p of pages) {
      if (p.tabOf && ids.has(p.tabOf)) continue;
      if (!seen.has(p.module)) seen.set(p.module, { id: p.module, ...mods[p.module], pages: [] });
      seen.get(p.module).pages.push(p);
    }
    return [...seen.values()].sort((a, b) => a.order - b.order);
  }

  /* The tabs a page shows: its parent first, then the pages that are tabs on
     it, each only where this level is offered it. One page alone has none. */
  tabsOf(id) {
    const pages = this.pages(), me = pages.find(p => p.id === id);
    if (!me) return [];
    const head = me.tabOf && pages.find(p => p.id === me.tabOf) ? me.tabOf : id;
    const group = pages.filter(p => p.id === head || p.tabOf === head);
    return group.length > 1 ? group : [];
  }

  /* the file a real deployment is built from */
  exportJSON() {
    const d = this.data;
    return JSON.stringify({
      $comment: 'A BI client configuration. Hand this to the build and the dashboard comes out branded, connected and role-scoped.',
      product: d.productName,
      client: { name: d.company, industry: d.industry },
      brand: d.brand,
      modules: d.modules,
      connectors: Object.keys(d.connectors).sort(),
      roles: d.roles,
      defaults: { theme: d.theme, basis: d.basis, role: d.role },
    }, null, 2);
  }

  importJSON(text) {
    const o = JSON.parse(text);
    if (o.client && o.client.industry) this.data.industry = o.client.industry;
    if (o.client && o.client.name) this.data.company = o.client.name;
    if (o.brand) this.data.brand = { ...this.data.brand, ...o.brand };
    if (o.modules) this.data.modules = { ...this.data.modules, ...o.modules };
    if (Array.isArray(o.connectors)) {
      this.data.connectors = Object.fromEntries(o.connectors.map(id => [id, true]));
    }
    if (Array.isArray(o.roles) && o.roles.length) this.data.roles = o.roles;
    if (o.defaults) {
      if (o.defaults.theme) this.data.theme = o.defaults.theme;
      if (o.defaults.role) this.data.role = o.defaults.role;
      if (o.defaults.basis) this.data.basis = o.defaults.basis;
    }
    /* a pasted setup is somebody else's file: checked against this build before it is kept */
    this.data = Safe.settings(this.data, this.defaults(this.data.industry), this.cfg);
    this.save().apply();
    return this;
  }
}

/* ----------------------------------------------------------------- color */

export function mix(a, b, t) {
  const A = rgb(a), B = rgb(b);
  if (!A || !B) return a;
  return '#' + [0, 1, 2].map(i =>
    Math.round(A[i] + (B[i] - A[i]) * t).toString(16).padStart(2, '0')).join('');
}

export function rgb(hex) {
  const m = String(hex).trim().match(/^#?([0-9a-f]{6}|[0-9a-f]{3})$/i);
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
}

export function luminance(hex) {
  const c = rgb(hex);
  if (!c) return 0;
  const f = c.map(v => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2];
}

export function contrast(a, b) {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/* Derive a usable palette from one brand color. A client who hands over a
   single hex still gets a complete, readable set rather than a guess. */
export function paletteFrom(accent) {
  const white = '#ffffff';
  let deep = accent, lift = accent;
  for (let t = 0.1; t <= 0.6; t += 0.05) {
    deep = mix(accent, '#000000', t);
    if (contrast(deep, white) >= 5.5) break;
  }
  for (let t = 0.1; t <= 0.7; t += 0.05) {
    lift = mix(accent, white, t);
    if (contrast(lift, '#0e141c') >= 5.5) break;
  }
  return {
    accent: contrast(accent, white) >= 4.5 ? accent : deep,
    accentDeep: mix(accent, '#000000', 0.42),
    accentLift: lift,
    tint: mix(accent, white, 0.92),
    navy: mix(accent, '#07101c', 0.72),
  };
}
