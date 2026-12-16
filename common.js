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
// De toegangssleutel ("pasje") van Google is een uur geldig. Het gewone pasje (contacten, app-map in Drive) wordt
// in deze browser bewaard, zodat je niet per pagina opnieuw hoeft in te loggen. "Uitloggen" wist het.
// Een pasje met leestoegang tot je MAIL wordt nooit bewaard: dat bestaat alleen in het geheugen van de pagina
// zolang je Gmail-handtekeningen doorzoekt, en wordt daarna weggegooid (forgetGmail). De toestemming zelf
// blijft in je Google-account staan, dus Google vraagt niet opnieuw om toestemming en stuurt geen mail.
try { const m = JSON.parse(lsGet('li2g.me') || 'null'); if (m && 'lat' in m && !m.email) localStorage.removeItem('li2g.me'); } catch (e) {} // herstel na fout in 26.12.34–36
const TRANSIENT = new Set([S.gmail]);
let token = null, tokenExp = 0, granted = new Set(), client = null, clientId = '', pending = null, memOnly = false;
function loadStored() {
  token = null; tokenExp = 0; granted = new Set(); memOnly = false;
  try {
    const t = JSON.parse(lsGet('li2g.token') || 'null');
    // een oud bewaard pasje met mail-toegang (van vóór 26.12.37) wordt niet meer gebruikt
    if (t && (t.scope || []).some(x => TRANSIENT.has(x))) { localStorage.removeItem('li2g.token'); return; }
    if (t && t.exp > Date.now() + 60000) { token = t.token; tokenExp = t.exp; granted = new Set(t.scope || []); }
  } catch (e) {}
}
loadStored();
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
    let hint = ''; try { hint = JSON.parse(lsGet('li2g.me') || 'null')?.email || ''; } catch (e) {}
    client = google.accounts.oauth2.initTokenClient({
      // include_granted_scopes uit: Google geeft precies de gevraagde toegang, niet stilletjes ook je mail
      client_id: id, scope: S.contacts, include_granted_scopes: false, ...(hint ? { hint } : {}),
      callback: r => {
        const p = pending; pending = null; if (!p) return;
        if (r.error) return p.rej(new Error('Inloggen mislukt: ' + r.error));
        const got = new Set((r.scope || '').split(/\s+/).filter(Boolean));
        if (!got.has(S.contacts)) return p.rej(new Error('Je hebt geen toegang tot je contacten gegeven. Vink dat aan bij het inloggen.'));
        granted = got; token = r.access_token; tokenExp = Date.now() + (r.expires_in || 3600) * 1000;
        memOnly = [...got].some(x => TRANSIENT.has(x));
        if (!memOnly) lsSet('li2g.token', JSON.stringify({ token, exp: tokenExp, scope: [...granted] }));
        p.res(token); Bar.render();
      },
      error_callback: e => { const p = pending; pending = null; p && p.rej(new Error(e.type === 'popup_closed' ? 'Inlogvenster gesloten.' : 'Inloggen mislukt (' + e.type + '). Staat je pop-upblokkering uit voor deze site?')); }
    });
  }
  // vraag wat nodig is plus wat het huidige pasje al kon, maar mail alleen als daar nu om gevraagd wordt
  const ask = [...new Set([...[...granted].filter(x => !TRANSIENT.has(x) || want.includes(x)), ...want])];
  return new Promise((res, rej) => { pending = { res, rej }; client.requestAccessToken({ prompt: '', scope: ask.join(' ') }); });
}
// na het doorzoeken van je mail: pasje met mail-toegang weggooien, terug naar het bewaarde gewone pasje
function forgetGmail() { if (!memOnly) return; loadStored(); Bar.render(); }
const has = scope => granted.has(scope);
const resetToken = () => { token = null; tokenExp = 0; granted = new Set(); memOnly = false; try { localStorage.removeItem('li2g.token'); } catch (e) {} };

/* ---------- foutmeldingen van Google in begrijpelijk Nederlands ----------
   De oorspronkelijke (Engelse) tekst staat er tussen haakjes achter, voor als je hulp zoekt. */
