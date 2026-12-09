// "Your looks": visitors pick up to 3 floors; the choice is kept in this browser and sent with the booking enquiry.
(function () {
  var KEY = 'tf-looks';
  var MAX = 3;
  function read() {
    try { var v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v.slice(0, MAX) : []; } catch (e) { return []; }
  }
  function write(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {} }
  var list = read();

  function render() {
    document.querySelectorAll('[data-tf-pick]').forEach(function (b) {
      var on = list.indexOf(b.dataset.tfPick) > -1;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      if (b.hasAttribute('data-tf-icon')) b.setAttribute('aria-label', (on ? 'Remove ' : 'Add ') + b.dataset.tfPick + (on ? ' from my looks' : ' to my looks'));
      else b.textContent = on ? 'Remove' : 'Add to my looks';
      b.disabled = !on && list.length >= MAX;
    });
    document.querySelectorAll('[data-tf-tray]').forEach(function (t) {
      t.hidden = false;
      t.querySelector('[data-tf-count]').textContent = list.length;
      t.querySelector('[data-tf-names]').textContent = list.length ? ': ' + list.join(', ') : '';
    });
    var field = document.getElementById('TfBooking-looks');
    if (field) field.value = list.join(', ');
    var note = document.getElementById('TfBooking-looks-note');
    if (note) { note.hidden = !list.length; note.textContent = list.length ? 'Looks for the visit: ' + list.join(', ') + '.' : ''; }
  }

  function init() {
    document.querySelectorAll('[data-tf-pick]').forEach(function (b) {
      b.hidden = false;
      if (b.dataset.tfReady) return;
      b.dataset.tfReady = '1';
      b.addEventListener('click', function () {
        var name = b.dataset.tfPick, i = list.indexOf(name);
        if (i > -1) list.splice(i, 1);
        else if (list.length < MAX) list.push(name);
        write(list);
        render();
      });
    });
    render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  document.addEventListener('shopify:section:load', init);
})();
