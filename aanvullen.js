// Code van aanvullen.html (los bestand, zodat het beveiligingsbeleid geen code in de pagina hoeft toe te staan)
{
'use strict';
const { esc, sleep, api, gName, normText, nameKey, personKeys, phoneKey, clean, primaryOrg, S } = App;
const $ = s => document.querySelector(s);
const lsJSON = (k, d) => { try { return JSON.parse(App.lsGet(k) || 'null') ?? d; } catch (e) { return d; } };
let ignored = lsJSON('li2g.enrichIgnored', {}), checked = lsJSON('li2g.checked', {}), scanned = lsJSON('li2g.gmailScanned', {});
const save = (k, v) => { App.lsSet(k, JSON.stringify(v)); App.KeuzeSync.touch(k); };
const state = { people: [], byRes: new Map(), byKey: new Map(), props: new Map(), q: '', shown: 100, own: new Set(), stop: false };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/* ---------- gegevens uit de gedeelde kopie ---------- */
App.Data.onChange(d => {
  if (!d.people) return;
  state.people = d.people; state.byRes = new Map(d.people.map(p => [p.resourceName, p]));
  state.byKey = new Map();
  d.people.forEach(p => personKeys(p).forEach(k => { if (!state.byKey.has(k)) state.byKey.set(k, []); state.byKey.get(k).push(p); }));
  state.own = new Set((d.me?.phones || []).map(phoneKey));
  // voorstellen bijwerken: wat inmiddels in Google staat, verdwijnt uit de lijst
  for (const [rn, e] of state.props) { const p = state.byRes.get(rn); if (!p) { state.props.delete(rn); continue; } e.p = p; e.adds = e.adds.filter(a => !hasValue(p, a.type, a.value)); }
  $('#gStatus').hidden = true; $('#main').hidden = false; renderCheck(); if (state.props.size) renderProps(); if (!$('[data-pane=photo]').hidden) renderPhotos();
});
App.KeuzeSync.onPull(() => { ignored = lsJSON('li2g.enrichIgnored', {}); checked = lsJSON('li2g.checked', {}); scanned = lsJSON('li2g.gmailScanned', {}); renderCheck(); if (!$('[data-pane=photo]').hidden) renderWork(); });
$('#tabs').addEventListener('click', e => {
  const b = e.target.closest('[data-tab]'); if (!b) return;
  document.querySelectorAll('#tabs .tab').forEach(t => t.classList.toggle('on', t === b));
  document.querySelectorAll('[data-pane]').forEach(p => p.hidden = p.dataset.pane !== b.dataset.tab);
  const isCheck = b.dataset.tab === 'check' || b.dataset.tab === 'photo';
  $('#propCard').hidden = isCheck || !state.props.size; $('#applyBar').hidden = isCheck || !state.props.size;
  if (b.dataset.tab === 'photo') renderPhotos();
});

/* ---------- voorstellen (e-mail / telefoon) ---------- */
const ignKey = (rn, type, v) => `${rn}|${type}|${type === 'phone' ? phoneKey(v) : v.toLowerCase()}`;
function hasValue(p, type, v) {
  return type === 'email' ? (p.emailAddresses || []).some(e => (e.value || '').toLowerCase() === v.toLowerCase())
    : (p.phoneNumbers || []).some(x => phoneKey(x.value) === phoneKey(v));
}
function propose(p, type, value, src) {
  value = value.trim();
  if (!value || hasValue(p, type, value) || ignored[ignKey(p.resourceName, type, value)]) return false;
  if (type === 'phone' && state.own.has(phoneKey(value))) return false;
  if (!state.props.has(p.resourceName)) state.props.set(p.resourceName, { p, adds: [] });
  const e = state.props.get(p.resourceName);
  if (e.adds.some(a => a.type === type && (type === 'phone' ? phoneKey(a.value) === phoneKey(value) : a.value.toLowerCase() === value.toLowerCase()))) return false;
  e.adds.push({ type, value, src, on: false }); return true;
}
function renderProps() {
  const has = state.props.size > 0;
  const onCheck = $('[data-pane="check"]').hidden === false;
  $('#propCard').hidden = !has || onCheck; $('#applyBar').hidden = !has || onCheck;
  const q = normText(state.q);
  const list = [...state.props.values()].filter(e => e.adds.length && (!q || normText(gName(e.p)).includes(q)));
  $('#list').innerHTML = list.length ? list.slice(0, state.shown).map(e => {
    const rn = e.p.resourceName;
    const cur = [...(e.p.emailAddresses || []).map(x => x.value), ...(e.p.phoneNumbers || []).map(x => x.value)].join(' · ') || 'nog geen e-mail of telefoon';
    return `<div class="item"><div class="head"><span class="name">${esc(gName(e.p))}</span><a href="https://contacts.google.com/person/${esc(rn.split('/')[1])}" target="_blank" rel="noopener">Google Contacts ↗</a>${e.result ? `<span class="badge ${e.result.ok ? 'ok' : 'err'}">${esc(e.result.msg)}</span>` : ''}</div>
      <div class="sub">nu: ${esc(cur)}</div>
      <ul class="changes">${e.adds.map((a, i) => `<li><label><input type="checkbox" data-rn="${esc(rn)}" data-i="${i}" ${a.on ? 'checked' : ''}> <b>${a.type === 'email' ? 'E-mail' : 'Telefoon'}</b> <span class="new">${esc(a.value)}</span></label>
        <button class="ghost mini" data-ign="${i}" data-rn="${esc(rn)}">Niet meer voorstellen</button><div class="src" style="margin-left:27px">${esc(a.src)}</div></li>`).join('')}</ul></div>`;
  }).join('') + (list.length > state.shown ? `<button class="ghost more" id="more">Toon meer (nog ${list.length - state.shown})</button>` : '') : '<div class="empty">Geen voorstellen.</div>';
  const sel = [...state.props.values()].reduce((n, e) => n + e.adds.filter(a => a.on).length, 0);
  $('#summary').textContent = sel ? `${sel} gegeven(s) aangevinkt` : 'Niets aangevinkt';
  $('#btnApply').disabled = !sel;
}
$('#q').addEventListener('input', e => { state.q = e.target.value; state.shown = 100; renderProps(); });
$('#list').addEventListener('change', e => { const x = state.props.get(e.target.dataset.rn)?.adds[+e.target.dataset.i]; if (x) { x.on = e.target.checked; renderProps(); } });
$('#list').addEventListener('click', e => {
  if (e.target.id === 'more') { state.shown += 100; renderProps(); return; }
  const b = e.target.closest('[data-ign]'); if (!b) return;
  const en = state.props.get(b.dataset.rn), a = en.adds[+b.dataset.ign];
  ignored[ignKey(b.dataset.rn, a.type, a.value)] = 1; save('li2g.enrichIgnored', ignored);
  en.adds.splice(+b.dataset.ign, 1); renderProps();
});
const visibleAdds = () => { const q = normText(state.q); return [...state.props.values()].filter(e => !q || normText(gName(e.p)).includes(q)).flatMap(e => e.adds); };
$('#selAll').addEventListener('click', () => { visibleAdds().forEach(a => a.on = true); renderProps(); });
$('#selNone').addEventListener('click', () => { visibleAdds().forEach(a => a.on = false); renderProps(); });

/* ---------- bron 1: Andere contacten ---------- */
$('#btnOther').addEventListener('click', async () => {
  const st = $('#oStatus'); $('#btnOther').disabled = true;
  try {
    st.className = 'status'; st.textContent = 'Toestemming vragen…';
    await App.getToken([S.contacts, S.drive, S.other]);
    if (!App.has(S.other)) throw new Error('Zonder toestemming om "Andere contacten" te lezen kan dit niet. Klik opnieuw en vink het aan.');
    const others = []; let pt = '';
    do {
      st.textContent = `Andere contacten ophalen… (${others.length})`;
      const d = await api(`otherContacts?readMask=names,emailAddresses,phoneNumbers&pageSize=1000${pt ? '&pageToken=' + encodeURIComponent(pt) : ''}`, { scopes: [S.contacts, S.other] });
      others.push(...(d.otherContacts || [])); pt = d.nextPageToken;
    } while (pt);
    let n = 0;
    for (const o of others) {
      const keys = personKeys(o); let match = null;
      for (const k of keys) { const hits = state.byKey.get(k); if (hits?.length === 1) { match = hits[0]; break; } }
      if (!match) continue;
      const nm = o.names?.[0]?.displayName || '';
      (o.emailAddresses || []).forEach(e => { if (propose(match, 'email', e.value || '', `uit Andere contacten (“${nm}”)`)) n++; });
      (o.phoneNumbers || []).forEach(x => { if (propose(match, 'phone', x.value || '', `uit Andere contacten (“${nm}”)`)) n++; });
    }
    st.className = 'status ok'; st.textContent = `${others.length} andere contacten doorzocht: ${n} nieuw(e) gegeven(s) gevonden.`;
    renderProps();
  } catch (e) { st.className = 'status err'; st.textContent = /has not been used|disabled/i.test(e.message) ? 'Zet in Google Cloud de "People API" aan (staat waarschijnlijk al aan) en probeer opnieuw: ' + e.message : e.message; }
  $('#btnOther').disabled = false;
});

/* ---------- bron 2: Gmail-handtekeningen ---------- */
const GM = 'https://gmail.googleapis.com/gmail/v1/users/me/';
const b64 = s => { try { return decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))); } catch (e) { try { return atob(s.replace(/-/g, '+').replace(/_/g, '/')); } catch (e2) { return ''; } } };
function bodyText(part) {
  if (!part) return '';
  if (part.mimeType === 'text/plain' && part.body?.data) return b64(part.body.data);
  for (const p of part.parts || []) { const t = bodyText(p); if (t) return t; }
  if (part.mimeType === 'text/html' && part.body?.data) return b64(part.body.data).replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|tr)>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
  return '';
}
function ownPart(text) {
  const lines = text.replace(/\r/g, '').split('\n'); const out = [];
  for (const l of lines) {
    if (/^\s*>/.test(l)) continue;
    if (/^\s*(On .+wrote:|Op .+schreef.*:|-{2,}\s*(Original Message|Oorspronkelijk bericht|Forwarded message|Doorgestuurd bericht)|From:\s|Van:\s|Verzonden:\s|Sent:\s)/i.test(l)) break;
    out.push(l);
  }
  return out;
}
const PHONE = /(?:\+|00)\s?\d{1,3}[\s().\/-]*\d(?:[\s().\/-]*\d){6,12}|\b0\d(?:[\s().\/-]*\d){8}\b/g;
function findPhones(lines) {
  const found = []; const tail = lines.slice(-40);
  tail.forEach(l => { for (const m of l.matchAll(PHONE)) { const digits = m[0].replace(/\D/g, ''); if (digits.length >= 9 && digits.length <= 15) found.push({ value: m[0].trim(), line: l.trim() }); } });
  return found;
}
$('#btnStop').addEventListener('click', () => { state.stop = true; });
$('#btnGmail').addEventListener('click', async () => {
  const st = $('#mStatus'), bar = $('#mBar');
  $('#btnGmail').disabled = true; $('#btnStop').hidden = false; state.stop = false;
  try {
    st.className = 'status'; st.textContent = 'Toestemming vragen…';
    await App.getToken([S.contacts, S.drive, S.gmail]);
    if (!App.has(S.gmail)) throw new Error('Zonder toestemming om je mail te lezen kan dit niet. Klik opnieuw en vink het aan.');
    const max = +$('#gCount').value || Infinity;
    const todo = state.people.filter(p => !(p.phoneNumbers || []).length && (p.emailAddresses || []).length && !scanned[p.resourceName]).slice(0, max);
    $('#mBarWrap').hidden = false; let n = 0, found = 0;
    for (const p of todo) {
      if (state.stop) break;
      n++; st.textContent = `Gmail doorzoeken… ${n} van ${todo.length} (${gName(p)})`; bar.style.width = (n / todo.length * 100) + '%';
      try {
        for (const em of (p.emailAddresses || []).slice(0, 2)) {
          const list = await api(`${GM}messages?maxResults=3&q=${encodeURIComponent('from:' + em.value)}`, { scopes: [S.contacts, S.gmail] });
          let hit = false;
          for (const m of list.messages || []) {
            const msg = await api(`${GM}messages/${m.id}?format=full`, { scopes: [S.contacts, S.gmail] });
            const date = new Date(+msg.internalDate).toLocaleDateString('nl-NL');
            for (const ph of findPhones(ownPart(bodyText(msg.payload)))) if (propose(p, 'phone', ph.value, `uit handtekening van mail van ${date}: “${ph.line.slice(0, 120)}”`)) { found++; hit = true; }
            if (hit) break;
          }
          if (hit) break;
        }
        scanned[p.resourceName] = today();
      } catch (err) { if (/insufficient|scope|has not been used|disabled/i.test(err.message)) throw err; }
      await sleep(150);
    }
    save('li2g.gmailScanned', scanned);
    st.className = 'status ok'; st.textContent = `${n} contact(en) doorzocht${state.stop ? ' (gestopt)' : ''}: ${found} telefoonnummer(s) gevonden. Al doorzochte contacten worden de volgende keer overgeslagen.`;
    renderProps();
  } catch (e) { st.className = 'status err'; st.textContent = /has not been used|disabled/i.test(e.message) ? 'Zet in Google Cloud de "Gmail API" aan (zie handleiding) en probeer opnieuw.' : e.message; }
  $('#btnGmail').disabled = false; $('#btnStop').hidden = true;
  App.forgetGmail(); // pasje met mail-toegang meteen weggooien; het gewone pasje blijft
});

