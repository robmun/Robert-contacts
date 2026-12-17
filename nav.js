/* Navigatie voor alle pagina's in "Liquid Glass"-stijl: zijbalk (laptop), zwevende tabbalk (iPhone),
   paneel "Meer", accountrondje, kleine kop bij scrollen. Laad dit na common.js. */
(() => {
  const SVG = {
    people: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="8" r="3.6"/><path d="M2.5 19c.6-3.6 3.2-5.6 6.5-5.6s5.9 2 6.5 5.6z"/><circle cx="17" cy="9" r="2.8" opacity=".55"/><path d="M15.6 13.6c3 .1 5.2 1.9 5.8 5.4h-4.2c-.2-2.1-.8-3.9-1.6-5.4z" opacity=".55"/></svg>',
    gift: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="3.5" y="10" width="17" height="10" rx="2.5"/><path d="M3.5 14.5c2 1.3 3.5 1.3 5.6 0s3.5-1.3 5.8 0 3.6 1.3 5.6 0M12 10V6.5M9 10V7.5M15 10V7.5"/><path d="M12 3.2c.9 1 .9 2 0 2.8-.9-.8-.9-1.8 0-2.8z" fill="currentColor"/></svg>',
    map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6z"/><path d="M9 4v14M15 6v14"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5.5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="18.5" cy="12" r="2"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 8v8M8 12h8"/></svg>',
    broom: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 3.5l-6 9M6 13h7l-1.5 7.5H5.5z"/><path d="M8 16.5l1 1M10.5 15.5l.5 1.5"/></svg>',
    li: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="3" width="18" height="18" rx="4" opacity=".18"/><path d="M7 10h2.4v7H7zM8.2 6.3a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6zM11 10h2.3v1c.4-.7 1.3-1.2 2.4-1.2 2.2 0 2.6 1.4 2.6 3.3V17h-2.4v-3.4c0-.8 0-1.9-1.2-1.9s-1.3.9-1.3 1.8V17H11z"/></svg>',
    undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.3-5.7L4 8.5M4 4v4.5h4.5"/></svg>',
    log: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M8.5 8h7M8.5 12h7M8.5 16h4"/></svg>',
    help: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.4M12 16.8v.1"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m20 20-4.8-4.8"/></svg>',
    qr: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.5"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1.5"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1.5"/><path d="M14 14h2.5v2.5H14zM18 18h2.5v2.5H18zM14 20.5h1.5M20.5 14v1.5" stroke-linecap="round"/></svg>',
    pulse: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l2.5-6 5 12 2.5-6h4"/></svg>',
    out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 4H6.5A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20H10M15 8l4 4-4 4M19 12H9"/></svg>',
    sync: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4"/></svg>',
    chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>'
  };
  const items = [['contacten.html', 'Contacten', 'people', 'je contacten zoeken, bekijken en bewerken'], ['verjaardagen.html', 'Verjaardagen', 'gift', 'wie er jarig is'], ['kaart.html', 'Kaart', 'map', 'je contacten op de kaart'],
    ['aanvullen.html', 'Aanvullen', 'plus', 'ontbrekende e-mail en nummers vinden'], ['opschonen.html', 'Opschonen', 'broom', 'dubbelen, nummers en adressen'], ['linkedin.html', 'LinkedIn-sync', 'li', 'eens per maand bijwerken'],
    ['herstel.html', 'Terugzetten', 'undo', 'uit een back-upbestand'], ['logboek.html', 'Logboek', 'log', 'wat de app veranderde, met terugdraaien']];
  let here = location.pathname.split('/').pop(); if (!here || here === 'index.html' || here === 'voorbeeld.html') here = 'contacten.html';
  const mainTabs = items.slice(0, 3), extra = items.slice(3);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const B = document.body;
  if (!document.querySelector('.wall')) B.prepend(el('div', 'wall', '<i></i><i></i><i></i>'));

  // zijbalk (laptop)
  const searchInput = () => document.querySelector('[data-dock-search]');
  const side = el('nav', 'side', `<a class="brand" href="contacten.html"><img src="icon-180.png" alt="">Robert Contacten</a>
    ${mainTabs.map(([h, t, i]) => `<a class="nv${h === here ? ' on' : ''}" href="${h}">${SVG[i]}${t}</a>`).join('')}<hr>
    ${extra.map(([h, t, i]) => `<a class="nv${h === here ? ' on' : ''}" href="${h}">${SVG[i]}${t}</a>`).join('')}<hr>
    <a class="nv" href="handleiding.html">${SVG.help}Handleiding</a>
    <div class="keys" id="navKeys" hidden><kbd>/</kbd> of <kbd>Ctrl</kbd>+<kbd>F</kbd> zoeken<br><kbd>Esc</kbd> zoekveld leeg</div>`);
  side.setAttribute('aria-label', "Pagina's"); B.prepend(side);

  // tabbalk + zoeken (iPhone)
  const dock = el('div', 'dock', `<div class="tabbar" role="tablist">${mainTabs.map(([h, t, i]) => `<a class="${h === here ? 'on' : ''}" href="${h}">${SVG[i]}<span>${t}</span></a>`).join('')}
      <button class="${extra.some(x => x[0] === here) ? 'on' : ''}" id="navMore">${SVG.more}<span>Meer</span></button></div>
    <button class="dockbtn" id="navSearch" aria-label="Zoeken" hidden>${SVG.search}</button>
    <div class="dsfield">${SVG.search}<input id="navQ" type="search" name="zoekterm" enterkeyhint="search" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" aria-label="Zoeken"><button class="x" id="navQx" aria-label="Zoeken sluiten">✕</button></div>`);
  B.append(dock);
  const meBtn = el('button', 'me', ''); meBtn.id = 'meBtn'; meBtn.setAttribute('aria-label', 'Account en synchroniseren'); B.append(meBtn);
  const scrim = el('div', 'scrim'), sheet = el('div', 'sheet'); sheet.setAttribute('role', 'dialog'); B.append(scrim, sheet);
  const h1 = document.querySelector('h1');
  const mini = el('div', 'mini-head', h1 ? [...h1.childNodes].filter(n => !(n.classList?.contains('ver'))).map(n => n.textContent).join('').trim() : ''); B.append(mini);
  // meldingen (inloggen, geen internet, bezig) onder de titel
  if (!document.getElementById('sessionbar')) { const bar = el('div'); bar.id = 'sessionbar'; const hd = document.querySelector('header'); if (hd) hd.after(bar); else B.prepend(bar); }

  // zoeken: de pagina wijst haar zoekveld aan met data-dock-search; de balk onderin typt daarin mee
  function wireSearch() {
    const inp = searchInput(); if (!inp) return;
    document.getElementById('navSearch').hidden = false; document.getElementById('navKeys').hidden = false;
    document.getElementById('navQ').placeholder = 'Zoeken';
    if (!inp.closest('.sx') && !inp.classList.contains('hide-phone')) inp.classList.add('hide-phone');
    if (inp.closest('.sx')) inp.closest('.sx').classList.add('hide-phone');
  }
  const navQ = document.getElementById('navQ');
  const push = v => { const inp = searchInput(); if (!inp) return; inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); };
  // iPhone: de zoekbalk zweeft boven het toetsenbord. Safari zet een vaste balk anders áchter het toetsenbord,
  // en schuift daarna de hele pagina omhoog, waardoor de lijst uit beeld raakt.
  const vv = window.visualViewport;
  const lift = () => { if (!vv) return; const kb = Math.max(0, innerHeight - (vv.offsetTop + vv.height));
    dock.style.transform = kb > 40 ? `translateY(${-kb + 6}px)` : ''; };
  if (vv) { vv.addEventListener('resize', lift); vv.addEventListener('scroll', lift); }
  const toTop = () => { if (dock.classList.contains('searching')) scrollTo(0, 0); };
  document.getElementById('navSearch').onclick = () => { dock.classList.add('searching'); navQ.value = searchInput()?.value || '';
    try { navQ.focus({ preventScroll: true }); } catch (e) { navQ.focus(); } scrollTo(0, 0); setTimeout(() => { scrollTo(0, 0); lift(); }, 350); };
  navQ.addEventListener('focus', () => setTimeout(() => { toTop(); lift(); }, 300));
  navQ.addEventListener('blur', () => setTimeout(lift, 300));
  navQ.addEventListener('input', () => { push(navQ.value); scrollTo(0, 0); });
  navQ.addEventListener('keydown', e => { if (e.key === 'Enter') navQ.blur(); });   // "zoek"-toets: toetsenbord weg, resultaten blijven
  document.getElementById('navQx').onclick = () => { navQ.value = ''; push(''); dock.classList.remove('searching'); navQ.blur(); dock.style.transform = ''; };
  addEventListener('keydown', e => {
    const inp = searchInput(); if (!inp || innerWidth < 900) return;
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
    if ((e.key === '/' && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f')) { e.preventDefault(); inp.focus(); inp.select?.(); }
    else if (e.key === 'Escape' && document.activeElement === inp) { inp.value = ''; inp.dispatchEvent(new Event('input', { bubbles: true })); }
  });

  // bij scrollen: tabbalk krimpt, kleine kop verschijnt
  let lastY = 0;
  addEventListener('scroll', () => { const y = scrollY; dock.classList.toggle('small', y > 60 && y > lastY); mini.classList.toggle('on', y > 70); lastY = y; }, { passive: true });

  // panelen
  const openSheet = html => { sheet.innerHTML = '<div class="grab"></div>' + html; sheet.classList.add('on'); scrim.classList.add('on'); };
  const closeSheet = () => { sheet.classList.remove('on'); scrim.classList.remove('on'); };
  window.NAV_sheet = { open: openSheet, close: closeSheet };
  scrim.onclick = closeSheet;
  let sy = null; sheet.addEventListener('touchstart', e => { sy = e.touches[0].clientY; }, { passive: true });
  sheet.addEventListener('touchend', e => { if (sy !== null && e.changedTouches[0].clientY - sy > 60) closeSheet(); sy = null; });
  sheet.addEventListener('click', e => { if (e.target.closest('#navCheck')) { runCheck(); return; } if (e.target.closest('[data-sb], a')) setTimeout(closeSheet, 50); });
  document.getElementById('navMore').onclick = () => openSheet(`<h4>Meer</h4>${extra.map(([h, t, i, d]) => `<a class="it" href="${h}">${SVG[i]}<span>${t}<small>${d}</small></span></a>`).join('')}
    <a class="it" href="handleiding.html">${SVG.help}<span>Handleiding</span></a>`);
  const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'zojuist' : m < 60 ? `${m} min geleden` : m < 1440 ? `${Math.round(m / 60)} uur geleden` : new Date(t).toLocaleDateString('nl-NL'); };
  meBtn.onclick = () => {
    const A = window.App; if (!A?.Data) return;
    const d = A.Data, logged = A.tokenValid(); let me = d.me; try { me = me || JSON.parse(A.lsGet('li2g.me') || 'null'); } catch (e) {}
    openSheet(`<h4>${(me?.name || 'Account').replace(/[<>&]/g, '')}</h4><div class="it" style="pointer-events:none">${SVG.sync}<span>${d.people ? d.people.length + ' contacten' : 'Nog geen contacten opgehaald'}
      <small>${d.syncedAt ? 'bijgewerkt ' + ago(d.syncedAt) : ''}${navigator.onLine === false ? ' · geen internet' : logged ? ' · ingelogd' : ' · niet ingelogd'}${A.VERSION ? ' · versie ' + A.VERSION : ''}</small></span></div>
      <div class="sb-acts">
      <button class="sb-btn pri" data-sb="sync">${SVG.sync}<span>${logged ? 'Synchroniseren' : 'Inloggen en synchroniseren'}</span></button>
      ${d.people ? `<a class="sb-btn" href="contacten.html#mijnkaart">${SVG.qr}<span>Mijn visitekaartje</span></a>` : ''}
      <button class="sb-btn" id="navCheck">${SVG.pulse}<span>Werkt alles? Controleren</span></button>
      ${d.people ? `<button class="sb-btn dng" data-sb="logout">${SVG.out}<span>Uitloggen en kopie wissen</span></button>` : ''}
      </div>`);
  };
  // controle: elk punt groen/oranje/rood met uitleg; met een schermafbeelding hiervan kan Robert laten zien wat er mis is
  const ICON = { ok: '✅', warn: '⚠️', err: '❌', na: '➖', busy: '⏳' };
  const runCheck = async () => {
    const A = window.App; if (!A?.selfCheck) return;
    const draw = (L, done) => {
      const bad = L.filter(x => x.st === 'err').length, warn = L.filter(x => x.st === 'warn').length;
      openSheet(`<h4>Werkt alles?</h4>
        <p class="chk-sum">${!done ? 'Bezig met controleren…' : bad ? `❌ ${bad} punt(en) werken niet${warn ? `, ⚠️ ${warn} om op te letten` : ''}.` : warn ? `⚠️ Alles werkt, met ${warn} punt(en) om op te letten.` : '✅ Alles werkt.'}</p>
        <ul class="chk">${L.map(x => `<li class="chk-${x.st}"><span class="ic">${ICON[x.st]}</span><span><b>${A.esc(x.naam)}</b><small>${A.esc(x.tekst)}</small></span></li>`).join('')}</ul>
        <p class="chk-dev">${A.esc(A.deviceLine())} · versie ${A.esc(A.VERSION)}</p>
        ${done ? '<button class="chk-again" id="navCheck">Opnieuw controleren</button>' : ''}`);
    };
    await A.selfCheck(L => draw(L, false)).then(L => draw(L, true));
  };
  setTimeout(wireSearch, 0);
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
  document.querySelectorAll('.ver').forEach(v => { v.textContent = window.App?.VERSION ? 'versie ' + App.VERSION : ''; });
  const vnum = v => (v || '0').split('.').map(Number).reduce((s, x) => s * 1000 + (x || 0), 0);
  // Automatisch bijwerken: bij het openen van de app, en elke keer dat je ernaar terugkeert (bijvoorbeeld via het
  // icoon op je beginscherm), kijkt de app in versie.json op GitHub of er een nieuwere versie is. Zo ja, dan laadt
  // hij die meteen (met het versienummer in het adres, zodat de browser alles vers ophaalt).
  // Ben je net iets aan het bewerken of aanvinken, dan verschijnt er eerst een balk, zodat er niets verloren gaat.
  let lastCheck = 0;
  const loaded = window.APP_V || '0';
  const busy = () => !!window.App?.Run?.active() || !!document.querySelector('.fgrid, .sharebox, .pastebox, .form input, #list input[type=checkbox]:checked, .overlay:not([hidden])') || /…|Bezig/.test(document.getElementById('summary')?.textContent || '');
  const goTo = v => location.replace(location.pathname + '?v=' + v + location.hash);
  function banner(v) {
    if (document.getElementById('updbar')) return;
    const d = document.createElement('div'); d.id = 'updbar';
    d.className = 'glass strong';
    d.style.cssText = 'position:fixed;left:12px;right:12px;max-width:460px;margin:0 auto;top:calc(env(safe-area-inset-top) + 10px);z-index:99;display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center;justify-content:space-between;border-radius:999px;padding:8px 8px 8px 18px;font:600 16px var(--font)';
    d.innerHTML = `<span>Nieuwe versie ${v}</span><span style="display:flex;gap:6px;flex:none;white-space:nowrap"><button id="updLater" class="ghost mini">Later</button><button id="updNow" class="mini">Bijwerken</button></span>`;
    document.body.appendChild(d);
    d.querySelector('#updNow').onclick = () => goTo(v);
    d.querySelector('#updLater').onclick = () => d.remove();
  }
  async function checkUpdate(resume) {
    if (Date.now() - lastCheck < 30000 || !/^https?:$/.test(location.protocol)) return; lastCheck = Date.now();
    try {
      const r = await fetch('versie.json?t=' + Date.now(), { cache: 'no-store' });
      const v = r.ok && String((await r.json()).versie || '');
      // versie.json is leidend: wijkt de geladen versie af (ouder, of een tussenstap), dan de juiste laden.
      // Staat die versie al in het adres, dan niet opnieuw laden (voorkomt een herhaling zonder eind).
      if (!v || v === loaded || new URLSearchParams(location.search).get('v') === v) return;
      try { localStorage.setItem('li2g.latestVersion', v); } catch (e) {}
      if (resume && busy()) banner(v); else goTo(v);
    } catch (e) {}   // geen internet: gewoon verder met deze versie
  }
  // Werken zonder internet: een service worker bewaart de app-bestanden, zodat de app ook zonder verbinding opent
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
  window.NAV_checkUpdate = r => { lastCheck = 0; return checkUpdate(r); };   // voor tests
  checkUpdate(false);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(true); });
  window.addEventListener('pageshow', e => { if (e.persisted) checkUpdate(true); });
  // common.js niet geladen? Dan duidelijk melden in plaats van een lege balk.
  const bar = document.getElementById('sessionbar');
  if (!window.App?.Data) {
    if (bar) bar.innerHTML = '<span class="sb-err">De app kon niet goed laden. Trek de pagina omlaag (iPhone) of druk op <b>Ctrl+F5</b>. Helpt dat niet, controleer dan of <b>common.js</b> en <b>nav.js</b> op GitHub staan.</span>';
    return;
  }
  // Contacten laden uit de kopie in deze browser, en (als je ingelogd bent) bijwerken vanuit Google.
  // Even wachten tot het script van de pagina zelf zich heeft aangemeld.
  if (window.App) setTimeout(() => App.Data.init(), 0);
})();
