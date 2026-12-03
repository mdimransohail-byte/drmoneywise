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
  function token() { try { var v = localStorage.getItem('drmoneywise-session') || ''; try { var j = JSON.parse(v); return (j && j.token) || ''; } catch (e) { return v; } } catch (e) { return ''; } }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function showLeft(a) {
    if (!left) return;
    if (!a || a.plan === 'free') { left.textContent = ''; return; }
    if (a.limit === null) { left.textContent = 'You can score as many companies as you like.'; return; }
    left.innerHTML = '<b>' + a.left + '</b> of ' + a.limit + ' checks left this month.';
  }
  function call(t) {
    var h = {}; if (token()) h['x-session-token'] = token();
    return fetch('/api/great-investors/check' + (t ? '?ticker=' + encodeURIComponent(t) : ''), { headers: h }).then(function (r) { return r.json(); });
  }
  function score(t, scroll) {
    out.innerHTML = '<div class="pf-loading">Working out ' + esc(t.toUpperCase()) + '’s scores from its official filings…</div>';
    call(t).then(function (d) {
      if (d.html) { out.innerHTML = d.html; showLeft(d.allowance); if (scroll) out.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      var extra = (d.join || d.upgrade) ? ' To join, <a href="/membership">click here</a>.' : '';
      out.innerHTML = '<p class="note-box gi-msg">' + esc(d.error || 'Something went wrong. Please try again.') + extra + '</p>';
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
