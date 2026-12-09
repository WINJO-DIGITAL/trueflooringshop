// Product card photo strip: keeps the "1 / 4" counter and the dots in step with the photo being shown.
(function () {
  function init(card) {
    var track = card.querySelector('.tf-pcard__track');
    if (!track || card.dataset.tfReady) return;
    card.dataset.tfReady = '1';
    var now = card.querySelector('[data-tf-now]');
    var dots = card.querySelectorAll('.tf-pcard__dot');
    var frame = 0;
    track.addEventListener('scroll', function () {
      if (frame) return;
      frame = requestAnimationFrame(function () {
        frame = 0;
        var i = Math.round(track.scrollLeft / Math.max(track.clientWidth, 1));
        if (now) now.textContent = i + 1;
        dots.forEach(function (d, n) { d.classList.toggle('is-on', n === i); });
      });
    }, { passive: true });
  }
  function boot() { document.querySelectorAll('[data-tf-pcard]').forEach(init); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  document.addEventListener('shopify:section:load', boot);
})();
