/* The world's behavior (world.css carries its look).

   Three things, and each one is written so it cannot move content:

   1. The pointer light. The dot grid behind the page head lights in a circle
      around the pointer. One rAF per move at most, and all it writes is two
      custom properties on one element, so nothing reflows. No light follows the
      pointer across a panel or a card: Matt ruled that off the Launchpad
      (2026-10-06, *"i would remove the hover color on objects. that can be too
      much"*).

   2. The entrance. On a page's first draw the head arrives word by word and the
      figures and panels rise in a stagger. The stagger index is set here rather
      than in every page's markup, so one line reaches every page in the build.
      Never for a robot (navigator.webdriver), so the gate measures the settled
      page and a screenshot is never taken mid-animation.

   3. Sections settle in as they are scrolled to, below the first screen, and
      only after a real scroll. A page opened already scrolled would otherwise
      animate everything at once, which is the opposite of the point. */

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const robot = () => !!navigator.webdriver;

/* ------------------------------------------------------------------ pointer */

let ptr = null, frame = 0;

function light() {
  frame = 0;
  const deco = document.getElementById('deco');
  if (!ptr || !deco || reduced()) return;
  const r = deco.getBoundingClientRect();
  const inside = ptr.clientX >= r.left && ptr.clientX <= r.right
    && ptr.clientY >= r.top && ptr.clientY <= r.bottom;
  deco.classList.toggle('is-lit', inside);
  if (inside) {
    deco.style.setProperty('--mx', `${Math.round(ptr.clientX - r.left)}px`);
    deco.style.setProperty('--my', `${Math.round(ptr.clientY - r.top)}px`);
  }
}

/* ----------------------------------------------------------------- entrance */

/* Each word of the question in its own inline-block, carrying its position so
   the stagger reads left to right.

   ⛔ It walks TEXT NODES and leaves element children alone. The first cut read
   textContent and rebuilt the heading from it, which would have thrown away
   the <b> around every figure a verdict names. An element is kept whole and
   staggered as one unit, so "<b>$47.4M</b>" arrives as a single word rather
   than being taken apart.

   ⛔ And it reaches the VERDICT's heading, not only .page-title. Most pages in
   this build open on a verdict, so a splitter that knew only about .page-title
   did nothing on the pages people actually look at: Claude in Chrome saw no
   word-by-word entrance anywhere on the live site and was right. */
function splitTitle(host) {
  for (const h of host.querySelectorAll('.page-title, .verdict h2, .cm-h1')) {
    if (h.dataset.split) continue;
    let n = 0;
    for (const node of [...h.childNodes]) {
      if (node.nodeType === 1) {
        node.classList.add('w');
        node.style.setProperty('--w', String(n++));
        continue;
      }
      if (node.nodeType !== 3) continue;
      const frag = document.createDocumentFragment();
      for (const part of node.nodeValue.split(/(\s+)/)) {
        if (!part) continue;
        if (/^\s+$/.test(part)) { frag.append(part); continue; }
        const span = document.createElement('span');
        span.className = 'w';
        span.style.setProperty('--w', String(n++));
        span.textContent = part;
        frag.append(span);
      }
      node.replaceWith(frag);
    }
    h.dataset.split = '1';
  }
}

function index(host) {
  for (const set of [host.querySelectorAll('.strip > .strip-item'),
    host.querySelectorAll('.grid > *')]) {
    let n = 0;
    for (const el of set) el.style.setProperty('--i', String(n++));
  }
}

/* ------------------------------------------------------------------- settle */

let scrolled = false, watcher = null;

function watch(host) {
  if (!watcher) return;
  for (const el of host.querySelectorAll('.grid > *')) {
    /* Only what starts below the first screen: a section already on screen has
       nothing to settle into. */
    if (el.getBoundingClientRect().top < window.innerHeight + 120) continue;
    el.classList.add('settle');
    watcher.observe(el);
  }
}

/* --------------------------------------------------------------------- wire */

