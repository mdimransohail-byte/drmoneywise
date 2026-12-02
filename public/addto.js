/* "Add to watchlist" / "Add to portfolio" buttons on company pages.
   Signed-in members: saved to their account (same as the homepage boxes).
   Visitors: saved on this device, like the homepage boxes do. */
(function () {
  var box = document.querySelector('[data-addto]');
  if (!box || box.dataset.ready) return; box.dataset.ready = '1';
  var ticker = box.dataset.ticker, name = box.dataset.name;
  var note = box.querySelector('.add-note'), form = box.querySelector('[data-addto-form]');
  var wBtn = box.querySelector('[data-addto-watch]'), pBtn = box.querySelector('[data-addto-port]');
  var token = '';
  try { token = JSON.parse(localStorage.getItem('drmoneywise-session') || '{}').token || ''; } catch (e) { token = ''; }
  var GUEST = 'drmoneywise-guest';
  function guest() { try { return JSON.parse(localStorage.getItem(GUEST) || '{}') || {}; } catch (e) { return {}; } }
  function saveGuest(g) { try { localStorage.setItem(GUEST, JSON.stringify(g)); } catch (e) { /* not saved */ } }
  function say(html, kind) { note.className = 'add-note ' + (kind || ''); note.innerHTML = html; }
  function api(path, body) {
    return fetch(path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', 'x-session-token': token }, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || 'please try again'); return d; }); });
  }
  var me = null;
  function lists() {
    if (!token) { var g = guest(); return Promise.resolve({ watchlist: g.guestWatchlist || [], portfolio: g.guestPortfolio || [] }); }
    if (me) return Promise.resolve(me);
    return api('/api/auth/me').then(function (d) { if (!d.user) { token = ''; return lists(); } me = { watchlist: d.user.watchlist || [], portfolio: d.user.portfolio || [] }; return me; });
  }
  function mark() {
    lists().then(function (l) {
      if (l.watchlist.indexOf(ticker) >= 0) { wBtn.textContent = '★ On your watchlist'; wBtn.classList.add('on'); }
      if (l.portfolio.some(function (h) { return h.ticker === ticker; })) { pBtn.textContent = '▤ In your portfolio'; pBtn.classList.add('on'); }
    }).catch(function () {});
  }
  mark();

  wBtn.addEventListener('click', function () {
    lists().then(function (l) {
      if (l.watchlist.indexOf(ticker) >= 0) { say(ticker + ' is already on your watchlist. <a href="/my/watchlist">View my watchlist →</a>', 'warn'); return; }
      var next = l.watchlist.concat([ticker]).slice(0, 20);
      if (!token) { var g = guest(); g.guestWatchlist = next; saveGuest(g); say('✓ ' + ticker + ' added on this device. <a href="/#join">Join free</a> to keep it and see the full analysis.', 'ok'); mark(); return; }
      return api('/api/member/watchlist', { tickers: next }).then(function (d) { me.watchlist = d.watchlist; say('✓ ' + ticker + ' added to your watchlist. <a href="/my/watchlist">View my watchlist →</a>', 'ok'); mark(); });
    }).catch(function (e) { say('Sorry, ' + ticker + ' could not be added: ' + e.message + '.', 'error'); });
  });

  pBtn.addEventListener('click', function () { form.hidden = !form.hidden; if (!form.hidden) form.querySelector('input').focus(); });
  box.querySelector('[data-addto-cancel]').addEventListener('click', function () { form.hidden = true; });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var shares = Number(form.shares.value) || null, buyPrice = Number(form.buyPrice.value) || null;
    var holding = { id: 'h' + Date.now().toString(36), ticker: ticker, name: name, shares: shares, buyPrice: buyPrice, cost: buyPrice ? String(buyPrice) : '', currency: 'USD' };
    lists().then(function (l) {
      var next = l.portfolio.concat([holding]).slice(0, 20);
      if (!token) { var g = guest(); g.guestPortfolio = next; saveGuest(g); form.hidden = true; form.reset(); say('✓ ' + ticker + ' added on this device. <a href="/#join">Join free</a> to keep it and see the health check.', 'ok'); mark(); return; }
      return api('/api/member/portfolio', { holdings: next }).then(function (d) { me.portfolio = d.portfolio; form.hidden = true; form.reset(); say('✓ ' + ticker + ' added to your portfolio. <a href="/my/portfolio">View my portfolio and health check →</a>', 'ok'); mark(); });
    }).catch(function (err) { say('Sorry, ' + ticker + ' could not be added: ' + err.message + '.', 'error'); });
  });
})();
