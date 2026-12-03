/* Loaded before anything else, as a plain script. index.html holds the shell hidden until
   the company's own skin is on (app.js `reveal()`). This lets it go early only if the
   Hub's own script fails, so an error is never a blank page. It is a file and not a
   script written into the page so the page's policy can refuse every inline script. */
(function () {
  var show = function () { document.documentElement.removeAttribute('data-boot'); };
  addEventListener('error', show, true);
  addEventListener('unhandledrejection', show);
  setTimeout(show, 30000);
})();
