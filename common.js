/* Gedeelde code voor alle pagina's van LinkedIn → Google Contacts.
   - App.getToken(scopes): Google-inlog (één inlog voor de hele pagina, extra rechten worden pas gevraagd als ze nodig zijn)
   - App.api(path, opts): People API (of een volledige URL), met wachten bij drukte
   - KeuzeSync: keuzes ("niet meer voorstellen" e.d.) bewaren in een verborgen map in je eigen Google Drive
   - Hulpfuncties om namen en bedrijven te vergelijken */
(() => {
'use strict';
// Het versienummer staat in versie.json; nav.js bewaart het in de browser zodra er een nieuwe versie is.
const VERSION = window.APP_V && /^\d+\.\d+\.\d+$/.test(window.APP_V) && window.APP_V !== '99.0.0' ? window.APP_V : '';
const DEFAULT_CLIENT_ID = '21208591537-p1ks36o6n09i6pik7m2nua7mtg10u2ru.apps.googleusercontent.com';
const validId = v => /^\d+-[a-z0-9]+\.apps\.googleusercontent\.com$/i.test((v || '').trim());
const S = {
  contacts: 'https://www.googleapis.com/auth/contacts',
  drive: 'https://www.googleapis.com/auth/drive.appdata',
  other: 'https://www.googleapis.com/auth/contacts.other.readonly',
  gmail: 'https://www.googleapis.com/auth/gmail.readonly',
  profile: 'https://www.googleapis.com/auth/userinfo.profile',
  email: 'https://www.googleapis.com/auth/userinfo.email'
};
const LOGIN_SCOPES = [S.contacts, S.drive, S.profile, S.email];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

/* ---------- inloggen ---------- */
// De toegangssleutel van Google is een uur geldig. Hij wordt in deze browser bewaard, zodat je niet per pagina
// opnieuw hoeft in te loggen. "Uitloggen" (balk bovenaan) wist hem.
let token = null, tokenExp = 0, granted = new Set(), client = null, clientId = '', pending = null;
try {
  const t = JSON.parse(lsGet('li2g.token') || 'null');
  if (t && t.exp > Date.now() + 60000) { token = t.token; tokenExp = t.exp; granted = new Set(t.scope || []); }
} catch (e) {}
const tokenValid = () => !!token && Date.now() < tokenExp - 60000;
function clientIdNow() { const s = lsGet('li2g.clientId'); return validId(s) ? s.trim() : DEFAULT_CLIENT_ID; }
function getToken(scopes = [S.contacts]) {
  const want = [...new Set([S.contacts, ...scopes])];
  const missing = want.filter(s => !granted.has(s));
  if (tokenValid() && !missing.length) return Promise.resolve(token);
  if (!window.google?.accounts?.oauth2) return Promise.reject(new Error('Het Google-inlogscript is nog niet geladen. Wacht een paar seconden en probeer opnieuw.'));
  const id = clientIdNow();
  if (!client || clientId !== id) {
    clientId = id;
    const hint = lsGet('li2g.me') ? JSON.parse(lsGet('li2g.me')).email : '';
    client = google.accounts.oauth2.initTokenClient({
      client_id: id, scope: S.contacts, include_granted_scopes: true, ...(hint ? { hint } : {}),
      callback: r => {
        const p = pending; pending = null; if (!p) return;
        if (r.error) return p.rej(new Error('Inloggen mislukt: ' + r.error));
        granted = new Set((r.scope || '').split(/\s+/).filter(Boolean));
        if (!granted.has(S.contacts)) return p.rej(new Error('Je hebt geen toegang tot je contacten gegeven. Vink dat aan bij het inloggen.'));
        token = r.access_token; tokenExp = Date.now() + (r.expires_in || 3600) * 1000;
        lsSet('li2g.token', JSON.stringify({ token, exp: tokenExp, scope: [...granted] }));
        p.res(token); Bar.render();
      },
      error_callback: e => { const p = pending; pending = null; p && p.rej(new Error(e.type === 'popup_closed' ? 'Inlogvenster gesloten.' : 'Inloggen mislukt (' + e.type + '). Staat je pop-upblokkering uit voor deze site?')); }
    });
  }
  return new Promise((res, rej) => { pending = { res, rej }; client.requestAccessToken({ prompt: '', scope: [...new Set([...granted, ...want])].join(' ') }); });
}
const has = scope => granted.has(scope);
const resetToken = () => { token = null; tokenExp = 0; try { localStorage.removeItem('li2g.token'); } catch (e) {} };

async function api(path, opts = {}, attempt = 0) {
  const t = await getToken(opts.scopes || [S.contacts]);
  const url = /^https?:/.test(path) ? path : 'https://people.googleapis.com/v1/' + path;
  const r = await fetch(url, { method: opts.method || 'GET',
    headers: { Authorization: 'Bearer ' + t, ...(opts.body ? { 'Content-Type': 'application/json' } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined });
  if ((r.status === 429 || r.status >= 500) && attempt < 5) { opts.onWait?.(); await sleep([10, 20, 40, 60, 90][attempt] * 1000); return api(path, opts, attempt + 1); }
  if (r.status === 401 && attempt < 1) { resetToken(); return api(path, opts, attempt + 1); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(d.error?.message || 'HTTP ' + r.status); e.status = r.status; e.reason = d.error?.status; throw e; }
  if (opts.method && opts.method !== 'GET') { try { await Log.capture(path, opts, d); } catch (e) { console.warn('logboek', e); } }
  return d;
}

/* ---------- logboek: alles wat de app in Google Contacts verandert ---------- */
// Per contact wordt vastgelegd wat er was en wat het werd, zodat je het later kunt terugdraaien.
// Het logboek staat in deze browser en (als je keuzes in Google Drive worden bewaard) ook in je Google-account.
const LOGFILE = 'logboek.json', LOGMAX = 2000, LOGDAYS = 365;
// zoals clean(), maar bij namen blijft de vrije weergavenaam ("Rupert, Aart") bewaard, zodat terugdraaien die ook terugzet
const pickF = (o, fs) => { const r = {}; fs.forEach(f => { r[f] = clean(o?.[f] || []); if (f === 'names') r[f].forEach((n, i) => { const src = o?.names?.[i] || {}, comp = [src.givenName, src.middleName, src.familyName].filter(Boolean).join(' ');
    const u = src.unstructuredName || (src.displayName && src.displayName !== comp ? src.displayName : ''); if (u) n.unstructuredName = u; }); }); return r; };
const Log = {
  entries: null, _p: null, timer: null, listeners: [],
  async load() { await (this._p || (this._p = idbGet('log').then(v => { this.entries = Array.isArray(v) ? v : []; }).catch(() => { this.entries = []; }))); return this.entries; },
  onChange(f) { this.listeners.push(f); },
  async save(push = true) {
    const cut = Date.now() - LOGDAYS * 864e5;
    this.entries = this.entries.filter(e => e.t > cut).sort((a, b) => a.t - b.t).slice(-LOGMAX);
    await idbSet('log', this.entries); this.listeners.forEach(f => { try { f(this.entries); } catch (e) {} });
    if (push && Sync.state === 'aan') { clearTimeout(this.timer); this.timer = setTimeout(() => this.sync().catch(() => {}), 3000); }
  },
  async add(list) { await this.load(); this.entries.push(...list); await this.save(); },
  async mark(id, patch) { await this.load(); const e = this.entries.find(x => x.id === id); if (e) Object.assign(e, patch); await this.save(); },
  capture(path, opts, d) {
    if (/^https?:/.test(path)) return;
    const [p0, qs] = path.split('?'), q = new URLSearchParams(qs || '');
    const by = rn => (Data.people || []).find(p => p.resourceName === rn);
    const nm = p => p ? gName(p) : '';
    const batch = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const base = { t: Date.now(), page: (location.pathname.split('/').pop() || 'index.html').replace('.html', ''), batch };
    let i = 0; const id = () => batch + '-' + (i++); const out = [];
    if (p0.endsWith(':updateContact')) {
      const rn = p0.replace(':updateContact', ''), fs = (q.get('updatePersonFields') || '').split(',').filter(Boolean), b = by(rn);
      out.push({ ...base, id: id(), kind: 'update', rn, name: nm(d?.names ? d : b), fields: fs, before: pickF(b, fs), after: pickF(opts.body, fs) });
    } else if (p0 === 'people:batchUpdateContacts') {
      const fs = (opts.body.updateMask || '').split(',').filter(Boolean);
      for (const [rn, c] of Object.entries(opts.body.contacts || {})) {
        const r = d.updateResult?.[rn]; if (!r?.person || r.status?.code) continue;
        const b = by(rn); out.push({ ...base, id: id(), kind: 'update', rn, name: nm(b), fields: fs, before: pickF(b, fs), after: pickF(c, fs) });
      }
    } else if (p0 === 'people:createContact') out.push({ ...base, id: id(), kind: 'create', rn: d.resourceName, name: gName(d), after: clean(opts.body) });
    else if (p0 === 'people:batchCreateContacts') (d.createdPeople || []).forEach((r, k) => { const c = opts.body.contacts[k]?.contactPerson || {};
      if (r.person && !r.status?.code) out.push({ ...base, id: id(), kind: 'create', rn: r.person.resourceName, name: gName(c), after: clean(c) }); });
    else if (p0 === 'people:batchDeleteContacts') (opts.body.resourceNames || []).forEach(rn => { const b = by(rn); out.push({ ...base, id: id(), kind: 'delete', rn, name: nm(b), before: b ? clean(strip(b)) : null }); });
    else if (p0.endsWith('/members:modify')) {
      const g = p0.replace('/members:modify', ''), gname = (Data.groups || []).find(x => x.resourceName === g)?.name || opts.groupName || g.split('/')[1];
      [['add', opts.body.resourceNamesToAdd], ['remove', opts.body.resourceNamesToRemove]].forEach(([how, rns]) => (rns || []).forEach(rn => out.push({ ...base, id: id(), kind: 'label', how, group: g, gname, rn, name: nm(by(rn)) })));
    } else if (p0.endsWith(':updateContactPhoto') || p0.endsWith(':deleteContactPhoto')) { const del = p0.endsWith(':deleteContactPhoto'), rn = p0.replace(/:(update|delete)ContactPhoto$/, ''); out.push({ ...base, id: id(), kind: 'photo', how: del ? 'del' : 'set', rn, name: nm(d?.person?.names ? d.person : by(rn)) }); }
    if (out.length) return this.add(out);
  },
  // samenvoegen met het logboek in Google Drive (andere toestellen)
  async sync() {
    if (!has(S.drive) || !Sync.tokenFn) return;
    await this.load();
    const fid = await findAppFile(LOGFILE);
    let changed = false;
    if (fid) {
      const d = await (await dfetch(`https://www.googleapis.com/drive/v3/files/${fid}?alt=media`)).json().catch(() => ({}));
      const mine = new Map(this.entries.map(e => [e.id, e]));
      for (const e of Array.isArray(d.entries) ? d.entries : []) {
        const m = mine.get(e.id);
        if (!m) { this.entries.push(e); changed = true; } else if (e.undone && !m.undone) { m.undone = e.undone; changed = true; }
      }
    }
    if (changed) await this.save(false);
    await writeAppFile(fid, LOGFILE, JSON.stringify({ app: 'contacten-logboek', bijgewerkt: new Date().toISOString(), entries: this.entries }));
  }
};
async function findAppFile(name) {
  const q = encodeURIComponent(`name='${name}'`);
  const f = (await (await dfetch(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id)`)).json()).files || [];
  return f[0]?.id || null;
}
async function writeAppFile(id, name, body) {
  if (id) { await dfetch(`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body }); return id; }
  const b = 'li2g' + Date.now();
  const mp = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, parents: ['appDataFolder'] })}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${b}--`;
  const r = await dfetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body: mp });
  return (await r.json()).id;
}

/* ---------- keuzes in Google Drive ---------- */
// Elke sleutel wordt met een tijdstempel bewaard; de nieuwste wint. Bij de allereerste koppeling worden lijsten samengevoegd.
const KEYS = ['li2g.ignored', 'li2g.autoUrl', 'li2g.labelIgnored', 'li2g.checked', 'li2g.enrichIgnored', 'li2g.gmailScanned', 'li2g.dupIgnored', 'li2g.cleanIgnored'];
const FILE = 'keuzes.json';
const Sync = { state: 'uit', msg: 'Keuzes staan nu alleen in deze browser.', fileId: null, timer: null, tokenFn: null };
const stamp = k => +(lsGet('li2g.t.' + k) || 0);
function setState(s, m) {
  Sync.state = s; Sync.msg = m;
  document.querySelectorAll('[data-sync-status]').forEach(el => { el.textContent = m; el.className = 'status ' + (s === 'aan' ? 'ok' : s === 'fout' ? 'err' : ''); });
}
async function dfetch(url, opts = {}) {
  const t = await Sync.tokenFn();
  const r = await fetch(url, { ...opts, headers: { Authorization: 'Bearer ' + t, ...(opts.headers || {}) } });
  if (!r.ok) { const d = await r.json().catch(() => ({})); throw new Error(d.error?.message || 'HTTP ' + r.status); }
  return r;
}
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
// Samenvoegen per keuze in plaats van het hele lijstje te vervangen: een keuze van het ene toestel overschrijft
// nooit de keuzes van een ander toestel. Een keuze verdwijnt alleen als je hem zelf terugdraait (Weer tonen, Terugzetten).
// Per keuze wordt bijgehouden wanneer hij is toegevoegd, gewijzigd of teruggedraaid; de nieuwste wint.
const chKey = k => 'li2g.ch.' + k, snapKey = k => 'li2g.snap.' + k;
const jget = k => { try { return JSON.parse(lsGet(k) || 'null'); } catch (e) { return null; } };
function pruneCh(ch) { const now = Date.now(); for (const [e, [t, del]] of Object.entries(ch)) if (now - t > (del ? 400 : 60) * 864e5) delete ch[e]; return ch; }
function mergeKeuze(lv, rv, lc, rc) {
  const out = {}, ch = { ...rc };
  for (const [e, v] of Object.entries(lc)) if (!ch[e] || v[0] >= ch[e][0]) ch[e] = v;
  for (const e of new Set([...Object.keys(rv), ...Object.keys(lv)])) {
    if (ch[e]?.[1]) continue;                                   // teruggedraaid (en daarna niet opnieuw gekozen)
    if (!(e in lv)) out[e] = rv[e]; else if (!(e in rv)) out[e] = lv[e];
    else out[e] = (lc[e]?.[0] || 0) >= (rc[e]?.[0] || 0) ? lv[e] : rv[e];   // beide: de laatst gewijzigde
  }
  return { out, ch: pruneCh(ch) };
}
async function pull() {
  const q = encodeURIComponent(`name='${FILE}'`);
  const files = (await (await dfetch(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id)`)).json()).files || [];
  if (!files.length) { Sync.fileId = null; return false; }
  Sync.fileId = files[0].id;
  const d = await (await dfetch(`https://www.googleapis.com/drive/v3/files/${Sync.fileId}?alt=media`)).json();
  let changed = false;
  for (const [k, rec] of Object.entries(d.keys || {})) {
    if (!KEYS.includes(k) || !rec) continue;
    const local = lsGet(k);
    let lv = null, rv = null; try { lv = JSON.parse(local); } catch (e) {} try { rv = JSON.parse(rec.v); } catch (e) {}
    if (isObj(rv) && (isObj(lv) || local == null)) {
      const { out, ch } = mergeKeuze(lv || {}, rv, jget(chKey(k)) || {}, rec.c || {});
      const str = JSON.stringify(out);
      if (str !== local) { lsSet(k, str); changed = true; }
      lsSet(chKey(k), JSON.stringify(ch)); lsSet(snapKey(k), str);
      lsSet('li2g.t.' + k, String(Math.max(stamp(k), rec.t || 0)));
    } else if (local == null || rec.t > stamp(k)) { lsSet(k, rec.v); lsSet('li2g.t.' + k, String(rec.t)); changed = true; }
  }
  return changed;
}
async function push() {
  const keys = {};
  for (const k of KEYS) { const v = lsGet(k); if (v == null) continue; if (!stamp(k)) lsSet('li2g.t.' + k, String(Date.now())); keys[k] = { v, t: stamp(k), c: jget(chKey(k)) || {} }; }
  const body = JSON.stringify({ app: 'linkedin-google-contacts', versie: VERSION, bijgewerkt: new Date().toISOString(), keys });
  if (Sync.fileId) {
    await dfetch(`https://www.googleapis.com/upload/drive/v3/files/${Sync.fileId}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body });
  } else {
    const b = 'li2g' + Date.now();
    const mp = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: FILE, parents: ['appDataFolder'] })}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${b}--`;
    const r = await dfetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body: mp });
    Sync.fileId = (await r.json()).id;
  }
}
const pullListeners = [];
const KeuzeSync = {
  onPull(cb) { pullListeners.push(cb); },
  // Start na het inloggen. Geeft true terug als er keuzes uit Drive zijn binnengekomen (de pagina laadt ze dan opnieuw).
  async start(tokenFn = () => getToken([S.contacts, S.drive])) {
    Sync.tokenFn = tokenFn;
    if (!has(S.drive)) { setState('uit', 'Keuzes staan alleen in deze browser: bij het inloggen is geen toegang tot de app-map in Google Drive gegeven.'); return false; }
    try {
      setState('bezig', 'Keuzes ophalen uit je Google-account…');
      const ch = await pull(); await push();
      Log.sync().catch(e => console.warn('logboek', e));
      if (ch) pullListeners.forEach(f => { try { f(); } catch (e) {} });
      setState('aan', 'Keuzes worden bewaard in je Google-account (verborgen app-map in Google Drive), dus ze gelden in elke browser.');
      return ch;
    } catch (e) {
      setState('fout', /has not been used|is disabled|accessNotConfigured/i.test(e.message)
        ? 'Keuzes staan alleen in deze browser: zet in Google Cloud de "Google Drive API" aan (zie handleiding).'
        : 'Keuzes staan alleen in deze browser: ' + e.message);
      return false;
    }
  },
  // Roep aan na elke wijziging van een van de KEYS in localStorage.
  touch(k, removed = []) {
    // wat is er nieuw of gewijzigd sinds de vorige keer? (teruggedraaide keuzes geeft de pagina zelf door)
    lsSet('li2g.t.' + k, String(Date.now()));
    const cur = jget(k), prev = jget(snapKey(k));
    if (isObj(cur)) {
      const ch = jget(chKey(k)) || {}, now = Date.now();
      for (const [e, v] of Object.entries(cur)) if (!isObj(prev) ? false : !(e in prev) || JSON.stringify(prev[e]) !== JSON.stringify(v)) ch[e] = [now, 0];
      if (!isObj(prev)) for (const e of Object.keys(cur)) if (!ch[e]) ch[e] = [now, 0];
      for (const e of removed) if (!(e in cur)) ch[e] = [now, 1];
      lsSet(chKey(k), JSON.stringify(pruneCh(ch))); lsSet(snapKey(k), JSON.stringify(cur));
    }
    if (Sync.state !== 'aan') return;
    clearTimeout(Sync.timer);
    Sync.timer = setTimeout(async () => {
      try { const changed = await pull(); await push(); if (changed) pullListeners.forEach(f => { try { f(); } catch (e) {} }); }
      catch (e) { setState('fout', 'Opslaan in je Google-account mislukt: ' + e.message); }
    }, 1500);
  },
  get state() { return Sync.state; },
  get msg() { return Sync.msg; }
};