export function start() {
  addEventListener('pointermove', ev => {
    if (ev.pointerType === 'touch') return;
    ptr = ev;
    if (!frame) frame = requestAnimationFrame(light);
  }, { passive: true });
  document.addEventListener('pointerout', ev => {
    if (!ev.relatedTarget) document.getElementById('deco')?.classList.remove('is-lit');
  });

  addEventListener('scroll', () => {
    scrolled = true;
    document.body.classList.toggle('scrolled', window.scrollY > 8);
  }, { passive: true });

  if ('IntersectionObserver' in window && !reduced() && !robot()) {
    watcher = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (!e.isIntersecting || !scrolled) continue;
        e.target.classList.remove('settle');
        watcher.unobserve(e.target);
      }
    }, { rootMargin: '-10% 0px -8% 0px' });
  }
}

/* ------------------------------------------------------------------ counting
   The modern look's figures count up to their value when a page arrives (Matt, 2026-12-10: "making it
   feel really modern and interactive"). Only the number's own text is touched and the tile's width is
   held, so nothing reflows. A figure that has not changed since it was last counted is left alone, so
   an ordinary repaint does not set every number spinning again. */
const counted = new Map();
function count(host) {
  if (document.documentElement.dataset.look !== 'modern') return;
  const at = location.hash + '|' + ((host.querySelector('.ph') || {}).dataset || {}).pview + '|' + (document.querySelector('#bar .basis .on, #bar .basis [aria-pressed="true"]') || {}).textContent;
  host.querySelectorAll('.cm-v, .cm-strip .strip-value, .ph-hero strong, .ph-tile > b').forEach((el, i) => {
    const node = [...el.childNodes].find(n => n.nodeType === 3 && /\d/.test(n.nodeValue));
    if (!node) return;
    const full = node.nodeValue, key = at + '#' + i;
    if (counted.get(key) === full) return;
    const m = full.match(/^(\D*?)(\d[\d,]*)(\.\d+)?(.*)$/s);
    if (!m) return;
    const target = parseFloat((m[2] + (m[3] || '')).replace(/,/g, '')), dec = m[3] ? m[3].length - 1 : 0, comma = m[2].includes(',');
    if (!isFinite(target) || target === 0) return;
    el.style.minWidth = el.getBoundingClientRect().width + 'px'; el.dataset.counting = '1';
    const t0 = performance.now(), dur = 720;
    const fmt = v => { const s = v.toFixed(dec); return comma ? s.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : s; };
    const step = now => {
      /* a frame's own clock can read earlier than t0: unclamped, the first frame counted below zero ("$-49K", Momo 2026-12-15) */
      const k = Math.max(0, Math.min(1, (now - t0) / dur)), e = 1 - Math.pow(1 - k, 3);
      /* repainted while counting: the new paint starts its own count, and only a count that finished is remembered */
      if (!node.isConnected) return;
      if (k >= 1) counted.set(key, full);
      node.nodeValue = k >= 1 ? full : m[1] + fmt(target * e) + m[4];
      if (k < 1) requestAnimationFrame(step); else { el.style.minWidth = ''; delete el.dataset.counting; }
    };
    requestAnimationFrame(step);
  });
}

/* --------------------------------------------------------------------- band
   A brand may put its own mark in motion (brand.motif) and set its headlines in capitals (type.caps). The
   band at the top of each page then becomes a small scene in layers: drifting cloud, the page's first
   word ghosted huge behind the title, and the mark flying in formation at three depths with a turning
   propeller and a vapour trail. The layers arrive one after another when the page opens, hold station
   with a slow rise and fall, lean toward the pointer by their depth, and climb away as the page scrolls.
   Decoration only: absolutely placed inside the band, hidden from readers, and still (no pointer, no
   scroll, no loop) for anyone who asked for less motion. */
