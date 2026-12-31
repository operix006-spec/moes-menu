/* Static pages: cart counter, and live prices in case the menu changed after the page was built. */
(function () {
  try {
    var cart = JSON.parse(localStorage.getItem('moes_purebite_cart_v1') || '[]');
    var n = cart.reduce(function (s, i) { return s + (i.quantity || 1); }, 0);
    var badge = document.querySelector('.count');
    if (n && badge) { badge.textContent = n; badge.hidden = false; }
  } catch (e) {}

  // From an English page the order opens in English, unless the visitor already chose a language
  if (document.documentElement.lang === 'en') document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="/#"],a[href="/subscriptions"]');
    try { if (a && !localStorage.getItem('moe_lang')) localStorage.setItem('moe_lang', 'en'); } catch (err) {}
  });

  var cells = document.querySelectorAll('[data-p]');
  if (!cells.length) return;
  var refresh = function () {
    fetch('__DB__/rest/v1/products?select=id,basePrice', { headers: { apikey: '__KEY__' } })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        var price = {};
        rows.forEach(function (r) { price[r.id] = Number(r.basePrice); });
        cells.forEach(function (c) {
          var base = price[c.dataset.p];
          if (!(base > 0)) return;
          var now = String(Number((base + Number(c.dataset.d)).toFixed(2)));
          var old = c.textContent.match(/[\d.]+/);
          if (old && old[0] !== now) c.textContent = c.textContent.replace(old[0], now);
        });
      }).catch(function () {});
  };
  // Only when the visitor starts using the page, so the first view stays light
  var once = { once: true, passive: true };
  var started = false;
  var start = function () { if (!started) { started = true; refresh(); } };
  ['scroll', 'pointerdown', 'keydown'].forEach(function (name) { addEventListener(name, start, once); });
})();