/* ---------- gedeelde kopie van je contacten (in deze browser) ---------- */
// Alle pagina's gebruiken dezelfde kopie. Eerst wordt alles opgehaald; daarna alleen wat in Google is veranderd
// (met een "sync token" van Google). Na 7 dagen zonder synchroniseren haalt de app alles opnieuw op.
const FIELDS = 'names,emailAddresses,phoneNumbers,organizations,addresses,birthdays,biographies,urls,memberships,photos,metadata';
function idb() {
  return new Promise((res, rej) => { const r = indexedDB.open('li2g', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
}
async function idbGet(k) { const db = await idb(); return new Promise((res, rej) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
async function idbSet(k, v) { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); }
async function idbDel(k) { const db = await idb(); return new Promise(res => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').delete(k); t.oncomplete = () => res(); t.onerror = () => res(); }); }
const strip = p => Object.fromEntries(Object.entries(p).filter(([k]) => !k.startsWith('_')));
const Data = {
  FIELDS, people: null, groups: [], me: null, syncToken: null, syncedAt: 0, busy: false, error: '', listeners: [],
  // cb(Data) wordt aangeroepen zodra er gegevens zijn, en na elke synchronisatie
  onChange(cb) { this.listeners.push(cb); if (this.people) cb(this); },
  emit() { this.listeners.forEach(f => { try { f(this); } catch (e) { console.error(e); } }); Bar.render(); },
  byRes(rn) { return this.people?.find(p => p.resourceName === rn); },
  groupName(rn) { return this.groups.find(g => g.resourceName === rn)?.name; },
  async save() {
    try { await idbSet('cache', { fields: FIELDS, people: this.people.map(strip), groups: this.groups, me: this.me, syncToken: this.syncToken, syncedAt: this.syncedAt }); } catch (e) {}
  },
  async init() {
    try {
      const c = await idbGet('cache');
      if (c && c.fields === FIELDS && Array.isArray(c.people)) Object.assign(this, { people: c.people, groups: c.groups || [], me: c.me, syncToken: c.syncToken, syncedAt: c.syncedAt });
    } catch (e) {}
    if (this.people) this.emit(); else Bar.render();
    if (tokenValid() && navigator.onLine !== false) this.sync().catch(() => {});
  },
  async sync({ full = false } = {}) {
    if (this.busy) return this._p;
    this.busy = true; this.error = ''; Bar.render();
    this._p = (async () => {
      try {
        // Alleen de rechten gebruiken die er al zijn, zodat er zonder klik geen inlogvenster verschijnt
        await getToken([S.contacts]);
        if (!this.me?.name && has(S.profile)) {
          // je eigen naam voor de balk; mag mislukken zonder dat het ophalen stopt
          try {
            const me = await api('people/me?personFields=names,emailAddresses,phoneNumbers', { scopes: [S.contacts] });
            this.me = { name: me.names?.[0]?.displayName || '', email: me.emailAddresses?.[0]?.value || '', phones: (me.phoneNumbers || []).map(x => x.value) };
            if (this.me.email) lsSet('li2g.me', JSON.stringify({ email: this.me.email, name: this.me.name }));
          } catch (e) { this.me = this.me || null; }
        }
        const g = await api('contactGroups?pageSize=1000&groupFields=name,groupType,memberCount');
        this.groups = (g.contactGroups || []).filter(x => x.groupType === 'USER_CONTACT_GROUP').map(x => ({ resourceName: x.resourceName, name: x.formattedName || x.name, count: x.memberCount || 0 }));
        let delta = !full && this.syncToken && this.people;
        const fetchAll = async useToken => {
          const out = []; let pt = '', next = null;
          do {
            Bar.note(`Contacten ophalen… ${useToken ? '' : '(' + out.length + ')'}`);
            const d = await api(`people/me/connections?personFields=${FIELDS}&pageSize=1000${useToken ? '&syncToken=' + encodeURIComponent(this.syncToken) : '&requestSyncToken=true'}${pt ? '&pageToken=' + encodeURIComponent(pt) : ''}`);
            out.push(...(d.connections || [])); pt = d.nextPageToken; if (d.nextSyncToken) next = d.nextSyncToken;
          } while (pt);
          return { out, next };
        };
        let r;
        if (delta) {
          try { r = await fetchAll(true); }
          catch (e) { if (/sync token|expired|EXPIRED_SYNC_TOKEN|FAILED_PRECONDITION/i.test(e.message + ' ' + e.reason) || e.status === 400 || e.status === 410) delta = false; else throw e; }
        }
        if (delta) {
          const map = new Map(this.people.map(p => [p.resourceName, p]));
          r.out.forEach(p => { if (p.metadata?.deleted) map.delete(p.resourceName); else map.set(p.resourceName, p); });
          this.people = [...map.values()];
        } else {
          r = await fetchAll(false); this.people = r.out;
        }
        this.syncToken = r.next || this.syncToken; this.syncedAt = Date.now();
        await this.save();
        if (KeuzeSync.state !== 'aan') await KeuzeSync.start();
      } catch (e) { this.error = e.message; throw e; }
      finally { this.busy = false; Bar.note(''); this.emit(); }
    })();
    return this._p;
  },
  // Na een wijziging door een pagina: dit contact (met alle velden uit FIELDS) in de kopie zetten
  async put(...ps) {
    if (!this.people) return;
    const map = new Map(this.people.map(p => [p.resourceName, p]));
    ps.forEach(p => p && p.resourceName && map.set(p.resourceName, strip(p)));
    this.people = [...map.values()]; await this.save(); this.emit();
  },
  async remove(...rns) { if (!this.people) return; this.people = this.people.filter(p => !rns.includes(p.resourceName)); await this.save(); this.emit(); },
  async clear() { this.people = null; this.groups = []; this.me = null; this.syncToken = null; this.syncedAt = 0; await idbDel('cache'); this.emit(); }
};

/* ---------- balk bovenaan: inloggen, synchroniseren, uitloggen ---------- */
const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'zojuist' : m < 60 ? `${m} min geleden` : m < 1440 ? `${Math.round(m / 60)} uur geleden` : new Date(t).toLocaleDateString('nl-NL'); };
const GLOGO = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.2z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';
const Bar = {
  msg: '',
  note(m) { this.msg = m; this.render(); },
  render() {
    const el = document.getElementById('sessionbar'), meBtn = document.getElementById('meBtn');
    const logged = tokenValid(), d = Data, off = navigator.onLine === false;
    let stored = null; try { stored = JSON.parse(lsGet('li2g.me') || 'null'); } catch (e) {}
    const name = d.me?.name || stored?.name || '', first = name.split(' ')[0];
    // accountrondje rechtsboven: initialen, draait tijdens synchroniseren, rood stipje als je niet bent ingelogd
    if (meBtn) {
      meBtn.classList.toggle('warn', !logged && !off && !!d.people);
      meBtn.innerHTML = d.busy ? '<span class="spin"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4"/></svg></span>'
        : esc((name.split(' ').filter(w => /^\p{L}/u.test(w)).map(w => w[0]).slice(0, 2).join('') || '?').toUpperCase());
    }
    if (!el) return;
    el.classList.remove('sb-login');
    if (off) {
      // geen internet: de opgeslagen kopie blijft gewoon bruikbaar
      el.innerHTML = `<span class="sb-st">📴 <b>Geen internet.</b> ${d.people ? `Je ziet de opgeslagen kopie (bijgewerkt ${ago(d.syncedAt)}). Bewerken en synchroniseren kan weer zodra je verbinding hebt.` : 'Op dit toestel staat nog geen opgeslagen kopie van je contacten.'}</span>`;
      return;
    }
    if (!logged && !d.busy) {
      if (d.people) {
        // opgeslagen kopie zichtbaar; één duidelijke knop om bij te werken
        el.innerHTML = `<span class="sb-st">Opgeslagen kopie · bijgewerkt ${ago(d.syncedAt)}</span><button class="sb-big small" data-sb="login">${GLOGO}<span>${first ? 'Doorgaan als ' + esc(first) : 'Inloggen met Google'}</span></button>${d.error ? `<span class="sb-err" style="width:100%">${esc(d.error)}</span>` : ''}`;
      } else {
        el.classList.add('sb-login');
        el.innerHTML = `<p class="sb-why">Log in met je Google-account om je contacten te zien.</p>
          <button class="sb-big" data-sb="login">${GLOGO}<span>${first ? 'Doorgaan als ' + esc(first) : 'Inloggen met Google'}</span></button>${d.error ? `<div class="sb-foot sb-err">${esc(d.error)}</div>` : ''}`;
      }
      return;
    }
    if (d.busy) el.innerHTML = `<span class="sb-st">🔄 ${esc(this.msg || 'Synchroniseren…')}</span>`;
    else if (d.error) el.innerHTML = `<span class="sb-err">Synchroniseren mislukt: ${esc(d.error)}</span><button class="ghost mini" data-sb="sync">Opnieuw</button>`;
    else if (this.msg) el.innerHTML = `<span class="sb-st">${esc(this.msg)}</span>`;
    else el.innerHTML = '';
  }
};
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-sb]'); if (!b) return;
  const a = b.dataset.sb;
  if (a === 'login' || a === 'sync') {
    getToken(LOGIN_SCOPES).then(() => Data.sync({ full: false })).catch(err => { Data.error = err.message; Bar.render(); });
  }
  if (a === 'logout') {
    if (!confirm('Uitloggen? De kopie van je contacten in deze browser wordt gewist. Je keuzes blijven bewaard in je Google-account.')) return;
    resetToken(); await Data.clear(); try { localStorage.removeItem('li2g.me'); } catch (err) {}
    location.reload();
  }
});
setInterval(() => Bar.render(), 30000);
window.addEventListener('offline', () => Bar.render());
window.addEventListener('online', () => { Bar.render(); if (tokenValid() && Data.people) Data.sync().catch(() => {}); });

/* ---------- namen en bedrijven vergelijken ---------- */
const TITLES = new Set(['mba','emba','msc','bsc','ma','ba','bba','phd','dr','drs','ir','ing','mr','prof','llm','cpa','ra','rc','pmp','cfa','jr','sr','ii','iii']);
const LEGAL = new Set(['bv','b','v','nv','n','inc','ltd','llc','gmbh','ag','sa','bvba','plc','corp','co','group','the']);
const PARTICLES = new Set(['de','van','der','den','het','ten','ter','te','t','in','op','la','le','du','von','di','da','dos','del','zu','vd','v']);
const words = s => (s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
const normText = s => words(s).join(' ');
const nameWords = s => { const w = words(s); const f = w.filter(t => !TITLES.has(t)); return f.length ? f : w; };
const cleanLast = s => (s || '').split(',')[0];
function nameKey(first, last) {
  const all = nameWords(first).concat(nameWords(cleanLast(last)));
  const core = all.filter(w => !PARTICLES.has(w));
  return (core.length ? core : all).slice().sort().join(' ');
}
function personKeys(p) {
  const out = new Set();
  for (const n of p.names || []) {
    const a = nameKey([n.givenName, n.middleName].filter(Boolean).join(' '), n.familyName); if (a) out.add(a);
    if (n.displayName) { const w = n.displayName.trim().split(/\s+/); const b = nameKey(w[0], w.slice(1).join(' ')); if (b) out.add(b); }
  }
  return out;
}
function sameCompany(a, b) {
  const x = words(a).filter(t => !LEGAL.has(t)).join(' '), y = words(b).filter(t => !LEGAL.has(t)).join(' ');
  if (!x || !y) return false;
  return x === y || (x.length > 3 && y.includes(x)) || (y.length > 3 && x.includes(y));
}
// Naam zoals op je iPhone: "Aart Rupert", ook als Google hem als "Rupert, Aart" weergeeft
const gName = p => { const n = p.names?.[0], comp = [n?.givenName, n?.middleName, n?.familyName].filter(Boolean).join(' '), dn = n?.displayName;
  return (dn && !(dn.includes(',') && comp) ? dn : comp) || p.emailAddresses?.[0]?.value || '(zonder naam)'; };
// De foto die Google Contacts en je iPhone tonen: eerst de hoofdfoto, dan een foto die je zelf bij het contact zette,
// pas daarna de profielfoto van iemands eigen Google-account. px = gewenste grootte (scherp op een iPhone-scherm).
const sizedPhoto = (u, px) => !px || !/googleusercontent\.com/.test(u) ? u : /=s\d+(-[a-z]+)*$/i.test(u) ? u.replace(/=s\d+((?:-[a-z]+)*)$/i, `=s${px}$1`) : /=/.test(u.split('/').pop()) ? u : u + `=s${px}`;
function photoOf(p, px) {
  const ps = (p?.photos || []).filter(x => x.url && !x.default);
  const ph = ps.find(x => x.metadata?.primary) || ps.find(x => x.metadata?.source?.type === 'CONTACT') || ps[0];
  return ph ? sizedPhoto(ph.url, px) : null;
}
const primaryOrg = p => { const o = p.organizations || []; return o.find(x => x.metadata?.primary) || o.find(x => x.current) || o[0] || null; };
const liSlug = u => { const m = (u || '').toLowerCase().match(/linkedin\.com\/in\/([^/?#\s]+)/); if (!m) return ''; try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; } };
const phoneKey = v => { let d = (v || '').replace(/[^\d+]/g, ''); if (d.startsWith('00')) d = '+' + d.slice(2); if (d.startsWith('0')) d = '+31' + d.slice(1); return d.replace(/\D/g, '').slice(-9); };
// Labels die in de notitie staan, als eerste regel "Labels: a, b"
const noteOf = p => p.biographies?.[0]?.value || '';
const noteLabels = p => { const m = noteOf(p).split('\n')[0].match(/^Labels:\s*(.*)$/); return m ? m[1].split(',').map(s => s.trim()).filter(Boolean) : []; };
function withNoteLabels(note, labels) {
  const lines = (note || '').split('\n');
  const rest = /^Labels:/.test(lines[0]) ? lines.slice(1).join('\n') : (note || '');
  const head = labels.length ? 'Labels: ' + labels.join(', ') : '';
  return [head, rest].filter(Boolean).join('\n');
}
function download(obj, base) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }));
  const d = new Date();
  a.download = `${base}-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
// Velden zonder alleen-lezen-onderdelen, zodat ze teruggeschreven kunnen worden
const READONLY = new Set(['metadata', 'formattedType', 'displayName', 'displayNameLastFirst', 'canonicalForm', 'formattedProtocol', 'unstructuredName', 'phoneticFullName']);
const clean = v => Array.isArray(v) ? v.map(clean) : (v && typeof v === 'object') ? Object.fromEntries(Object.entries(v).filter(([k]) => !READONLY.has(k)).map(([k, x]) => [k, clean(x)])) : v;

// Adresregels: Google bewaart "straatregel 2" soms als extra regel in streetAddress, soms als extendedAddress
function addrLines(a) {
  const st = (a?.streetAddress || '').split(/\r\n|\r|\n|\u2028/).map(s => s.trim()).filter(Boolean);
  const ext = (a?.extendedAddress || '').trim();
  return ext && !st.includes(ext) ? [...st, ext] : st;
}
function addrText(a) {
  if (!a) return '';
  const parts = [...addrLines(a), a.poBox ? 'Postbus ' + a.poBox : '', [a.postalCode, a.city].filter(Boolean).join(' '), a.country].map(s => (s || '').trim()).filter(Boolean);
  return parts.length ? parts.join(', ') : (a.formattedValue || '').replace(/\n/g, ', ');
}
// Knop "Route" met keuze uit Google Maps, Waze en Apple Kaarten
function routeMenu(addr) {
  const q = encodeURIComponent(addr);
  return `<details class="route"><summary>🧭 Route</summary><div class="routemenu">
    <a href="https://www.google.com/maps/dir/?api=1&destination=${q}" target="_blank" rel="noopener">Google Maps</a>
    <a href="https://waze.com/ul?q=${q}&navigate=yes" target="_blank" rel="noopener">Waze</a>
    <a href="https://maps.apple.com/?daddr=${q}" target="_blank" rel="noopener">Apple Kaarten</a></div></details>`;
}
window.App = { VERSION, S, Log, sleep, esc, getToken, has, resetToken, tokenValid, api, KeuzeSync, Data, Bar, words, normText, nameWords, nameKey, personKeys, sameCompany,
  gName, photoOf, primaryOrg, liSlug, phoneKey, routeMenu, addrLines, addrText, noteOf, noteLabels, withNoteLabels, download, clean, lsGet, lsSet, PARTICLES };
})();
