/* A brand's own mark, moved part by part. brand.layers of kind "parts" (tenant/motif_parts.py) carries the mark's
   traced outlines, each named for its job, and a play says what the thing does in life:

     lantern   the gas lamp catches on the third try, then burns with a live flicker and gutters now and then
     pin       the pin drops and bounces, the county spreads out from where it lands, and a ring goes out
     brackets  the brackets open to let the word up, then draw in and out like a lens finding focus
     laurel    the branches grow up from the knot, the shield seats, and the leaves breathe
     fern      the frond unfurls leaf by leaf inside its viewfinder, then a breeze runs up it
     join      the pieces fly in from their own sides and lock together, and a pulse runs through them
     write     the word writes itself from left to right, and light runs along it
     roll      the wheel of a mark rolls in and settles, and takes a slow turn now and then
     eye       the eye opens, looks about and blinks
     trace     a pen draws the outline, then the ink fills in
     ring      a point of light draws the ring, the monogram comes up out of it, a sheen crosses the metal, it flicks over like a coin, then it all draws back out and begins again

   Every value is an SVG attribute set from one clock, so any engine draws it the same way. For someone who asked
   for less motion the finished mark is drawn once and left still. */
const NS = 'http://www.w3.org/2000/svg';
let L = null, uid = 0;
export const set = layers => { L = layers || null; };

