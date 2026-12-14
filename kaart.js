// Code van kaart.html (los bestand, zodat het beveiligingsbeleid geen code in de pagina hoeft toe te staan)
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
/* ---------- kaart ---------- */
const map = L.map('map', { preferCanvas: true }).setView([52.2, 5.3], 7);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
}).addTo(map);

/* ---------- waar ben ik? knop met GPS ---------- */
// Eerste tik: je plek als blauwe stip (met een cirkel voor de nauwkeurigheid) en de kaart erheen.
// Volgende tik: terug naar je plek als je bent weggeschoven, anders zet je het weer uit.
// Je locatie blijft in je telefoon of computer; hij wordt nergens naartoe gestuurd.
let geoWatch = null, meDot = null, meAcc = null, geoFirst = false;
const LocBtn = L.Control.extend({ options: { position: 'topleft' }, onAdd() {
  const b = L.DomUtil.create('button', 'locbtn'); b.type = 'button'; b.title = 'Waar ben ik?'; b.setAttribute('aria-label', 'Waar ben ik?');
  b.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5l8.5 19-8.5-4-8.5 4z" transform="rotate(45 12 12)"/></svg>';
  L.DomEvent.disableClickPropagation(b); L.DomEvent.on(b, 'click', locate); return b; } });
map.addControl(new LocBtn());
function stopLocate() { if (geoWatch !== null) navigator.geolocation.clearWatch(geoWatch); geoWatch = null; meDot?.remove(); meAcc?.remove(); meDot = meAcc = null; document.querySelector('.locbtn')?.classList.remove('on', 'wait'); }
function locate() {
  const b = document.querySelector('.locbtn');
  if (geoWatch !== null) {
    if (meDot && map.getCenter().distanceTo(meDot.getLatLng()) > 40) map.setView(meDot.getLatLng(), Math.max(map.getZoom(), 14)); else stopLocate();
    return;
  }
  if (!navigator.geolocation) { alert('Deze browser kan je locatie niet bepalen.'); return; }
  b.classList.add('wait'); geoFirst = true;
  geoWatch = navigator.geolocation.watchPosition(pos => {
    const ll = [pos.coords.latitude, pos.coords.longitude], r = Math.min(pos.coords.accuracy || 0, 2000);
    try { localStorage.setItem('li2g.pos', JSON.stringify({ lat: ll[0], lon: ll[1], t: Date.now() })); } catch (e) {} // voor 'km van je' op de contactkaart
    b.classList.remove('wait'); b.classList.add('on');
    if (!meDot) {
      meAcc = L.circle(ll, { radius: r, color: '#0a7cff', weight: 1, opacity: .5, fillColor: '#0a7cff', fillOpacity: .12, interactive: false }).addTo(map);
      meDot = L.marker(ll, { icon: L.divIcon({ className: 'medot', iconSize: [22, 22] }), zIndexOffset: 1000, interactive: false, keyboard: false }).addTo(map);
    } else { meDot.setLatLng(ll); meAcc.setLatLng(ll).setRadius(r); }
    if (geoFirst) { map.setView(ll, Math.max(map.getZoom(), 14)); geoFirst = false; }
  }, err => {
    stopLocate();
    alert(err.code === 1 ? 'Je hebt (nog) geen toestemming gegeven om je locatie te gebruiken.\n\nOp de iPhone: Instellingen → Privacy en beveiliging → Locatievoorzieningen → Safari-websites → "Bij gebruik van app". Tik daarna opnieuw op de knop.'
      : 'Je locatie kon niet worden bepaald. Probeer het buiten of bij een raam nog eens.');
  }, { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 });
}
const cluster = L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 45 });
map.addLayer(cluster);