import { mount as tideMount } from './tide.js?v=d33d7d47ef';
import { mount as compassMount } from './compass.js?v=d33d7d47ef';
import { mount as partsMount } from './parts.js?v=d33d7d47ef';
import { mount as cameraMount } from './camera.js?v=d33d7d47ef';
const calmed = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let skyWired = false;
function band(host) {
  const root = document.documentElement;
  if (root.dataset.look !== 'modern' || !(root.dataset.motif || root.dataset.caps)) return;
  host.querySelectorAll('.cm-head, .page-head').forEach(h => {
    if (h.querySelector('.m-sky')) return;
    const t = h.querySelector('.cm-h1, h1');
    const word = root.dataset.caps && t ? (t.textContent.trim().split(/[\s,&]+/)[0] || '').slice(0, 14) : '';
    const sky = document.createElement('div'); sky.className = 'm-sky'; sky.setAttribute('aria-hidden', 'true');
    sky.innerHTML = '<span class="m-cloud c1"></span><span class="m-cloud c2"></span><span class="m-cloud c3"></span>'
      + (word ? '<span class="m-ghost"></span>' : '')
      + (root.dataset.motif ? '<div class="m-wing"><i class="m-plane p3"><b></b></i><i class="m-plane p2"><b></b></i><i class="m-plane p1"><b></b></i></div>' : '');
    if (word) sky.querySelector('.m-ghost').textContent = word;
    h.appendChild(sky);
    if (root.dataset.layers) root.dataset.scene === 'camera' ? cameraMount(sky.querySelector('.m-plane.p1 b'), sky) : (root.dataset.mark ? partsMount : root.dataset.scene === 'compass' ? compassMount : tideMount)(sky.querySelector('.m-plane.p1 b'));
    if (calmed()) return;
    let raf = 0;
    h.addEventListener('pointermove', ev => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const r = h.getBoundingClientRect();
        sky.style.setProperty('--mx', ((ev.clientX - r.left) / r.width - .5).toFixed(3));
        sky.style.setProperty('--my', ((ev.clientY - r.top) / r.height - .5).toFixed(3));
      });
    });
    h.addEventListener('pointerleave', () => { sky.style.setProperty('--mx', 0); sky.style.setProperty('--my', 0); });
  });
  if (skyWired || calmed()) return;
  skyWired = true;
  let tick = 0;
  const onScroll = ev => {
    if (tick) return;
    tick = requestAnimationFrame(() => {
      tick = 0;
      const el = ev.target === document ? document.scrollingElement : ev.target;
      const y = Math.min(600, (el && el.scrollTop) || 0);
      document.querySelectorAll('.m-sky').forEach(k => k.style.setProperty('--sy', y.toFixed(0)));
    });
  };
  addEventListener('scroll', onScroll, { passive: true, capture: true });
}

/* ------------------------------------------------------------------ tab icon
   Matt, 2026-12-10: "im a big fan of animated and interactive favicons. those little details set stuff
   apart". A brand with a charm plays it in the browser tab: the plane flies across the icon, the turtle
   walks through it, the camera flashes, the hard hat drops on. It plays when a page opens, when somebody
   comes back to the tab and when they point at the brand mark in the rail, then the tab goes back to the
   client's own icon. Drawn on a small canvas from the same glyph the hovers use; never for a robot or for
   anyone who asked for less motion. */
