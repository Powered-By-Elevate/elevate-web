/* The camera: a little instant camera drawn in the brand's own colours, for a photographer (brand.scene "camera").
   It sways the whole time. Every seven seconds the lens comes out, the button goes down, the iris blinks, the
   flash pops with a burst and two sparkles, the camera kicks back, and a print slides out of the slot and develops
   into the brand's own mark (brand.logo) before dropping away (Matt, 2026-12-21: "a camera, that flashes and does
   a little tilt back and forth ... something cute and photography related but still impressive", and it has to
   loop). Every value is an SVG attribute set from one clock: no CSS transform on SVG content. For someone who
   asked for less motion it is drawn once, with the developed print showing. */
const NS = 'http://www.w3.org/2000/svg';
let LOGO = '';
export const set = logo => { LOGO = logo || ''; };
export const ready = () => !!LOGO;

const el = (n, a, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
const cl = x => Math.min(1, Math.max(0, x)), o3 = x => 1 - (1 - cl(x)) ** 3;
const io = x => { x = cl(x); return x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2; };
const back = x => { const t = cl(x) - 1, s = 1.7; return 1 + t * t * ((s + 1) * t + s); };
const bell = (x, a, b) => Math.sin(cl((x - a) / (b - a)) * Math.PI);
let seq = 0;

export function mount(host, glowHost) {
  if (!LOGO || !host || host.querySelector('svg.t-mark')) return;
  const css = getComputedStyle(document.documentElement), v = (k, d) => css.getPropertyValue(k).trim() || d;
  const acc = v('--accent', '#778648'), deep = v('--accent-deep', '#5E6B38'), lift = v('--accent-lift', '#93A163'), ink = v('--navy', '#2E2D2D');
  const id = 'cam' + (++seq), s = el('svg', { class: 't-mark', viewBox: '0 0 300 400', 'aria-hidden': 'true', focusable: 'false' }, host), d = el('defs', {}, s);
  const lg = (nm, stops) => { const g = el('linearGradient', { id: id + nm, x1: 0, y1: 0, x2: 0, y2: 1 }, d); stops.forEach(([o, c]) => el('stop', { offset: o, 'stop-color': c }, g)); };
  lg('b', [[0, '#fbf8ef'], [.55, '#efe8d6'], [1, '#d9cfb6']]);
  lg('t', [[0, '#f4efe1'], [1, '#dcd2ba']]);
  lg('f', [[0, '#fffdf3'], [1, '#e6e0c8']]);
  const rg = el('radialGradient', { id: id + 'g', cx: .38, cy: .34, r: .75 }, d);
  [[0, '#5d6650'], [.45, '#2a2f22'], [1, '#0e0f0c']].forEach(([o, c]) => el('stop', { offset: o, 'stop-color': c }, rg));
  el('rect', { x: 40, y: 92, width: 220, height: 150, rx: 30 }, el('clipPath', { id: id + 'cb' }, d));
  el('circle', { cx: 150, cy: 168, r: 30 }, el('clipPath', { id: id + 'ci' }, d));

  const rig = el('g', {}, s);
  /* the print sits behind the body, so it comes out of the slot */
  const print = el('g', { opacity: 0 }, rig);
  el('rect', { x: 88, y: -8, width: 124, height: 150, rx: 4, fill: '#fbfaf5' }, print);
  el('rect', { x: 96, y: 0, width: 108, height: 108, fill: '#f1f3ea' }, print);
  el('image', { href: LOGO, x: 104, y: 8, width: 92, height: 92, preserveAspectRatio: 'xMidYMid meet' }, print);
  const dev = el('rect', { x: 96, y: 0, width: 108, height: 108, fill: '#2b2a28' }, print);
  const devTint = el('rect', { x: 96, y: 0, width: 108, height: 108, fill: acc, opacity: 0 }, print);
  /* the body */
  el('rect', { x: 62, y: 70, width: 96, height: 40, rx: 12, fill: `url(#${id}t)` }, rig);
  el('rect', { x: 84, y: 78, width: 30, height: 16, rx: 5, fill: ink }, rig);
  const btn = el('ellipse', { cx: 226, cy: 89, rx: 14, ry: 7, fill: deep }, rig);
  el('rect', { x: 40, y: 92, width: 220, height: 150, rx: 30, fill: `url(#${id}b)` }, rig);
  const stripes = el('g', { 'clip-path': `url(#${id}cb)` }, rig);
  [[lift, 196], [acc, 206], [deep, 216]].forEach(([c, y]) => el('rect', { x: 40, y, width: 220, height: 10, fill: c }, stripes));
  el('rect', { x: 40, y: 226, width: 220, height: 16, fill: '#d9cfb6' }, stripes);
  el('rect', { x: 84, y: 236, width: 132, height: 5, rx: 2.5, fill: ink }, rig);
  el('rect', { x: 46, y: 98, width: 208, height: 3, rx: 1.5, fill: '#fff', opacity: .7 }, rig);
  /* the flash */
  el('rect', { x: 186, y: 106, width: 52, height: 28, rx: 7, fill: `url(#${id}f)`, stroke: '#cfc5aa', 'stroke-width': 2 }, rig);
  for (let i = 0; i < 5; i++) el('line', { x1: 192 + i * 10, y1: 110, x2: 192 + i * 10, y2: 130, stroke: '#d8d0b8', 'stroke-width': 1.2 }, rig);
  const lit = el('rect', { x: 186, y: 106, width: 52, height: 28, rx: 7, fill: '#fffef2', opacity: 0 }, rig);
  /* the lens */
  const lens = el('g', {}, rig);
  el('circle', { cx: 150, cy: 168, r: 58, fill: ink, stroke: '#4a4c40', 'stroke-width': 2 }, lens);
  const ring = el('circle', { cx: 150, cy: 168, r: 48, fill: 'none', stroke: '#6b7257', 'stroke-width': 5, 'stroke-dasharray': '3 5' }, lens);
  el('circle', { cx: 150, cy: 168, r: 40, fill: '#1b1c17' }, lens);
  el('circle', { cx: 150, cy: 168, r: 30, fill: `url(#${id}g)` }, lens);
  const iris = el('g', { 'clip-path': `url(#${id}ci)` }, lens), blades = [];
  for (let i = 0; i < 6; i++) blades.push(el('path', { d: 'M0 0 L60 0 L60 34 Z', fill: i % 2 ? '#3a3d2e' : '#45493a', stroke: '#111', 'stroke-width': 1 }, iris));
  el('ellipse', { cx: 138, cy: 156, rx: 9, ry: 6, fill: '#fff', opacity: .55, transform: 'rotate(-35 138 156)' }, lens);
  el('circle', { cx: 162, cy: 181, r: 3, fill: '#fff', opacity: .3 }, lens);
  /* the burst and the sparkles */
  const burst = el('g', { stroke: '#fffbe2', 'stroke-linecap': 'round', 'stroke-width': 4 }, rig), rays = [];
  for (let i = 0; i < 9; i++) { const a = (-160 + i * 20) * Math.PI / 180; rays.push([el('line', { opacity: 0 }, burst), Math.cos(a), Math.sin(a)]); }
  const star = 'M0 -10 Q1.5 -1.5 10 0 Q1.5 1.5 0 10 Q-1.5 1.5 -10 0 Q-1.5 -1.5 0 -10Z';
  const sparks = [[268, 70, 0], [34, 118, .12], [250, 150, .22]].map(([x, y, dl]) => [el('path', { d: star, fill: '#fffbe2', transform: `translate(${x} ${y}) scale(0)` }, rig), x, y, dl]);

  const draw = t => {
    const c = t % 7;
    const z = 1 + .09 * io((c - 1.3) / .5) - .09 * io((c - 5.6) / .8);
    lens.setAttribute('transform', `translate(150 168) scale(${z.toFixed(4)}) translate(-150 -168)`);
    ring.setAttribute('transform', `rotate(${(io((c - 1.3) / .6) * 120 - io((c - 5.6) / .8) * 120).toFixed(1)} 150 168)`);
    const shut = bell(c, 2.05, 2.4);
    blades.forEach((b, i) => { const a = i * 60, r = a * Math.PI / 180, R = 30 + 28 * (1 - shut);
      b.setAttribute('transform', `translate(${(150 + Math.cos(r) * R).toFixed(1)} ${(168 + Math.sin(r) * R).toFixed(1)}) rotate(${a + 120})`); });
    btn.setAttribute('cy', (89 + 3 * bell(c, 1.9, 2.15)).toFixed(1));
    const f = bell(c, 2.1, 2.6);
    lit.setAttribute('opacity', (f * .95).toFixed(2));
    if (glowHost) glowHost.style.setProperty('--flash', (f * .5).toFixed(2));
    const rb = cl((c - 2.1) / .55);
    rays.forEach(([ln, x, y]) => { const a = 14 + 40 * o3(rb), b = a + 18 * (1 - rb);
      ln.setAttribute('x1', (212 + x * a).toFixed(1)); ln.setAttribute('y1', (100 + y * a).toFixed(1));
      ln.setAttribute('x2', (212 + x * b).toFixed(1)); ln.setAttribute('y2', (100 + y * b).toFixed(1));
      ln.setAttribute('opacity', (rb > 0 && rb < 1 ? 1 - rb : 0).toFixed(2)); });
    sparks.forEach(([p, x, y, dl]) => p.setAttribute('transform', `translate(${x} ${y}) scale(${bell(c, 2.2 + dl, 2.9 + dl).toFixed(2)})`));
    const k = cl((c - 2.1) / 1.1), kick = c > 2.1 && c < 3.2 ? -7 * Math.sin(k * Math.PI * 2.5) * Math.exp(-3.2 * k) : 0;
    rig.setAttribute('transform', `translate(0 ${(3 * Math.sin(t * 2 * Math.PI / 1.75)).toFixed(2)}) rotate(${(4 * Math.sin(t * 2 * Math.PI / 3.5) + kick).toFixed(2)} 150 240)`);
    const fall = io((c - 5.4) / .9), y = 96 + 146 * back((c - 2.5) / .9);
    print.setAttribute('transform', `translate(${(14 * fall).toFixed(1)} ${(y + 60 * fall).toFixed(1)}) rotate(${(-4 * Math.sin(cl((c - 2.5) / 1.2) * Math.PI) + 10 * fall).toFixed(2)} 150 0)`);
    print.setAttribute('opacity', (c < 2.5 ? 0 : 1 - fall).toFixed(2));
    const dv = io((c - 3.3) / 1.9);
    dev.setAttribute('opacity', (1 - dv).toFixed(2));
    devTint.setAttribute('opacity', (Math.sin(dv * Math.PI) * .45).toFixed(2));
  };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { draw(5.3); return; }
  const t0 = performance.now();
  const tick = now => { if (!s.isConnected) return; if (!document.hidden) draw((now - t0) / 1000); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}
