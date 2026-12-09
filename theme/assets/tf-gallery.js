// "Floors We've Fitted": swipeable photo row with arrows (desktop) and position dots. Plain scrolling works without JavaScript.
(function () {
  function setup(root) {
    if (root.dataset.tfReady === 'true') return;
    root.dataset.tfReady = 'true';
    var scroller = root.querySelector('[data-tf-gallery-list]');
    var slides = root.querySelectorAll('[data-tf-slide]');
    var dots = root.querySelectorAll('[data-tf-dot]');
    var prev = root.querySelector('[data-tf-prev]');
    var next = root.querySelector('[data-tf-next]');
    var live = root.querySelector('[data-tf-live]');
    if (!scroller || slides.length < 2) return;
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    function nearest() {
      if (scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 2) return slides.length - 1;
      var best = 0, bestDistance = Infinity;
      slides.forEach(function (s, i) {
        var d = Math.abs(s.offsetLeft - scroller.offsetLeft - scroller.scrollLeft);
        if (d < bestDistance) { bestDistance = d; best = i; }
      });
      return best;
    }
    function update() {
      var i = nearest();
      dots.forEach(function (d, n) { d.classList.toggle('is-current', n === i); });
      if (prev) prev.disabled = i === 0;
      if (next) next.disabled = i === slides.length - 1;
      if (live) live.textContent = 'Photo ' + (i + 1) + ' of ' + slides.length;
    }
    function go(i) {
      i = Math.max(0, Math.min(slides.length - 1, i));
      scroller.scrollTo({ left: slides[i].offsetLeft - scroller.offsetLeft, behavior: reduce.matches ? 'auto' : 'smooth' });
    }
    var frame = 0;
    scroller.addEventListener('scroll', function () { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); }, { passive: true });
    if (prev) prev.addEventListener('click', function () { go(nearest() - 1); });
    if (next) next.addEventListener('click', function () { go(nearest() + 1); });
    dots.forEach(function (d, n) { d.addEventListener('click', function () { go(n); }); });
    root.classList.add('tf-gallery--js');
    update();
  }
  function init(scope) { (scope || document).querySelectorAll('[data-tf-gallery]').forEach(setup); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { init(); });
  else init();
  document.addEventListener('shopify:section:load', function (e) { init(e.target); });
})();