let iconBusy = false, iconAt = null, iconWired = false;
function tabIcon(force) {
  const root = document.documentElement, link = document.querySelector('link[rel="icon"]');
  if (!link || !root.dataset.charm || calmed() || navigator.webdriver || iconBusy || document.hidden) return;
  /* once for each page opened: the page is known by its title, which is in before the address changes */
  const here = (document.querySelector('#page .cm-h1, #page h1') || {}).textContent || location.hash;
  if (!force && iconAt === here) return;
  iconAt = here;
  const url = (root.style.getPropertyValue('--charm').trim().match(/^url\(["']?(.*?)["']?\)$/) || [])[1];
  if (!url) return;
  const css = getComputedStyle(root), plate = css.getPropertyValue('--navy').trim() || '#16202e', lift = css.getPropertyValue('--accent-lift').trim() || '#fff';
  const im = new Image();
  im.onload = () => {
    if (iconBusy) return;
    iconBusy = true;
    const rest = link.href, kind = root.dataset.charm, dur = kind === 'turtle' ? 1700 : kind === 'plane' ? 1100 : 900, t0 = performance.now();
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), w = 46, h = w * im.height / im.width, out = t => 1 - Math.pow(1 - t, 3);
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / dur);
      x.clearRect(0, 0, 64, 64);
      x.fillStyle = plate; x.beginPath(); x.roundRect(0, 0, 64, 64, 14); x.fill(); x.save(); x.clip();
      x.fillStyle = lift; x.globalAlpha = .9; x.fillRect(14, 52, 36 * out(k), 4); x.globalAlpha = 1;
      x.translate(32, 30);
      if (kind === 'plane') { x.translate(-70 + 140 * k, 26 - 52 * k); x.rotate(-.32 + .2 * Math.sin(k * Math.PI)); x.scale(.8 + .5 * k, .8 + .5 * k); }
      else if (kind === 'turtle') { x.translate(60 - 120 * k, 6 + Math.sin(k * 26) * 1.6); x.rotate(Math.sin(k * 26) * .07); x.scale(-1, 1); }
      else if (kind === 'camera') { const z = k < .5 ? .4 + 1.5 * k : 1.15 - .15 * (k - .5) * 2; x.scale(z, z); }
      else { const y = k < .6 ? -60 + 100 * (k / .6) * (k / .6) : -Math.abs(Math.sin((k - .6) / .4 * Math.PI)) * 9 * (1 - k); x.translate(0, y * .6); x.rotate(-.14 * out(k)); }
      x.drawImage(im, -w / 2, -h / 2, w, h);
      x.restore();
      if (kind === 'camera' && k > .42 && k < .62) { x.fillStyle = `rgba(255,255,255,${(1 - Math.abs(k - .52) / .1).toFixed(2)})`; x.beginPath(); x.roundRect(0, 0, 64, 64, 14); x.fill(); }
      link.href = c.toDataURL('image/png');
      if (k < 1) setTimeout(step, 55);
      else setTimeout(() => { link.href = rest; iconBusy = false; }, kind === 'plane' || kind === 'turtle' ? 80 : 900);
    };
    step();
  };
  im.src = url;
  if (iconWired) return;
  iconWired = true;
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(() => tabIcon(true), 250); });
  document.addEventListener('pointerover', ev => { if (ev.target.closest && ev.target.closest('.rail-mark, .rail-head')) tabIcon(true); });
}

/* --------------------------------------------------------------------- paper
   A printed page carries its own letterhead: the client's mark and name, who printed it and when. It is in
   the page only for print (modern.css hides it on screen), and it is rebuilt with each page drawn. */
function letterhead(host) {
  if (document.documentElement.dataset.look !== 'modern' || host.id !== 'page') return;
  host.querySelector('.print-head')?.remove();
  const mark = document.querySelector('#rail .rail-mark img, #rail .rail-logo');
  const [company, product] = document.title.split(' · ');
  const who = (document.querySelector('#rail .rail-foot b') || {}).textContent || '';
  const h = document.createElement('div'); h.className = 'print-head'; h.setAttribute('aria-hidden', 'true');
  const left = document.createElement('span'), right = document.createElement('span');
  if (mark && mark.src) { const im = new Image(); im.src = mark.src; im.alt = ''; left.appendChild(im); }
  const name = document.createElement('b'); name.textContent = company || ''; left.appendChild(name);
  if (product) { const pr = document.createElement('em'); pr.textContent = product; left.appendChild(pr); }
  const day = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  right.textContent = (who && !/owner|board|view/i.test(who) ? `Printed for ${who} · ` : 'Printed ') + day;
  h.append(left, right);
  host.prepend(h);
}

/* the phone view counts its figures the same way (phone.js arm) */
export function countUp(host) { if (!calmed() && !navigator.webdriver) count(host); }

/* Called by render() with the page's host element, after its markup is in. */
export function arm(host) {
  index(host);
  band(host);
  letterhead(host);
  tabIcon(false);
  /* Splitting the question into words is STRUCTURE, not motion: it changes no
     geometry, and doing it for a robot too means the gate measures the same
     DOM a person gets. Only the animation is withheld. */
  splitTitle(host);
  if (reduced() || robot()) return;
  host.classList.remove('enter');
  /* Reading a layout property between the two is what makes the browser start
     the animations again on a host that was already drawn once. */
  void host.offsetWidth;
  host.classList.add('enter');
  watch(host);
  count(host);
}
