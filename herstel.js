// Code van herstel.html (los bestand, zodat het beveiligingsbeleid geen code in de pagina hoeft toe te staan)
{
'use strict';
const { esc, sleep, api, gName, normText, clean } = App;
const $ = s => document.querySelector(s);
const PAGE = 100;
const FIELDS = 'names,emailAddresses,phoneNumbers,organizations,urls,biographies,memberships,addresses';
const state = { people: [], byRes: new Map(), groups: new Map(), backup: null, backupName: '', items: [], tab: 'labels', q: '', shown: PAGE };

/* ---------- gegevens uit de gedeelde kopie ---------- */
App.Data.onChange(d => {
  if (!d.people) return;
  state.groups = new Map(d.groups.map(g => [g.resourceName, { rn: g.resourceName, name: g.name }]));
  state.people = d.people; state.byRes = new Map(d.people.map(p => [p.resourceName, p]));
  $('#gStatus').className = 'status ok'; $('#gStatus').textContent = `Vergeleken wordt met je ${d.people.length} huidige contacten. Kies een back-upbestand.`;
  $('#file').disabled = false; $('#fileWrap').removeAttribute('aria-disabled');
  if (!bkShown) showDriveBackups();
  if (state.backup && !state.applying) { const on = new Set(state.items.filter(i => i.on).map(i => i.kind + i.p.resourceName + (i.field || ''))); compute(); state.items.forEach(i => i.on = on.has(i.kind + i.p.resourceName + (i.field || ''))); render(); }
});
const groupLabels = p => (p.memberships || []).map(m => state.groups.get(m.contactGroupMembership?.contactGroupResourceName)?.name).filter(Boolean).sort((a, b) => a.localeCompare(b, 'nl'));
const groupByName = n => [...state.groups.values()].find(g => normText(g.name) === normText(n));
/* ---------- back-up lezen ---------- */
function useBackup(d, fname, made) {
    const st = $('#fStatus');
    try {
      const kind = Array.isArray(d) ? 'persons' : Array.isArray(d.verwijderd) ? 'deleted' : Array.isArray(d.contacten) ? 'labels' : null;
      if (!kind) throw new Error('Dit bestand herken ik niet als back-up. Kies een van de bestanden uit de lijst hieronder.');
      state.backup = { kind, data: d }; state.backupName = fname;
      compute();
      st.className = 'status ok';
      const when = made || d.opgeslagen;
      st.textContent = `“${fname}” ingelezen${when ? ' (gemaakt op ' + new Date(when).toLocaleString('nl-NL') + ')' : ''}. ${state.items.length} verschil(len) met nu.`;
      $('#results').hidden = false; $('#applyBar').hidden = false;
      state.tab = Object.keys(TABS).find(t => state.items.some(i => i.kind === t)) || 'labels';
      render();
    } catch (err) { st.className = 'status err'; st.textContent = err.message; }
}
$('#file').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  const rd = new FileReader();
  rd.onload = () => { let d; try { d = JSON.parse(rd.result); } catch (err) { $('#fStatus').className = 'status err'; $('#fStatus').textContent = 'Dit bestand kan ik niet lezen.'; e.target.value = ''; return; } useBackup(d, f.name); e.target.value = ''; };
  rd.readAsText(f);
});

/* ---------- back-ups in Google Drive ---------- */
const BK_KIND = { wekelijks: 'Wekelijkse back-up (alle contacten)', handmatig: 'Volledige back-up (zelf gemaakt)', 'voor-linkedin': 'Vóór LinkedIn-sync',
  'voor-opschonen-samenvoegen': 'Vóór samenvoegen (Opschonen)', 'voor-opschonen-telefoon': 'Vóór telefoonnummers (Opschonen)', 'voor-opschonen-adressen': 'Vóór adressen (Opschonen)',
  'voor-opschonen-namen': 'Vóór namen (Opschonen)', 'voor-opschonen-verwijderd': 'Vóór verwijderen (Opschonen)', 'voor-contacten-verwijderd': 'Vóór verwijderen (Contacten)', 'voor-terugzetten-gegevens': 'Vóór terugzetten (gegevens)',
  'voor-terugzetten-labels-notities': 'Vóór terugzetten (labels en notities)' };
