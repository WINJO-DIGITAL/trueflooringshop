// True Fit hero: a slow crossfade through real finished jobs. Without JavaScript the first photo shows and nothing moves.
// Respects reduced motion, and the pause button satisfies WCAG 2.2.2 (anything moving for over 5 seconds can be stopped).
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  function setup(root) {
    if (root.dataset.tfReady === 'true') return;
    root.dataset.tfReady = 'true';
    var slides = root.querySelectorAll('.tf-jobs__slide');
    if (slides.length < 2) return;
    var floorEl = root.querySelector('[data-tf-jobs-floor]');
    var placeEl = root.querySelector('[data-tf-jobs-place]');
    var pause = root.querySelector('[data-tf-jobs-pause]');
    var delay = (parseInt(root.dataset.autoplay, 10) || 0) * 1000;
    var index = 0, timer = null, paused = delay === 0 || reduce.matches;
    function show(i) {
      index = (i + slides.length) % slides.length;
      slides.forEach(function (s, n) { s.classList.toggle('is-active', n === index); });
      if (floorEl) floorEl.textContent = slides[index].dataset.floor;
      if (placeEl) placeEl.textContent = slides[index].dataset.place;
    }
    function stop() { clearInterval(timer); timer = null; }
    function start() {
      stop();
      if (!paused && !document.hidden) timer = setInterval(function () { show(index + 1); }, delay);
    }
    function label() {
      if (!pause) return;
      pause.setAttribute('aria-pressed', paused ? 'true' : 'false');
      pause.setAttribute('aria-label', paused ? 'Play room photos' : 'Pause room photos');
      pause.classList.toggle('is-paused', paused);
    }
    if (pause && delay > 0) { pause.hidden = false; label(); }
    if (pause) pause.addEventListener('click', function () { paused = !paused; label(); start(); });
    document.addEventListener('visibilitychange', start);
    root.classList.add('tf-jobs--js');
    start();
  }
  function init(scope) { (scope || document).querySelectorAll('[data-tf-jobs]').forEach(setup); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { init(); });
  else init();
  document.addEventListener('shopify:section:load', function (e) { init(e.target); });
})();
