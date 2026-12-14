// Laadt de app-bestanden met het juiste versienummer (?v=…), zodat je na een update meteen de nieuwe versie krijgt.
//   <script src="laden.js"></script>                     → common.js + stijl.css (in de kop van elke pagina)
//   <script src="laden.js" data-laad="css"></script>      → alleen stijl.css
//   <script src="laden.js" data-laad="common"></script>   → alleen common.js
//   <script src="laden.js" data-pagina="kaart"></script>  → nav.js + de code van de pagina (kaart.js), onderaan
// Staat los in een bestand (niet in de pagina) zodat het beveiligingsbeleid geen code in pagina's hoeft toe te staan.
(function () {
  if (!window.APP_V) window.APP_V = (function () {
    var q = (location.search.match(/[?&]v=([\d.]+)/) || [])[1];
    try { if (q) localStorage.setItem('li2g.latestVersion', q); return q || localStorage.getItem('li2g.latestVersion') || '0'; }
    catch (e) { return q || String(Date.now()); }
  })();
  var me = document.currentScript, v = window.APP_V;
  var pagina = me && me.getAttribute('data-pagina'), laad = (me && me.getAttribute('data-laad')) || 'common+css';
  var js = function (f) { return '<script src="' + f + '?v=' + v + '"><\/script>'; };
  if (pagina) { document.write(js('nav.js') + js(pagina + '.js')); return; }
  document.write((laad.indexOf('common') >= 0 ? js('common.js') : '') + (laad.indexOf('css') >= 0 ? '<link rel="stylesheet" href="stijl.css?v=' + v + '">' : ''));
})();