const GRPC = { 3: 'INVALID_ARGUMENT', 5: 'NOT_FOUND', 7: 'PERMISSION_DENIED', 8: 'RESOURCE_EXHAUSTED', 9: 'FAILED_PRECONDITION', 10: 'ABORTED', 13: 'INTERNAL', 14: 'UNAVAILABLE', 16: 'UNAUTHENTICATED' };
function nlError(err, http) {
  if (!err) return '';
  const msg = err.message || '', st = err.status || GRPC[err.code] || '', code = http || err.code;
  let nl;
  if (/etag|precondition/i.test(msg) || st === 'FAILED_PRECONDITION' || st === 'ABORTED')
    nl = 'Dit contact is intussen ergens anders gewijzigd (bijvoorbeeld op je telefoon). Synchroniseer en probeer het opnieuw.';
  else if (st === 'NOT_FOUND' || code === 404) nl = 'Dit contact bestaat niet meer in Google (misschien ergens anders verwijderd). Synchroniseer en probeer het opnieuw.';
  else if (/has not been used|is disabled|accessNotConfigured/i.test(msg)) nl = 'Deze Google-dienst staat nog niet aan in Google Cloud (zie de handleiding, Deel 2).';
  else if (/insufficient|scope/i.test(msg)) nl = 'De app heeft hiervoor geen toestemming gekregen. Log opnieuw in en vink alles aan.';
  else if (st === 'PERMISSION_DENIED' || code === 403) nl = 'Google geeft hiervoor geen toestemming.';
  else if (st === 'RESOURCE_EXHAUSTED' || code === 429) nl = 'Google vraagt even te wachten: te veel wijzigingen achter elkaar. Probeer het over een minuut opnieuw.';
  else if (st === 'UNAUTHENTICATED' || code === 401) nl = 'Je inlog is verlopen. Log opnieuw in.';
  else if (st === 'INVALID_ARGUMENT' || code === 400) nl = 'Google accepteert deze gegevens niet.';
  else if (/INTERNAL|UNAVAILABLE/.test(st) || code >= 500) nl = 'Google heeft even een storing. Probeer het later opnieuw.';
  else return msg || ('Fout ' + (code || ''));
  return msg ? `${nl} (${msg})` : nl;
}

/* ---------- bezig met doorvoeren ----------
   Tijdens een reeks wijzigingen waarschuwt de browser als je het tabblad sluit of weggaat, en wacht de
   automatische update. Valt de verbinding weg, dan stopt de reeks (in plaats van alles als mislukt te markeren);
   daarna haalt de pagina de echte stand bij Google op, zodat je ziet wat er nog openstaat. */
const leaveGuard = e => { e.preventDefault(); e.returnValue = ''; return ''; };
const Run = {
  n: 0,
  start() { if (!this.n++) addEventListener('beforeunload', leaveGuard); },
  stop() { if (this.n && !--this.n) removeEventListener('beforeunload', leaveGuard); },
  active() { return this.n > 0; }
};
const isNetErr = e => !!e?.network;
const waitOnline = (ms = 60000) => navigator.onLine ? sleep(3000) : new Promise(res => { const t = setTimeout(res, ms); addEventListener('online', () => { clearTimeout(t); setTimeout(res, 1500); }, { once: true }); });

