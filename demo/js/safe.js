/* The one place anything from outside the Hub's own code is made safe to draw.

   A brand, a view level and a saved setup reach the page from four directions: the
   build's config, the browser's own storage, a setup file somebody was sent and pasted in,
   and (for a client's build) the client. Every one of them used to be trusted where it was
   drawn: a colour went straight into a style attribute, a monogram straight into an SVG,
   a level's id straight into an attribute. Escaping at each of thirty sinks is thirty
   chances to miss one, so instead nothing gets past here in a shape that could be markup.

   Everything is an ALLOW-LIST. A value that is not exactly what its field expects is
   replaced by the fallback, never repaired. */

const HEX = /^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const IMAGE = /^data:image\/(?:png|jpe?g|webp|gif|svg\+xml|x-icon|vnd\.microsoft\.icon);base64,[A-Za-z0-9+/]+=*$/;
const PATH = /^(?!\/\/)(?!.*\.\.)[A-Za-z0-9._~\/-]+(?:\?[A-Za-z0-9=&._-]*)?$/;
const ID = /^[a-z0-9][a-z0-9_-]{0,39}$/;
const SHAPES = ['square', 'circle', 'hex', 'shield', 'tile', 'beam', 'chevron', 'road'];
const SCOPES = ['all', 'company', 'units', 'own'];
const MONEY = ['full', 'operating', 'unit', 'none'];

export const hex = (v, fallback = '#176599') => (typeof v === 'string' && HEX.test(v) ? v : fallback);

/* An image the page may draw: one embedded in the build, or a file of this site's own.
   Never another host, so a brand cannot make a viewer's browser call out anywhere. */
/* the little brand details a client may pick (settings.js draws them) */
export const CHARMS = ['plane', 'turtle', 'camera', 'hardhat'];

export function image(v) {
  if (typeof v !== 'string' || !v) return null;
  return IMAGE.test(v) || PATH.test(v) ? v : null;
}

/* a mark's moving parts, traced (tenant/motif_vector.py): outlines as path data, and plain numbers */
const PATHD = /^[MLCZ0-9 .\-]{10,40000}$/;
const nums = (v, n, lo, hi) => Array.isArray(v) && v.length >= n && v.length <= Math.max(n, 2000) && v.every(x => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi);
export const PLAYS = ['lantern', 'pin', 'brackets', 'laurel', 'fern', 'ring', 'join', 'write', 'roll', 'eye', 'trace'];
function layers(v) {
  if (!v || typeof v !== 'object') return null;
  if (v.kind === 'compass') {   // tenant/motif_compass.py: one blade, how many, the centre, the star between them
    if (![v.blade, v.star].every(d => typeof d === 'string' && PATHD.test(d))) return null;
    if (!nums(v.box, 2, 1, 4000) || v.box.length !== 2 || !nums(v.c, 2, -4000, 4000) || v.c.length !== 2 || !nums([v.n, v.r], 2, 1, 4000) || v.n > 24) return null;
    return { kind: 'compass', box: v.box.slice(), c: v.c.slice(), n: Math.round(v.n), r: v.r, blade: v.blade, star: v.star };
  }
  if (v.kind === 'parts') {   // tenant/motif_parts.py: named outlines, moved by js/parts.js
    if (!PLAYS.includes(v.play) || !nums(v.box, 2, 1, 4000) || v.box.length !== 2 || !nums(v.at, 2, -4000, 4000) || v.at.length !== 2) return null;
    if (!Array.isArray(v.parts) || !v.parts.length || v.parts.length > 60) return null;
    if (!v.parts.every(p => p && typeof p.d === 'string' && PATHD.test(p.d) && typeof p.as === 'string' && /^[a-z]{3,8}$/.test(p.as) && nums(p.c, 2, -4000, 4000) && p.c.length === 2)) return null;
    const r = nums([v.r], 1, 1, 4000) ? v.r : 0;
    if (v.play === 'ring' && !r) return null;
    return { kind: 'parts', play: v.play, box: v.box.slice(), at: v.at.slice(), ...(r ? { r } : {}), parts: v.parts.map(p => ({ as: p.as, d: p.d, c: p.c.slice() })) };
  }
  const R = v.rays || {}, F = v.floor || {}, C = v.curl || {};
  if (![v.body, v.sky, v.sea].every(d => typeof d === 'string' && PATHD.test(d))) return null;
  if (!nums(v.box, 2, 1, 4000) || v.box.length !== 2 || !nums(v.sun, 3, -4000, 4000) || v.sun.length !== 3) return null;
  if (!nums([R.a0, R.n, R.r1, R.r2, R.w], 5, -4000, 4000) || R.n < 2 || R.n > 48 || R.w <= 0) return null;
  if (!nums(F.y, 8, -4000, 4000) || !nums(F.top, 8, -4000, 4000) || F.y.length !== F.top.length || !nums([F.x], 1, -4000, 4000)) return null;
  if (!nums([C.top, C.base], 2, -4000, 4000) || C.base - C.top < 1) return null;
  const e = v.eye || {};
  const E = nums(e.top, 4, -4000, 4000) && nums(e.bot, 4, -4000, 4000) && e.top.length === e.bot.length && nums([e.x, e.step], 2, -4000, 4000) && e.step > 0 ? { x: e.x, step: e.step, top: e.top.slice(), bot: e.bot.slice() } : null;
  return { box: v.box.slice(), body: v.body, sky: v.sky, sea: v.sea, sun: v.sun.slice(), rays: { a0: R.a0, n: Math.round(R.n), r1: R.r1, r2: R.r2, w: R.w },
    floor: { x: F.x, y: F.y.slice(), top: F.top.slice() }, curl: { top: C.top, base: C.base }, eye: E };
}