const el = (name, attrs, parent) => { const n = document.createElementNS(NS, name); for (const k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.appendChild(n); return n; };
const clamp = x => Math.min(1, Math.max(0, x));
const out3 = x => 1 - Math.pow(1 - clamp(x), 3);
const io = x => { const t = clamp(x); return t * t * (3 - 2 * t); };
const back = (x, s = 1.5) => { const t = clamp(x) - 1; return 1 + t * t * ((s + 1) * t + s); };
const bounce = x => { const t = clamp(x), n = 7.5625, d = 2.75; return t < 1 / d ? n * t * t : t < 2 / d ? n * (t - 1.5 / d) ** 2 + .75 : t < 2.5 / d ? n * (t - 2.25 / d) ** 2 + .9375 : n * (t - 2.625 / d) ** 2 + .984375; };
const bump = (t, at, len) => Math.sin(Math.PI * clamp((t - at) / len));          // up and back once
const f = v => v.toFixed(3);

/* each play builds what it needs and returns draw(t), t in seconds since the band opened */
const PLAY = {
  lantern(svg, P, at, W, H) {
    const id = `lamp${++uid}`, defs = el('defs', {}, svg), g = el('radialGradient', { id }, defs);
    el('stop', { offset: '0', 'stop-color': '#ffd98a', 'stop-opacity': '.95' }, g); el('stop', { offset: '.35', 'stop-color': '#ffb64d', 'stop-opacity': '.38' }, g); el('stop', { offset: '1', 'stop-color': '#ff9d2e', 'stop-opacity': '0' }, g);
    const cy = at[1] - H * .09, glow = el('circle', { cx: at[0], cy, r: W * .82, fill: `url(#${id})` }, svg);
    const glass = P('glass', '#ffcf7a'), body = P('body', '#fff'), flame = P('flame', '#ffe9b8');
    return t => {
      const strike = bump(t, .45, .09) * .55 + bump(t, .8, .07) * .4 + bump(t, 1.0, .13) * .8, lit = io((t - 1.35) / .5);
      const live = 1 - .07 * (1 + Math.sin(t * 9.1)) * (.6 + .4 * Math.sin(t * 2.3)) - .05 * (1 + Math.sin(t * 23.7 + 1.3)) / 2;
      const u = t % 11.5, gutter = t > 5 ? .62 * bump(u, 6.1, .12) + .5 * bump(u, 6.32, .09) + .3 * bump(u, 6.5, .2) : 0;
      const v = clamp(lit * (live - gutter) + strike * (1 - lit));
      glow.setAttribute('opacity', f(v * .85)); glow.setAttribute('r', (W * (.72 + .12 * v)).toFixed(1));
      glass.forEach(n => n.setAttribute('fill-opacity', f(.06 + .5 * v)));
      body.forEach(n => n.setAttribute('fill-opacity', f(.34 + .2 * v)));
      flame.forEach((n, i) => {
        const s = Math.max(.01, v) * (1 + .09 * Math.sin(t * (7.3 + i * 1.9) + i * 2)), lean = 3.2 * Math.sin(t * 2.7 + i) + 1.6 * Math.sin(t * 6.1 + i * 2);
        n.setAttribute('fill-opacity', f(clamp(v * 1.5)));
        n.setAttribute('transform', `translate(${at[0]} ${at[1]}) skewX(${f(lean)}) scale(${f(.75 + .25 * s)} ${f(s)}) translate(${-at[0]} ${-at[1]})`);
      });
    };
  },
  pin(svg, P, at, W, H) {
    const wedges = P('wedge', '#fff'), ring = el('circle', { cx: at[0], cy: at[1], r: 1, fill: 'none', stroke: '#fff', 'stroke-width': W * .012 }, svg);
    const pin = P('pin', '#fff').concat(P('dot', '#fff')), n = wedges.length;
    return t => {
      const u = t % 9, hop = t > 5 ? bump(u, 6.2, .42) : 0, land = t < 5 ? t - .62 : u - 6.62;
      const y = -(1 - bounce(t / 1.05)) * H * .5 - hop * H * .1;
      pin.forEach(p => { p.setAttribute('fill-opacity', f(out3(t * 5))); p.setAttribute('transform', `translate(0 ${y.toFixed(1)})`); });
      const k = clamp(land / 1.5);
      ring.setAttribute('r', (W * (.03 + .55 * out3(k))).toFixed(1)); ring.setAttribute('stroke-opacity', f(land > 0 ? .7 * (1 - k) : 0));
      wedges.forEach((w, i) => {
        const e = back((t - .62 - i * .07) / .6, 1.1), wave = t > 5 ? bump(u, 6.66 + i * .05, .5) : 0, s = Math.max(.001, e) + .045 * wave;
        w.setAttribute('fill-opacity', f(out3((t - .62 - i * .07) * 5) * (.6 + .4 * wave)));
        w.setAttribute('transform', `translate(${at[0]} ${at[1]}) scale(${f(s)}) translate(${-at[0]} ${-at[1]})`);
      });
    };
  },
  brackets(svg, P, at, W, H) {
    const left = P('left', '#fff'), right = P('right', '#fff'), word = P('letter', '#fff');
    return t => {
      const u = t % 8, open = back((t - .35) / .8, 1.7), focus = t > 4 ? bump(u, 5, .7) - .55 * bump(u, 5.6, .55) : 0;
      const x = (1 - open) * W * .27 + focus * W * .032 - W * .006 * Math.sin(t * 1.2);
      left.forEach(n => { n.setAttribute('transform', `translate(${x.toFixed(2)} 0)`); n.setAttribute('fill-opacity', f(out3(t * 3))); });
      right.forEach(n => { n.setAttribute('transform', `translate(${(-x).toFixed(2)} 0)`); n.setAttribute('fill-opacity', f(out3(t * 3))); });
      word.forEach((n, i) => {
        const s = (t - .75 - i * .13) / .6;
        n.setAttribute('transform', `translate(0 ${((1 - back(s)) * H * .14 - bump(t > 4 ? u : 0, 5.1 + i * .09, .45) * H * .02).toFixed(2)})`); n.setAttribute('fill-opacity', f(out3(s) * .72));
      });
    };
  },
  laurel(svg, P, at, W, H) {
    const id = `laur${++uid}`, defs = el('defs', {}, svg), cx = W / 2, cy = H * .52, r = W * .3, arcs = [];
    /* a wide stroke drawn from the knot upward uncovers each branch as it goes */
    for (const s of [-1, 1]) {
      const m = el('mask', { id: id + (s < 0 ? 'l' : 'r'), maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: W, height: H }, defs);
      arcs.push(el('path', { d: `M${cx} ${cy + r} A${r} ${r} 0 0 ${s < 0 ? 1 : 0} ${cx} ${cy - r}`, fill: 'none', stroke: '#fff', 'stroke-width': W * .2, pathLength: 100, 'stroke-dasharray': '100 200', 'stroke-dashoffset': 100 }, m));
    }
    const seal = P('seal', '#fff'), left = P('left', '#fff', el('g', { mask: `url(#${id}l)` }, svg)), right = P('right', '#fff', el('g', { mask: `url(#${id}r)` }, svg)), shield = P('shield', '#fff');
    return t => {
      seal.forEach(n => n.setAttribute('fill-opacity', f(.34 * io(t / .8))));
      arcs.forEach(a => a.setAttribute('stroke-dashoffset', f(100 * (1 - io((t - .5) / 2.1)))));
      const sway = t > 2.4 ? io((t - 2.4) / 1.5) * 1.1 * Math.sin((t - 2.4) * .9) : 0;
      left.forEach(n => n.setAttribute('transform', `rotate(${f(sway)} ${at[0]} ${at[1]})`)); right.forEach(n => n.setAttribute('transform', `rotate(${f(-sway)} ${at[0]} ${at[1]})`));
      const e = back((t - .15) / .8, 1.3), glint = t > 4 ? bump(t % 7, 5, 1.3) : 0, c = [cx, H * .53];
      shield.forEach(n => { n.setAttribute('fill-opacity', f(out3((t - .15) * 2.4) * (.74 + .26 * glint))); n.setAttribute('transform', `translate(${c[0]} ${c[1]}) scale(${f(Math.max(.001, .7 + .3 * e))}) translate(${-c[0]} ${-c[1]})`); });
    };
  },
  ring(svg, P, at, W, H) {
    const id = `ring${++uid}`, defs = el('defs', {}, svg), [cx, cy] = at, r = P.r;
    const tone = (n, k, v) => { n.style.setProperty(k, v); return n; };
    /* the metal: the brand's own rose, light where the sheen stands */
    const metal = el('linearGradient', { id: `${id}m`, gradientUnits: 'userSpaceOnUse', x1: 0, y1: 0, x2: W, y2: H * .5 }, defs);
    const stops = [0, .5, 1].map((o, i) => tone(el('stop', { offset: o }, metal), 'stop-color', i === 1 ? '#fff' : 'color-mix(in srgb, var(--accent-lift) 82%, #fff)'));
    const halo = el('radialGradient', { id: `${id}h` }, defs);
    [[0, .95], [.25, .4], [1, 0]].forEach(([o, a]) => tone(el('stop', { offset: o, 'stop-opacity': a }, halo), 'stop-color', '#ffe9e2'));
    const box = { maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: W, height: H };
    const arc = el('path', { d: `M${cx} ${cy + r} A${r} ${r} 0 1 1 ${cx + .01} ${cy + r}`, fill: 'none', stroke: '#fff', 'stroke-width': W * .06, pathLength: 100, 'stroke-dasharray': '100 200' }, el('mask', { id: `${id}a`, ...box }, defs));
    const rise = el('rect', { x: 0, y: H, width: W, height: H * 1.2, fill: '#fff' }, el('mask', { id: `${id}b`, ...box }, defs));
    const coin = el('g', {}, svg), ring = P('ring', `url(#${id}m)`, el('g', { mask: `url(#${id}a)` }, coin)), mono = P('mono', `url(#${id}m)`, el('g', { mask: `url(#${id}b)` }, coin));
    const spark = el('circle', { r: W * .085, fill: `url(#${id}h)` }, svg);
    return t => {
      /* one loop: it draws in, the sheen crosses, it flicks over once like a coin from right to left, it draws back
         out the way it came, a breath, and again */
      const c = t % 6.9, p = c < 2.1 ? c : c < 5.1 ? 2.1 : Math.max(0, 2.1 - (c - 5.1) * 1.24);
      const turn = 2 * Math.PI * io((c - 3.6) / 1.15), wide = Math.max(.02, Math.abs(Math.cos(turn))), lean = -7 * Math.sin(turn);
      coin.setAttribute('transform', `translate(${cx} ${cy}) skewY(${f(lean)}) scale(${f(wide)} 1) translate(${-cx} ${-cy})`);
      const k = io((p - .05) / 1.45), a = Math.PI / 2 + 2 * Math.PI * k;
      arc.setAttribute('stroke-dashoffset', f(100 * (1 - k)));
      spark.setAttribute('cx', f(cx + r * Math.cos(a))); spark.setAttribute('cy', f(cy + r * Math.sin(a))); spark.setAttribute('opacity', f(bump(p, 0, 1.6)));
      rise.setAttribute('y', f(H * (1 - 1.05 * io((p - .75) / 1.3))));
      const x = -.35 + 1.7 * io((c - 2) / 1.5);      // the sheen, off the mark at both ends
      stops[0].setAttribute('offset', f(x - .22)); stops[1].setAttribute('offset', f(x)); stops[2].setAttribute('offset', f(x + .22));
      const o = f(.86 + .06 * Math.sin(t * 1.1));
      ring.concat(mono).forEach(n => n.setAttribute('fill-opacity', o));
    };
  },
  /* the five below suit any traced mark (tenant/motif_auto.py), so a prospect's demo moves its own logo */
  join(svg, P, at, W, H) {
    const parts = P('part', '#fff'), n = parts.length, far = Math.max(W, H) * .55;
    return t => {
      const u = t % 7.5;
      parts.forEach((p, i) => {
        const [x, y] = p.c, a = n === 1 ? 0 : Math.atan2(y - at[1], x - at[0]), wait = .15 + i * Math.min(.22, 1 / n), e = back((t - wait) / .85, 1.35);
        const beat = t > 3 ? bump(u, 4 + i * Math.min(.16, .8 / n), .6) : 0, d = (1 - e) * far + beat * W * .035;
        p.setAttribute('transform', `translate(${f(Math.cos(a) * d)} ${f(Math.sin(a) * d)})`);
        p.setAttribute('fill-opacity', f(out3((t - wait) * 2.6) * (.8 + .2 * beat)));
      });
    };
  },
  write(svg, P, at, W, H) {
    const id = `wr${++uid}`, defs = el('defs', {}, svg), box = { maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: W, height: H };
    const g = el('linearGradient', { id: `${id}g`, gradientUnits: 'userSpaceOnUse', x1: 0, y1: 0, x2: W * .16, y2: H * .04 }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff' }, g); el('stop', { offset: 1, 'stop-color': '#000' }, g);
    const pen = el('rect', { x: -W * 2, y: 0, width: W * 4, height: H, fill: `url(#${id}g)` }, el('mask', { id: `${id}m`, ...box }, defs));
    const s = el('linearGradient', { id: `${id}s`, gradientUnits: 'userSpaceOnUse', x1: 0, y1: 0, x2: W, y2: H * .3 }, defs);
    const sheen = [.72, 1, .72].map(o => el('stop', { 'stop-color': '#fff', 'stop-opacity': o }, s));
    P('part', `url(#${id}s)`, el('g', { mask: `url(#${id}m)` }, svg));
    return t => {
      g.setAttribute('gradientTransform', `translate(${f(-W * .18 + W * 1.2 * io((t - .2) / 1.9))} 0)`);
      const x = -.3 + 1.6 * io(((t % 6) - 2.3) / 1.5);
      sheen[0].setAttribute('offset', f(clamp(x - .2))); sheen[1].setAttribute('offset', f(clamp(x))); sheen[2].setAttribute('offset', f(clamp(x + .2)));
      pen.setAttribute('opacity', 1);
    };
  },
  roll(svg, P, at, W, H) {
    const g = el('g', {}, svg), parts = P('part', '#fff', g);
    return t => {
      const e = back((t - .1) / 1.5, 1.2), u = t % 9, turn = t > 4 ? 360 * io((u - 5) / 1.8) : 0;
      g.setAttribute('transform', `translate(${f((1 - e) * W * 1.15)} 0) rotate(${f((1 - e) * 270 - turn)} ${at[0]} ${at[1]})`);
      parts.forEach(p => p.setAttribute('fill-opacity', f(.88 * out3((t - .1) * 2.4))));
    };
  },
  eye(svg, P, at, W, H) {
    const lid = P('lid', '#fff'), iris = P('iris', '#fff');
    const to = (n, sx, sy, dx = 0, dy = 0) => n.setAttribute('transform', `translate(${f(at[0] + dx)} ${f(at[1] + dy)}) scale(${f(sx)} ${f(sy)}) translate(${-at[0]} ${-at[1]})`);
    return t => {
      const u = t % 7, blink = t > 2.5 ? Math.max(bump(u, 4.2, .28), bump(u, 4.62, .24)) : 0, open = Math.max(.04, back((t - .25) / .8, 1.1) * (1 - .94 * blink));
      const look = t > 1.6 ? W * .05 * (io((u - 1.7) / .35) - 2 * io((u - 2.6) / .4) + io((u - 3.5) / .35)) : 0;
      lid.forEach(p => { to(p, 1, open); p.setAttribute('fill-opacity', f(.86 * out3((t - .1) * 3))); });
      const k = back((t - .7) / .6, 1.6);
      iris.forEach(p => { to(p, Math.max(.001, k), Math.max(.001, k * Math.min(1, open * 1.1)), look); p.setAttribute('fill-opacity', f(out3((t - .7) * 3))); });
    };
  },
  trace(svg, P, at, W, H) {
    const parts = P('part', '#fff'), n = parts.length;
    parts.forEach(p => { p.setAttribute('pathLength', 100); p.setAttribute('stroke', '#fff'); p.setAttribute('stroke-width', f(Math.max(W, H) / 110)); p.setAttribute('stroke-dasharray', '100 200'); });
    return t => {
      parts.forEach((p, i) => {
        const s = t - .15 - i * Math.min(.18, 1.2 / n), ink = io((s - 1.1) / .8), glint = t > 4 ? bump(t % 7, 4.4 + i * Math.min(.12, .9 / n), .8) : 0;
        p.setAttribute('stroke-dashoffset', f(100 * (1 - io(s / 1.7)))); p.setAttribute('stroke-opacity', f(out3(s * 4) * (1 - ink)));
        p.setAttribute('fill-opacity', f(ink * (.8 + .2 * glint)));
      });
    };
  },
  fern(svg, P, at, W, H) {
    const frame = P('frame', '#fff'), g = el('g', {}, svg), stem = P('stem', '#fff', g), leaf = P('leaf', '#fff', g), n = leaf.length;
    return t => {
      const u = t % 9, snap = t > 5 ? bump(u, 6, .5) : 0;
      frame.forEach((p, i) => {
        const [x, y] = p.c, k = (1 - back((t - .1) / .9, 1.6)) * -.16 + snap * .07;
        p.setAttribute('transform', `translate(${f((W / 2 - x) * k)} ${f((H / 2 - y) * k)})`); p.setAttribute('fill-opacity', f(out3((t - .1) * 3) * (.62 + .38 * snap)));
      });
      stem.forEach(p => { p.setAttribute('transform', `translate(${at[0]} ${at[1]}) scale(${f(Math.max(.001, io((t - .3) / 1.2)))}) translate(${-at[0]} ${-at[1]})`); });
      leaf.forEach((p, i) => {
        const row = Math.floor(i / 2), side = i % 2 ? 1 : -1, s = (t - .55 - row * .11) / .85, e = back(s, 1.2), [x, y] = p.c;
        const air = io((t - 2.6) / 1.5) * (1.5 + row * .38) * Math.sin(t * 1.25 - row * .42);
        p.setAttribute('fill-opacity', f(out3(s * 2)));
        p.setAttribute('transform', `translate(${x} ${y}) rotate(${f((1 - e) * side * -62 + air)}) scale(${f(Math.max(.001, e))}) translate(${-x} ${-y})`);
      });
      g.setAttribute('transform', `rotate(${f(io((t - 2.6) / 1.5) * .9 * Math.sin(t * 1.25))} ${at[0]} ${at[1]})`);
    };
  },
};

export function mount(host) {
  if (!L || !PLAY[L.play] || host.querySelector('svg.t-mark')) return;
  const [W, H] = L.box, { at, parts } = L;
  const svg = el('svg', { class: 't-mark', viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true', focusable: 'false' });
  const P = (as, fill, into = svg) => parts.filter(p => p.as === as).map(p => { const n = el('path', { d: p.d, fill, 'fill-rule': 'evenodd' }, into); n.c = p.c; return n; });
  if (L.r) P.r = L.r;
  const draw = PLAY[L.play](svg, P, at, W, H);
  host.appendChild(svg);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { draw(L.play === 'ring' ? 3.5 : 3.9); return; }
  let t0 = 0, last = 0;
  const tick = now => {
    if (!svg.isConnected) return;
    if (!t0) t0 = now;
    if (!document.hidden && now - last > 15) { last = now; draw((now - t0) / 1000); }
    requestAnimationFrame(tick);
  };
  draw(0); requestAnimationFrame(tick);
}
