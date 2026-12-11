/* Knoppenbalk, inlogbalk en versienummer voor alle pagina's. Laad dit na common.js. */
(() => {
  const items = [['contacten.html', '👥 Contacten'], ['verjaardagen.html', '🎂 Verjaardagen'], ['kaart.html', '🗺 Kaart'], ['aanvullen.html', '➕ Aanvullen'], ['opschonen.html', '🧹 Opschonen'], ['linkedin.html', '🔄 LinkedIn-sync'], ['herstel.html', '↩ Terugzetten']];
  let here = location.pathname.split('/').pop(); if (!here || here === 'index.html') here = 'contacten.html';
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
#sessionbar.sb-login{display:block;padding:16px;border:2px solid var(--acc);background:color-mix(in srgb,var(--acc) 6%,var(--card))}
#sessionbar .sb-big{display:flex;align-items:center;justify-content:center;gap:12px;width:100%;max-width:420px;font:inherit;font-size:18px;font-weight:600;border-radius:12px;border:1px solid #dadce0;background:#fff;color:#1f1f1f;padding:12px 16px;min-height:54px;cursor:pointer;box-shadow:0 1px 3px rgba(0,0,0,.12)}
#sessionbar .sb-big svg{width:22px;height:22px;flex:none}
#sessionbar .sb-big:active{background:#f1f3f4}
#sessionbar .sb-why{margin:0 0 10px;font-size:16px;color:var(--fg)}
#sessionbar .sb-foot{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center;margin-top:10px}
#sessionbar .sb-link{font:inherit;font-size:15px;border:0;background:none;color:var(--mut);text-decoration:underline;cursor:pointer;padding:4px}
/* zoekveld met wisknop */
.sx{position:relative;display:flex;flex:1 1 220px;min-width:0}
.sx input{flex:1;width:100%;padding-right:42px!important}
.sx .sx-clear{position:absolute;right:4px;top:50%;transform:translateY(-50%);width:34px;height:34px;min-height:0;padding:0;border:0;border-radius:50%;background:var(--line);color:var(--fg);font-size:18px;line-height:1;cursor:pointer;display:none}
.sx.has .sx-clear{display:block}
input[type=search]::-webkit-search-cancel-button{-webkit-appearance:none;display:none}
/* routeknop met keuze */
details.route{display:inline-block;position:relative}
details.route summary{list-style:none;cursor:pointer;display:inline-flex;align-items:center;gap:4px;border:1px solid var(--line);border-radius:999px;padding:2px 10px;color:var(--acc);font-size:15px}
details.route summary::-webkit-details-marker{display:none}
details.route .routemenu{position:absolute;z-index:30;left:0;top:calc(100% + 4px);background:var(--card);border:1px solid var(--line);border-radius:10px;box-shadow:0 6px 20px rgba(0,0,0,.15);padding:4px;display:grid;min-width:170px}
details.route .routemenu a{padding:10px 12px;border-radius:8px;color:var(--fg);text-decoration:none;font-size:16px}
details.route .routemenu a:hover{background:var(--acc2)}
.chipbtn{display:inline-flex;align-items:center;gap:4px;border:1px solid var(--line);border-radius:999px;padding:2px 10px;color:var(--acc);font-size:15px;text-decoration:none}
/* iPhone en andere smalle schermen */
@media (max-width:600px){
  body{-webkit-text-size-adjust:100%}
  header{padding-top:max(10px,env(safe-area-inset-top))!important}
  header > p{display:none}
  header h1{font-size:24px!important;margin-bottom:6px!important}
  .appnav{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin-bottom:8px}
  .appnav a{font-size:12px;padding:5px 2px;min-height:48px;border-width:1.5px;border-radius:9px;gap:1px;flex-direction:column;line-height:1.15}
  #sessionbar{font-size:13.5px;padding:6px 10px;gap:4px 10px;margin-bottom:10px}
  #sessionbar .sb-right{margin-left:0;width:100%;justify-content:space-between}
  #sessionbar .sb-btn{font-size:14px;min-height:36px;padding:4px 10px}
  .card{padding:12px!important;border-radius:10px!important}
}`;
  document.head.appendChild(css);
  document.querySelectorAll('nav.appnav').forEach(n => {
    n.innerHTML = items.map(([h, t]) => `<a href="${h}"${h === here ? ' aria-current="page"' : ''}>${t}</a>`).join('');
    if (!document.getElementById('sessionbar')) { const bar = document.createElement('div'); bar.id = 'sessionbar'; n.after(bar); }
  });
  // Elk zoekveld krijgt rechts een × om het in één keer leeg te maken
  const enhance = inp => {
    if (inp.dataset.sx) return; inp.dataset.sx = '1';
    const w = document.createElement('span'); w.className = 'sx'; inp.parentNode.insertBefore(w, inp); w.appendChild(inp);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'sx-clear'; b.setAttribute('aria-label', 'Zoekveld leegmaken'); b.textContent = '×'; w.appendChild(b);
    const upd = () => w.classList.toggle('has', !!inp.value);
    inp.addEventListener('input', upd); upd();
    b.addEventListener('click', () => { inp.value = ''; inp.dispatchEvent(new Event('input', { bubbles: true })); upd(); inp.focus(); });
  };
  document.querySelectorAll('input[type=search]').forEach(enhance);
  new MutationObserver(() => document.querySelectorAll('input[type=search]:not([data-sx])').forEach(enhance)).observe(document.body, { childList: true, subtree: true });
  // Een open routemenu sluiten als je ergens anders tikt
  document.addEventListener('click', e => document.querySelectorAll('details.route[open]').forEach(d => { if (!d.contains(e.target)) d.removeAttribute('open'); }));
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
  // Automatisch bijwerken: bij het openen van de app, en elke keer dat je ernaar terugkeert (bijvoorbeeld via het
  // icoon op je beginscherm), kijkt de app op GitHub of er een nieuwere versie staat. Zo ja, dan laadt hij die meteen.
  // Ben je net iets aan het bewerken of aanvinken, dan verschijnt er eerst een balk, zodat er niets verloren gaat.
  let lastCheck = 0;
  const busy = () => !!document.querySelector('.fgrid, .sharebox, .form input, #list input[type=checkbox]:checked, .overlay:not([hidden])') || /…|Bezig/.test(document.getElementById('summary')?.textContent || '');
  const goTo = v => location.replace(location.pathname + '?v=' + v + location.hash);
  function banner(v) {
    if (document.getElementById('updbar')) return;
    const d = document.createElement('div'); d.id = 'updbar';
    d.style.cssText = 'position:fixed;left:12px;right:12px;top:max(10px,env(safe-area-inset-top));z-index:99;display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center;justify-content:space-between;background:#0a66c2;color:#fff;border-radius:12px;padding:10px 14px;font:16px system-ui,-apple-system,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.25)';
    d.innerHTML = `<span>Nieuwe versie ${v}</span><span style="display:flex;gap:8px;flex:none;white-space:nowrap"><button id="updLater" style="font:inherit;background:transparent;color:#fff;border:1px solid #fff;border-radius:8px;padding:6px 10px">Later</button><button id="updNow" style="font:inherit;background:#fff;color:#0a66c2;border:0;border-radius:8px;padding:6px 12px;font-weight:600">Bijwerken</button></span>`;
    document.body.appendChild(d);
    d.querySelector('#updNow').onclick = () => goTo(v);
    d.querySelector('#updLater').onclick = () => d.remove();
  }
  async function checkUpdate(resume) {
    if (Date.now() - lastCheck < 30000 || !/^https?:$/.test(location.protocol)) return; lastCheck = Date.now();
    try {
      const r = await fetch(location.pathname + '?check=' + Date.now(), { cache: 'no-store' });
      const m = r.ok && (await r.text()).match(/NAV_VERSION\s*=\s*'([\d.]+)'/);
      if (!m || vnum(m[1]) <= vnum(window.NAV_VERSION)) return;
      try { localStorage.setItem('li2g.latestVersion', m[1]); } catch (e) {}
      if (resume && busy()) banner(m[1]); else goTo(m[1]);
    } catch (e) {}   // geen internet: gewoon verder met deze versie
  }
  window.NAV_checkUpdate = r => { lastCheck = 0; return checkUpdate(r); };   // voor tests
  checkUpdate(false);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(true); });
  window.addEventListener('pageshow', e => { if (e.persisted) checkUpdate(true); });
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
