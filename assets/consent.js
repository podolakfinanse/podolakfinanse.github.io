/* Podolak Finanse – zgoda na cookies + Google Analytics 4.
   GA ładuje się WYŁĄCZNIE po kliknięciu „Akceptuję”. Wybór zapisywany w localStorage.
   Ponowne otwarcie paska: dowolny element z atrybutem data-pf-cookies (np. w Polityce prywatności). */
(function () {
  'use strict';

  var GA_ID = 'G-XEX1LRBSKC'; // identyfikator pomiaru GA4 (Administracja → Strumienie danych)
  var KEY = 'pf-consent';     // 'granted' | 'denied'

  function read() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function save(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  var loaded = false;
  function loadGA() {
    if (loaded || !/^G-[A-Z0-9]+$/.test(GA_ID) || GA_ID === 'G-XXXXXXXXXX') return;
    loaded = true;
    window['ga-disable-' + GA_ID] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', GA_ID);
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    document.head.appendChild(s);
  }

  function clearGA() {
    window['ga-disable-' + GA_ID] = true;
    var host = location.hostname.replace(/^www\./, '');
    document.cookie.split(';').forEach(function (c) {
      var name = c.split('=')[0].trim();
      if (/^_ga/.test(name)) {
        ['', '; domain=' + host, '; domain=.' + host].forEach(function (d) {
          document.cookie = name + '=; Max-Age=0; path=/' + d;
        });
      }
    });
  }

  var css =
    '.pf-cc{position:fixed;left:16px;right:16px;bottom:16px;z-index:9999;max-width:760px;margin:0 auto;' +
    'border-radius:18px;border:1px solid rgba(201,216,255,.18);background:linear-gradient(160deg,rgba(20,28,50,.97),rgba(10,13,26,.97));' +
    'box-shadow:0 20px 60px rgba(0,0,0,.55);padding:20px 22px;display:flex;flex-wrap:wrap;align-items:center;gap:16px 20px;' +
    "font-family:'DM Sans',system-ui,sans-serif;font-size:14px;line-height:1.55;color:#A9B1C6}" +
    '.pf-cc p{margin:0;flex:1 1 320px;min-width:0}' +
    '.pf-cc strong{color:#FFFFFF;font-weight:600}' +
    '.pf-cc a{color:#C9D8FF}' +
    '.pf-cc-btns{display:flex;gap:10px;flex:1 1 auto;justify-content:flex-end}' +
    '.pf-cc button{min-height:46px;padding:0 20px;border-radius:12px;font:inherit;font-weight:700;font-size:14px;cursor:pointer;flex:1 1 0;white-space:nowrap}' +
    '.pf-cc .pf-cc-no{border:1px solid rgba(201,216,255,.3);background:transparent;color:#E8EEFF}' +
    '.pf-cc .pf-cc-yes{border:0;background:#E8EEFF;color:#05060C}' +
    '@media (max-width:560px){.pf-cc{left:12px;right:12px;bottom:12px;padding:18px}.pf-cc-btns{flex-basis:100%}}';

  var box = null;
  function hide() { if (box) { box.remove(); box = null; } }

  function show() {
    if (box) return;
    if (!document.getElementById('pf-cc-css')) {
      var st = document.createElement('style');
      st.id = 'pf-cc-css';
      st.textContent = css;
      document.head.appendChild(st);
    }
    box = document.createElement('div');
    box.className = 'pf-cc';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Zgoda na pliki cookies');
    box.innerHTML =
      '<p><strong>Pliki cookies.</strong> Za Twoją zgodą używam Google Analytics, żeby wiedzieć, ' +
      'które podstrony są odwiedzane. Bez zgody strona działa tak samo. ' +
      'Szczegóły w <a href="/polityka-prywatnosci/">Polityce prywatności</a>.</p>' +
      '<div class="pf-cc-btns">' +
      '<button type="button" class="pf-cc-no pf-ghost">Odrzucam</button>' +
      '<button type="button" class="pf-cc-yes pf-btn">Akceptuję</button>' +
      '</div>';
    box.querySelector('.pf-cc-yes').addEventListener('click', function () { save('granted'); hide(); loadGA(); });
    box.querySelector('.pf-cc-no').addEventListener('click', function () { save('denied'); hide(); clearGA(); });
    document.body.appendChild(box);
  }

  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest && e.target.closest('[data-pf-cookies]');
    if (t) { e.preventDefault(); show(); }
  });

  function init() {
    var v = read();
    if (v === 'granted') loadGA();
    else if (v !== 'denied') show();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
