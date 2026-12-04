// True Fit hero carousel. Works without JavaScript (first slide shows, no controls).
// Moves between slides unless the visitor pauses it, hovers or focuses it, or prefers reduced motion.
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  function setup(root) {
    if (root.dataset.tfReady === 'true') return;
    root.dataset.tfReady = 'true';

    var slides = root.querySelectorAll('.tf-carousel__slide');
    if (slides.length < 2) return;

    root.classList.add('tf-carousel--js');
    var dots = root.querySelectorAll('[data-tf-dot]');
    var toggle = root.querySelector('[data-tf-toggle]');
    var delay = (parseInt(root.dataset.autoplay, 10) || 0) * 1000;
    var index = 0;
    var timer = null;
    var paused = delay === 0 || reduce.matches;
    var hovered = false;

    function show(i) {
      index = (i + slides.length) % slides.length;
      slides.forEach(function (slide, n) {
        var on = n === index;
        slide.classList.toggle('is-active', on);
        slide.setAttribute('aria-hidden', on ? 'false' : 'true');
        if (on) slide.removeAttribute('inert');
        else slide.setAttribute('inert', '');
      });
      dots.forEach(function (dot, n) {
        if (n === index) dot.setAttribute('aria-current', 'true');
        else dot.removeAttribute('aria-current');
      });
    }

    function stop() {
      clearInterval(timer);
      timer = null;
    }

    function start() {
      stop();
      if (!paused && !hovered && !document.hidden) {
        timer = setInterval(function () { show(index + 1); }, delay);
      }
    }

    function label() {
      if (toggle) toggle.textContent = paused ? 'Play slideshow' : 'Pause slideshow';
    }

    if (toggle) {
      if (delay === 0) toggle.hidden = true;
      label();
      toggle.addEventListener('click', function () {
        paused = !paused;
        label();
        start();
      });
    }

    var prev = root.querySelector('[data-tf-prev]');
    var next = root.querySelector('[data-tf-next]');
    if (prev) prev.addEventListener('click', function () { show(index - 1); start(); });
    if (next) next.addEventListener('click', function () { show(index + 1); start(); });
    dots.forEach(function (dot, n) {
      dot.addEventListener('click', function () { show(n); start(); });
    });

    root.addEventListener('mouseenter', function () { hovered = true; stop(); });
    root.addEventListener('mouseleave', function () { hovered = false; start(); });
    root.addEventListener('focusin', function () { hovered = true; stop(); });
    root.addEventListener('focusout', function (event) {
      if (!root.contains(event.relatedTarget)) {
        hovered = false;
        start();
      }
    });
    document.addEventListener('visibilitychange', start);

    show(0);
    start();
  }

  function init(scope) {
    (scope || document).querySelectorAll('[data-tf-carousel]').forEach(setup);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { init(); });
  else init();
  document.addEventListener('shopify:section:load', function (event) { init(event.target); });
})();
