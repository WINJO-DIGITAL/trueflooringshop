// True Fit room switcher. Without JavaScript the first room shows and the tabs stay hidden.
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  function setup(root) {
    if (root.dataset.tfReady === 'true') return;
    root.dataset.tfReady = 'true';
    var slides = root.querySelectorAll('.tf-room__slide');
    var tabs = root.querySelectorAll('[data-tf-room-tab]');
    if (slides.length < 2) return;
    root.classList.add('tf-room--js');
    var nameEl = root.querySelector('[data-tf-room-name]');
    var floorEl = root.querySelector('[data-tf-room-floor]');
    var pause = root.querySelector('[data-tf-room-pause]');
    var delay = (parseInt(root.dataset.autoplay, 10) || 0) * 1000;
    var index = 0, timer = null, paused = delay === 0 || reduce.matches;
    function show(i) {
      index = (i + slides.length) % slides.length;
      slides.forEach(function (s, n) { s.classList.toggle('is-active', n === index); });
      tabs.forEach(function (t, n) { t.setAttribute('aria-pressed', n === index ? 'true' : 'false'); });
      nameEl.textContent = slides[index].dataset.room;
      floorEl.textContent = slides[index].dataset.floor;
    }
    function stop() { clearInterval(timer); timer = null; }
    function start() {
      stop();
      if (!paused && !document.hidden) timer = setInterval(function () { show(index + 1); }, delay);
    }
    function label() {
      if (!pause) return;
      pause.textContent = paused ? 'Play' : 'Pause';
      pause.setAttribute('aria-label', paused ? 'Play room slideshow' : 'Pause room slideshow');
    }
    if (pause && delay > 0) { pause.hidden = false; label(); }
    if (pause) pause.addEventListener('click', function () { paused = !paused; label(); start(); });
    tabs.forEach(function (t, n) {
      t.addEventListener('click', function () { paused = true; label(); stop(); show(n); });
    });
    document.addEventListener('visibilitychange', start);
    show(0);
    start();
  }
  function init(scope) { (scope || document).querySelectorAll('[data-tf-room]').forEach(setup); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { init(); });
  else init();
  document.addEventListener('shopify:section:load', function (e) { init(e.target); });
})();