/* ---------- doorvoeren (e-mail / telefoon) ---------- */
$('#btnApply').addEventListener('click', async () => {
  const list = [...state.props.values()].filter(e => e.adds.some(a => a.on));
  const n = list.reduce((s, e) => s + e.adds.filter(a => a.on).length, 0);
  if (!confirm(`Je gaat ${n} e-mailadres(sen)/telefoonnummer(s) toevoegen bij ${list.length} contact(en). Bestaande gegevens blijven staan. Doorgaan?`)) return;
  $('#btnApply').disabled = true; $('#summary').textContent = 'Bezig…'; let stopped = false; App.Run.start();
  for (let i = 0; i < list.length; i += 200) {
    const chunk = list.slice(i, i + 200), contacts = {};
    chunk.forEach(e => {
      const on = e.adds.filter(a => a.on);
      contacts[e.p.resourceName] = { etag: e.p.etag,
        emailAddresses: clean(e.p.emailAddresses || []).concat(on.filter(a => a.type === 'email').map(a => ({ value: a.value, type: 'other' }))),
        phoneNumbers: clean(e.p.phoneNumbers || []).concat(on.filter(a => a.type === 'phone').map(a => ({ value: a.value, type: /^6/.test(phoneKey(a.value)) && /^(\+31|0031|06)/.test(a.value.replace(/[\s()-]/g, '')) ? 'mobile' : 'work' }))) };
    });
    try {
      const d = await api('people:batchUpdateContacts', { method: 'POST', body: { contacts, updateMask: 'emailAddresses,phoneNumbers', readMask: 'emailAddresses,phoneNumbers' } });
      chunk.forEach(e => { const r = d.updateResult?.[e.p.resourceName];
        if (r?.person && !r.status?.code) { e.p.emailAddresses = r.person.emailAddresses; e.p.phoneNumbers = r.person.phoneNumbers; e.p.etag = r.person.etag; e.adds = e.adds.filter(a => !a.on); e.result = { ok: true, msg: '✓ toegevoegd' }; }
        else e.result = { ok: false, msg: 'Fout: ' + (App.nlError(r?.status) || 'niet bijgewerkt') }; });
    } catch (err) { chunk.forEach(e => e.result = { ok: false, msg: 'Fout: ' + err.message }); if (App.isNetErr(err)) { stopped = true; break; } }
    await sleep(1000);
  }
  App.Run.stop();
  renderProps();
  if (stopped) $('#summary').textContent = '⚠️ Gestopt: geen verbinding. Wat gelukt is, staat er niet meer tussen; probeer de rest opnieuw zodra je weer online bent.';
  App.Data.sync().catch(() => {});   // gedeelde kopie bijwerken
});