async function api(path, opts = {}, attempt = 0) {
  const t = await getToken(opts.scopes || [S.contacts]);
  const url = /^https?:/.test(path) ? path : 'https://people.googleapis.com/v1/' + path;
  const write = opts.method && opts.method !== 'GET';
  let r;
  try {
    r = await fetch(url, { method: opts.method || 'GET',
      headers: { Authorization: 'Bearer ' + t, ...(opts.body ? { 'Content-Type': 'application/json' } : {}) },
      body: opts.body ? JSON.stringify(opts.body) : undefined });
  } catch (err) {
    // geen verbinding. Ophalen mag gewoon opnieuw; een wijziging niet blind herhalen (misschien is hij al aangekomen)
    if (!write && attempt < 3) { opts.onWait?.(); await waitOnline(); return api(path, opts, attempt + 1); }
    const e = new Error(write ? 'Geen verbinding met internet. Mogelijk is deze wijziging niet (of half) bij Google aangekomen.' : 'Geen verbinding met internet.');
    e.network = true; throw e;
  }
  if ((r.status === 429 || r.status >= 500) && attempt < 5) { opts.onWait?.(); await sleep([10, 20, 40, 60, 90][attempt] * 1000); return api(path, opts, attempt + 1); }
  if (r.status === 401 && attempt < 1) { resetToken(); return api(path, opts, attempt + 1); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(nlError(d.error || { message: 'HTTP ' + r.status }, r.status)); e.status = r.status; e.reason = d.error?.status; e.raw = d.error?.message || ''; throw e; }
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
const KEYS = ['li2g.ignored', 'li2g.autoUrl', 'li2g.labelIgnored', 'li2g.checked', 'li2g.enrichIgnored', 'li2g.gmailScanned', 'li2g.dupIgnored', 'li2g.cleanIgnored', 'li2g.photoChecked'];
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
  if (!r.ok) { const d = await r.json().catch(() => ({})); throw new Error(nlError(d.error || { message: 'HTTP ' + r.status }, r.status)); }
  return r;
}
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
// Samenvoegen per keuze in plaats van het hele lijstje te vervangen: een keuze van het ene toestel overschrijft
// nooit de keuzes van een ander toestel. Een keuze verdwijnt alleen als je hem zelf terugdraait (Weer tonen, Terugzetten).
// Per keuze wordt bijgehouden wanneer hij is toegevoegd, gewijzigd of teruggedraaid; de nieuwste wint.
/* ---------- back-ups in je Google Drive ----------
   In dezelfde verborgen app-map als je keuzes. Elke week automatisch een volledige back-up (de laatste 8 blijven
   bewaard), en vóór elke grote wijziging een back-up van wat er verandert (de laatste 20). Terugzetten gaat via
   de pagina Terugzetten. Lukt Drive niet (geen toestemming of geen internet), dan wordt de back-up gedownload. */
