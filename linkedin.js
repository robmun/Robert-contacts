// Code van linkedin.html (los bestand, zodat het beveiligingsbeleid geen code in de pagina hoeft toe te staan)
'use strict';
const $ = s => document.querySelector(s);
const SCOPE = 'https://www.googleapis.com/auth/contacts';
const FIELDS = 'names,emailAddresses,organizations,urls,memberships';
const API = 'https://people.googleapis.com/v1/';
const WRITE_DELAY = 1100; // Google staat ~60 schrijfacties per minuut toe
const sleep = ms => new Promise(r => setTimeout(r, ms));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const state = { token: null, tokenExp: 0, google: null, gByRes: new Map(), li: null, items: [], tab: 'changes', q: '' };

/* ---------- instellingen ---------- */
const DEFAULT_CLIENT_ID = '21208591537-p1ks36o6n09i6pik7m2nua7mtg10u2ru.apps.googleusercontent.com';
$('#clientId').value = DEFAULT_CLIENT_ID;
const validId = v => /^\d+-[a-z0-9]+\.apps\.googleusercontent\.com$/i.test((v || '').trim());
try {
  const saved = localStorage.getItem('li2g.clientId');
  if (validId(saved)) $('#clientId').value = saved.trim();
  else localStorage.removeItem('li2g.clientId');
} catch (e) {}
$('#clientId').addEventListener('change', () => {
  try { localStorage.setItem('li2g.clientId', $('#clientId').value.trim()); } catch (e) {}
});

function setStatus(el, text, cls = '') { el.textContent = text; el.className = 'status ' + cls; }

/* ---------- Google-inlog (via common.js) ---------- */
function getToken() { return App.getToken(); }

