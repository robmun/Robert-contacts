/* Knoppenbalk, inlogbalk en versienummer voor alle pagina's. Laad dit na common.js. */
(() => {
  const items = [['./', '🔄 LinkedIn-sync'], ['contacten.html', '👥 Contacten'], ['verjaardagen.html', '🎂 Verjaardagen'], ['kaart.html', '🗺 Kaart'], ['aanvullen.html', '➕ Aanvullen'], ['herstel.html', '↩ Terugzetten']];
  let here = location.pathname.split('/').pop(); if (!here || here === 'index.html') here = './';
  const css = document.createElement('style');
  css.textContent = `
.appnav{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 10px}
.appnav a{flex:1 1 128px;display:flex;align-items:center;justify-content:center;gap:8px;padding:10px 12px;border-radius:10px;border:2px solid var(--acc);color:var(--acc);background:transparent;font-weight:600;font-size:16px;text-decoration:none;min-height:48px;text-align:center}
.appnav a:hover{background:var(--acc2)}
.appnav a:focus-visible{outline:3px solid var(--acc);outline-offset:2px}
.appnav a[aria-current=page]{background:var(--acc);color:#fff;cursor:default}
#sessionbar{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:8px 12px;margin:0 0 18px;font-size:15px}
#sessionbar .sb-who{font-weight:600}
#sessionbar .sb-st{color:var(--mut)}
#sessionbar .sb-err{color:var(--err)}
#sessionbar .sb-right{margin-left:auto;display:flex;gap:10px;align-items:center}
#sessionbar .sb-btn{font:inherit;font-size:15px;border-radius:8px;border:1px solid var(--acc);background:var(--acc);color:#fff;padding:6px 12px;cursor:pointer;min-height:38px}
#sessionbar .sb-btn.ghost{background:transparent;color:var(--acc)}
#sessionbar .sb-btn:disabled{opacity:.5}
#sessionbar .sb-link{font:inherit;font-size:15px;border:0;background:none;color:var(--mut);text-decoration:underline;cursor:pointer;padding:4px}`;
  document.head.appendChild(css);
  document.querySelectorAll('nav.appnav').forEach(n => {
    n.innerHTML = items.map(([h, t]) => `<a href="${h}"${h === here ? ' aria-current="page"' : ''}>${t}</a>`).join('');
    if (!document.getElementById('sessionbar')) { const bar = document.createElement('div'); bar.id = 'sessionbar'; n.after(bar); }
  });
  document.querySelectorAll('.ver').forEach(v => { v.textContent = 'versie ' + (window.App?.VERSION || ''); });
  // Nieuwste versie die deze browser ooit zag onthouden. Opent een pagina toch een oudere versie uit het
  // browsergeheugen, dan wordt die pagina één keer opnieuw opgevraagd (met het versienummer in het adres).
  const vnum = v => (v || '0').split('.').map(Number).reduce((s, x) => s * 1000 + (x || 0), 0);
  try {
    const mine = window.NAV_VERSION || '', seen = localStorage.getItem('li2g.latestVersion') || '';
    if (vnum(mine) > vnum(seen)) localStorage.setItem('li2g.latestVersion', mine);
    else if (vnum(seen) > vnum(mine) && !location.search.includes('v=' + seen)) {
      location.replace(location.pathname + '?v=' + seen + location.hash); return;
    }
  } catch (e) {}
  // Oude versie van common.js in het geheugen van de browser? Dan duidelijk melden in plaats van een lege balk.
  const bar = document.getElementById('sessionbar');
  if (!window.App?.Data || (window.NAV_VERSION && window.App.VERSION !== window.NAV_VERSION)) {
    if (bar) bar.innerHTML = '<span class="sb-err">Je browser gebruikt nog een oude versie van de app. Druk op <b>Ctrl+F5</b> om te vernieuwen. Helpt dat niet, controleer dan of <b>common.js</b> en <b>nav.js</b> op GitHub zijn bijgewerkt.</span>';
    return;
  }
  // Contacten laden uit de kopie in deze browser, en (als je ingelogd bent) bijwerken vanuit Google.
  // Even wachten tot het script van de pagina zelf zich heeft aangemeld.
  if (window.App) setTimeout(() => App.Data.init(), 0);
})();