/* ---------- werkgever controleren ---------- */
let cShown = 20; const editing = new Set();
function checkList() {
  const q = normText($('#cq').value);
  return state.people.filter(p => (p.urls || []).some(u => App.liSlug(u.value)))
    .filter(p => !q || normText(gName(p) + ' ' + (primaryOrg(p)?.name || '')).includes(q))
    .sort((a, b) => (checked[a.resourceName] || '').localeCompare(checked[b.resourceName] || '') || gName(a).localeCompare(gName(b), 'nl'));
}
function renderCheck() {
  const all = checkList(); const recent = Object.values(checked).filter(d => (Date.now() - new Date(d)) / 864e5 < 90).length;
  $('#cStatus').textContent = `${all.length} contacten met een LinkedIn-link · ${recent} gecontroleerd in de laatste 90 dagen`;
  $('#checkList').innerHTML = all.slice(0, cShown).map(p => {
    const rn = p.resourceName, o = primaryOrg(p), li = (p.urls || []).find(u => App.liSlug(u.value)).value;
    const cur = [o?.title, o?.name].filter(Boolean).join(' @ ') || '(geen functie/werkgever)';
    const form = editing.has(rn) ? `<div class="form"><input data-f="title" data-rn="${esc(rn)}" value="${esc(o?.title || '')}" placeholder="Functie"><input data-f="name" data-rn="${esc(rn)}" value="${esc(o?.name || '')}" placeholder="Werkgever">
      <button data-save="${esc(rn)}">Opslaan</button><button class="ghost" data-cancel="${esc(rn)}">Annuleren</button></div>` : '';
    return `<div class="item"><div class="head"><span class="name">${esc(gName(p))}</span><span class="badge ${checked[rn] ? 'ok' : 'warn'}">${checked[rn] ? 'gecontroleerd ' + new Date(checked[rn]).toLocaleDateString('nl-NL') : 'nog nooit gecontroleerd'}</span><span class="res" id="r-${esc(rn.split('/')[1])}"></span></div>
      <div class="sub big">${esc(cur)}</div>
      <div class="row" style="margin:8px 0 0 27px"><a class="filebtn" href="${esc(li)}" target="_blank" rel="noopener">LinkedIn-profiel ↗</a>
      <button class="ghost" data-ok="${esc(rn)}">✓ Klopt nog</button><button class="ghost" data-edit="${esc(rn)}">✎ Nieuwe functie/werkgever</button></div>${form}</div>`;
  }).join('') + (all.length > cShown ? `<button class="ghost more" id="cmore">Toon meer (nog ${all.length - cShown})</button>` : '');
}
$('#cq').addEventListener('input', () => { cShown = 20; renderCheck(); });
$('#checkList').addEventListener('click', async e => {
  const t = e.target;
  if (t.id === 'cmore') { cShown += 20; renderCheck(); return; }
  if (t.dataset.ok) { checked[t.dataset.ok] = today(); save('li2g.checked', checked); renderCheck(); return; }
  if (t.dataset.edit) { editing.add(t.dataset.edit); renderCheck(); return; }
  if (t.dataset.cancel) { editing.delete(t.dataset.cancel); renderCheck(); return; }
  if (t.dataset.save) {
    const rn = t.dataset.save, p = state.byRes.get(rn);
    const title = $(`input[data-f=title][data-rn="${rn}"]`).value.trim(), name = $(`input[data-f=name][data-rn="${rn}"]`).value.trim();
    const orgs = clean(p.organizations || []); const cur = primaryOrg(p); const i = cur ? (p.organizations || []).indexOf(cur) : -1;
    const next = { name, title, current: true };
    if (i >= 0) orgs[i] = { ...orgs[i], ...next }; else orgs.unshift(next);
    t.disabled = true; t.textContent = 'Opslaan…';
    try {
      const r = await api(`${rn}:updateContact?updatePersonFields=organizations&personFields=${App.Data.FIELDS}`, { method: 'PATCH', body: { etag: p.etag, organizations: orgs } });
      checked[rn] = today(); save('li2g.checked', checked); editing.delete(rn);
      await App.Data.put(r);
    } catch (err) { t.disabled = false; t.textContent = 'Opslaan'; alert('Opslaan mislukt: ' + err.message); }
  }
});


