// Menu button for the True Fit header: opens and closes the drawer, closes on Escape or after choosing a link.
(function () {
  function init(root) {
    var btn = root.querySelector('[data-tf-menu-toggle]');
    var panel = root.querySelector('[data-tf-menu]');
    if (!btn || !panel || btn.dataset.tfReady) return;
    btn.dataset.tfReady = '1';
    function set(open) {
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      panel.hidden = !open;
      root.classList.toggle('is-open', open);
    }
    btn.addEventListener('click', function () { set(panel.hidden); });
    panel.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !panel.hidden) { set(false); btn.focus(); }
    });
  }
  function boot() { document.querySelectorAll('[data-tf-header]').forEach(init); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  document.addEventListener('shopify:section:load', boot);
})();
