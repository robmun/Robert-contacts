/* Gedeelde code voor alle pagina's van LinkedIn → Google Contacts.
   - App.getToken(scopes): Google-inlog (één inlog voor de hele pagina, extra rechten worden pas gevraagd als ze nodig zijn)
   - App.api(path, opts): People API (of een volledige URL), met wachten bij drukte
   - KeuzeSync: keuzes ("niet meer voorstellen" e.d.) bewaren in een verborgen map in je eigen Google Drive
   - Hulpfuncties om namen en bedrijven te vergelijken */
(() => {
'use strict';
const VERSION = '26.12.9';
const DEFAULT_CLIENT_ID = '21208591537-p1ks36o6n09i6pik7m2nua7mtg10u2ru.apps.googleusercontent.com';
const validId = v => /^\d+-[a-z0-9]+\.apps\.googleusercontent\.com$/i.test((v || '').trim());
const S = {
  contacts: 'https://www.googleapis.com/auth/contacts',
  drive: 'https://www.googleapis.com/auth/drive.appdata',
  other: 'https://www.googleapis.com/auth/contacts.other.readonly',
  gmail: 'https://www.googleapis.com/auth/gmail.readonly'
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

/* ---------- inloggen ---------- */
let token = null, tokenExp = 0, granted = new Set(), client = null, clientId = '', pending = null;
function clientIdNow() { const s = lsGet('li2g.clientId'); return validId(s) ? s.trim() : DEFAULT_CLIENT_ID; }
function getToken(scopes = [S.contacts, S.drive]) {
  const want = [...new Set([S.contacts, ...scopes])];
  const missing = want.filter(s => !granted.has(s));
  if (token && Date.now() < tokenExp - 60000 && !missing.length) return Promise.resolve(token);
  if (!window.google?.accounts?.oauth2) return Promise.reject(new Error('Het Google-inlogscript is nog niet geladen. Wacht een paar seconden en probeer opnieuw.'));
  const id = clientIdNow();
  if (!client || clientId !== id) {
    clientId = id;
    client = google.accounts.oauth2.initTokenClient({
      client_id: id, scope: S.contacts, include_granted_scopes: true,
      callback: r => {
        const p = pending; pending = null; if (!p) return;
        if (r.error) return p.rej(new Error('Inloggen mislukt: ' + r.error));
        granted = new Set((r.scope || '').split(/\s+/).filter(Boolean));
        if (!granted.has(S.contacts)) return p.rej(new Error('Je hebt geen toegang tot je contacten gegeven. Vink dat aan bij het inloggen.'));
        token = r.access_token; tokenExp = Date.now() + (r.expires_in || 3600) * 1000;
        p.res(token);
      },
      error_callback: e => { const p = pending; pending = null; p && p.rej(new Error(e.type === 'popup_closed' ? 'Inlogvenster gesloten.' : 'Inloggen mislukt (' + e.type + '). Staat je pop-upblokkering uit voor deze site?')); }
    });
  }
  return new Promise((res, rej) => { pending = { res, rej }; client.requestAccessToken({ prompt: '', scope: [...new Set([...granted, ...want])].join(' ') }); });
}
const has = scope => granted.has(scope);
const resetToken = () => { token = null; };

async function api(path, opts = {}, attempt = 0) {
  const t = await getToken(opts.scopes);
  const url = /^https?:/.test(path) ? path : 'https://people.googleapis.com/v1/' + path;
  const r = await fetch(url, { method: opts.method || 'GET',
    headers: { Authorization: 'Bearer ' + t, ...(opts.body ? { 'Content-Type': 'application/json' } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined });
  if ((r.status === 429 || r.status >= 500) && attempt < 5) { opts.onWait?.(); await sleep([10, 20, 40, 60, 90][attempt] * 1000); return api(path, opts, attempt + 1); }
  if (r.status === 401 && attempt < 1) { token = null; return api(path, opts, attempt + 1); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(d.error?.message || 'HTTP ' + r.status); e.status = r.status; e.reason = d.error?.status; throw e; }
  return d;
}

/* ---------- keuzes in Google Drive ---------- */
// Elke sleutel wordt met een tijdstempel bewaard; de nieuwste wint. Bij de allereerste koppeling worden lijsten samengevoegd.
const KEYS = ['li2g.ignored', 'li2g.autoUrl', 'li2g.labelIgnored', 'li2g.checked', 'li2g.enrichIgnored', 'li2g.gmailScanned'];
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
    if (stamp(k) === 0 && local != null) {
      // eerste keer koppelen in deze browser: samenvoegen in plaats van overschrijven
      let a = null, b = null; try { a = JSON.parse(rec.v); b = JSON.parse(local); } catch (e) {}
      if (isObj(a) && isObj(b)) { lsSet(k, JSON.stringify({ ...a, ...b })); lsSet('li2g.t.' + k, String(Date.now())); changed = true; continue; }
    }
    if (rec.t > stamp(k)) { lsSet(k, rec.v); lsSet('li2g.t.' + k, String(rec.t)); changed = true; }
  }
  return changed;
}
async function push() {
  const keys = {};
  for (const k of KEYS) { const v = lsGet(k); if (v == null) continue; if (!stamp(k)) lsSet('li2g.t.' + k, String(Date.now())); keys[k] = { v, t: stamp(k) }; }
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
const KeuzeSync = {
  // Start na het inloggen. Geeft true terug als er keuzes uit Drive zijn binnengekomen (de pagina laadt ze dan opnieuw).
  async start(tokenFn = () => getToken()) {
    Sync.tokenFn = tokenFn;
    if (!has(S.drive)) { setState('uit', 'Keuzes staan alleen in deze browser: bij het inloggen is geen toegang tot de app-map in Google Drive gegeven.'); return false; }
    try {
      setState('bezig', 'Keuzes ophalen uit je Google-account…');
      const ch = await pull(); await push();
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
  touch(k) {
    lsSet('li2g.t.' + k, String(Date.now()));
    if (Sync.state !== 'aan') return;
    clearTimeout(Sync.timer);
    Sync.timer = setTimeout(() => push().catch(e => setState('fout', 'Opslaan in je Google-account mislukt: ' + e.message)), 1500);
  },
  get state() { return Sync.state; },
  get msg() { return Sync.msg; }
};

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
const gName = p => p.names?.[0]?.displayName || [p.names?.[0]?.givenName, p.names?.[0]?.familyName].filter(Boolean).join(' ') || p.emailAddresses?.[0]?.value || '(zonder naam)';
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

window.App = { VERSION, S, sleep, esc, getToken, has, resetToken, api, KeuzeSync, words, normText, nameWords, nameKey, personKeys, sameCompany,
  gName, primaryOrg, liSlug, phoneKey, noteOf, noteLabels, withNoteLabels, download, clean, lsGet, lsSet, PARTICLES };
})();