const BK_FIELDS = 'addresses,biographies,birthdays,calendarUrls,clientData,emailAddresses,events,externalIds,genders,imClients,interests,locales,locations,memberships,miscKeywords,names,nicknames,occupations,organizations,phoneNumbers,photos,relations,sipAddresses,urls,userDefined';
const bkSlim = v => Array.isArray(v) ? v.map(bkSlim) : isObj(v) ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'metadata').map(([k, x]) => [k, bkSlim(x)])) : v;
const DRIVE = 'https://www.googleapis.com/drive/v3/files';
async function uploadLarge(name, body) {
  const r = await dfetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable', { method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'application/json' }, body: JSON.stringify({ name, parents: ['appDataFolder'] }) });
  const loc = r.headers.get('Location');
  if (!loc) return writeAppFile(null, name, body);
  await dfetch(loc, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body });
}
const Backup = {
  KEEP_WEEK: 8, KEEP_OTHER: 20, running: false,
  ok() { return has(S.drive) && tokenValid() && navigator.onLine !== false && !!Sync.tokenFn; },
  stamp() { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}`; },
  async save(obj, base) {
    const name = `backup-${base}-${this.stamp()}.json`, body = JSON.stringify(bkSlim(obj));
    if (body.length > 4.5e6) await uploadLarge(name, body); else await writeAppFile(null, name, body);
    this.prune().catch(e => console.warn('oude back-ups opruimen', e));
    return name;
  },
  async list() {
    const q = encodeURIComponent("name contains 'backup-'");
    const d = await (await dfetch(`${DRIVE}?spaces=appDataFolder&q=${q}&orderBy=createdTime%20desc&pageSize=200&fields=files(id,name,createdTime,size)`)).json();
    return (d.files || []).filter(f => /^backup-/.test(f.name)).sort((a, b) => b.createdTime.localeCompare(a.createdTime));
  },
  async read(id) { return (await dfetch(`${DRIVE}/${encodeURIComponent(id)}?alt=media`)).json(); },
  async prune() {
    const fs = await this.list(), wk = fs.filter(f => f.name.startsWith('backup-wekelijks-')), ot = fs.filter(f => !f.name.startsWith('backup-wekelijks-'));
    for (const f of [...wk.slice(this.KEEP_WEEK), ...ot.slice(this.KEEP_OTHER)]) await dfetch(`${DRIVE}/${encodeURIComponent(f.id)}`, { method: 'DELETE' }).catch(() => {});
  },
  // alle velden van alle contacten, rechtstreeks bij Google (de kopie in de browser bevat niet alles)
  async everything() {
    const out = []; let pt = '';
    do {
      const d = await api(`people/me/connections?personFields=${BK_FIELDS}&pageSize=1000${pt ? '&pageToken=' + encodeURIComponent(pt) : ''}`);
      out.push(...(d.connections || [])); pt = d.nextPageToken || '';
    } while (pt);
    return out;
  },
  // eens per week (ook als je op een ander toestel werkt telt de laatste back-up in Drive)
  async weekly(force = false) {
    if (!this.ok() || this.running || Run.active()) return null;
    const last = +lsGet('li2g.lastWeekly') || 0;
    if (!force && Date.now() - last < 7 * 864e5) return null;
    this.running = true;
    try {
      if (!force) {
        const prev = (await this.list()).find(f => f.name.startsWith('backup-wekelijks-'));
        const t = prev ? Date.parse(prev.createdTime) : 0;
        if (Date.now() - t < 7 * 864e5) { lsSet('li2g.lastWeekly', String(t)); return null; }
      }
      const name = await this.save(await this.everything(), 'wekelijks');
      lsSet('li2g.lastWeekly', String(Date.now()));
      return name;
    } finally { this.running = false; }
  },
  // vóór een grote wijziging: back-up in Drive; lukt dat niet, dan als bestand downloaden
  async before(obj, base) {
    if (this.ok()) { try { return { where: 'drive', name: await this.save(obj, base) }; } catch (e) { console.warn('back-up naar Drive mislukt', e); } }
    download(obj, base); return { where: 'download' };
  }
};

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
const FIELDS = 'names,emailAddresses,phoneNumbers,organizations,addresses,birthdays,biographies,urls,memberships,photos,relations,metadata';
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
  // zijn de contacten al geladen, roep de pagina dan pas aan nadat haar code helemaal gelezen is (anders 'before initialization')
  onChange(cb) { this.listeners.push(cb); if (this.people) queueMicrotask(() => { try { cb(this); } catch (e) { console.error(e); } }); },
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
        this.syncToken = r.next || this.syncToken; this.syncedAt = Date.now(); setTimeout(() => Backup.weekly().catch(e => console.warn('wekelijkse back-up', e)), 5000);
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
    resetToken(); await Data.clear(); try { ['li2g.me', 'li2g.pos'].forEach(k => localStorage.removeItem(k)); } catch (err) {}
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
  // geen naam? Dan de bedrijfsnaam (zoals je iPhone), anders het e-mailadres of telefoonnummer
  return (dn && !(dn.includes(',') && comp) ? dn : comp) || p.organizations?.find(o => o.name)?.name || p.emailAddresses?.[0]?.value || p.phoneNumbers?.[0]?.value || '(zonder naam)'; };
// De foto die Google Contacts en je iPhone tonen: eerst de hoofdfoto, dan een foto die je zelf bij het contact zette,
// pas daarna de profielfoto van iemands eigen Google-account. px = gewenste grootte (scherp op een iPhone-scherm).
const sizedPhoto = (u, px) => !px || !/googleusercontent\.com/.test(u) ? u : /=s\d+(-[a-z]+)*$/i.test(u) ? u.replace(/=s\d+((?:-[a-z]+)*)$/i, `=s${px}$1`) : /=/.test(u.split('/').pop()) ? u : u + `=s${px}`;
function photoOf(p, px) {
  const ps = (p?.photos || []).filter(x => x.url && !x.default);
  const ph = ps.find(x => x.metadata?.primary) || ps.find(x => x.metadata?.source?.type === 'CONTACT') || ps[0];
  // alleen echte fotoadressen (https of een eigen data-afbeelding), nooit iets wat de opmaak kan verstoren
  const u = ph ? sizedPhoto(ph.url, px) : null;
  return u && /^(https:\/\/[^\s'"()<>\\]+|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+)$/.test(u) ? u : null;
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
/* ---------- foto's inlezen en vierkant bijsnijden (gedeeld) ---------- */
const Img = {
  // eigen foto bij een contact (die kun je verwijderen) en profielfoto van iemands eigen Google-account
  own: p => (p?.photos || []).find(x => !x.default && x.metadata?.source?.type === 'CONTACT' && x.url),
  profile: p => (p?.photos || []).find(x => !x.default && x.metadata?.source?.type === 'PROFILE' && x.url),
  async fromBlob(blob) {
    if (!blob || !/^image\//.test(blob.type || 'image/')) throw new Error('Dit is geen afbeelding.');
    const url = URL.createObjectURL(blob);
    try { return await new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error('Deze afbeelding kan ik niet openen.')); i.src = url; }); }
    finally { setTimeout(() => URL.revokeObjectURL(url), 5000); }
  },
  // foto van internet ophalen; lukt alleen als de server dat toestaat (CORS)
  async fromUrl(url) {
    let r;
    try { r = await fetch(url, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' }); }
    catch (e) { const err = new Error(navigator.onLine === false ? 'Geen verbinding met internet.' : 'Google staat niet toe dat de app deze foto ophaalt.'); err.blocked = navigator.onLine !== false; err.network = navigator.onLine === false; throw err; }
    if (!r.ok) throw new Error('Foto niet gevonden (' + r.status + ').');
    return this.fromBlob(await r.blob());
  },
  // eerste afbeelding uit een plak- of sleepactie
  fromTransfer(dt) {
    for (const it of dt?.items || []) if (it.kind === 'file' && /^image\//.test(it.type)) return it.getAsFile();
    for (const f of dt?.files || []) if (/^image\//.test(f.type)) return f;
    return null;
  },
  // knop "Plakken": leest het klembord (vraagt de browser eventueel om toestemming)
  async fromClipboard() {
    if (!navigator.clipboard?.read) throw new Error('Plakken met de knop kan hier niet. Gebruik Ctrl+V (computer) of houd je vinger in het plakvak en kies Plak (iPhone).');
    for (const item of await navigator.clipboard.read()) { const t = item.types.find(x => /^image\//.test(x)); if (t) return item.getType(t); }
    throw new Error('Er staat geen afbeelding op het klembord. Kopieer eerst een foto (rechtermuisknop → Afbeelding kopiëren).');
  },
  // vierkant uitsnijden: z = zoom (1–3), x/y = positie (0–1); JPEG van max. 720×720
  crop(img, z = 1, x = .5, y = .5, max = 720) {
    const side = Math.min(img.width, img.height) / z, sx = (img.width - side) * x, sy = (img.height - side) * y, out = Math.min(max, Math.round(side));
    const c = document.createElement('canvas'); c.width = c.height = out;
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, sx, sy, side, side, 0, 0, out, out);
    const url = c.toDataURL('image/jpeg', 0.88); return { url, b64: url.split(',')[1] };
  }
};

// Route: op iPhone/iPad kies je Waze, Google Maps of Apple Kaarten (in die volgorde); op Windows/Mac/Android
// gaat het direct naar de route in Google Maps. De links openen de app als die op je toestel staat, anders de website.
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function routeLinks(addr) {
  const q = encodeURIComponent(addr);
  return [['Waze', `https://waze.com/ul?q=${q}&navigate=yes`, '🚙'],
    ['Google Maps', `https://www.google.com/maps/dir/?api=1&destination=${q}&travelmode=driving`, '🗺️'],
    ['Apple Kaarten', `https://maps.apple.com/?daddr=${q}&dirflg=d`, '🧭']];
}
const routeUrl = addr => routeLinks(addr)[1][1];
function routeMenu(addr) {
  const L = routeLinks(addr);
  if (!isIOS()) return `<a class="route-link" href="${esc(L[1][1])}" target="_blank" rel="noopener">🧭 Route</a>`;
  return `<details class="route"><summary>🧭 Route</summary><div class="routemenu">${L.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${n}</a>`).join('')}</div></details>`;
}
// keuzevenster onderin (voor de ronde route-knop bovenaan de contactkaart)
function routeSheet(addr) {
  const L = routeLinks(addr);
  if (!isIOS() || !window.NAV_sheet) { window.open(L[1][1], '_blank', 'noopener'); return; }
  window.NAV_sheet.open(`<h4>Route naar ${esc(addr)}</h4>${L.map(([n, u, i]) => `<a class="it" href="${esc(u)}" target="_blank" rel="noopener"><span style="font-size:22px;width:28px;text-align:center">${i}</span><span>${n}</span></a>`).join('')}`);
}
/* ---------- controle: "Werkt alles?" ----------
   Gaat in een paar seconden na of de onderdelen werken die alleen in het echt te testen zijn.
   cb(lijst) wordt na elke stap aangeroepen; elk punt: { naam, st: 'ok'|'warn'|'err'|'na'|'busy', tekst } */
async function selfCheck(cb) {
  const L = [], add = (naam) => { const it = { naam, st: 'busy', tekst: 'controleren…' }; L.push(it); cb(L); return it; };
  const set = (it, st, tekst) => { it.st = st; it.tekst = tekst; cb(L); };
  const step = async (naam, fn) => { const it = add(naam); try { const [st, t] = await fn(); set(it, st, t); } catch (e) { set(it, 'err', e.message || String(e)); } };
  const online = navigator.onLine !== false;
  const dt = t => new Date(t).toLocaleString('nl-NL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  await step('Internet', async () => online ? ['ok', 'Verbonden.'] : ['warn', 'Geen internet. Je ziet de opgeslagen kopie; bewerken en synchroniseren kan pas weer met verbinding.']);
  await step('Versie', async () => {
    if (!online) return ['na', `Je hebt ${VERSION}. Online kijken kan nu niet.`];
    const r = await fetch('versie.json?' + Date.now(), { cache: 'no-store' }); const v = (await r.json()).versie;
    return v === VERSION ? ['ok', `${VERSION}, de nieuwste.`] : ['warn', `Online staat ${v}, jij hebt ${VERSION}. Ververs de pagina (iPhone: trek omlaag), dan krijg je de nieuwe.`];
  });
  await step('Inloggen', async () => {
    if (!tokenValid()) return ['warn', 'Niet ingelogd. Tik op Inloggen met Google; daarna kun je deze controle opnieuw doen.'];
    let me = Data.me; try { me = me || JSON.parse(lsGet('li2g.me') || 'null'); } catch (e) {}
    return ['ok', `Ingelogd${me?.email ? ' als ' + me.email : ''}, nog ${Math.max(1, Math.round((tokenExp - Date.now()) / 60000))} minuten geldig.`];
  });
  await step('Mail-toegang', async () => {
    let t = null; try { t = JSON.parse(lsGet('li2g.token') || 'null'); } catch (e) {}
    return (t?.scope || []).some(x => TRANSIENT.has(x)) ? ['err', 'Er staat een pasje met mail-toegang in deze browser. Log uit en opnieuw in.'] : ['ok', 'Geen pasje met mail-toegang bewaard.'];
  });
  await step('Contacten', async () => {
    if (Data.error) return ['err', Data.error];
    if (!Data.people) return ['warn', 'Nog geen contacten opgehaald. Log in en synchroniseer.'];
    const age = Date.now() - (Data.syncedAt || 0);
    return age > 7 * 864e5 ? ['warn', `${Data.people.length} contacten, maar al ${Math.round(age / 864e5)} dagen niet bijgewerkt. Synchroniseer.`] : ['ok', `${Data.people.length} contacten, bijgewerkt ${dt(Data.syncedAt)}.`];
  });
  const driveOk = tokenValid() && has(S.drive) && online;
  await step('Keuzes in Google Drive', async () => {
    if (!tokenValid() || !online) return ['na', 'Kan pas als je online en ingelogd bent.'];
    if (!has(S.drive)) return ['err', 'De app mag niet in de app-map van je Google Drive. Log uit en opnieuw in, en vink bij Google de app-map aan. Staat de Google Drive API aan (handleiding, Deel 2)?'];
    const q = encodeURIComponent("name='keuzes.json'");
    const d = await (await dfetch(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,modifiedTime)`)).json();
    return d.files?.length ? ['ok', `Je keuzes staan in je Google Drive${d.files[0].modifiedTime ? ` (laatst bijgewerkt ${dt(d.files[0].modifiedTime)})` : ''}.`] : ['warn', 'Drive werkt, maar er zijn nog geen keuzes opgeslagen. Dat gebeurt zodra je ergens "Niet meer voorstellen" of iets dergelijks kiest.'];
  });
  await step('Back-ups in Google Drive', async () => {
    if (!driveOk) return ['na', 'Kan pas als Drive werkt (zie hierboven).'];
    const fs = await Backup.list(), wk = fs.find(f => f.name.startsWith('backup-wekelijks-'));
    if (!wk) return ['warn', `Nog geen wekelijkse back-up${fs.length ? ` (wel ${fs.length} andere)` : ''}. Die wordt een paar seconden na het synchroniseren vanzelf gemaakt; of maak er nu een op de pagina Terugzetten.`];
    const days = (Date.now() - Date.parse(wk.createdTime)) / 864e5;
    return [days > 8 ? 'warn' : 'ok', `Laatste wekelijkse back-up ${dt(wk.createdTime)}; in totaal ${fs.length} back-up(s).${days > 8 ? ' Dat is langer dan een week geleden: synchroniseer, dan komt er een nieuwe.' : ''}`];
  });
  await step('Profielfoto\'s ophalen', async () => {
    if (!online) return ['na', 'Kan pas met internet.'];
    const p = (Data.people || []).find(x => Img.profile(x)); if (!p) return ['na', 'Geen contacten met een Google-profielfoto om mee te testen.'];
    try { await Img.fromUrl(sizedPhoto(Img.profile(p).url, 64)); return ['ok', 'Toegestaan: Profielfoto overnemen en Google-foto gebruiken (Aanvullen → Foto\'s) werken.']; }
    catch (e) { return e.blocked ? ['warn', 'Google staat het niet toe. Profielfoto\'s overnemen werkt dus niet; kopiëren en plakken wel.'] : ['err', e.message]; }
  });
  await step('Zonder internet', async () => {
    if (!('serviceWorker' in navigator) || !window.caches) return ['warn', 'Deze browser kan de app niet bewaren voor gebruik zonder internet.'];
    const reg = await navigator.serviceWorker.getRegistration();
    const n = (await (await caches.open('contacten-app')).keys()).length;
    return reg && n >= 10 ? ['ok', `Klaar: ${n} bestanden bewaard; de app opent ook zonder internet.`] : ['warn', 'Nog niet klaar. Open de app één keer met internet en wacht even; daarna werkt hij ook zonder.'];
  });
  await step('Opslag in deze browser', async () => {
    const st = navigator.storage; let mb = '';
    try { const e = await st?.estimate?.(); if (e?.usage) mb = ` (${(e.usage / 1048576).toFixed(1)} MB in gebruik)`; } catch (e) {}
    const home = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    const kept = await st?.persisted?.().catch(() => false);
    if (kept || home) return ['ok', `Blijft bewaard${home ? ' (geopend vanaf je beginscherm)' : ''}${mb}.`];
    return ['ok', `In orde${mb}. Safari kan de kopie opruimen als je de app 7 dagen niet opent; je keuzes en back-ups staan veilig in Drive, en de kopie wordt dan gewoon opnieuw opgehaald.`];
  });
  return L;
}
const deviceLine = () => {
  const u = navigator.userAgent, os = /iPhone|iPad/.test(u) ? (u.match(/OS (\d+)_/) ? 'iOS ' + u.match(/OS (\d+)_/)[1] : 'iOS') : /Windows/.test(u) ? 'Windows' : /Mac OS X/.test(u) ? 'Mac' : /Android/.test(u) ? 'Android' : 'onbekend systeem';
  const br = /Edg\//.test(u) ? 'Edge' : /CriOS|Chrome\//.test(u) ? (/Brave/.test(u) ? 'Brave' : 'Chrome') : /FxiOS|Firefox/.test(u) ? 'Firefox' : /Safari/.test(u) ? 'Safari' : 'browser';
  return `${os} · ${br} · scherm ${screen.width}×${screen.height} · ${new Date().toLocaleString('nl-NL')}`;
};