/* ---------- Foto's ----------
   1. Google-profielfoto's overnemen als eigen contactfoto (zodat ze ook op je iPhone staan)
   2. Werklijst: contacten zonder foto, met LinkedIn- en Google Foto's-knoppen, plakken/slepen/kiezen, bijsnijden, opslaan */
const { Img } = App;
const COLORS = ['#ff6b6b', '#f59f00', '#37b24d', '#1c7ed6', '#7048e8', '#e64980', '#0ca678', '#f76707', '#4263eb', '#ae3ec9'];
const colorOf = p => COLORS[[...gName(p)].reduce((n, c) => n + c.charCodeAt(0), 0) % COLORS.length];
const initials = p => (gName(p).replace(/\(.*?\)/g, '').match(/\b\p{L}/gu) || ['?']).slice(0, 2).join('').toUpperCase();
const PFIELDS = App.Data.FIELDS;
const ph = { pfOn: new Set(), pfRes: new Map(), busy: false, wq: '', wLi: false, wShown: 20, open: null, done: new Set() };
const skipKey = rn => `${rn}|photo|`;
const profileCands = () => state.people.filter(p => !Img.own(p) && Img.profile(p)).sort((a, b) => gName(a).localeCompare(gName(b), 'nl'));
function workCands() {
  const q = normText(ph.wq);
  return state.people.filter(p => !Img.own(p) && !Img.profile(p) && !ignored[skipKey(p.resourceName)] && (gName(p) !== '(zonder naam)'))
    .filter(p => !ph.wLi || (p.urls || []).some(u => App.liSlug(u.value)))
    .filter(p => !q || normText(gName(p) + ' ' + (primaryOrg(p)?.name || '')).includes(q))
    .map(p => ({ p, li: (p.urls || []).find(u => App.liSlug(u.value))?.value, score: ((p.urls || []).some(u => App.liSlug(u.value)) ? 4 : 0) + (p.phoneNumbers?.length ? 1 : 0) + (p.emailAddresses?.length ? 1 : 0) + ((p.memberships || []).length > 1 ? 1 : 0) }))
    .sort((a, b) => b.score - a.score || gName(a.p).localeCompare(gName(b.p), 'nl'));
}
function renderPhotos() { renderProfiles(); renderWork(); }
function renderProfiles() {
  const list = profileCands();
  // wat net is overgenomen blijft even met een vinkje staan
  const shown = [...list, ...[...ph.pfRes.keys()].map(rn => state.byRes.get(rn)).filter(p => p && !list.includes(p))];
  $('#pfList').innerHTML = shown.length ? shown.map(p => {
    const r = ph.pfRes.get(p.resourceName);
    return `<label class="pf ${r ? (r.ok ? 'ok' : 'err') : ''}">${r ? '' : `<input type="checkbox" data-pf="${esc(p.resourceName)}" ${ph.pfOn.has(p.resourceName) ? 'checked' : ''} ${ph.busy ? 'disabled' : ''}>`}
      <img src="${esc(App.photoOf(p, 144) || '')}" alt="" loading="lazy" referrerpolicy="no-referrer"><span>${esc(gName(p))}</span><span class="r">${r ? esc(r.msg) : ''}</span></label>`;
  }).join('') : '<p class="status">Er zijn geen contacten met alleen een Google-profielfoto. 🎉</p>';
  const n = [...ph.pfOn].filter(rn => list.some(p => p.resourceName === rn)).length;
  $('#pfApply').disabled = ph.busy || !n; $('#pfApply').textContent = n ? `${n} overnemen` : 'Overnemen';
  $('#pfAll').disabled = $('#pfNone').disabled = ph.busy || !list.length;
}
$('#pfList').addEventListener('change', e => { const c = e.target.closest('[data-pf]'); if (!c) return; c.checked ? ph.pfOn.add(c.dataset.pf) : ph.pfOn.delete(c.dataset.pf); renderProfiles(); });
$('#pfAll').addEventListener('click', () => { profileCands().forEach(p => ph.pfOn.add(p.resourceName)); renderProfiles(); });
$('#pfNone').addEventListener('click', () => { ph.pfOn.clear(); renderProfiles(); });
$('#pfApply').addEventListener('click', async () => {
  const todo = profileCands().filter(p => ph.pfOn.has(p.resourceName)); if (!todo.length) return;
  if (!confirm(`De Google-profielfoto van ${todo.length} contact(en) wordt als eigen contactfoto in Google Contacts gezet. Doorgaan?`)) return;
  ph.busy = true; App.Run.start(); const msg = $('#pfMsg'); let ok = 0, fail = 0;
  try {
    for (const [i, p] of todo.entries()) {
      msg.className = 'status'; msg.textContent = `Bezig: ${i + 1} van ${todo.length}…`; renderProfiles();
      try {
        const img = await Img.fromUrl(App.sizedPhoto(Img.profile(p).url, 720));
        const { b64 } = Img.crop(img);
        const r = await api(`${p.resourceName}:updateContactPhoto`, { method: 'PATCH', body: { photoBytes: b64, personFields: PFIELDS } });
        if (r.person) await App.Data.put(r.person);
        ph.pfRes.set(p.resourceName, { ok: true, msg: '✓ overgenomen' }); ph.pfOn.delete(p.resourceName); ok++;
      } catch (err) {
        fail++;
        if (err.blocked) { msg.className = 'status err'; msg.textContent = 'Google staat helaas niet toe dat de app profielfoto\'s ophaalt, dus overnemen kan niet. Gebruik de werklijst hieronder (foto kopiëren en plakken).'; break; }
        ph.pfRes.set(p.resourceName, { ok: false, msg: err.message });
        if (App.isNetErr(err)) { msg.className = 'status err'; msg.textContent = 'Gestopt: geen verbinding.'; break; }
      }
      if (i < todo.length - 1) await sleep(1100);
    }
  } finally {
    ph.busy = false; App.Run.stop();
    if (!/helaas|Gestopt/.test(msg.textContent)) { msg.className = 'status ' + (fail ? 'err' : 'ok'); msg.textContent = `${ok} overgenomen${fail ? `, ${fail} mislukt` : ''}.`; }
    renderProfiles(); renderWork();
  }
});

