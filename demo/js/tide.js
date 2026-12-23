/* The tide: a mark drawn from its own traced outlines, with the two things in it that move.
   brand.layers (tenant/motif_vector.py) carries the body, the sky and the sea as paths, the sun, the rays as
   measurements, the sea's lower and upper edges, and where the curl under the crest sits. Here the body and the
   sea hold still. The rays turn about the sun. The darker curl inside the sea is drawn fresh every frame as a wave:
   it comes in low, stands up, throws its lip forward, pitches over, breaks and runs out as wash, with the next one
   behind it, always standing on the sea's own lower edge (Matt, 2026-12-14: "like someone actually animated a
   crashing wave ... The lighter color needs to stay still ... The darker wave inside the lighter colored object is
   what moves"). The eye winks now and then. Everything is an SVG attribute set from one clock: no CSS transform on SVG content and nothing an
   engine has to interpret its own way. For someone who asked for less motion it is drawn once, as the mark is. */
const NS = 'http://www.w3.org/2000/svg';
let L = null, seq = 0;
export const set = layers => { L = layers || null; };
export const ready = () => !!L;

const el = (name, attrs, parent) => { const n = document.createElementNS(NS, name); for (const k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.appendChild(n); return n; };
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const f = n => n.toFixed(2);

export function mount(host) {
  if (!L || host.querySelector('svg.t-mark')) return;
  const id = 'tide' + (++seq), [W, H] = L.box, [cx, cy] = L.sun, R = L.rays, F = L.floor, C = L.curl;
  const svg = el('svg', { class: 't-mark', viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true', focusable: 'false' });
  const defs = el('defs', {}, svg);
  const mSky = el('mask', { id: id + 's', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: W, height: H }, defs);
  el('rect', { width: W, height: H, fill: '#fff' }, mSky);
  const rays = el('g', { stroke: '#000', 'stroke-width': f(R.w), 'stroke-linecap': 'round' }, mSky);
  for (let i = 0; i < R.n; i++) {
    const a = (R.a0 + i * 360 / R.n) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), in1 = R.r1 + R.w / 2, out = R.r2 - R.w / 2;
    el('line', { x1: f(cx + c * in1), y1: f(cy + s * in1), x2: f(cx + c * out), y2: f(cy + s * out) }, rays);
  }
  const mSea = el('mask', { id: id + 'w', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: W, height: H }, defs);
  el('rect', { width: W, height: H, fill: '#fff' }, mSea);
  const dark = el('path', { fill: '#000' }, mSea);
  el('path', { d: L.sky, fill: '#fff', 'fill-opacity': '.42', 'fill-rule': 'evenodd', mask: `url(#${id}s)` }, svg);
  el('path', { d: L.sea, fill: '#fff', 'fill-opacity': '.7', 'fill-rule': 'evenodd', mask: `url(#${id}w)` }, svg);
  /* the eye at a given closure (0 open, 1 shut): its upper and lower edges drawn toward the curve that runs between
     them, so shut it is a thin arc with the eye's own bend and tilt, never a flat line */
  function lid(shut) {
    const E = L.eye, n = E.top.length, up = [], dn = [];
    for (let i = 0; i < n; i++) {
      const x = E.x + i * E.step, mid = (E.top[i] + E.bot[i]) / 2, half = (E.bot[i] - E.top[i]) / 2;
      const thin = Math.min(half, .42 * Math.sin(Math.PI * (i + .5) / n) + .12), hh = half + (thin - half) * shut;
      up.push(`${f(x)} ${f(mid - hh)}`); dn.push(`${f(x)} ${f(mid + hh)}`);
    }
    return 'M' + up.join('L') + 'L' + dn.reverse().join('L') + 'Z';
  }
  /* the eye is a hole in the body that can close: every so often it narrows to a line and opens again */
  let eye = null;
  if (L.eye) {
    const mEye = el('mask', { id: id + 'e', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: W, height: H }, defs);
    el('rect', { width: W, height: H, fill: '#fff' }, mEye);
    eye = el('path', { fill: '#000' }, mEye);
    eye.setAttribute('d', lid(0));
  }
  el('path', Object.assign({ d: L.body, fill: '#fff', 'fill-rule': 'evenodd' }, eye ? { mask: `url(#${id}e)` } : {}), svg);
  host.appendChild(svg);

  const n = F.y.length, x0 = F.x, x1 = F.x + n - 1;
  const at = (arr, x) => { const i = Math.min(n - 1, Math.max(0, x - x0)), j = Math.floor(i), k = Math.min(n - 1, j + 1); return arr[j] + (arr[k] - arr[j]) * (i - j); };
  const H0 = C.base - C.top, RUN = 6.4, WAVES = 2, from = x0 + H0 * .6, to = x1 - H0 * 1.2, DEEP = H + 40;

  /* One breaker at phase u (0 coming in, 1 gone): a closed shape standing on the sea's lower edge. It is drawn
     the way an animator would key it, in five poses it moves between: a low swell, the wave standing up, the lip
     thrown forward into a barrel, the lip pitched down onto the water, and the wash running out. Each pose is
     thirteen points (four curves) in units of the curl's own height, forward to the right and up. */
  const POSES = [
    [0,   [-2.2,0, -1.1,.01, -.6,.16, 0,.18,   .3,.18, .5,.14, .7,.1,    .8,.08, .9,.05, 1,.03,     1.1,.01, 1.2,0, 1.4,0]],
    [.3,  [-2.4,0, -1.2,.02, -.6,.92, -.05,1,  .18,1.03, .3,.95, .36,.84, .3,.78, .22,.7, .2,.6,    .2,.3, .3,.05, .62,0]],
    [.56, [-2.6,0, -1.3,.03, -.7,1, -.1,1.05,  .4,1.08, .88,.86, .8,.5,   .74,.4, .56,.46, .42,.62, .14,.74, -.02,.12, .55,0]],
    [.72, [-2.9,0, -1.5,.03, -.8,.8, -.1,.82,  .5,.84, 1.2,.6, 1.25,.05,  1.2,.1, 1.1,.2, 1,.22,     .86,.26, .9,.02, 1.3,0]],
    [.86, [-3.6,0, -2,.02, -1,.3, 0,.32,       .6,.33, 1.2,.28, 1.7,.16,  1.9,.12, 2,.1, 2.1,.07,   2.3,.03, 2.5,0, 2.8,0]],
    [1,   [-3.8,0, -2,0, -1,.02, 0,.02,        .6,.02, 1.2,.02, 1.7,.01,  1.9,.01, 2,.01, 2.1,0,    2.3,0, 2.5,0, 2.8,0]],
  ];
  function breaker(u) {
    let i = 0; while (i < POSES.length - 2 && u > POSES[i + 1][0]) i++;
    const A = POSES[i], B = POSES[i + 1], k = ss(A[0], B[0], u);
    const xc = from + (to - from) * u;
    const room = Math.max(2, at(F.y, xc) - at(F.top, xc));
    const h = Math.min(H0 * 1.2, room * .74);
    const base = Math.max(at(F.y, xc - 2.5 * h), at(F.y, xc), at(F.y, xc + 1.2 * h)) + 1;
    const p = A[1].map((v, j) => v + (B[1][j] - v) * k);
    const X = j => f(xc + p[j * 2] * h), Y = j => f(base - p[j * 2 + 1] * h);
    if (Math.max(p[7], p[13]) < .03) return '';
    return `M${X(0)} ${DEEP}L${X(0)} ${Y(0)}`
      + `C${X(1)} ${Y(1)} ${X(2)} ${Y(2)} ${X(3)} ${Y(3)}C${X(4)} ${Y(4)} ${X(5)} ${Y(5)} ${X(6)} ${Y(6)}`
      + `C${X(7)} ${Y(7)} ${X(8)} ${Y(8)} ${X(9)} ${Y(9)}C${X(10)} ${Y(10)} ${X(11)} ${Y(11)} ${X(12)} ${Y(12)}`
      + `L${X(12)} ${DEEP}Z`;
  }
  /* the water between breakers is never flat: a low swell runs along the same edge */
  function swell(t) {
    let d = `M${x0 - 4} ${DEEP}`;
    for (let x = x0 - 4; x <= x1 + 4; x += 1.5) d += `L${f(x)} ${f(at(F.y, x) - 1.3 - .85 * Math.sin((x / 34 - t / 2.3) * Math.PI * 2) - .4 * Math.sin((x / 15 - t / 1.3) * Math.PI * 2))}`;
    return d + `L${x1 + 4} ${DEEP}Z`;
  }
  function draw(t) {
    let d = swell(t);
    for (let i = 0; i < WAVES; i++) d += breaker(((t / RUN + i / WAVES) % 1 + 1) % 1);
    dark.setAttribute('d', d);
    rays.setAttribute('transform', `rotate(${f((t * 360 / 70) % 360)} ${cx} ${cy})`);
    if (eye) {   // a wink: closed over a fifth of a second, held a beat, open again, about every nine seconds
      const w = (t + 6.4) % 9.3, shut = w < .22 ? ss(0, .22, w) : w < .34 ? 1 : w < .62 ? 1 - ss(.34, .62, w) : 0;
      if (shut !== eye.__s) { eye.__s = shut; eye.setAttribute('d', lid(shut)); }
    }
  }
  /* the mark as it is drawn: the curl where its maker put it */
  const still = () => { dark.setAttribute('d', breaker(.54)); };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { still(); return; }
  let last = 0;
  const tick = now => {
    if (!svg.isConnected) return;
    if (!document.hidden && now - last > 30) { last = now; draw(now / 1000); }
    requestAnimationFrame(tick);
  };
  draw(0); requestAnimationFrame(tick);
}