/* ---------- relaties (partner, kinderen, familie) ----------
   In Google Contacts staat bij een contact alleen de naam van de ander, met een soort. De app zoekt het bijbehorende contact
   op naam; een kind met alleen een voornaam ("Sophie") wordt ook gevonden als "Sophie" + de achternaam van de ouder. */
const REL_TYPES = [['partner', 'partner'], ['spouse', 'echtgenoot'], ['child', 'kind'], ['mother', 'moeder'], ['father', 'vader'], ['parent', 'ouder'],
  ['brother', 'broer'], ['sister', 'zus'], ['relative', 'familie'], ['friend', 'vriend(in)'], ['manager', 'leidinggevende'], ['assistant', 'assistent']];
const REL_OF = { partner: 'partner', domesticPartner: 'partner', spouse: 'partner', child: 'kind', mother: 'moeder', father: 'vader', parent: 'ouder',
  brother: 'broer', sister: 'zus', relative: 'familie', friend: 'vriend(in)', manager: 'leidinggevende', assistant: 'assistent', referredBy: 'aangeraden door' };
const relKey = s => { const w = nameWords(s), c = w.filter(t => !PARTICLES.has(t)); return (c.length ? c : w).slice().sort().join(' '); };
const Rel = {
  TYPES: REL_TYPES,
  label: r => REL_OF[r.type] || (REL_TYPES.find(t => t[0] === r.type)?.[1]) || (r.formattedType || r.type || 'relatie').toLowerCase(),
  // index van alle contacten op naam; dubbele namen tellen niet (dan weet de app niet wie bedoeld is)
  index(people) {
    const m = new Map();
    (people || []).forEach(p => { const k = relKey(gName(p)); if (!k) return; m.set(k, m.has(k) ? null : p); });
    return m;
  },
  find(idx, name, owner) {
    const a = idx.get(relKey(name)); if (a) return a;
    const fam = owner?.names?.[0]?.familyName;
    if (fam && words(name).length === 1) return idx.get(relKey(name + ' ' + fam)) || null;
    return null;
  },
  // wie noemt dit contact als relatie? → [{ by: contact, rel }]  ("kind van Esther")
  backrefs(people, idx, p) {
    const out = [];
    (people || []).forEach(o => { if (o === p) return; (o.relations || []).forEach(r => { if (r.person && Rel.find(idx, r.person, o) === p) out.push({ by: o, rel: r }); }); });
    return out;
  }
};
window.App = { VERSION, Rel, S, Log, sleep, esc, getToken, forgetGmail, Run, isNetErr, nlError, Backup, selfCheck, deviceLine, has, resetToken, tokenValid, api, KeuzeSync, Data, Bar, words, normText, nameWords, nameKey, personKeys, sameCompany,
  gName, photoOf, primaryOrg, liSlug, phoneKey, routeMenu, routeSheet, routeUrl, isIOS, Img, sizedPhoto, addrLines, addrText, noteOf, noteLabels, withNoteLabels, download, clean, lsGet, lsSet, PARTICLES };
})();