const bkKind = n => { const b = n.replace(/^backup-/, '').replace(/-\d{4}-\d{2}-\d{2}-\d{4}\.json$/, ''); return BK_KIND[b] || b; };
let bkShown = false;
async function showDriveBackups() {
  if (!App.Backup.ok()) { $('#driveBk').hidden = true; return; }
  $('#driveBk').hidden = false; bkShown = true;
  try {
    const fs = await App.Backup.list();
    $('#bkList').innerHTML = fs.length ? `<table class="bk"><tbody>${fs.map(f => `<tr><td>${esc(new Date(f.createdTime).toLocaleString('nl-NL', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }))}</td><td>${esc(bkKind(f.name))}</td><td class="status">${Math.max(1, Math.round((+f.size || 0) / 1024))} KB</td><td><button class="mini" data-bk="${esc(f.id)}" data-bkname="${esc(f.name)}" data-bkt="${esc(f.createdTime)}">Gebruiken</button></td></tr>`).join('')}</tbody></table>`
      : 'Nog geen back-ups in je Google Drive. De eerste wekelijkse back-up wordt binnenkort vanzelf gemaakt, of klik hieronder.';
  } catch (e) { $('#bkList').textContent = 'De back-ups in Drive konden niet worden opgehaald: ' + e.message; }
}
$('#bkList').addEventListener('click', async e => {
  const b = e.target.closest('[data-bk]'); if (!b) return;
  const old = b.textContent; b.disabled = true; b.textContent = 'Ophalen…';
  try { useBackup(await App.Backup.read(b.dataset.bk), b.dataset.bkname, b.dataset.bkt); $('#fStatus').scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  catch (err) { $('#fStatus').className = 'status err'; $('#fStatus').textContent = 'Ophalen mislukt: ' + err.message; }
  b.disabled = false; b.textContent = old;
});
$('#btnBkNow').addEventListener('click', async () => {
  const st = $('#bkNowSt'); $('#btnBkNow').disabled = true; st.className = 'status'; st.textContent = 'Alle contacten ophalen en opslaan…';
  try { await App.Backup.save(await App.Backup.everything(), 'handmatig'); st.className = 'status ok'; st.textContent = 'Klaar.'; await showDriveBackups(); }
  catch (err) { st.className = 'status err'; st.textContent = err.message; }
  $('#btnBkNow').disabled = false;
});

/* ---------- verschillen bepalen ---------- */
const orgText = a => (a || []).map(o => [o.title, o.name].filter(Boolean).join(' @ ')).filter(Boolean).join('; ');
const valText = a => (a || []).map(x => x.value).filter(Boolean).join('; ');
const nameText = a => (a || []).map(n => n.displayName || [n.givenName, n.middleName, n.familyName].filter(Boolean).join(' ')).filter(Boolean).slice(0, 1).join('');
const adrText = a => (a || []).map(App.addrText).filter(Boolean).join('; ');
const bdText = a => (a || []).map(b => b.date ? [b.date.day, b.date.month, b.date.year].filter(Boolean).join('-') : b.text || '').filter(Boolean).slice(0, 1).join('');
const bioText = a => (a || [])[0]?.value || '';
const FIELD = {
  names: { label: 'Naam', text: nameText },
  organizations: { label: 'Functie/werkgever', text: orgText },
  phoneNumbers: { label: 'Telefoonnummers', text: valText },
  emailAddresses: { label: 'E-mailadressen', text: valText },
  addresses: { label: 'Adressen', text: adrText },
  birthdays: { label: 'Verjaardag', text: bdText },
  urls: { label: 'Links', text: valText },
  biographies: { label: 'Notitie', text: bioText }
};
function compute() {
  const items = []; const b = state.backup; if (!b) return;
  const missing = [];
  if (b.kind === 'labels') {
    for (const c of b.data.contacten) {
      const p = state.byRes.get(c.resourceName);
      if (!p) { missing.push(c.naam); continue; }
      const now = groupLabels(p), was = [...(c.labels || [])].sort((a, z) => a.localeCompare(z, 'nl'));
      if (normText(now.join('|')) !== normText(was.join('|'))) items.push({ kind: 'labels', p, from: now, to: was });
      if ('notitie' in c) { const nowN = App.noteOf(p), wasN = c.notitie || ''; if (nowN !== wasN) items.push({ kind: 'note', p, from: nowN, to: wasN }); }
    }
  }
  if (b.kind === 'persons' || b.kind === 'deleted') {
    const list = b.kind === 'persons' ? b.data : b.data.verwijderd;
    for (const o of list) {
      if (!o?.resourceName) continue;
      const p = state.byRes.get(o.resourceName);
      if (!p) { items.push({ kind: 'recreate', p: o, to: o }); continue; }
      if (b.kind === 'deleted') continue;
      for (const f of Object.keys(FIELD)) {
        const a = FIELD[f].text(p[f]), z = FIELD[f].text(o[f]);
        if (a !== z) items.push({ kind: 'field', field: f, p, from: a, to: z, value: clean(o[f] || []) });
      }
    }
  }
  items.forEach((it, i) => { it.id = i; it.on = false; });
  state.items = items; state.missing = missing;
}

/* ---------- tonen ---------- */
const TABS = {
  labels: ['Labels', 'Contacten waarvan de Google-labels nu anders zijn dan in de back-up. Labels die niet meer bestaan, worden bij het doorvoeren opnieuw aangemaakt.'],
  note: ['Notities', 'Contacten waarvan de notitie nu anders is dan in de back-up.'],
  field: ['Gegevens', 'Naam, functie/werkgever, telefoonnummers, e-mailadressen, adressen, verjaardag, links of notitie die nu anders zijn dan in de back-up.'],
  recreate: ['Verwijderde contacten', 'Contacten uit de back-up die nu niet meer in Google Contacts staan. Ze worden opnieuw aangemaakt met de gegevens uit de back-up (wel met een nieuw intern nummer).']
};
const visible = () => state.items.filter(it => it.kind === state.tab && (!state.q || normText(gName(it.p)).includes(normText(state.q))));
function render() {
  const n = {}; Object.keys(TABS).forEach(k => n[k] = 0); state.items.forEach(it => n[it.kind]++);
  $('#tabs').innerHTML = Object.entries(TABS).map(([k, [l]]) => `<button class="tab ${k === state.tab ? 'on' : ''}" data-tab="${k}">${l}<span class="c">${n[k]}</span></button>`).join('');
  $('#tabHint').textContent = TABS[state.tab][1] + (state.tab === 'labels' && state.missing?.length ? ` (${state.missing.length} contact(en) uit de back-up bestaan niet meer en worden overgeslagen.)` : '');
  const list = visible();
  $('#list').innerHTML = list.length ? list.slice(0, state.shown).map(row).join('') +
    (list.length > state.shown ? `<button class="ghost more" id="more">Toon meer (nog ${list.length - state.shown})</button>` : '') : '<div class="empty">Niets in deze lijst.</div>';
  const sel = state.items.filter(i => i.on).length;
  $('#summary').textContent = sel ? `${sel} wijziging(en) aangevinkt` : 'Niets aangevinkt';
  $('#btnApply').disabled = !sel;
}
const chips = ls => ls.length ? ls.map(l => `<span class="chip">${esc(l)}</span>`).join('') : '<span class="none">(geen)</span>';
function row(it) {
  const res = it.result ? (it.result.ok ? `<span class="badge ok">✓ ${esc(it.result.msg)}</span>` : `<span class="badge err">Fout: ${esc(it.result.msg)}</span>`) : '';
  const head = `<div class="head"><label><input type="checkbox" data-id="${it.id}" ${it.on ? 'checked' : ''}> <span class="name">${esc(gName(it.p))}</span></label>${res}</div>`;
  let body = '';
  if (it.kind === 'labels') body = `<div class="cmp"><span class="tag">nu</span><span class="oldbox">${chips(it.from)}</span></div><div class="cmp"><span class="tag">wordt</span><span class="newbox">${chips(it.to)}</span></div>`;
  if (it.kind === 'note') body = `<div class="cmp"><span class="tag">nu</span><span class="old pre">${esc(it.from) || '<i>(leeg)</i>'}</span></div><div class="cmp"><span class="tag">wordt</span><span class="new pre">${esc(it.to) || '<i>(leeg)</i>'}</span></div>`;
  if (it.kind === 'field') body = `<div class="sub"><b>${FIELD[it.field].label}</b></div><div class="cmp"><span class="tag">nu</span><span class="old">${esc(it.from) || '<i>(leeg)</i>'}</span></div><div class="cmp"><span class="tag">wordt</span><span class="new">${esc(it.to) || '<i>(leeg)</i>'}</span></div>`;
  if (it.kind === 'recreate') { const p = it.p; body = `<div class="sub">${esc([App.primaryOrg(p)?.name, p.emailAddresses?.[0]?.value, p.phoneNumbers?.[0]?.value].filter(Boolean).join(' · ') || 'geen verdere gegevens')}</div>`; }
  return `<div class="item">${head}${body}</div>`;
}
$('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { state.tab = b.dataset.tab; state.shown = PAGE; render(); } });
$('#q').addEventListener('input', e => { state.q = e.target.value; state.shown = PAGE; render(); });
$('#list').addEventListener('change', e => { const it = state.items[+e.target.dataset.id]; if (it) { it.on = e.target.checked; render(); } });
$('#list').addEventListener('click', e => { if (e.target.id === 'more') { state.shown += PAGE; render(); } });
$('#selAll').addEventListener('click', () => { visible().forEach(it => it.on = true); render(); });
$('#selNone').addEventListener('click', () => { visible().forEach(it => it.on = false); render(); });

/* ---------- doorvoeren ---------- */
$('#btnApply').addEventListener('click', async () => {
  const sel = state.items.filter(i => i.on);
  const cnt = k => sel.filter(i => i.kind === k).length;
  const newGroups = [...new Set(sel.filter(i => i.kind === 'labels').flatMap(i => i.to).filter(n => !groupByName(n)))];
  const msg = [cnt('labels') && `labels van ${cnt('labels')} contact(en) terugzetten`, cnt('note') && `${cnt('note')} notitie(s) terugzetten`,
    cnt('field') && `${cnt('field')} gegeven(s) terugzetten`, cnt('recreate') && `${cnt('recreate')} verwijderd(e) contact(en) opnieuw aanmaken`].filter(Boolean).join('\n• ');
  if (!confirm(`Je gaat:\n• ${msg}${newGroups.length ? `\n\nDeze labels bestaan niet meer en worden opnieuw aangemaakt: ${newGroups.join(', ')}` : ''}${sel.some(i => i.kind !== 'recreate') ? '\n\nEerst zet de app de huidige toestand als back-up in je Google Drive (lukt dat niet, dan wordt hij gedownload), zodat je dit ook weer kunt terugdraaien.' : ''}\n\nDoorgaan?`)) return;
  // reservekopie van de huidige toestand, in het formaat dat deze pagina zelf weer kan inlezen
  const rns = [...new Set(sel.filter(i => i.kind !== 'recreate').map(i => i.p.resourceName))];
  if (rns.length) {
    const ps = rns.map(r => state.byRes.get(r));
    if (sel.some(i => i.kind === 'field')) await App.Backup.before(ps, 'voor-terugzetten-gegevens');
    if (sel.some(i => i.kind === 'labels' || i.kind === 'note')) await App.Backup.before({ app: 'terugzetten', versie: App.VERSION, opgeslagen: new Date().toISOString(),
      contacten: ps.map(p => ({ resourceName: p.resourceName, naam: gName(p), labels: groupLabels(p), notitie: App.noteOf(p) })) }, 'voor-terugzetten-labels-notities');
  }
  state.applying = true; App.Run.start();
  $('#overlay').hidden = false; $('#progClose').hidden = true; $('#progTitle').textContent = 'Bezig met terugzetten…';
  const txt = $('#progText'), bar = $('#progBar'); const failed = new Map(); const ok = new Set();
  try {
    // 1. ontbrekende labels opnieuw aanmaken
    for (const name of newGroups) {
      txt.textContent = `Label “${name}” opnieuw aanmaken…`;
      const g = await api('contactGroups', { method: 'POST', body: { contactGroup: { name } } });
      state.groups.set(g.resourceName, { rn: g.resourceName, name: g.name || name });
    }
    // 2. labels
    const gAdd = new Map(), gRem = new Map(); const push = (m, k, v) => { if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
    for (const it of sel.filter(i => i.kind === 'labels')) {
      const want = new Set(it.to.map(normText)), now = new Set(groupLabels(it.p).map(normText));
      it.to.forEach(n => { if (!now.has(normText(n))) push(gAdd, groupByName(n).rn, it.p.resourceName); });
      groupLabels(it.p).forEach(n => { if (!want.has(normText(n))) push(gRem, groupByName(n).rn, it.p.resourceName); });
    }
    const grs = [...new Set([...gAdd.keys(), ...gRem.keys()])];
    for (let i = 0; i < grs.length; i++) {
      const g = grs[i], a = gAdd.get(g) || [], r = gRem.get(g) || [];
      txt.textContent = `Labels terugzetten… (${i + 1} van ${grs.length})`; bar.style.width = ((i + 1) / grs.length * 33) + '%';
      for (let k = 0; k < Math.max(a.length, r.length); k += 1000) {
        try { await api(`${g}/members:modify`, { method: 'POST', body: { resourceNamesToAdd: a.slice(k, k + 1000), resourceNamesToRemove: r.slice(k, k + 1000) } }); }
        catch (err) { if (App.isNetErr(err)) throw err; [...a.slice(k, k + 1000), ...r.slice(k, k + 1000)].forEach(x => failed.set(x + '|labels', err.message)); }
        await sleep(300);
      }
    }
    sel.filter(i => i.kind === 'labels').forEach(it => { if (!failed.has(it.p.resourceName + '|labels')) ok.add(it); });
    // 3. notities en gegevens: per contact samen, in groepjes met hetzelfde soort velden
    const per = new Map();
    for (const it of sel.filter(i => i.kind === 'note' || i.kind === 'field')) {
      const rn = it.p.resourceName; if (!per.has(rn)) per.set(rn, { p: it.p, fields: {}, items: [] });
      const e = per.get(rn); e.items.push(it);
      if (it.kind === 'note') e.fields.biographies = it.to ? [{ value: it.to, contentType: 'TEXT_PLAIN' }] : [];
      else e.fields[it.field] = it.value;
    }
    const byMask = new Map();
    for (const e of per.values()) { const mask = Object.keys(e.fields).sort().join(','); if (!byMask.has(mask)) byMask.set(mask, []); byMask.get(mask).push(e); }
    let done = 0; const total = per.size;
    for (const [mask, list] of byMask) {
      for (let i = 0; i < list.length; i += 200) {
        const chunk = list.slice(i, i + 200), contacts = {};
        chunk.forEach(e => { contacts[e.p.resourceName] = { etag: e.p.etag, ...e.fields }; });
        txt.textContent = `Notities en gegevens terugzetten… (${done} van ${total})`;
        try {
          const d = await api('people:batchUpdateContacts', { method: 'POST', body: { contacts, updateMask: mask, readMask: 'names' } });
          chunk.forEach(e => { const r = d.updateResult?.[e.p.resourceName];
            if (r?.person && !r.status?.code) e.items.forEach(it => ok.add(it)); else e.items.forEach(it => failed.set(it.id, App.nlError(r?.status) || 'niet bijgewerkt')); });
        } catch (err) { if (App.isNetErr(err)) throw err; chunk.forEach(e => e.items.forEach(it => failed.set(it.id, err.message))); }
        done += chunk.length; bar.style.width = (33 + done / Math.max(total, 1) * 33) + '%';
        await sleep(1000);
      }
    }
    // 4. verwijderde contacten opnieuw aanmaken
    const rec = sel.filter(i => i.kind === 'recreate');
    const KEEP = ['names', 'nicknames', 'emailAddresses', 'phoneNumbers', 'addresses', 'organizations', 'birthdays', 'events', 'relations', 'urls', 'biographies', 'userDefined'];
    for (let i = 0; i < rec.length; i += 200) {
      const chunk = rec.slice(i, i + 200);
      txt.textContent = `Contacten opnieuw aanmaken… (${i} van ${rec.length})`;
      const contacts = chunk.map(it => {
        const o = it.to, person = {};
        KEEP.forEach(f => { if (o[f]?.length) person[f] = clean(o[f]); });
        const mem = (o.memberships || []).map(m => m.contactGroupMembership?.contactGroupResourceName).filter(r => r && (state.groups.has(r) || r === 'contactGroups/myContacts'));
        person.memberships = [...new Set(['contactGroups/myContacts', ...mem])].map(r => ({ contactGroupMembership: { contactGroupResourceName: r } }));
        return { contactPerson: person };
      });
      try {
        const d = await api('people:batchCreateContacts', { method: 'POST', body: { contacts, readMask: 'names' } });
        const made = d.createdPeople || [];
        chunk.forEach((it, k) => { const r = made[k]; if (r?.person && !r.status?.code) ok.add(it); else failed.set(it.id, App.nlError(r?.status) || 'niet aangemaakt'); });
      } catch (err) { if (App.isNetErr(err)) throw err; chunk.forEach(it => failed.set(it.id, err.message)); }
      bar.style.width = (66 + (i + chunk.length) / rec.length * 34) + '%';
      await sleep(1000);
    }
    sel.forEach(it => { const f = failed.get(it.id) || failed.get(it.p.resourceName + '|labels'); it.result = f ? { ok: false, msg: f } : ok.has(it) ? { ok: true, msg: 'teruggezet' } : it.result; if (!f) it.on = false; });
    $('#progTitle').textContent = 'Klaar';
    const nf = sel.filter(it => it.result && !it.result.ok).length;
    txt.textContent = `${sel.length - nf} wijziging(en) teruggezet${nf ? `, ${nf} mislukt (zie de rode meldingen)` : ''}. Na het sluiten wordt opnieuw vergeleken met de bijgewerkte contacten.`;
  } catch (err) { $('#progTitle').textContent = 'Gestopt'; txt.textContent = err.message + (App.isNetErr(err) ? ' Sluit dit venster zodra je weer verbinding hebt: de app vergelijkt dan opnieuw, en je ziet precies wat er nog terug moet.' : ''); }
  App.Run.stop();
  bar.style.width = '100%'; $('#progClose').hidden = false; render();
});
$('#progClose').addEventListener('click', async () => { $('#overlay').hidden = true; state.applying = false; try { await App.Data.sync(); } catch (e) {} });
}