async function api(path, opts = {}, attempt = 0) {
  const token = await getToken();
  const r = await fetch(API + path, {
    method: opts.method || 'GET',
    headers: { Authorization: 'Bearer ' + token, ...(opts.body ? { 'Content-Type': 'application/json' } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });
  if ((r.status === 429 || r.status >= 500) && attempt < 4) {
    const wait = [5, 15, 30, 60][attempt];
    if (opts.onWait) opts.onWait(wait);
    await sleep(wait * 1000);
    return api(path, opts, attempt + 1);
  }
  if (r.status === 401 && attempt < 1) { App.resetToken(); return api(path, opts, attempt + 1); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(data.error?.message || ('HTTP ' + r.status)); e.status = r.status; e.reason = data.error?.status; throw e; }
  if (opts.method && opts.method !== 'GET') { try { await App.Log.capture(path, opts, data); } catch (e) {} }   // logboek
  return data;
}

// Google-contacten komen uit de gedeelde kopie (zie de balk bovenaan). Zolang je nog niets hebt aangevinkt
// of doorgevoerd, wordt de vergelijking bij elke synchronisatie opnieuw gemaakt.
App.Data.onChange(d => {
  if (!d.people) return;
  const busy = state.items.some(it => it.sel || it.result || it.changes.some(c => c.on));
  if (busy && state.google) return;
  state.google = d.people.map(p => ({ ...p }));
  state.gByRes = new Map(state.google.map(p => [p.resourceName, p]));
  setStatus($('#gStatus'), `${state.google.length} Google-contacten geladen.`, 'ok');
  $('#btnBackup').disabled = false;
  maybeCompare();
});
App.KeuzeSync.onPull(() => { reloadChoices(); if (state.google && state.li) maybeCompare(); });


$('#btnBackup').addEventListener('click', async () => {
  // volledige back-up (alle velden) in je Google Drive; lukt dat niet, dan als bestand
  const btn = $('#btnBackup'); btn.disabled = true; btn.textContent = 'Back-up maken…';
  try { if (App.Backup.ok()) { await App.Backup.save(await App.Backup.everything(), 'handmatig'); setStatus($('#gStatus'), 'Back-up staat in je Google Drive. Terugzetten kan via de pagina Terugzetten.', 'ok'); btn.textContent = 'Back-up maken'; btn.disabled = false; return; } }
  catch (e) { setStatus($('#gStatus'), 'Back-up in Drive lukte niet (' + e.message + '); hij wordt nu gedownload.', 'err'); }
  btn.textContent = 'Back-up maken'; btn.disabled = false;
  const blob = new Blob([JSON.stringify(state.google, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'google-contacten-backup-' + new Date().toISOString().slice(0, 10) + '.json';
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
});

/* ---------- LinkedIn CSV ---------- */
function parseCSV(text) {
  text = text.replace(/^\uFEFF/, '');
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  return rows;
}
function parseLinkedIn(text) {
  const rows = parseCSV(text);
  const h = rows.findIndex(r => (r[0] || '').trim().toLowerCase() === 'first name');
  if (h < 0) throw new Error('Dit lijkt geen LinkedIn Connections.csv te zijn (kolom “First Name” niet gevonden).');
  const head = rows[h].map(x => x.trim().toLowerCase());
  const col = n => head.indexOf(n);
  const C = { first: col('first name'), last: col('last name'), url: col('url'), email: col('email address'), company: col('company'), position: col('position'), conn: col('connected on') };
  const get = (r, i) => (i >= 0 ? (r[i] || '').trim() : '');
  return rows.slice(h + 1).map(r => ({
    first: get(r, C.first), last: get(r, C.last), url: get(r, C.url), email: get(r, C.email),
    company: get(r, C.company), position: get(r, C.position), connectedOn: get(r, C.conn)
  })).filter(p => p.first || p.last);
}

function loadFile(file) {
  const st = $('#liStatus');
  const rd = new FileReader();
  rd.onload = () => {
    try {
      state.li = parseLinkedIn(rd.result);
      const withMail = state.li.filter(p => p.email).length;
      setStatus(st, `${state.li.length} connecties ingelezen (${withMail} met e-mailadres).`, 'ok');
      maybeCompare();
    } catch (e) { setStatus(st, e.message, 'err'); }
  };
  rd.readAsText(file, 'utf-8');
}
$('#file').addEventListener('change', e => e.target.files[0] && loadFile(e.target.files[0]));
const drop = $('#drop');
drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); e.dataTransfer.files[0] && loadFile(e.dataTransfer.files[0]); });

/* ---------- normaliseren ---------- */
const TITLES = new Set(['mba','emba','msc','bsc','ma','ba','bba','phd','dr','drs','ir','ing','mr','prof','llm','cpa','ra','rc','pmp','cfa','jr','sr','ii','iii']);
const LEGAL = new Set(['bv','b','v','nv','n','inc','ltd','llc','gmbh','ag','sa','bvba','plc','corp','co','group','the']);
function words(s) {
  return (s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
}
function nameWords(s) { const w = words(s); const f = w.filter(t => !TITLES.has(t)); return f.length ? f : w; }
const cleanLast = s => (s || '').split(',')[0];
const PARTICLES = new Set(['de','van','der','den','het','ten','ter','te','t','in','op','la','le','du','von','di','da','dos','del','zu','vd','v']);
function keysFor(first, last) {
  const f = nameWords(first), l = nameWords(cleanLast(last));
  const all = f.concat(l), core = all.filter(w => !PARTICLES.has(w));
  const lCore = l.filter(w => !PARTICLES.has(w));
  return {
    full: (core.length ? core : all).slice().sort().join(' '),
    fuzzy: f.length && lCore.length ? f[0] + '|' + lCore[lCore.length - 1] : ''
  };
}
const normText = s => words(s).join(' ');
function sameCompany(a, b) {
  const x = words(a).filter(t => !LEGAL.has(t)).join(' '), y = words(b).filter(t => !LEGAL.has(t)).join(' ');
  if (!x || !y) return x === y;
  return x === y || (x.length > 3 && y.includes(x)) || (y.length > 3 && x.includes(y));
}
function liSlug(u) {
  const m = (u || '').toLowerCase().match(/linkedin\.com\/in\/([^/?#\s]+)/);
  if (!m) return '';
  try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; }
}

/* ---------- Google-contacthulpjes ---------- */
const gName = p => p.names?.[0]?.displayName || [p.names?.[0]?.givenName, p.names?.[0]?.familyName].filter(Boolean).join(' ') || p.emailAddresses?.[0]?.value || '(zonder naam)';
const primaryOrg = p => { const o = p.organizations || []; return o.find(x => x.metadata?.primary) || o.find(x => x.current) || o[0] || null; };
const fmtOrg = (title, company) => [title, company].filter(Boolean).join(' @ ') || '—';
function gKeys(p) {
  const out = new Set(), fz = new Set();
  for (const n of p.names || []) {
    const a = keysFor([n.givenName, n.middleName].filter(Boolean).join(' '), n.familyName);
    const b = keysFor(n.givenName, n.familyName);
    [a, b].forEach(k => { if (k.full) out.add(k.full); if (k.fuzzy) fz.add(k.fuzzy); });
    if (n.displayName) {
      const w = n.displayName.trim().split(/\s+/);
      const c = keysFor(w[0], w.slice(1).join(' '));
      if (c.full) out.add(c.full); if (c.fuzzy) fz.add(c.fuzzy);
    }
  }
  return { full: out, fuzzy: fz };
}

/* ---------- onthouden keuzes ("niet meer voorstellen") ---------- */
const IGN_KEY = 'li2g.ignored';
let ignored = {};
try { ignored = JSON.parse(localStorage.getItem(IGN_KEY) || '{}') || {}; } catch (e) { ignored = {}; }
function saveIgnored(removed = []) { try { localStorage.setItem(IGN_KEY, JSON.stringify(ignored)); } catch (e) {} App.KeuzeSync.touch(IGN_KEY, removed); updateIgnInfo(); }
function reloadChoices() {
  try { ignored = JSON.parse(localStorage.getItem(IGN_KEY) || '{}') || {}; } catch (e) { ignored = {}; }
  try { autoUrl = localStorage.getItem('li2g.autoUrl') !== '0'; $('#autoUrl').checked = autoUrl; } catch (e) {}
  updateIgnInfo();
}
function personKey(li) { const s = liSlug(li.url); return s ? 'in:' + s : 'nm:' + keysFor(li.first, li.last).full; }
const ignVal = c => c.k === 'url' ? liSlug(c.to) : normText(c.to);
function isIgnoredChange(li, c) { const r = ignored[personKey(li)]; return !!r && r[c.k] === ignVal(c); }
const isIgnoredPerson = li => !!ignored[personKey(li)]?.person;
function ignore(li, field, value) {
  const k = personKey(li);
  ignored[k] = { ...(ignored[k] || {}), name: [li.first, li.last].join(' ').trim(), [field]: value };
  saveIgnored();
}
function unignore(li, field) {
  const k = personKey(li), r = ignored[k]; if (!r) return;
  delete r[field];
  const gone = !Object.keys(r).some(x => x !== 'name'); if (gone) delete ignored[k];
  saveIgnored(gone ? [k] : []);
}
function updateIgnInfo() {
  const n = Object.keys(ignored).length;
  $('#ignInfo').textContent = n ? `Keuzes onthouden voor ${n} ${n === 1 ? 'persoon' : 'personen'}.` : 'Nog geen onthouden keuzes.';
  $('#btnIgnSave').disabled = !n;
}
updateIgnInfo();
$('#btnIgnSave').addEventListener('click', () => {
  const data = { app: 'linkedin-google-contacts', versie: 1, opgeslagen: new Date().toISOString(), ignored };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'linkedin-keuzes-' + new Date().toISOString().slice(0, 10) + '.json';
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
});
$('#ignFile').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const d = JSON.parse(rd.result), src = d.ignored || d;
      if (typeof src !== 'object' || Array.isArray(src)) throw new Error();
      for (const [k, v] of Object.entries(src)) ignored[k] = { ...(ignored[k] || {}), ...v };
      saveIgnored();
      if (state.items.length) { state.items.forEach(refreshItem); render(); }
      $('#ignInfo').textContent += ' Bestand geladen.';
    } catch (err) { $('#ignInfo').textContent = 'Dit is geen geldig keuzebestand.'; }
    e.target.value = '';
  };
  rd.readAsText(f);
});

/* ---------- vergelijken ---------- */
function diff(li, gp) {
  const ch = [];
  const o = primaryOrg(gp);
  if ((li.company && !sameCompany(li.company, o?.name)) || (li.position && normText(li.position) !== normText(o?.title))) {
    const titleChanged = !!li.position && normText(li.position) !== normText(o?.title);
    const companyChanged = !!li.company && !sameCompany(li.company, o?.name);
    const toTitle = titleChanged ? li.position : (o?.title || li.position || '');
    const toCompany = companyChanged ? li.company : (o?.name || li.company || '');
    ch.push({ k: 'org', label: 'Functie/werkgever', from: fmtOrg(o?.title, o?.name), to: fmtOrg(li.position || o?.title, li.company || o?.name), on: false,
      fromTitle: o?.title || '', fromCompany: o?.name || '', toTitle, toCompany,
      titleChanged: titleChanged || (!o?.title && !!toTitle), companyChanged: companyChanged || (!o?.name && !!toCompany) });
  }
  const slug = liSlug(li.url);
  if (slug && !(gp.urls || []).some(u => liSlug(u.value) === slug)) ch.push({ k: 'url', label: 'LinkedIn-link', from: '', to: li.url, on: false });
  const em = li.email.toLowerCase();
  if (em && !(gp.emailAddresses || []).some(e => (e.value || '').toLowerCase() === em)) ch.push({ k: 'email', label: 'E-mailadres', from: '', to: li.email, on: false });
  return ch;
}
function applyChanges(it, gp) {
  const full = gp ? diff(it.li, gp) : [];
  it.changes = full.filter(c => !isIgnoredChange(it.li, c));
  it.ignChanges = full.filter(c => isIgnoredChange(it.li, c));
}
const targetRes = it => it.status === 'match' ? it.gp : (it.status === 'doubt' && it.choice && it.choice !== 'new' ? it.choice : null);
function refreshItem(it) {
  if (it.result?.ok) return;
  const res = targetRes(it);
  const prev = new Map(it.changes.map(c => [c.k, c]));
  applyChanges(it, res ? state.gByRes.get(res) : null);
  it.changes.forEach(c => {
    if (prev.has(c.k)) { c.on = prev.get(c.k).on; c.auto = prev.get(c.k).auto; }
    else if (c.k === 'url') { c.auto = isConfident(it, res ? state.gByRes.get(res) : null); if (c.auto) c.on = autoUrl; }
  });
  it.sel = res ? it.changes.some(c => c.on) : (it.sel && !isIgnoredPerson(it.li));
}

function maybeCompare() {
  if (!state.google || !state.li) return;
  gHay = new Map();
  const add = (m, k, p) => { if (!k) return; if (!m.has(k)) m.set(k, []); if (!m.get(k).includes(p)) m.get(k).push(p); };
  const byEmail = new Map(), byUrl = new Map(), byName = new Map(), byFuzzy = new Map();
  for (const p of state.google) {
    (p.emailAddresses || []).forEach(e => add(byEmail, (e.value || '').toLowerCase(), p));
    (p.urls || []).forEach(u => add(byUrl, liSlug(u.value), p));
    const k = gKeys(p); k.full.forEach(x => add(byName, x, p)); k.fuzzy.forEach(x => add(byFuzzy, x, p));
  }
  state.items = state.li.map((li, id) => {
    const it = { id, li, status: 'new', gp: null, cands: [], reason: '', changes: [], ignChanges: [], sel: false, choice: '', result: null };
    const k = keysFor(li.first, li.last);
    const linked = ignored[personKey(li)]?.link;
    if (linked && state.gByRes.has(linked)) { it.status = 'match'; it.gp = linked; it.reason = 'jouw eerdere koppeling'; return it; }
    const tries = [['e-mail', byEmail.get(li.email.toLowerCase())], ['LinkedIn-link', byUrl.get(liSlug(li.url))], ['naam', byName.get(k.full)]];
    for (const [why, hits] of tries) {
      if (!hits || !hits.length) continue;
      if (hits.length === 1) { it.status = 'match'; it.gp = hits[0].resourceName; it.reason = why; }
      else { it.status = 'doubt'; it.cands = hits.map(h => h.resourceName); it.reason = `${hits.length} contacten met dezelfde ${why}`; }
      break;
    }
    if (it.status === 'new' && byFuzzy.get(k.fuzzy)?.length) {
      it.status = 'doubt'; it.cands = byFuzzy.get(k.fuzzy).map(h => h.resourceName); it.reason = 'lijkt op naam';
    }
    return it;
  });
  // Twee LinkedIn-connecties die op naam bij hetzelfde Google-contact uitkomen: niet raden, laat kiezen
  const nameHits = new Map();
  state.items.forEach(it => { if (it.status === 'match' && it.reason === 'naam') nameHits.set(it.gp, (nameHits.get(it.gp) || 0) + 1); });
  state.items.forEach(it => {
    if (it.status === 'match' && it.reason === 'naam' && nameHits.get(it.gp) > 1) {
      it.status = 'doubt'; it.cands = [it.gp]; it.reason = 'meerdere LinkedIn-connecties met deze naam'; it.gp = null;
    }
    if (it.status === 'match') { applyChanges(it, state.gByRes.get(it.gp)); autoTick(it); }
  });
  $('#results').hidden = false; $('#applyBar').hidden = false;
  if (!state.items.some(i => cat(i) === state.tab)) state.tab = ['changes', 'doubt', 'new', 'same'].find(t => state.items.some(i => cat(i) === t)) || 'changes';
  render();
}

function cat(it) {
  if (!it.result?.ok && (it.status === 'new' || it.status === 'doubt') && isIgnoredPerson(it.li)) return 'ignored';
  if (it.status === 'doubt') return 'doubt';
  if (it.status === 'new') return 'new';
  if (it.changes.length || it.result) return 'changes';
  return it.ignChanges.length ? 'ignored' : 'same';
}
const TABS = {
  changes: ['Wijzigingen', 'Gevonden in Google Contacts met iets nieuws van LinkedIn. Alleen LinkedIn-links bij zekere koppelingen staan al aangevinkt (zie onderaan); de rest vink je zelf aan, per persoon of per veld. “Niet meer voorstellen” onthoudt dat je dit voorstel niet wilt.'],
  doubt: ['Twijfelgevallen', 'Niet zeker wie dit in Google Contacts is. Kies het juiste contact, maak een nieuw contact aan, of sla over.'],
  new: ['Nieuw', 'Staat nog niet in Google Contacts. Er staat niets aangevinkt: kies zelf wie je wilt toevoegen. “Nooit toevoegen” onthoudt dat je deze persoon niet wilt.'],
  same: ['Up-to-date', 'Gevonden en niets te wijzigen.'],
  ignored: ['Genegeerd', 'Voorstellen waarvan je hebt gezegd: niet meer voorstellen. Verandert de informatie op LinkedIn, dan krijg je het nieuwe voorstel wél weer te zien. “Terugzetten” maakt je keuze ongedaan.']
};

function matchesQuery(it) {
  if (!state.q) return true;
  const hay = normText([it.li.first, it.li.last, it.li.company, it.li.position].join(' '));
  return normText(state.q).split(' ').every(w => hay.includes(w));
}
function visible() { return state.items.filter(it => cat(it) === state.tab && matchesQuery(it)); }

function render() {
  const counts = { changes: 0, doubt: 0, new: 0, same: 0, ignored: 0 };
  state.items.forEach(it => counts[cat(it)]++);
  $('#tabs').innerHTML = Object.entries(TABS).map(([k, [lbl]]) =>
    `<button class="tab ${k === state.tab ? 'on' : ''}" data-tab="${k}">${lbl}<span class="c">${counts[k]}</span></button>`).join('');
  $('#tabHint').textContent = TABS[state.tab][1];
  const canSelect = state.tab !== 'same' && state.tab !== 'ignored';
  $('#selAll').hidden = $('#selNone').hidden = !canSelect;
  const list = visible();
  $('#list').innerHTML = list.length ? list.map(rowHtml).join('') : '<div class="empty">Niets in deze lijst.</div>';
  updateSummary();
}

function resultBadge(it) {
  if (!it.result) return '';
  return it.result.ok ? `<span class="badge ok">✓ ${esc(it.result.msg)}</span>` : `<span class="badge err">Fout: ${esc(it.result.msg)}</span>`;
}
function liLine(li) {
  const bits = [fmtOrg(li.position, li.company)];
  if (li.email) bits.push(li.email);
  if (li.connectedOn) bits.push('verbonden ' + li.connectedOn);
  return bits.map(esc).join(' · ');
}
function orgGrid(c) {
  const cell = (v, changed, cls) => !v ? '<span class="none">(leeg)</span>' : `<span class="${changed ? cls : 'same'}">${esc(v)}</span>`;
  return `<div class="ogrid"><span></span><span class="h">Functie</span><span class="h">Werkgever</span>
    <span class="tag">nu</span><div>${cell(c.fromTitle, c.titleChanged, 'old')}</div><div>${cell(c.fromCompany, c.companyChanged, 'old')}</div>
    <span class="tag">wordt</span><div>${cell(c.toTitle, c.titleChanged, 'new')}</div><div>${cell(c.toCompany, c.companyChanged, 'new')}</div></div>`;
}
function changesHtml(it) {
  const done = it.result?.ok;
  const act = it.changes.map((c, i) => `<li><label><input type="checkbox" data-act="chg" data-id="${it.id}" data-i="${i}" ${c.on ? 'checked' : ''} ${done ? 'disabled' : ''}>
    <b>${esc(c.label)}</b></label>${c.auto && c.on && !done ? ' <span class="badge ok">zekere koppeling</span>' : ''}${done ? '' : `<button class="ghost mini" data-act="ign" data-id="${it.id}" data-i="${i}">Niet meer voorstellen</button>`}
    ${c.k === 'org' ? orgGrid(c) : `<div class="cmp"><span class="tag">nu</span>${c.from && c.from !== '—' ? `<span class="old">${esc(c.from)}</span>` : '<span class="none">(leeg)</span>'}</div>
    <div class="cmp"><span class="tag">wordt</span><span class="new">${esc(c.to)}</span></div>`}</li>`).join('');
  const ign = done ? '' : (it.ignChanges || []).map(c => `<li class="ign">Genegeerd — ${esc(c.label)}: ${esc(c.to)}<button class="ghost mini" data-act="unign" data-id="${it.id}" data-k="${c.k}">Terugzetten</button></li>`).join('');
  return `<ul class="changes">${act}${ign}</ul>`;
}
function rowHtml(it) {
  const li = it.li, name = esc([li.first, li.last].join(' '));
  const link = li.url ? `<a href="${esc(li.url)}" target="_blank" rel="noopener">LinkedIn ↗</a>` : '';
  const done = it.result?.ok;
  const cb = `<input type="checkbox" data-act="sel" data-id="${it.id}" ${it.sel ? 'checked' : ''} ${done ? 'disabled' : ''}>`;
  const cls = `item ${done ? 'done' : ''}`;
  const c = cat(it);
  const linkBtn = done ? '' : `<button class="ghost mini" data-act="linkopen" data-id="${it.id}">${it.linking ? 'Zoeken sluiten' : 'Koppelen aan bestaand contact…'}</button>`;
  const linkBox = it.linking && !done ? `<div class="sub linkbox"><input type="search" data-act="linkq" data-id="${it.id}" value="${esc(it.linkQ || '')}" placeholder="Zoek in je Google-contacten op naam, e-mail of bedrijf">
      <div id="lr-${it.id}">${linkResults(it)}</div></div>` : '';
  const unlinkBtn = !done && it.status === 'match' && /koppeling/.test(it.reason) ? `<button class="ghost mini" data-act="unlink" data-id="${it.id}">Ontkoppelen</button>` : '';
  const ignP = done ? '' : `<button class="ghost mini" data-act="ignp" data-id="${it.id}">${it.status === 'new' ? 'Nooit toevoegen' : 'Niet meer voorstellen'}</button>`;
  if (c === 'same') {
    const gp = state.gByRes.get(it.gp);
    return `<div class="${cls}"><div class="head"><span class="name">${name}</span>${link}<span class="badge">via ${esc(it.reason)}</span>${unlinkBtn}</div>
      <div class="sub">Google: ${esc(gName(gp))} · ${esc(fmtOrg(primaryOrg(gp)?.title, primaryOrg(gp)?.name))}</div></div>`;
  }
  if (c === 'ignored') {
    if (isIgnoredPerson(li)) {
      return `<div class="${cls}"><div class="head"><span class="name">${name}</span>${link}<span class="badge warn">${it.status === 'new' ? 'nooit toevoegen' : 'niet meer voorstellen'}</span>
        <button class="ghost mini" data-act="unignp" data-id="${it.id}">Terugzetten</button></div><div class="sub">${liLine(li)}</div></div>`;
    }
    const gp = state.gByRes.get(it.gp);
    return `<div class="${cls}"><div class="head"><span class="name">${name}</span>${link}<span class="badge">via ${esc(it.reason)}</span></div>
      <div class="sub">In Google als: ${esc(gName(gp))}</div>${changesHtml(it)}</div>`;
  }
  if (c === 'new') {
    return `<div class="${cls}"><div class="head"><label>${cb} <span class="name">${name}</span></label>${link}${resultBadge(it)}${linkBtn}${ignP}</div>
      <div class="sub">${liLine(li)}</div>${linkBox}</div>`;
  }
  if (c === 'doubt') {
    const opts = it.cands.map(r => { const p = state.gByRes.get(r); const o = primaryOrg(p);
      const extra = [fmtOrg(o?.title, o?.name), p.emailAddresses?.[0]?.value].filter(x => x && x !== '—').join(', ');
      return `<option value="${esc(r)}" ${it.choice === r ? 'selected' : ''}>${esc(gName(p))}${extra ? ' — ' + esc(extra) : ''}</option>`; }).join('');
    const chosen = it.choice && it.choice !== 'new';
    return `<div class="${cls}"><div class="head"><label>${cb} <span class="name">${name}</span></label>${link}<span class="badge warn">${esc(it.reason)}</span>${resultBadge(it)}${linkBtn}${ignP}</div>
      <div class="sub">LinkedIn: ${liLine(li)}</div>${linkBox}
      <div class="sub"><select data-act="choice" data-id="${it.id}" ${done ? 'disabled' : ''}>
        <option value="">— overslaan —</option>${opts}<option value="new" ${it.choice === 'new' ? 'selected' : ''}>➕ Nieuw contact aanmaken</option></select></div>
      ${chosen ? (it.changes.length || it.ignChanges.length ? changesHtml(it) : '<div class="sub">Dit contact is al up-to-date.</div>') : ''}</div>`;
  }
  const gp = state.gByRes.get(it.gp);
  return `<div class="${cls}"><div class="head"><label>${cb} <span class="name">${name}</span></label>${link}<span class="badge">via ${esc(it.reason)}</span>${resultBadge(it)}${unlinkBtn}</div>
    <div class="sub">In Google als: ${esc(gName(gp))}</div>${changesHtml(it)}</div>`;
}

/* ---------- handmatig koppelen ---------- */
let gHay = new Map();
function hayFor(p) {
  if (!gHay.has(p.resourceName)) {
    const bits = [];
    (p.names || []).forEach(n => bits.push(n.displayName, n.givenName, n.middleName, n.familyName));
    (p.emailAddresses || []).forEach(e => bits.push(e.value));
    (p.organizations || []).forEach(o => bits.push(o.name, o.title));
    gHay.set(p.resourceName, normText(bits.filter(Boolean).join(' ')));
  }
  return gHay.get(p.resourceName);
}
function defaultLinkQ(li) {
  const l = nameWords(cleanLast(li.last)).filter(w => !PARTICLES.has(w));
  return l.length ? l[l.length - 1] : nameWords(li.first)[0] || '';
}
function linkResults(it) {
  const q = normText(it.linkQ || '').split(' ').filter(Boolean);
  if (!q.length) return '<div class="status">Typ een naam om te zoeken.</div>';
  const hits = state.google.filter(p => { const h = hayFor(p); return q.every(w => h.includes(w)); });
  if (!hits.length) return '<div class="status">Geen Google-contact gevonden. Probeer een ander deel van de naam of het e-mailadres.</div>';
  const shown = hits.slice(0, 8).map(p => {
    const o = primaryOrg(p);
    const extra = [fmtOrg(o?.title, o?.name), p.emailAddresses?.[0]?.value].filter(x => x && x !== '—').join(' · ');
    return `<button class="pick" data-act="linkto" data-id="${it.id}" data-res="${esc(p.resourceName)}"><b>${esc(gName(p))}</b>${extra ? ' <span class="status">' + esc(extra) + '</span>' : ''}</button>`;
  }).join('');
  return shown + (hits.length > 8 ? `<div class="status">…en nog ${hits.length - 8}. Typ meer om te verfijnen.</div>` : '');
}
function linkTo(it, res) {
  ignore(it.li, 'link', res);
  it.status = 'match'; it.gp = res; it.reason = 'jouw koppeling'; it.choice = ''; it.cands = [];
  it.linking = false; it.sel = false; it.changes = [];
  applyChanges(it, state.gByRes.get(res)); autoTick(it);
}
function unlink(it) {
  unignore(it.li, 'link');
  it.status = 'new'; it.gp = null; it.reason = ''; it.changes = []; it.ignChanges = []; it.sel = false;
}
$('#list').addEventListener('input', e => {
  const t = e.target; if (t.dataset.act !== 'linkq') return;
  const it = state.items[+t.dataset.id]; if (!it) return;
  it.linkQ = t.value;
  const box = document.getElementById('lr-' + it.id); if (box) box.innerHTML = linkResults(it);
});

/* ---------- LinkedIn-link automatisch aanvinken ---------- */
let autoUrl = true;
try { autoUrl = localStorage.getItem('li2g.autoUrl') !== '0'; } catch (e) {}
$('#autoUrl').checked = autoUrl;
function emailDomainWords(gp) {
  return (gp.emailAddresses || []).map(e => normText(((e.value || '').split('@')[1] || '').split('.').slice(0, -1).join(' '))).join(' ');
}
// Zeker = e-mailadres komt overeen, jij hebt zelf gekoppeld, of: naam klopt én bedrijf klopt (in Google-organisatie of e-maildomein)
function isConfident(it, gp) {
  if (!gp) return false;
  if (it.status === 'doubt') return !!(it.choice && it.choice !== 'new');
  if (['e-mail', 'jouw koppeling', 'jouw eerdere koppeling'].includes(it.reason)) return true;
  if (it.reason !== 'naam' || !it.li.company) return false;
  if ((gp.organizations || []).some(o => sameCompany(it.li.company, o.name))) return true;
  const co = words(it.li.company).filter(t => !LEGAL.has(t)).join('');
  const dom = emailDomainWords(gp).replace(/ /g, '');
  return co.length > 3 && dom.length > 3 && (dom.includes(co) || co.includes(dom));
}
function autoTick(it) {
  if (it.result?.ok) return;
  const c = it.changes.find(x => x.k === 'url'); if (!c) return;
  const res = targetRes(it);
  c.auto = isConfident(it, res ? state.gByRes.get(res) : null);
  if (c.auto) c.on = autoUrl;
  it.sel = it.changes.some(x => x.on);
}
$('#autoUrl').addEventListener('change', e => {
  autoUrl = e.target.checked;
  try { localStorage.setItem('li2g.autoUrl', autoUrl ? '1' : '0'); } catch (err) {}
  App.KeuzeSync.touch('li2g.autoUrl');
  state.items.forEach(it => { const c = it.changes.find(x => x.k === 'url' && x.auto); if (c && !it.result?.ok) { c.on = autoUrl; it.sel = it.changes.some(x => x.on); } });
  render();
});

/* ---------- interactie ---------- */
$('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { state.tab = b.dataset.tab; render(); } });
$('#search').addEventListener('input', e => { state.q = e.target.value; render(); });
$('#list').addEventListener('change', e => {
  const t = e.target, it = state.items[+t.dataset.id]; if (!it || t.dataset.act === 'linkq') return;
  if (t.dataset.act === 'sel') { it.sel = t.checked; it.changes.forEach(c => c.on = t.checked); }
  if (t.dataset.act === 'chg') { it.changes[+t.dataset.i].on = t.checked; it.sel = it.changes.some(c => c.on); }
  if (t.dataset.act === 'choice') {
    it.choice = t.value;
    const res = targetRes(it);
    if (res) ignore(it.li, 'link', res); else unignore(it.li, 'link');
    applyChanges(it, res ? state.gByRes.get(res) : null);
    it.sel = it.choice === 'new';
    if (res) autoTick(it);
  }
  render();
});
$('#list').addEventListener('click', e => {
  const b = e.target.closest('button[data-act]'); if (!b) return;
  const it = state.items[+b.dataset.id]; if (!it) return;
  const a = b.dataset.act;
  if (a === 'ign') { const c = it.changes[+b.dataset.i]; ignore(it.li, c.k, ignVal(c)); }
  if (a === 'unign') unignore(it.li, b.dataset.k);
  if (a === 'ignp') { ignore(it.li, 'person', true); it.sel = false; }
  if (a === 'unignp') unignore(it.li, 'person');
  if (a === 'linkopen') {
    it.linking = !it.linking;
    if (it.linking && it.linkQ == null) it.linkQ = defaultLinkQ(it.li);
    render();
    if (it.linking) { const inp = document.querySelector(`input[data-act=linkq][data-id="${it.id}"]`); if (inp) { inp.focus(); inp.select(); } }
    return;
  }
  if (a === 'linkto') {
    const p = state.gByRes.get(b.dataset.res);
    linkTo(it, b.dataset.res);
    render();
    $('#tabHint').textContent = `✓ ${[it.li.first, it.li.last].join(' ')} is gekoppeld aan “${gName(p)}” en staat nu onder ${cat(it) === 'changes' ? 'Wijzigingen' : cat(it) === 'same' ? 'Up-to-date' : 'Genegeerd'}. De app onthoudt deze koppeling.`;
    return;
  }
  if (a === 'unlink') unlink(it);
  state.items.forEach(refreshItem);
  render();
});
function setAll(v) {
  visible().forEach(it => {
    if (it.result?.ok) return;
    if (it.status === 'doubt' && !it.choice) return;
    if (it.status === 'doubt' && it.choice !== 'new' && !it.changes.length) return;
    it.sel = v;
    if (it.changes.length) it.changes.forEach(c => c.on = v);
  });
  render();
}
$('#selAll').addEventListener('click', () => setAll(true));
$('#selNone').addEventListener('click', () => setAll(false));

function plan() {
  const ups = [], crs = [];
  for (const it of state.items) {
    if (!it.sel || it.result?.ok) continue;
    if ((it.status === 'new' || it.status === 'doubt') && isIgnoredPerson(it.li)) continue;
    if (it.status === 'new' || (it.status === 'doubt' && it.choice === 'new')) crs.push(it);
    else if ((it.status === 'match' || (it.status === 'doubt' && it.choice)) && it.changes.some(c => c.on)) ups.push(it);
  }
  return { ups, crs };
}
function updateSummary() {
  const { ups, crs } = plan();
  $('#applySummary').textContent = `${ups.length} bijwerken · ${crs.length} nieuw aanmaken`;
  $('#btnApply').disabled = !(ups.length + crs.length);
}

/* ---------- doorvoeren ---------- */
const strip = arr => (arr || []).map(x => { const { metadata, formattedType, ...rest } = x; return rest; });
function buildUpdate(it, gp) {
  const on = new Set(it.changes.filter(c => c.on).map(c => c.k));
  const body = { etag: gp.etag }, fields = [];
  if (on.has('org')) {
    const orgs = strip(gp.organizations), cur = primaryOrg(gp), i = cur ? (gp.organizations || []).indexOf(cur) : -1;
    const oc = it.changes.find(c => c.k === 'org');
    const next = { name: oc?.toCompany ?? (it.li.company || cur?.name || ''), title: oc?.toTitle ?? (it.li.position || cur?.title || ''), current: true };
    if (i >= 0) orgs[i] = { ...orgs[i], ...next }; else orgs.unshift(next);
    body.organizations = orgs; fields.push('organizations');
  }
  if (on.has('url')) { body.urls = strip(gp.urls).concat({ value: it.li.url, type: 'LinkedIn' }); fields.push('urls'); }
  if (on.has('email')) { body.emailAddresses = strip(gp.emailAddresses).concat({ value: it.li.email, type: 'other' }); fields.push('emailAddresses'); }
  return { body, fields };
}
async function doUpdate(it, onWait) {
  const res = it.status === 'doubt' ? it.choice : it.gp;
  for (let attempt = 0; attempt < 2; attempt++) {
    const gp = state.gByRes.get(res);
    const { body, fields } = buildUpdate(it, gp);
    try {
      const p = await api(`${res}:updateContact?updatePersonFields=${fields.join(',')}&personFields=${FIELDS}`, { method: 'PATCH', body, onWait });
      state.gByRes.set(res, p); gHay.delete(res);
      const idx = state.google.findIndex(x => x.resourceName === res); if (idx >= 0) state.google[idx] = p;
      return fields.length + ' veld(en) bijgewerkt';
    } catch (e) {
      if (attempt === 0 && (e.reason === 'FAILED_PRECONDITION' || /etag/i.test(e.message))) {
        const fresh = await api(`${res}?personFields=${FIELDS}`); state.gByRes.set(res, fresh); continue;
      }
      throw e;
    }
  }
}
async function linkedInGroup() {
  const d = await api('contactGroups?pageSize=1000');
  const g = (d.contactGroups || []).find(x => x.groupType === 'USER_CONTACT_GROUP' && (x.name || '').toLowerCase() === 'linkedin');
  if (g) return g.resourceName;
  const c = await api('contactGroups', { method: 'POST', body: { contactGroup: { name: 'LinkedIn' } } });
  return c.resourceName;
}
async function doCreate(it, group, onWait) {
  const li = it.li;
  const person = { names: [{ givenName: li.first, familyName: cleanLast(li.last).trim() }] };
  if (li.company || li.position) person.organizations = [{ name: li.company, title: li.position, current: true }];
  if (li.url) person.urls = [{ value: li.url, type: 'LinkedIn' }];
  if (li.email) person.emailAddresses = [{ value: li.email, type: 'other' }];
  if (group) person.memberships = [
    { contactGroupMembership: { contactGroupResourceName: 'contactGroups/myContacts' } },
    { contactGroupMembership: { contactGroupResourceName: group } }];
  const p = await api(`people:createContact?personFields=${FIELDS}`, { method: 'POST', body: person, onWait });
  state.google.push(p); state.gByRes.set(p.resourceName, p);
  return 'aangemaakt';
}

$('#btnApply').addEventListener('click', async () => {
  const { ups, crs } = plan();
  if (!confirm(`Je gaat ${ups.length} contact(en) bijwerken en ${crs.length} nieuw aanmaken in Google Contacts.\n\nDe app zet eerst automatisch een back-up van deze contacten in je Google Drive. Doorgaan?`)) return;
  try { await getToken(); } catch (e) { alert(e.message); return; }
  if (ups.length) { const ps = [...new Set(ups.map(it => it.status === 'doubt' ? it.choice : it.gp))].map(r => state.gByRes.get(r)).filter(Boolean); await App.Backup.before(ps, 'voor-linkedin'); }
  const all = ups.map(it => ['u', it]).concat(crs.map(it => ['c', it]));
  $('#overlay').hidden = false; $('#progClose').hidden = true; $('#progTitle').textContent = 'Bezig met doorvoeren…';
  const txt = $('#progText'), bar = $('#progBar');
  let ok = 0, fail = 0, group = null, stopped = false; App.Run.start();
  const onWait = s => { txt.textContent = `Google vraagt om even te wachten (${s} s)…`; };
  if (crs.length && $('#useLabel').checked) {
    try { group = await linkedInGroup(); } catch (e) { txt.textContent = 'Label “LinkedIn” kon niet worden gemaakt; ga door zonder label.'; }
  }
  for (let n = 0; n < all.length; n++) {
    const [kind, it] = all[n];
    txt.textContent = `${n + 1} van ${all.length}: ${it.li.first} ${it.li.last}`;
    bar.style.width = (n / all.length * 100) + '%';
    try {
      const msg = kind === 'u' ? await doUpdate(it, onWait) : await doCreate(it, group, onWait);
      it.result = { ok: true, msg }; it.sel = false; ok++;
    } catch (e) { it.result = { ok: false, msg: e.message }; fail++; if (App.isNetErr(e)) { stopped = all.length - n - 1; break; } }
    if (n < all.length - 1) await sleep(WRITE_DELAY);
  }
  bar.style.width = '100%';
  App.Run.stop();
  $('#progTitle').textContent = stopped !== false ? 'Gestopt: geen verbinding' : 'Klaar';
  txt.textContent = `${ok} gelukt${fail ? `, ${fail} mislukt (zie de rode meldingen in de lijst)` : ''}${stopped !== false ? `, ${stopped} niet meer geprobeerd. Zodra je weer verbinding hebt: lees Connections.csv opnieuw in; wat gelukt is, staat dan bij Up-to-date` : ''}.`;
  App.Data.sync().catch(() => {});   // gedeelde kopie bijwerken voor de andere pagina's
  $('#progClose').hidden = false;
  render();
});
$('#progClose').addEventListener('click', () => { $('#overlay').hidden = true; });
