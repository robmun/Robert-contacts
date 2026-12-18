// Code van logboek.html (los bestand, zodat het beveiligingsbeleid geen code in de pagina hoeft toe te staan)
{
'use strict';
const { esc, api, gName, normText, clean, Log } = App;
const $ = s => document.querySelector(s);
const state = { people: new Map(), groups: new Map(), entries: [], q: '', kind: '', shown: 150, busy: new Set(), msg: new Map() };

/* ---------- velden leesbaar maken ---------- */
const adr = App.addrText;
const bd = b => { const d = b.date; return d ? [d.day, d.month, d.year].filter(Boolean).join('-') : b.text || ''; };
const FT = {
  names: { l: 'Naam', t: a => a.map(n => n.unstructuredName || n.displayName || [n.givenName, n.middleName, n.familyName].filter(Boolean).join(' ')).slice(0, 1).join('') },
  organizations: { l: 'Functie/werkgever', t: a => a.map(o => [o.title, o.name].filter(Boolean).join(' @ ')).filter(Boolean).join('; ') },
  phoneNumbers: { l: 'Telefoon', t: a => a.map(x => x.value).join('; ') },
  emailAddresses: { l: 'E-mail', t: a => a.map(x => x.value).join('; ') },
  addresses: { l: 'Adres', t: a => a.map(adr).filter(Boolean).join('; ') },
  birthdays: { l: 'Verjaardag', t: a => a.map(bd).slice(0, 1).join('') },
  urls: { l: 'Links', t: a => a.map(x => x.value).join('; ') },
  biographies: { l: 'Notitie', t: a => (a[0]?.value || '') },
  memberships: { l: 'Labels', t: a => a.map(m => state.groups.get(m.contactGroupMembership?.contactGroupResourceName)).filter(Boolean).join(', ') },
  events: { l: 'Datums', t: a => a.map(e => [e.type, bd(e)].filter(Boolean).join(' ')).join('; ') },
  nicknames: { l: 'Bijnaam', t: a => a.map(x => x.value).join('; ') },
  relations: { l: 'Relaties', t: a => a.map(x => [x.type, x.person].filter(Boolean).join(': ')).join('; ') }
};
const ftext = (f, a) => (FT[f]?.t || (x => x.length ? JSON.stringify(x).slice(0, 120) : ''))(a || []);
const flabel = f => FT[f]?.l || f;
const summary = p => p ? [FT.organizations.t(p.organizations || []), FT.phoneNumbers.t(p.phoneNumbers || []), FT.emailAddresses.t(p.emailAddresses || []), FT.addresses.t(p.addresses || [])].filter(Boolean).join(' · ') : '';
const PAGE = { contacten: 'Contacten', aanvullen: 'Aanvullen', opschonen: 'Opschonen', linkedin: 'LinkedIn-sync', herstel: 'Terugzetten', logboek: 'Logboek', index: 'LinkedIn-sync' };
const KIND = { update: 'gewijzigd', create: 'nieuw contact', delete: 'verwijderd', label: 'label', photo: 'foto' };
const openLink = rn => state.people.has(rn) ? `<a href="contacten.html#c${esc(rn.split('/')[1])}">Openen ↗</a>` : '';

/* ---------- tonen ---------- */
function renderLog() {
  const q = normText(state.q);
  const list = state.entries.filter(e => (!state.kind || e.kind === state.kind) && (!q || normText(e.name || '').includes(q))).slice().reverse();
  $('#n-log').textContent = state.entries.length;
  let day = '', html = '';
  for (const e of list.slice(0, state.shown)) {
    const d = new Date(e.t), dd = d.toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    if (dd !== day) { day = dd; html += `<div class="day">${dd}</div>`; }
    let body = '';
    if (e.kind === 'update') body = (e.fields || []).map(f => { const a = ftext(f, e.before?.[f]), b = ftext(f, e.after?.[f]); return a === b ? '' : `<div class="r"><b>${esc(flabel(f))}</b><span class="old">${esc(a) || '<i>(leeg)</i>'}</span>→<span class="new">${esc(b) || '<i>(leeg)</i>'}</span></div>`; }).join('') || '<div class="r status">geen zichtbaar verschil</div>';
    if (e.kind === 'create') body = `<div class="r status">${esc(summary(e.after)) || 'alleen een naam'}</div>`;
    if (e.kind === 'delete') body = `<div class="r status">${e.before ? esc(summary(e.before)) || 'geen verdere gegevens' : 'gegevens niet bekend (stond niet in de kopie)'}</div>`;
    if (e.kind === 'label') body = `<div class="r">Label <b style="min-width:0;color:inherit;font-weight:600">${esc(e.gname)}</b> ${e.how === 'add' ? 'toegevoegd' : 'weggehaald'}</div>`;
    if (e.kind === 'photo') body = `<div class="r status">${e.how === 'del' ? 'profielfoto verwijderd' : 'profielfoto gezet'} (een foto kan niet via het logboek worden teruggedraaid)</div>`;
    const canUndo = !e.undone && (e.kind === 'update' || e.kind === 'create' || e.kind === 'label' || (e.kind === 'delete' && e.before));
    const m = state.msg.get(e.id);
    html += `<div class="ent ${e.undone ? 'undone' : ''}"><div class="head"><span class="tm">${d.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })}</span>
      <span class="badge k-${e.kind}">${KIND[e.kind] || e.kind}</span><span class="name">${esc(e.name || '(zonder naam)')}</span>${openLink(e.rn)}
      <span class="status" style="font-size:13px">via ${esc(PAGE[e.page] || e.page)}</span>
      ${e.undone ? `<span class="badge ok">teruggedraaid ${new Date(e.undone).toLocaleDateString('nl-NL')}</span>` : canUndo ? `<button class="ghost mini" data-undo="${esc(e.id)}" ${state.busy.has(e.id) ? 'disabled' : ''}>${state.busy.has(e.id) ? 'Bezig…' : '↶ Terugdraaien'}</button>` : ''}
      ${m ? `<span class="badge ${m.ok ? 'ok' : 'err'}">${esc(m.t)}</span>` : ''}</div><div class="chg">${body}</div></div>`;
  }
  $('#list').innerHTML = html || '<div class="empty">Nog geen wijzigingen vastgelegd. Vanaf nu komt hier alles wat de app in Google Contacts verandert.</div>';
  if (list.length > state.shown) $('#list').insertAdjacentHTML('beforeend', `<button class="ghost more" id="more">Toon meer (nog ${list.length - state.shown})</button>`);
}

/* ---------- terugdraaien ---------- */
const KEEP = ['names', 'nicknames', 'emailAddresses', 'phoneNumbers', 'addresses', 'organizations', 'birthdays', 'events', 'relations', 'urls', 'biographies', 'userDefined'];
async function undo(e) {
  const F = App.Data.FIELDS;
  if (e.kind === 'update') {
    let cur;
    try { cur = await api(`${e.rn}?personFields=${[...new Set([...e.fields, 'names', 'metadata'])].join(',')}`); }
    catch (err) { if (err.status === 404) throw new Error('dit contact bestaat niet meer'); throw err; }
    const since = e.fields.filter(f => ftext(f, clean(cur[f] || [])) !== ftext(f, e.after?.[f]));
    if (since.length && !confirm(`${gName(cur)}: ${since.map(flabel).join(', ')} ${since.length > 1 ? 'zijn' : 'is'} sindsdien opnieuw gewijzigd. Toch terugzetten naar hoe het vóór deze wijziging was?`)) return false;
    const body = { etag: cur.etag }; e.fields.forEach(f => { body[f] = e.before?.[f] || []; });
    if (body.memberships && !body.memberships.length) delete body.memberships;
    const fields = Object.keys(body).filter(k => k !== 'etag');
    const p = await api(`${e.rn}:updateContact?updatePersonFields=${fields.join(',')}&personFields=${F}`, { method: 'PATCH', body });
    await App.Data.put(p); return true;
  }
  if (e.kind === 'create') {
    if (!confirm(`Het contact "${e.name}" weer verwijderen uit Google Contacts?`)) return false;
    await api('people:batchDeleteContacts', { method: 'POST', body: { resourceNames: [e.rn] } });
    await App.Data.remove(e.rn); return true;
  }
  if (e.kind === 'delete') {
    if (!confirm(`Het contact "${e.name}" opnieuw aanmaken met de gegevens van vóór het verwijderen? (Het krijgt in Google een nieuw intern nummer.)`)) return false;
    const person = {}; KEEP.forEach(f => { if (e.before[f]?.length) person[f] = clean(e.before[f]); });
    const mem = (e.before.memberships || []).map(m => m.contactGroupMembership?.contactGroupResourceName).filter(r => r && (state.groups.has(r) || r === 'contactGroups/myContacts' || r === 'contactGroups/starred'));
    person.memberships = [...new Set(['contactGroups/myContacts', ...mem])].map(r => ({ contactGroupMembership: { contactGroupResourceName: r } }));
    const p = await api(`people:createContact?personFields=${F}`, { method: 'POST', body: person });
    await App.Data.put(p); return true;
  }
  if (e.kind === 'label') {
    const body = e.how === 'add' ? { resourceNamesToRemove: [e.rn] } : { resourceNamesToAdd: [e.rn] };
    await api(`${e.group}/members:modify`, { method: 'POST', body, groupName: e.gname });
    try { await App.Data.put(await api(`${e.rn}?personFields=${F}`)); } catch (err) {}
    return true;
  }
  return false;
}
$('#list').addEventListener('click', async ev => {
  if (ev.target.id === 'more') { state.shown += 150; renderLog(); return; }
  const b = ev.target.closest('[data-undo]'); if (!b) return;
  const e = state.entries.find(x => x.id === b.dataset.undo); if (!e) return;
  if (navigator.onLine === false) { alert('Terugdraaien kan alleen met internet.'); return; }
  state.busy.add(e.id); state.msg.delete(e.id); renderLog();
  try {
    if (await undo(e)) { await Log.mark(e.id, { undone: Date.now() }); state.msg.set(e.id, { ok: true, t: '✓ teruggedraaid' }); }
  } catch (err) { state.msg.set(e.id, { ok: false, t: 'Mislukt: ' + err.message }); }
  state.busy.delete(e.id); renderLog();
});

/* ---------- verborgen voorstellen ---------- */
const lsJSON = k => { try { return JSON.parse(App.lsGet(k) || 'null') || {}; } catch (e) { return {}; } };
const pname = rn => { const p = state.people.get(rn); return p ? gName(p) : '(contact bestaat niet meer)'; };
function hiddenItems() {
  const out = [];
  const dup = lsJSON('li2g.dupIgnored'), cl = lsJSON('li2g.cleanIgnored'), en = lsJSON('li2g.enrichIgnored');
  for (const [k, d] of Object.entries(dup)) out.push({ key: 'li2g.dupIgnored', k, d, src: 'Opschonen · Dubbelen', what: `Geen dubbel: ${k.split('+').map(pname).join(' en ')}` });
  for (const [k, d] of Object.entries(cl)) {
    const [rn, type, ...v] = k.split('|'); const val = v.join('|');
    out.push({ key: 'li2g.cleanIgnored', k, d, src: 'Opschonen · ' + ({ tel: 'Telefoonnummers', adr: 'Adressen', naam: 'Namen' }[type] || 'Onvolledig'),
      what: type === 'leeg' ? `Laten staan: ${pname(rn)}` : `${pname(rn)}: ${{ tel: 'telefoonnummer', adr: 'adres', naam: 'naam' }[type]} “${val}” niet aanpassen` });
  }
  for (const [k, d] of Object.entries(en)) { const [rn, type, ...v] = k.split('|'); out.push({ key: 'li2g.enrichIgnored', k, d, src: /^photo/.test(type) ? "Aanvullen · Foto's" : 'Aanvullen', what: type === 'photo' ? `${pname(rn)}: overgeslagen in de foto-werklijst` : type === 'photocmp' ? `${pname(rn)}: Google-profielfoto al vergeleken (niet opnieuw voorstellen)` : type === 'photoshift' ? `${pname(rn)}: foto is goed (niet als verschoven voorstellen)` : `${pname(rn)}: ${type === 'email' ? 'e-mailadres' : 'telefoonnummer'} ${v.join('|')} niet toevoegen` }); }
  return out.sort((a, b) => String(b.d).localeCompare(String(a.d)));
}
function renderHidden() {
  const items = hiddenItems(); $('#n-hidden').textContent = items.length;
  $('#hlist').innerHTML = items.length ? items.map(x => `<div class="hid"><span class="what">${esc(x.what)}</span><span class="badge">${esc(x.src)}</span>
    <button class="ghost mini" data-show="${esc(x.key)}" data-k="${esc(x.k)}">Weer tonen</button></div>`).join('') : '<div class="empty">Je hebt nog niets verborgen.</div>';
}
$('#hlist').addEventListener('click', ev => {
  const b = ev.target.closest('[data-show]'); if (!b) return;
  const o = lsJSON(b.dataset.show); delete o[b.dataset.k];
  App.lsSet(b.dataset.show, JSON.stringify(o)); App.KeuzeSync.touch(b.dataset.show, [b.dataset.k]); renderHidden();
});
App.KeuzeSync.onPull(() => renderHidden());

/* ---------- opstarten ---------- */
$('#tabs').addEventListener('click', e => {
  const b = e.target.closest('[data-tab]'); if (!b) return;
  document.querySelectorAll('#tabs .tab').forEach(t => t.classList.toggle('on', t === b));
  document.querySelectorAll('[data-pane]').forEach(p => p.hidden = p.dataset.pane !== b.dataset.tab);
});
$('#q').addEventListener('input', e => { state.q = e.target.value; state.shown = 150; renderLog(); });
$('#kind').addEventListener('change', e => { state.kind = e.target.value; state.shown = 150; renderLog(); });
Log.onChange(list => { state.entries = list; renderLog(); });
App.Data.onChange(d => {
  state.people = new Map((d.people || []).map(p => [p.resourceName, p]));
  state.groups = new Map((d.groups || []).map(g => [g.resourceName, g.name]));
  renderLog(); renderHidden();
});
Log.load().then(list => { state.entries = list; $('#gStatus').hidden = true; $('#main').hidden = false; renderLog(); renderHidden(); });
}