/* --- werklijst --- */
function renderWork() {
  const all = workCands(), list = all.slice(0, ph.wShown);
  $('#wStatus').textContent = `${all.length} zonder foto${ph.done.size ? ` · ${ph.done.size} toegevoegd 👍` : ''}`;
  $('#wList').innerHTML = list.map(({ p, li }) => {
    const rn = p.resourceName, open = ph.open?.rn === rn, ed = open ? ph.open : null;
    return `<div class="wrow" data-rn="${esc(rn)}">
      <span class="wav" style="background:${colorOf(p)}">${esc(initials(p))}</span>
      <span class="wname">${esc(gName(p))}<small>${esc([primaryOrg(p)?.title, primaryOrg(p)?.name].filter(Boolean).join(' @ '))}</small></span>
      <span class="wbtns">${li ? `<a class="chipbtn" href="${esc(/^https?:/.test(li) ? li : 'https://' + li)}" target="_blank" rel="noopener">LinkedIn ↗</a>` : ''}
        <a class="chipbtn" href="https://photos.google.com/search/${encodeURIComponent(gName(p))}" target="_blank" rel="noopener">Google Foto's ↗</a>
        ${open ? '' : `<button class="mini" data-w="open">Foto toevoegen</button><button class="ghost mini" data-w="skip">Overslaan</button>`}</span>
      ${open ? `<div class="weditor">
        <div class="drop ${ed.url ? 'has' : ''}" id="wDrop" contenteditable="true" tabindex="0" aria-label="Plak of sleep hier een foto">${ed.url ? `<img src="${esc(ed.url)}" alt="">` : 'Plak hier een foto (Ctrl+V)<br>of sleep hem hierheen'}</div>
        <div class="wside">
          <div class="wbtns"><label class="filebtn">Kies foto<input type="file" accept="image/*" id="wFile" hidden></label><button class="ghost" data-w="paste">Plakken</button></div>
          ${ed.img ? `<label>Zoom<input type="range" id="wZ" min="1" max="3" step="0.01" value="${ed.z}"></label>
            <label>Links/rechts<input type="range" id="wX" min="0" max="1" step="0.01" value="${ed.x}"></label>
            <label>Boven/onder<input type="range" id="wY" min="0" max="1" step="0.01" value="${ed.y}"></label>` : ''}
          <div class="wbtns"><button data-w="save" ${ed.b64 && !ed.saving ? '' : 'disabled'}>${ed.saving ? 'Opslaan…' : 'Opslaan in Google'}</button><button class="ghost" data-w="cancel">Annuleren</button></div>
          <span class="status ${ed.err ? 'err' : ''}" id="wMsg">${esc(ed.err || '')}</span>
        </div></div>` : ''}
    </div>`;
  }).join('') + (all.length > list.length ? `<div class="row" style="margin-top:8px"><button class="ghost" data-w="more">Meer tonen (${all.length - list.length})</button></div>` : '')
    || '<p class="status">Iedereen heeft een foto. 🎉</p>';
  if (ph.open && !ph.open.url) setTimeout(() => document.getElementById('wDrop')?.focus({ preventScroll: true }), 30);
}
const setImg = async blob => {
  const ed = ph.open; if (!ed) return;
  try { ed.img = await Img.fromBlob(blob); ed.z = 1; ed.x = .5; ed.y = .5; Object.assign(ed, Img.crop(ed.img)); ed.err = ''; }
  catch (e) { ed.err = e.message; }
  renderWork();
};
$('#wq').addEventListener('input', e => { ph.wq = e.target.value; ph.wShown = 20; renderWork(); });
$('#wLi').addEventListener('change', e => { ph.wLi = e.target.checked; ph.wShown = 20; renderWork(); });
$('#wList').addEventListener('click', async e => {
  const b = e.target.closest('[data-w]'); if (!b) return;
  const rn = b.closest('[data-rn]')?.dataset.rn, w = b.dataset.w;
  if (w === 'more') { ph.wShown += 20; return renderWork(); }
  if (w === 'open') { ph.open = { rn }; return renderWork(); }
  if (w === 'cancel') { ph.open = null; return renderWork(); }
  if (w === 'skip') { ignored[skipKey(rn)] = today(); save('li2g.enrichIgnored', ignored); return renderWork(); }
  if (w === 'paste') { try { await setImg(await Img.fromClipboard()); } catch (err) { ph.open.err = err.message; renderWork(); } return; }
  if (w === 'save') {
    const ed = ph.open; if (!ed?.b64) return; ed.saving = true; renderWork();
    try {
      const r = await api(`${rn}:updateContactPhoto`, { method: 'PATCH', body: { photoBytes: ed.b64, personFields: PFIELDS } });
      if (r.person) await App.Data.put(r.person);
      ph.done.add(rn); ph.open = null;
    } catch (err) { ed.saving = false; ed.err = err.message; }
    renderWork();
  }
});
$('#wList').addEventListener('change', e => { if (e.target.id === 'wFile' && e.target.files?.[0]) setImg(e.target.files[0]); });
$('#wList').addEventListener('input', e => {
  const k = { wZ: 'z', wX: 'x', wY: 'y' }[e.target.id], ed = ph.open; if (!k || !ed?.img) return;
  ed[k] = +e.target.value; Object.assign(ed, Img.crop(ed.img, ed.z, ed.x, ed.y));
  const im = document.querySelector('#wDrop img'); if (im) im.src = ed.url;
});
// plakken (Ctrl+V of "Plak" op de iPhone) en slepen; in het plakvak kun je verder niet typen
document.addEventListener('paste', e => {
  if (!ph.open || $('[data-pane=photo]').hidden) return;
  if (e.target.closest?.('input, textarea') && e.target.id !== 'wDrop') return;
  const f = Img.fromTransfer(e.clipboardData); e.preventDefault();
  if (f) setImg(f); else { ph.open.err = 'Er staat geen afbeelding op het klembord. Kopieer eerst een foto (rechtermuisknop → Afbeelding kopiëren).'; renderWork(); }
});
$('#wList').addEventListener('keydown', e => { if (e.target.id === 'wDrop' && !(e.ctrlKey || e.metaKey) && !['Tab', 'Escape'].includes(e.key)) e.preventDefault(); });
$('#wList').addEventListener('beforeinput', e => { if (e.target.id === 'wDrop' && e.inputType !== 'insertFromPaste') e.preventDefault(); });
$('#wList').addEventListener('dragover', e => { const d = e.target.closest('#wDrop'); if (d) { e.preventDefault(); d.classList.add('over'); } });
$('#wList').addEventListener('dragleave', e => { e.target.closest('#wDrop')?.classList.remove('over'); });
$('#wList').addEventListener('drop', e => { const d = e.target.closest('#wDrop'); if (!d) return; e.preventDefault(); const f = Img.fromTransfer(e.dataTransfer); if (f) setImg(f); else { ph.open.err = 'Sleep een afbeelding, geen link. Of kopieer de foto en plak hem.'; renderWork(); } });

}
