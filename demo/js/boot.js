/* Loaded before anything else, as a plain script. index.html holds the shell hidden until
   the company's own skin is on (app.js `reveal()`). This lets it go early only if the
   Hub's own script fails, so an error is never a blank page. It is a file and not a
   script written into the page so the page's policy can refuse every inline script. */
(function () {
  /* Matt, 2026-12-07: "when i hard refresh the dashboard, it goes back to the original color and
     skin for a second". Before the settings are read there is nothing to paint with, so the first
     frame was the house grey and the house tab icon. The last brand applied is kept (ground,
     accent, tab icon, title, nothing else) and boot.js and the portal's door paint with it. */
  var paint = null;
  try { paint = JSON.parse(localStorage.getItem('hub.paint')); } catch (e) { /* no store */ }
  var col = /^(#[0-9a-f]{3,8}|rgba?\([0-9., %\/]+\)|color\(srgb [0-9. \/]+\))$/i;
  if (paint && typeof paint === 'object') {
    var root = document.documentElement;
    if (col.test(paint.bg || '')) root.style.setProperty('--boot-bg', paint.bg);
    if (col.test(paint.ring || '')) root.style.setProperty('--boot-ring', paint.ring);
    if (typeof paint.title === 'string') document.title = paint.title.slice(0, 120);
    if (typeof paint.icon === 'string' && /^data:image\/(png|svg\+xml)[;,]/.test(paint.icon)) {
      var put = function () { var l = document.querySelector('link[rel="icon"]'); if (l) l.href = paint.icon; return !!l; };
      if (!put()) document.addEventListener('DOMContentLoaded', put);
    }
  }
  var show = function () { document.documentElement.removeAttribute('data-boot'); };
  /* Only the Hub's own script failing lifts the hold. A host can add a script of its own to the
     page (Cloudflare adds its analytics beacon), the page's policy refuses it, and that refusal
     arrives here as an error: it used to uncover the shell before the brand was on, which is the
     blue page Matt saw on every hard refresh of the live portal (2026-12-07). A missing image or
     font is not a reason either. */
  addEventListener('error', function (e) {
    var t = e.target;
    if (t === window) return show();
    var src = t && t.tagName === 'SCRIPT' ? String(t.src || '') : '';
    if (src && src.indexOf(location.origin + '/') === 0) show();
  }, true);
  addEventListener('unhandledrejection', show);
  setTimeout(show, 30000);
})();