const text = (v, max, fallback = '') => (typeof v === 'string' ? v.slice(0, max) : fallback);
const fontStack = (v, fallback) => (typeof v === 'string' && /^[\w\s,"'.-]{1,200}$/.test(v) ? v : fallback);
/* the family list handed to Google Fonts: names, weights and axes, nothing that could end the query */
export const fontSpec = v => (typeof v === 'string' && /^[A-Za-z0-9+:;,@.&=_-]{1,400}$/.test(v) ? v : '');

/* A link out of the Hub goes to an https address or nowhere. */
export const link = v => (typeof v === 'string' && /^https:\/\/[^\s"'<>]+$/.test(v) ? v : '#');

export function brand(b, fallback) {
  const f = fallback || {};
  const src = b && typeof b === 'object' ? b : {};
  const fp = f.palette || {}, sp = src.palette && typeof src.palette === 'object' ? src.palette : {};
  const ft = f.type || {}, st = src.type && typeof src.type === 'object' ? src.type : {};
  const colours = list => (Array.isArray(list) ? list.filter(c => typeof c === 'string' && HEX.test(c)) : []);
  const series = src.series && typeof src.series === 'object'
    ? { light: colours(src.series.light), dark: colours(src.series.dark) } : null;
  return {
    name: text(src.name, 80, text(f.name, 80)),
    mono: text(src.mono, 8, text(f.mono, 8)).replace(/[^A-Za-z0-9&]/g, '').slice(0, 3),
    shape: SHAPES.includes(src.shape) ? src.shape : (SHAPES.includes(f.shape) ? f.shape : 'square'),
    palette: {
      accent: hex(sp.accent, hex(fp.accent)),
      accentDeep: hex(sp.accentDeep, hex(fp.accentDeep, '#0F4A72')),
      accentLift: hex(sp.accentLift, hex(fp.accentLift, '#4B91BE')),
      tint: hex(sp.tint, hex(fp.tint, '#E8F1F7')),
      navy: hex(sp.navy, hex(fp.navy, '#132644')),
    },
    type: {
      display: fontStack(st.display, fontStack(ft.display, 'system-ui, sans-serif')),
      body: fontStack(st.body, fontStack(ft.body, 'system-ui, sans-serif')),
      google: fontSpec(st.google) || fontSpec(ft.google),
      caps: !!(st.caps ?? ft.caps),          /* headings set in capitals, for a brand whose own headlines are */
    },
    logo: image(src.logo),
    logoDark: image(src.logoDark),
    logoWide: image(src.logoWide),
    logoWideOn: src.logoWideOn === 'accent' ? 'accent' : '',
    hero: image(src.hero),
    watermark: image(src.watermark),
    motif: image(src.motif),
    layers: layers(src.layers),                /* the mark split into the parts that move (tenant/motif_layers.py): the tide turns its sky and breaks its sea */
    scene: ['compass', 'tide', 'camera', ...PLAYS].includes(src.scene || f.scene) ? (src.scene || f.scene) : '',   /* a brand saved before its scene existed keeps the deployment's */   /* how the brand's mark moves in the band: flight (the default) or a compass settling */
    charm: CHARMS.includes(src.charm) ? src.charm : '',
    rider: !!src.rider,                      /* the charm also rides the marked point of a line chart: only for a brand that asks */   /* a small brand detail that turns up on hover: see settings.js CHARM */                 /* the brand's own mark, drifting across each page's band in the modern look */
    look: src.look === 'bright' ? 'bright' : src.look === 'modern' ? 'modern' : '',
    series: series && (series.light.length || series.dark.length) ? series : null,
  };
}

const ids = (list, max = 60) => (Array.isArray(list) ? list.filter(x => typeof x === 'string' && ID.test(x)).slice(0, max) : []);

/* View levels. An id is used as an attribute and a key, so it is a plain slug or the level
   is dropped. With nothing usable left, the build's own levels stand. */
export function roles(list, fallback) {
  const out = (Array.isArray(list) ? list : []).filter(r => r && typeof r === 'object' && typeof r.id === 'string' && ID.test(r.id))
    .slice(0, 40).map(r => {
      const level = {
        id: r.id,
        name: text(r.name, 60, r.id),
        titles: Array.isArray(r.titles) ? r.titles.filter(t => typeof t === 'string').map(t => t.slice(0, 60)).slice(0, 12) : [],
        rank: Number.isFinite(r.rank) ? Math.max(0, Math.min(100, r.rank)) : 0,
        scope: SCOPES.includes(r.scope) ? r.scope : 'own',
        money: MONEY.includes(r.money) ? r.money : 'none',
        approve: ids(r.approve, 12),
        note: text(r.note, 400),
      };
      if (Array.isArray(r.people)) level.people = r.people.filter(p => typeof p === 'string').map(p => p.slice(0, 120)).slice(0, 200);
      const deny = ids(r.deny), allow = ids(r.allow);
      if (deny.length) level.deny = deny;
      if (allow.length) level.allow = allow;
      return level;
    });
  return out.length ? out : fallback;
}

/* A saved or pasted setup, checked against what this build actually has. `base` is the
   build's own defaults: anything missing or wrong falls back to it. */
export function settings(data, base, cfg) {
  const d = { ...base, ...(data && typeof data === 'object' ? data : {}) };
  const known = cfg.industries.industries.map(i => i.id);
  if (!known.includes(d.industry)) return { ...base };   /* a setup for a company this build does not hold */
  d.theme = d.theme === 'dark' ? 'dark' : 'light';
  d.company = text(d.company, 120, base.company);
  d.productName = text(d.productName, 40, base.productName);
  d.brandKey = typeof d.brandKey === 'string' && /^[\w-]{1,40}$/.test(d.brandKey) ? d.brandKey : base.brandKey;
  d.brand = brand(d.brand, base.brand);
  d.roles = roles(d.roles, base.roles);
  if (!d.roles.some(r => r.id === d.role)) d.role = d.roles.some(r => r.id === base.role) ? base.role : d.roles[0].id;
  d.entity = typeof d.entity === 'string' && /^[\w*.-]{1,40}$/.test(d.entity) ? d.entity : '*';
  d.basis = typeof d.basis === 'string' && /^[a-z]{1,8}$/.test(d.basis) ? d.basis : base.basis;
  d.month = typeof d.month === 'string' && /^\d{4}-\d{2}$/.test(d.month) ? d.month : null;
  d.showDemoNote = base.showDemoNote ? d.showDemoNote !== false : false;
  d.kpiStrip = Array.isArray(d.kpiStrip) ? d.kpiStrip.filter(k => typeof k === 'string' && /^[A-Za-z0-9]{1,40}$/.test(k)).slice(0, 8) : base.kpiStrip;
  const flags = (o, keys) => Object.fromEntries(keys.filter(k => o && typeof o === 'object' && k in o).map(k => [k, !!o[k]]));
  d.modules = { ...base.modules, ...flags(d.modules, Object.keys(base.modules)) };
  const conns = (cfg.connectors.connectors || []).map(c => c.id);
  d.connectors = flags(d.connectors, conns);
  if (d.session && typeof d.session === 'object' && (d.session.kind === 'person' || d.session.kind === 'staff')) {
    d.session = { kind: d.session.kind, name: text(d.session.name, 80), title: text(d.session.title, 120), named: d.session.named === true };
  } else delete d.session;
  return d;
}
