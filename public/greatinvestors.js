/* Great Investors Scorecard.
   /great-investors: the look-up box (#giForm).
   /great-investors/<TICKER> for companies outside the published list:
   #giResult[data-ticker] loads the member's scorecard straight away.
   Both call /api/great-investors/check with the member's session; the
   server works out the scores and checks the monthly allowance. */
(function () {
  var form = document.getElementById('giForm'), input = document.getElementById('giInput');
  var out = document.getElementById('giResult'), left = document.getElementById('giLeft');
  if (!out) return;
  function token() { try { return localStorage.getItem('drmoneywise-session') || ''; } catch (e) { return ''; } }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function showLeft(a) {
    if (!left) return;
    if (!a || a.plan === 'free') { left.innerHTML = 'Published scores are free for everyone. <a href="/membership#plans">Regular</a>: 15 more companies a month · <a href="/membership#plans">Premium</a>: unlimited.'; return; }
    if (a.limit === null) { left.textContent = 'Unlimited checks with your plan.'; return; }
    left.innerHTML = '<b>' + a.left + '</b> of ' + a.limit + ' checks left this month' + (a.left < 4 ? ' · <a href="/membership#plans">Premium: unlimited</a>' : '');
  }
  function call(t) {
    var h = {}; if (token()) h['x-session-token'] = token();
    return fetch('/api/great-investors/check' + (t ? '?ticker=' + encodeURIComponent(t) : ''), { headers: h }).then(function (r) { return r.json(); });
  }
  function score(t, scroll) {
    out.innerHTML = '<div class="pf-loading">Working out ' + esc(t.toUpperCase()) + '’s scores from its official filings…</div>';
    call(t).then(function (d) {
      if (d.html) { out.innerHTML = d.html; showLeft(d.allowance); if (scroll) out.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      var extra = d.join ? ' <a class="button" href="/membership#plans">See plans</a> <a class="button ghost" href="/membership#join">Sign in</a>' : d.upgrade ? ' <a class="button" href="/membership#plans">See plans</a>' : '';
      out.innerHTML = '<div class="note-box gi-msg"><p>' + esc(d.error || 'Something went wrong. Please try again.') + '</p>' + extra + '</div>';
      showLeft(d.allowance);
    }).catch(function () { out.innerHTML = '<p class="note-box gi-msg">Something went wrong. Please try again.</p>'; });
  }
  if (out.dataset.ticker) { score(out.dataset.ticker, false); return; }
  call('').then(function (d) { showLeft(d.allowance); }).catch(function () {});
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    var t = input.value.trim(); if (t) score(t, true);
  });
})();
