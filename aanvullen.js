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
  $('#gStatus').hidden = true; $('#main').hidden = false; renderCheck(); if (state.props.size) renderProps();
});
App.KeuzeSync.onPull(() => { ignored = lsJSON('li2g.enrichIgnored', {}); checked = lsJSON('li2g.checked', {}); scanned = lsJSON('li2g.gmailScanned', {}); renderCheck(); });
$('#tabs').addEventListener('click', e => {
  const b = e.target.closest('[data-tab]'); if (!b) return;
  document.querySelectorAll('#tabs .tab').forEach(t => t.classList.toggle('on', t === b));
  document.querySelectorAll('[data-pane]').forEach(p => p.hidden = p.dataset.pane !== b.dataset.tab);
  const isCheck = b.dataset.tab === 'check';
  $('#propCard').hidden = isCheck || !state.props.size; $('#applyBar').hidden = isCheck || !state.props.size;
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
}
