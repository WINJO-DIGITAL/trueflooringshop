// Phone-only "Book a Free Home Visit" bar. It slides up once the top of the page has scrolled away, and steps aside
// while someone types in a form, when the footer is on screen, and on pages that are already about booking.
(function () {
  var bar = document.querySelector('[data-tf-sticky]');
  if (!bar) return;
  var scrolled = false, typing = false, atFooter = false;
  function render() {
    var show = scrolled && !typing && !atFooter;
    bar.classList.toggle('is-visible', show);
    bar.setAttribute('aria-hidden', show ? 'false' : 'true');
    var link = bar.querySelector('a');
    if (link) link.tabIndex = show ? 0 : -1;
  }
  function onScroll() { scrolled = window.scrollY > 480; render(); }
  function isField(el) { return el && el.matches && el.matches('input, textarea, select'); }
  document.addEventListener('focusin', function (e) { typing = isField(e.target); render(); });
  document.addEventListener('focusout', function () { typing = false; render(); });
  window.addEventListener('scroll', onScroll, { passive: true });
  var footer = document.querySelector('footer');
  if (footer && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) { atFooter = entries[0].isIntersecting; render(); }).observe(footer);
  }
  onScroll();
})();