/* ---------- adressen omzetten naar coördinaten ---------- */
// Nederlandse adressen: PDOK Locatieserver (Kadaster, gratis). Buitenland: OpenStreetMap Nominatim (max 1 per seconde).
// Er gaat alleen de adrestekst naartoe, geen naam. Resultaten worden in deze browser onthouden.
const GEO_KEY = 'li2g.geo';
let geo = {};
try { geo = JSON.parse(localStorage.getItem(GEO_KEY) || '{}') || {}; } catch (e) {}
const saveGeo = () => { try { localStorage.setItem(GEO_KEY, JSON.stringify(geo)); } catch (e) {} };
const clean = s => (s || '').replace(/\s+/g, ' ').trim();
function addrText(a) { return clean(App.addrText(a)); }
function isDutch(a) {
  const c = (a.countryCode || '').toUpperCase(), n = (a.country || '').toLowerCase();
  if (c) return c === 'NL';
  if (n) return /nederland|netherlands|holland|^nl$/.test(n);
  return /\b\d{4}\s?[a-z]{2}\b/i.test(a.postalCode || a.formattedValue || '');
}
async function pdok(q) {
  const r = await fetch('https://api.pdok.nl/bzk/locatieserver/search/v3_1/free?rows=1&fl=centroide_ll,type,weergavenaam&q=' + encodeURIComponent(q));
  if (!r.ok) throw new Error('PDOK ' + r.status);
  const doc = (await r.json()).response?.docs?.[0];
  const m = doc?.centroide_ll?.match(/POINT\(([-\d.]+) ([-\d.]+)\)/);
  return m ? { lat: +m[2], lon: +m[1], exact: doc.type === 'adres' } : null;
}
let lastNom = 0;
async function nominatim(q) {
  const wait = lastNom + 1100 - Date.now(); if (wait > 0) await sleep(wait);
  lastNom = Date.now();
  const r = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=' + encodeURIComponent(q), { headers: { 'Accept-Language': 'nl' } });
  if (!r.ok) throw new Error('Nominatim ' + r.status);
  const d = (await r.json())[0];
  return d ? { lat: +d.lat, lon: +d.lon, exact: ['house', 'building'].includes(d.addresstype) || d.type === 'house' } : null;
}
async function geocode(a) {
  const q = addrText(a); if (!q) return null;
  const key = q.toLowerCase();
  if (geo[key]) return geo[key].fail ? null : geo[key];
  let res = null;
  try {
    if (isDutch(a)) {
      res = await pdok([a.streetAddress, a.postalCode, a.city].map(clean).filter(Boolean).join(' ') || q);
      if (!res) res = await nominatim(q);
    } else res = await nominatim(q);
  } catch (e) { return null; } // netwerkfout: niet onthouden, volgende keer opnieuw proberen
  geo[key] = res || { fail: true }; saveGeo();
  return res;
}

