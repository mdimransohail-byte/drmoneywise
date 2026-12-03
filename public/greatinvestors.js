/* Great Investors Scorecard: look-up box on /great-investors.
   Sends the ticker to /api/great-investors/check (with the member's session)
   and shows the scorecard the server returns, plus checks left this month. */
(function () {
  var form = document.getElementById('giForm'); if (!form) return;
  var input = document.getElementById('giInput'), out = document.getElementById('giResult'), left = document.getElementById('giLeft');
  function token() { try { return localStorage.getItem('drmoneywise-session') || ''; } catch (e) { return ''; } }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function showLeft(a) {
    if (!a) { left.innerHTML = 'Companies in the table are free. <a href="/membership#join">Join free</a> to check 5 more a month.'; return; }
    if (a.limit === null) { left.textContent = 'Unlimited checks (admin).'; return; }
    left.innerHTML = '<b>' + a.left + '</b> of ' + a.limit + ' checks left this month' + (a.plan !== 'premium' && a.left < 3 ? ' · <a href="/membership#plans">Get more</a>' : '');
  }
  function call(t) {
    var h = {}; if (token()) h['x-session-token'] = token();
    return fetch('/api/great-investors/check' + (t ? '?ticker=' + encodeURIComponent(t) : ''), { headers: h }).then(function (r) { return r.json().then(function (d) { d.status = r.status; return d; }); });
  }
  call('').then(function (d) { showLeft(d.allowance); }).catch(function () {});
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var t = input.value.trim(); if (!t) return;
    out.innerHTML = '<div class="pf-loading">Scoring ' + esc(t.toUpperCase()) + '…</div>';
    call(t).then(function (d) {
      if (d.html) { out.innerHTML = d.html; showLeft(d.allowance); out.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      var extra = d.join ? ' <a class="button" href="/membership#join">Join free</a>' : d.upgrade ? ' <a class="button" href="/membership#plans">See plans</a>' : '';
      out.innerHTML = '<p class="note-box gi-msg">' + esc(d.error || 'Something went wrong. Please try again.') + extra + '</p>';
      if (d.allowance) showLeft(d.allowance);
    }).catch(function () { out.innerHTML = '<p class="note-box gi-msg">Something went wrong. Please try again.</p>'; });
  });
})();
