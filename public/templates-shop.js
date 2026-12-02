/* Templates shop (/templates): Buy buttons open Stripe Checkout; the tab bar
   under each spreadsheet window switches between real screens of the file. */
(function () {
  document.addEventListener('click', async function (e) {
    var tab = e.target.closest('[data-tab]');
    if (tab) {
      var win = tab.closest('[data-win]'), i = tab.getAttribute('data-tab');
      win.querySelectorAll('[data-tab]').forEach(function (b) { b.classList.toggle('on', b === tab); });
      win.querySelectorAll('[data-shot]').forEach(function (s) { s.classList.toggle('on', s.getAttribute('data-shot') === i); });
      return;
    }
    var b = e.target.closest('[data-buy]');
    if (!b) return;
    e.preventDefault();
    b.disabled = true; var label = b.textContent; b.textContent = 'Opening secure checkout…';
    var tok = ''; try { tok = JSON.parse(localStorage.getItem('drmoneywise-session') || '{}').token || ''; } catch (x) { tok = ''; }
    var headers = { 'Content-Type': 'application/json' }; if (tok) headers['x-session-token'] = tok;
    try {
      var r = await fetch('/api/templates/checkout', { method: 'POST', headers: headers, body: JSON.stringify({ slug: b.getAttribute('data-buy') }) });
      var d = await r.json();
      if (!r.ok || !d.url) throw new Error(d.error || 'Please try again.');
      location.href = d.url;
    } catch (err) { b.disabled = false; b.textContent = label; alert('Sorry, checkout could not open: ' + err.message); }
  });
})();