/* ---------- laden en tekenen ---------- */
const state = { points: [], groups: new Map() };
const gName = p => p.names?.[0]?.displayName || p.organizations?.[0]?.name || p.emailAddresses?.[0]?.value || '(zonder naam)';
const TYPES = { home: 'thuis', work: 'werk', other: 'overig' };
function popup(pt) {
  const p = pt.p, o = p.organizations?.[0];
  const id = p.resourceName.split('/')[1];
  const lines = [`<b>${esc(gName(p))}</b>`];
  if (o) lines.push(esc([o.title, o.name].filter(Boolean).join(' @ ')));
  lines.push(`${esc(addrText(pt.a))} <span class="pm">(${esc(TYPES[pt.a.type] || pt.a.formattedType || pt.a.type || 'adres')}${pt.g.exact ? '' : ', locatie bij benadering'})</span>`);
  (p.phoneNumbers || []).slice(0, 2).forEach(t => lines.push(`☎ <a href="tel:${esc(t.canonicalForm || t.value)}">${esc(t.value)}</a>`));
  (p.emailAddresses || []).slice(0, 2).forEach(e => lines.push(`✉ <a href="mailto:${esc(e.value)}">${esc(e.value)}</a>`));
  const li = (p.urls || []).find(u => /linkedin\.com\/in\//i.test(u.value || ''));
  const links = [`<a href="https://contacts.google.com/person/${esc(id)}" target="_blank" rel="noopener">Open in Google Contacts ↗</a>`];
  if (li) links.push(`<a href="${esc(li.value)}" target="_blank" rel="noopener">LinkedIn ↗</a>`);
  lines.push(links.join(' · '));
  lines.push(App.routeMenu(addrText(pt.a)));
  return lines.join('<br>');
}
function hay(pt) {
  const p = pt.p;
  return [gName(p), ...(p.organizations || []).map(o => o.name + ' ' + o.title), addrText(pt.a)].join(' ').toLowerCase();
}
function redraw() {
  const q = $('#q').value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const lbl = $('#label').value;
  const shown = state.points.filter(pt =>
    (!lbl || state.lbl?.get(pt.p.resourceName)?.has(lbl)) &&
    q.every(w => pt.hay.includes(w)));
  cluster.clearLayers();
  cluster.addLayers(shown.map(pt => pt.marker));
  lastShown = shown;
  const people = new Set(shown.map(pt => pt.p.resourceName)).size;
  $('#count').textContent = `${people} ${people === 1 ? 'contact' : 'contacten'} op de kaart`;
  return shown;
}
let lastShown = [];
let redrawTimer = null;
/* ---------- export naar Google My Maps (KML) ---------- */
const x = s => String(s ?? '').replace(/[<>&'"]/g, c => ({'<':'&lt;','>':'&gt;','&':'&amp;',"'":'&apos;','"':'&quot;'}[c]));
function kmlDescription(pt) {
  const p = pt.p, o = p.organizations?.[0], id = p.resourceName.split('/')[1];
  const lines = [];
  if (o) lines.push([o.title, o.name].filter(Boolean).join(' @ '));
  lines.push(addrText(pt.a));
  (p.phoneNumbers || []).slice(0, 2).forEach(t => lines.push('Tel: ' + t.value));
  (p.emailAddresses || []).slice(0, 2).forEach(e => lines.push('E-mail: ' + e.value));
  lines.push('Google Contacts: https://contacts.google.com/person/' + id);
  const li = (p.urls || []).find(u => /linkedin\.com\/in\//i.test(u.value || ''));
  if (li) lines.push('LinkedIn: ' + li.value);
  return lines.join('\n');
}
$('#btnKml').addEventListener('click', () => {
  const pts = lastShown;
  if (!pts.length) return;
  if (pts.length > 2000 && !confirm(`Je exporteert ${pts.length} adressen. Google My Maps accepteert maximaal 2000 per laag, dus het importeren kan mislukken. Tip: filter eerst op een label of plaats en exporteer in delen.\n\nToch doorgaan?`)) return;
  const lbl = $('#label').selectedOptions[0]?.textContent || '';
  const title = 'Mijn contacten' + ($('#label').value ? ' – ' + lbl : '') + ($('#q').value.trim() ? ' – ' + $('#q').value.trim() : '');
  const marks = pts.map(pt => `<Placemark><name>${x(gName(pt.p))}</name><description>${x(kmlDescription(pt))}</description><Point><coordinates>${pt.g.lon},${pt.g.lat},0</coordinates></Point></Placemark>`).join('\n');
  const kml = `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${x(title)}</name>\n${marks}\n</Document></kml>`;
  const blob = new Blob([kml], { type: 'application/vnd.google-earth.kml+xml' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = title.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() + '.kml';
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
});
const redrawSoon = () => { clearTimeout(redrawTimer); redrawTimer = setTimeout(redraw, 150); };
$('#q').addEventListener('input', () => { const s = redraw(); fitTo(s); });
$('#label').addEventListener('change', () => { const s = redraw(); fitTo(s); });
function fitTo(pts) {
  if (!pts.length) return;
  if (pts.length === 1) map.setView(pts[0].marker.getLatLng(), 15);
  else map.fitBounds(L.latLngBounds(pts.map(pt => pt.marker.getLatLng())), { padding: [30, 30], maxZoom: 15 });
}

// De kaart wordt getekend zodra de contacten er zijn (uit de gedeelde kopie), en opnieuw na elke synchronisatie.
let runId = 0, fitted = false;
App.Data.onChange(d => { if (d.people) run(d); });
async function run(d) {
  const my = ++runId;
  const st = $('#status');
  try {
    const people = d.people;
    // Labels: Google-labels én de regel "Labels: …" bovenaan de notitie
    const lnorm = s => (s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const gnames = new Map(), vocab = new Map();
    d.groups.forEach(x => { gnames.set(x.resourceName, x.name); vocab.set(lnorm(x.name), x.name); });
    state.lbl = new Map();
    people.forEach(p => {
      const set = new Set();
      (p.memberships || []).forEach(m => { const n = gnames.get(m.contactGroupMembership?.contactGroupResourceName); if (n) set.add(lnorm(n)); });
      state.lbl.set(p.resourceName, set);
    });
    const curLbl = $('#label').value;
    $('#label').innerHTML = '<option value="">Alle labels</option>' + [...vocab.entries()].sort((a, b) => a[1].localeCompare(b[1], 'nl'))
      .map(([k, n]) => `<option value="${esc(k)}">${esc(n)}</option>`).join('');
    $('#label').value = curLbl;

    const todo = [];
    people.forEach(p => (p.addresses || []).forEach(a => { if (addrText(a)) todo.push({ p, a }); }));
    const withAddr = new Set(todo.map(t => t.p.resourceName)).size;
    if (!todo.length) { st.textContent = `${people.length} contacten opgehaald, maar geen enkel contact heeft een adres.`; return; }
    $('#filters').hidden = false; $('#barWrap').hidden = false;
    state.points = []; cluster.clearLayers();
    const fails = [];
    let first = !fitted;
    for (let i = 0; i < todo.length; i++) {
      if (my !== runId) return; // er kwamen intussen nieuwe gegevens binnen
      const t = todo[i];
      st.textContent = `Adressen op de kaart zetten: ${i + 1} van ${todo.length}`;
      $('#bar').style.width = ((i + 1) / todo.length * 100) + '%';
      const g = await geocode(t.a);
      if (!g) { fails.push(t); continue; }
      const point = { ...t, g };
      point.marker = L.marker([g.lat, g.lon], { title: gName(t.p) }).bindPopup(() => popup(point), { maxWidth: 340 });
      point.hay = hay(point);
      state.points.push(point);
      redrawSoon();
      if (first && state.points.length >= 20) { first = false; fitTo(state.points); }
    }
    redraw(); if (!fitted) fitTo(state.points); fitted = true;
    $('#barWrap').hidden = true;
    st.className = 'status ok';
    st.textContent = `${people.length} contacten, ${withAddr} met een adres. ${state.points.length} adressen staan op de kaart.`;
    if (fails.length) {
      $('#failBox').hidden = false;
      $('#failSum').textContent = `${fails.length} adres(sen) niet gevonden — klik om te zien welke`;
      $('#failList').innerHTML = fails.map(f => `<li>${esc(gName(f.p))}: ${esc(addrText(f.a))} — <a href="https://contacts.google.com/person/${esc(f.p.resourceName.split('/')[1])}" target="_blank" rel="noopener">aanpassen ↗</a></li>`).join('');
    }
  } catch (e) { st.className = 'status err'; st.textContent = e.message; }
}
