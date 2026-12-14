// Code van opschonen.html (los bestand, zodat het beveiligingsbeleid geen code in de pagina hoeft toe te staan)
{
'use strict';
const { esc, sleep, api, gName, normText, nameKey, phoneKey, clean, primaryOrg } = App;
const $ = s => document.querySelector(s);
const lsJSON = (k, d) => { try { return JSON.parse(App.lsGet(k) || 'null') ?? d; } catch (e) { return d; } };
let dupIgnored = lsJSON('li2g.dupIgnored', {}), cleanIgnored = lsJSON('li2g.cleanIgnored', {});
const save = (k, v) => { App.lsSet(k, JSON.stringify(v)); App.KeuzeSync.touch(k); };
const today = () => new Date().toISOString().slice(0, 10);
const state = { people: [], byRes: new Map(), tab: 'dup', q: '', shown: 40, dup: [], phone: [], addr: [], name: [], empty: [], pdok: new Map(), busy: false };

/* ---------- hulpfuncties ---------- */
const addrText = App.addrText;
const bdayText = b => { const d = b?.date; if (!d) return b?.text || ''; return [d.day, d.month && new Date(2000, d.month - 1, 1).toLocaleDateString('nl-NL', { month: 'long' }), d.year].filter(Boolean).join(' '); };
const orgText = o => [o?.title, o?.name].filter(Boolean).join(' @ ');
const realName = p => !!(p.names?.[0]?.displayName || p.names?.[0]?.givenName || p.names?.[0]?.familyName);
const openLink = p => `<a href="contacten.html#c${esc(p.resourceName.split('/')[1])}" target="_blank" rel="noopener">Openen ↗</a>`;

/* ---------- 1. dubbele contacten ---------- */
const grpKey = rns => [...rns].sort().join('+');
function findDups() {
  const ppl = state.people, idx = new Map(ppl.map((p, i) => [p.resourceName, i]));
  const parent = ppl.map((_, i) => i), find = i => parent[i] === i ? i : (parent[i] = find(parent[i]));
  const why = new Map();   // "i|j" -> Set(reden)
  const buckets = { email: new Map(), phone: new Map(), name: new Map() };
  ppl.forEach((p, i) => {
    new Set((p.emailAddresses || []).map(e => (e.value || '').trim().toLowerCase()).filter(Boolean)).forEach(k => (buckets.email.get(k) || buckets.email.set(k, []).get(k)).push(i));
    new Set((p.phoneNumbers || []).map(x => phoneKey(x.value)).filter(k => k.length >= 9)).forEach(k => (buckets.phone.get(k) || buckets.phone.set(k, []).get(k)).push(i));
    const n = p.names?.[0];
    if (n) { const k = nameKey(n.givenName || '', n.familyName || ''); if (k.split(' ').length >= 2) (buckets.name.get(k) || buckets.name.set(k, []).get(k)).push(i); }
  });
  const label = { email: 'zelfde e-mailadres', phone: 'zelfde telefoonnummer', name: 'zelfde naam' };
  for (const [kind, m] of Object.entries(buckets)) for (const list of m.values()) {
    if (list.length < 2 || list.length > 4) continue;   // een algemeen nummer of adres dat veel mensen delen, telt niet
    for (let a = 1; a < list.length; a++) {
      parent[find(list[a])] = find(list[0]);
      for (let b = 0; b < a; b++) { const key = Math.min(list[a], list[b]) + '|' + Math.max(list[a], list[b]); (why.get(key) || why.set(key, new Set()).get(key)).add(label[kind]); }
    }
  }
  const groups = new Map();
  ppl.forEach((p, i) => { const r = find(i); (groups.get(r) || groups.set(r, []).get(r)).push(i); });
  const out = [];
  for (const list of groups.values()) {
    if (list.length < 2 || list.length > 5) continue;
    const reasons = new Set(); for (const [k, s] of why) { const [a] = k.split('|').map(Number); if (list.includes(a)) s.forEach(x => reasons.add(x)); }
    const ps = list.map(i => ppl[i]);
    const key = grpKey(ps.map(p => p.resourceName));
    if (dupIgnored[key]) continue;
    const sure = reasons.has('zelfde naam') && reasons.size > 1;
    const old = state.dup.find(g => g.key === key);
    const score = p => (p.phoneNumbers?.length || 0) + (p.emailAddresses?.length || 0) + (p.addresses?.length || 0) + (p.organizations?.length || 0) + (p.birthdays?.length ? 1 : 0) + (p.urls?.length || 0) + (p.biographies?.[0]?.value ? 1 : 0) + (p.photos?.some(x => !x.default) ? 2 : 0);
    const keep = old && ps.some(p => p.resourceName === old.keep) ? old.keep : ps.slice().sort((a, b) => score(b) - score(a))[0].resourceName;
    out.push({ key, ps, reasons: [...reasons], sure, keep, on: old?.on || false, result: old?.result });
  }
  return out.sort((a, b) => (b.sure - a.sure) || gName(a.ps[0]).localeCompare(gName(b.ps[0]), 'nl'));
}

// Samenvoegen: alles van de andere contacten bij het hoofdcontact, zonder dubbele waarden
const ALL = 'addresses,biographies,birthdays,calendarUrls,clientData,emailAddresses,events,externalIds,genders,imClients,interests,locales,locations,memberships,miscKeywords,names,nicknames,occupations,organizations,phoneNumbers,photos,relations,sipAddresses,urls,userDefined,metadata';
const MERGE = ['addresses', 'biographies', 'birthdays', 'calendarUrls', 'emailAddresses', 'events', 'externalIds', 'imClients', 'interests', 'locales', 'locations', 'memberships', 'miscKeywords', 'nicknames', 'occupations', 'organizations', 'phoneNumbers', 'relations', 'sipAddresses', 'urls', 'userDefined'];
const SINGLE = new Set(['birthdays', 'genders']);
const strip = o => { const c = clean(o); delete c.metadata; return c; };
const sameKey = {
  emailAddresses: x => (x.value || '').trim().toLowerCase(),
  phoneNumbers: x => phoneKey(x.value),
  addresses: x => normText(addrText(x)),
  urls: x => (x.value || '').trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, ''),
  organizations: x => normText(orgText(x)),
  memberships: x => x.contactGroupMembership?.contactGroupResourceName || JSON.stringify(x),
  birthdays: () => 'one'
};
function merge(keep, others) {
  const out = {}, changed = [];
  for (const f of MERGE) {
    const base = (keep[f] || []).map(strip);
    let list = base.slice();
    if (f === 'biographies') {
      const notes = [keep, ...others].map(p => (p.biographies?.[0]?.value || '').trim()).filter(Boolean);
      const uniq = notes.filter((n, i) => notes.findIndex(m => normText(m) === normText(n)) === i);
      list = uniq.length ? [{ value: uniq.join('\n\n'), contentType: 'TEXT_PLAIN' }] : [];
    } else {
      const kf = sameKey[f] || (x => JSON.stringify(x));
      const seen = new Set(list.map(kf));
      for (const o of others) for (const x of (o[f] || []).map(strip)) {
        if (SINGLE.has(f) && list.length) break;
        const k = kf(x); if (!k || seen.has(k)) continue; seen.add(k); list.push(x);
      }
    }
    if (JSON.stringify(list) !== JSON.stringify(base)) { out[f] = list; changed.push(f); }
  }
  if (!realName(keep)) { const o = others.find(realName); if (o) { out.names = o.names.slice(0, 1).map(strip); changed.push('names'); } }
  return { fields: out, changed };
}
function previewMerge(g) {
  const keep = g.ps.find(p => p.resourceName === g.keep), others = g.ps.filter(p => p !== keep);
  const { fields } = merge(keep, others), v = f => fields[f] || (keep[f] || []).map(strip);
  const rows = [
    ['Naam', fields.names ? gName({ names: fields.names }) : gName(keep)],
    ...v('organizations').map(o => ['Functie', orgText(o)]),
    ...v('phoneNumbers').map(x => ['Telefoon', x.value]),
    ...v('emailAddresses').map(x => ['E-mail', x.value]),
    ...v('addresses').map(a => ['Adres', addrText(a)]),
    ...v('birthdays').slice(0, 1).map(b => ['Verjaardag', bdayText(b)]),
    ...v('urls').map(u => ['Link', u.value]),
    ...v('biographies').slice(0, 1).map(b => ['Notitie', b.value])
  ].filter(r => r[1]);
  const labels = new Set(v('memberships').map(m => m.contactGroupMembership?.contactGroupResourceName).filter(Boolean));
  const lnames = (App.Data.groups || []).filter(gr => labels.has(gr.resourceName)).map(gr => gr.name);
  if (lnames.length) rows.push(['Labels', lnames.join(', ')]);
  return `<div class="res"><h4>Wordt na samenvoegen één contact:</h4>${rows.map(([l, t]) => `<div class="f"><b>${l}</b> ${esc(t).replace(/\n/g, '<br>')}</div>`).join('')}
    <div class="src" style="margin-top:4px">${others.length === 1 ? 'Het andere contact wordt' : `De andere ${others.length} contacten worden`} daarna verwijderd. Een profielfoto wordt alleen overgenomen als het hoofdcontact er geen heeft.</div></div>`;
}
function dcCard(g, p) {
  const o = primaryOrg(p);
  const rows = [
    o && ['Functie', orgText(o)],
    ...(p.phoneNumbers || []).map(x => ['Telefoon', x.value]),
    ...(p.emailAddresses || []).map(x => ['E-mail', x.value]),
    ...(p.addresses || []).map(a => ['Adres', addrText(a)]),
    p.birthdays?.[0] && ['Verjaardag', bdayText(p.birthdays[0])],
    ...(p.urls || []).map(u => ['Link', u.value]),
    p.biographies?.[0]?.value && ['Notitie', p.biographies[0].value.slice(0, 140)]
  ].filter(r => r && r[1]);
  return `<div class="dc ${g.keep === p.resourceName ? 'keep' : ''}"><label class="k"><input type="radio" name="k-${esc(g.key)}" data-keep="${esc(p.resourceName)}" data-g="${esc(g.key)}" ${g.keep === p.resourceName ? 'checked' : ''}> ${esc(gName(p))}</label>
    ${rows.map(([l, t]) => `<div class="f"><b>${l}</b> ${esc(t)}</div>`).join('') || '<div class="f none">geen verdere gegevens</div>'}
    <div class="f" style="margin-top:4px">${g.keep === p.resourceName ? '<span class="badge ok">hoofdcontact (blijft)</span>' : '<span class="badge warn">wordt samengevoegd en verwijderd</span>'} ${openLink(p)}</div></div>`;
}

/* ---------- 2. telefoonnummers ---------- */
const AREA2 = new Set(['10', '13', '15', '20', '23', '24', '26', '30', '33', '35', '36', '38', '40', '43', '45', '46', '50', '53', '55', '58', '70', '71', '72', '73', '74', '75', '76', '77', '78', '79']);
// Onzichtbare tekens (harde spaties, richtingstekens) die een iPhone of Outlook soms in een nummer zet, weghalen
const unhide = v => (v || '').replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g, '').replace(/[\s\u00A0\u2000-\u200A\u202F\u205F\u3000]+/g, ' ').trim();
function fmtPhone(v) {
  let d = unhide(v).replace(/\(0\)/g, '').replace(/[\s.\-()\/]/g, '');
  if (!/^\+?\d+$/.test(d)) return null;
  if (d.startsWith('00')) d = '+' + d.slice(2);
  else if (d.startsWith('0')) d = '+31' + d.slice(1);
  if (!d.startsWith('+31')) return null;                  // buitenlandse nummers laten we zoals ze zijn
  const n = d.slice(3);
  if (n.length !== 9 || /^(800|900|90)/.test(n)) return null;
  if (n[0] === '6') return `+31 6 ${n.slice(1, 3)} ${n.slice(3, 5)} ${n.slice(5, 7)} ${n.slice(7)}`;
  if (AREA2.has(n.slice(0, 2))) return `+31 ${n.slice(0, 2)} ${n.slice(2, 5)} ${n.slice(5)}`;
  return `+31 ${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}`;
}
function findPhones() {
  const out = [];
  for (const p of state.people) {
    const ch = [];
    (p.phoneNumbers || []).forEach((x, i) => {
      if (/^\+/.test(unhide(x.value))) return;   // begint al met + (internationaal): goed zo, hoe de spaties ook staan
      const to = fmtPhone(x.value);
      if (to && to !== x.value && !cleanIgnored[`${p.resourceName}|tel|${x.value}`]) ch.push({ i, from: x.value, to, on: false });
    });
    if (ch.length) out.push({ key: p.resourceName, p, ch, result: state.phone.find(e => e.key === p.resourceName)?.result });
  }
  return out;
}

/* ---------- 3. adressen ---------- */
const NLNAMES = new Set(['nl', 'nederland', 'netherlands', 'the netherlands', 'holland', 'nederlands', 'pays bas', 'niederlande']);
const isNL = a => !a.country ? !a.countryCode || a.countryCode.toUpperCase() === 'NL' : NLNAMES.has(normText(a.country));
function fixAddr(a, p) {
  if (!isNL(a)) return null;
  const to = { ...a }; const why = [];
  // "84 Juliana van Stolberglaan" → "Juliana van Stolberglaan 84" (ook 84a, 84-2, 84 A)
  const flip = (a.streetAddress || '').trim().match(/^(\d+(?:\s?[a-zA-Z]\b|[-\/]\d+[a-zA-Z]?)?)\s*,?\s+([^\d\n]*[a-zA-Z][^\d\n]*)$/);
  const surelyNL = /^\d{4}\s?[A-Z]{2}$/i.test(a.postalCode || '') || !!a.country;   // isNL() heeft het land al gecontroleerd
  if (flip && surelyNL) { to.streetAddress = flip[2].trim() + ' ' + flip[1].replace(/\s+/g, ''); why.push('huisnummer achter de straatnaam'); }
  const pc = (a.postalCode || '').replace(/\s+/g, '').toUpperCase();
  if (/^\d{4}[A-Z]{2}$/.test(pc) && a.postalCode !== pc.slice(0, 4) + ' ' + pc.slice(4)) { to.postalCode = pc.slice(0, 4) + ' ' + pc.slice(4); why.push('postcode als "1234 AB"'); }
  const hit = state.pdok.get(p.resourceName + '|' + addrText(a));
  if (hit) {
    const line = houseLine(a), h = houseOf(line);
    if (h && normText(h.rest).replace(/ /g, '') !== normText(hit.straatnaam).replace(/ /g, '')) {
      const fixed = hit.straatnaam + ' ' + (hit.huis_nlt || h.n + h.l.toUpperCase());
      if ((a.extendedAddress || '').trim() === line) to.extendedAddress = fixed; else to.streetAddress = (a.streetAddress || '').replace(line, fixed);
      why.push(`straatnaam volgens het Kadaster ("${hit.straatnaam}")`);
    }
    if (!a.postalCode && hit.postcode) { to.postalCode = hit.postcode.slice(0, 4) + ' ' + hit.postcode.slice(4); why.push('postcode aangevuld (PDOK)'); }
    if (!a.city && hit.woonplaatsnaam) { to.city = hit.woonplaatsnaam; why.push('plaats aangevuld (PDOK)'); }
  }
  const looksNL = /^\d{4}\s?[A-Z]{2}$/i.test(to.postalCode || '') || hit;
  if ((to.country || '') !== 'Nederland' && (a.country || looksNL)) { to.country = 'Nederland'; to.countryCode = 'NL'; why.push(a.country ? 'land als "Nederland"' : 'land aangevuld'); }
  if (!why.length) return null;
  delete to.formattedValue;
  return { to, why };
}
function findAddrs() {
  const out = [];
  for (const p of state.people) {
    const ch = [];
    (p.addresses || []).forEach((a, i) => {
      const r = fixAddr(a, p); if (!r) return;
      if (cleanIgnored[`${p.resourceName}|adr|${addrText(a)}`]) return;
      ch.push({ i, from: addrText(a), to: addrText(r.to), toObj: r.to, why: r.why, on: false });
    });
    if (ch.length) out.push({ key: p.resourceName, p, ch, result: state.addr.find(e => e.key === p.resourceName)?.result });
  }
  return out;
}
// Ontbrekende postcode of plaats opzoeken bij PDOK (Kadaster). Alleen de adrestekst gaat daarheen.
const pdokTodo = () => { const t = []; state.people.forEach(p => (p.addresses || []).forEach(a => { if (isNL(a) && houseLine(a) && (!a.postalCode || !a.city) && (a.city || a.postalCode)) t.push({ p, a }); })); return t; };
// huisnummer uit de straatregel: het laatste getal, met eventuele letter (2A, 84 a, 12-2)
const houseOf = st => { const m = (st || '').match(/(\d+)\s*([a-z]{0,2})?(?:\s*[-\/]\s*\w+)?\s*$/i); return m ? { n: m[1], l: (m[2] || '').toLowerCase(), rest: st.slice(0, m.index).trim() } : null; };
// de adresregel met het huisnummer (kan ook straatregel 2 zijn, bijv. "Folköre" + "Haddingestraat 2A")
const houseLine = a => App.addrLines(a).slice().reverse().find(l => houseOf(l)) || '';
async function pdokFind(a) {
  const line = houseLine(a), h = houseOf(line); if (!h) return null;
  const split = line.replace(/([a-zà-ÿ])([A-ZÀ-Ý])/g, '$1 $2');     // "FolköreHaddingestraat" → "Folköre Haddingestraat"
  const tries = [...new Set([[line, a.postalCode, a.city], [split, a.city], [split.split(' ').slice(-2).join(' '), a.city]].map(x => x.filter(Boolean).join(' ')))];
  for (const q of tries) {
    const r = await fetch(`https://api.pdok.nl/bzk/locatieserver/search/v3_1/free?q=${encodeURIComponent(q)}&fq=type:adres&rows=10&fl=postcode,woonplaatsnaam,gemeentenaam,straatnaam,huis_nlt,huisnummer,huisletter`);
    const docs = (await r.json()).response?.docs || [];
    // alleen overnemen als huisnummer, plaats en straat echt kloppen
    const doc = docs.find(d => String(d.huisnummer || (d.huis_nlt || '').replace(/\D.*$/, '')) === h.n && (d.huisletter || '').toLowerCase() === h.l
      && (!a.city || [d.woonplaatsnaam, d.gemeentenaam].some(c => normText(c) === normText(a.city)))
      && d.straatnaam && normText(h.rest).replace(/ /g, '').includes(normText(d.straatnaam).replace(/ /g, '')));
    if (doc) return doc;
    await sleep(80);
  }
  return null;
}
$('#btnPdok').addEventListener('click', async () => {
  const st = $('#pdokStatus'), btn = $('#btnPdok'); btn.disabled = true;
  const todo = pdokTodo().filter(({ p, a }) => !state.pdok.has(p.resourceName + '|' + addrText(a)));
  let n = 0;
  for (const { p, a } of todo) {
    n++; st.textContent = `Opzoeken… ${n} van ${todo.length}`;
    try { state.pdok.set(p.resourceName + '|' + addrText(a), await pdokFind(a)); } catch (e) {}
    await sleep(100);
  }
  state.pdokDone = true; btn.disabled = false; recompute(); render();
});

/* ---------- namen: "Rupert, Aart" → "Aart Rupert" ---------- */
// Alleen als voor- en achternaam al goed in hun eigen veld staan en de weergavenaam precies "Achternaam, Voornaam" is.
function findNames() {
  const out = [];
  for (const p of state.people) {
    const n = p.names?.[0]; if (!n?.givenName || !n?.familyName) continue;
    const dn = (n.displayName || n.unstructuredName || '').trim(); if (!dn.includes(',')) continue;
    const first = [n.givenName, n.middleName].filter(Boolean).join(' ');
    // precies "Achternaam, Voornaam" (ook met tussenvoegsel achteraan: "Vries, Jan de"); namen met extra tekst blijven staan
    const strict = x => (x || '').replace(/\s+/g, ' ').trim().toLowerCase();
    const pm = n.familyName.match(/^((?:(?:van|de|der|den|het|ten|ter|te|'t|in|op|von|di|da|du|la|le)\s+)+)(.+)$/i);
    const forms = [`${n.familyName}, ${first}`, ...(pm ? [`${pm[2]}, ${first} ${pm[1].trim()}`] : [])].map(strict);
    if (![dn, n.unstructuredName].some(x => x && forms.includes(strict(x)))) continue;
    if (cleanIgnored[`${p.resourceName}|naam|${dn}`]) continue;
    const to = [n.honorificPrefix, first, n.familyName, n.honorificSuffix].filter(Boolean).join(' ');
    out.push({ key: p.resourceName, p, ch: [{ i: 0, from: dn, to, on: false }], result: state.name.find(e => e.key === p.resourceName)?.result });
  }
  return out;
}

/* ---------- 4. onvolledig ---------- */
function findEmpty() {
  const out = [];
  for (const p of state.people) {
    const has = f => (p[f] || []).length > 0;
    let why = null;
    if (!has('phoneNumbers') && !has('emailAddresses') && !has('addresses') && !has('urls')) why = realName(p) ? 'alleen een naam, geen telefoon, e-mail of adres' : 'helemaal leeg';
    else if (!realName(p)) why = 'geen naam';
    else if (!has('phoneNumbers') && !has('addresses') && !has('organizations') && has('emailAddresses') && normText(gName(p)) === normText(p.emailAddresses[0].value)) why = 'alleen een e-mailadres';
    if (!why || cleanIgnored[`${p.resourceName}|leeg`]) continue;
    out.push({ key: p.resourceName, p, why, on: state.empty.find(e => e.key === p.resourceName)?.on || false });
  }
  return out;
}

/* ---------- tonen ---------- */
const HINT = {
  name: 'Contacten waarvan voor- en achternaam goed in hun eigen veld staan, maar die in Google als <b>"Achternaam, Voornaam"</b> worden weergegeven (vaak na een import uit Outlook). Ze worden <b>"Voornaam Achternaam"</b>, zoals op je iPhone. Met <b>Alles aanvinken</b> en <b>Doorvoeren</b> doe je ze in één keer.',
  dup: 'Contacten die waarschijnlijk dezelfde persoon zijn: zelfde e-mailadres, telefoonnummer of naam. Kies welk contact blijft (het <b>hoofdcontact</b>), bekijk het resultaat en vink <b>Samenvoegen</b> aan. Alle telefoonnummers, e-mailadressen, adressen, links, labels en notities komen dan bij het hoofdcontact; het andere contact wordt verwijderd. Is het geen dubbel, klik dan <b>Geen dubbel</b>.',
  phone: 'Nederlandse nummers die nog niet internationaal zijn, zoals <b>06-12345678</b>, <b>020 1234567</b> of <b>+31 (0)6…</b>, worden <b>+31 6 12 34 56 78</b> of <b>+31 20 123 4567</b>. Zo werken bellen en WhatsApp overal, ook in het buitenland. Nummers die al met + beginnen en buitenlandse nummers blijven zoals ze zijn.',
  addr: 'Nederlandse adressen netjes: huisnummer achter de straatnaam, postcode als "1234 AB" en het land als "Nederland". Met de knop hieronder zoekt de app ontbrekende postcodes en plaatsen op bij het Kadaster (PDOK); daarbij gaat alleen de adrestekst naar PDOK.',
  empty: 'Contacten zonder naam, of zonder telefoon, e-mail en adres. Open ze om aan te vullen, vink aan wat weg mag en klik <b>Verwijderen</b>. Vooraf wordt een back-up gedownload.'
};
function recompute() { state.dup = findDups(); state.phone = findPhones(); state.addr = findAddrs(); state.name = findNames(); state.empty = findEmpty(); }
const matchQ = e => { const q = normText(state.q); return !q || (e.ps || [e.p]).some(p => normText(gName(p)).includes(q)); };
function render() {
  for (const t of ['dup', 'phone', 'addr', 'name', 'empty']) $('#n-' + t).textContent = state[t].filter(e => !e.done).length;
  $('#hint').innerHTML = HINT[state.tab]; $('#addrTools').hidden = state.tab !== 'addr';
  $('#selAll').hidden = $('#selNone').hidden = state.tab === 'dup';
  const list = state[state.tab].filter(matchQ);
  let html = '';
  if (state.tab === 'dup') html = list.slice(0, state.shown).map(g => `<div class="grp">
      <div class="why">${g.reasons.map(r => `<span class="badge ${g.sure ? 'ok' : 'warn'}">${r}</span>`).join('')}${g.sure ? '' : '<span class="src">controleer goed of dit dezelfde persoon is</span>'}${g.result ? `<span class="badge ${g.result.ok ? 'ok' : 'err'}">${esc(g.result.msg)}</span>` : ''}</div>
      ${g.done ? '' : `<div class="dups">${g.ps.map(p => dcCard(g, p)).join('')}</div>${previewMerge(g)}
      <div class="acts"><label><input type="checkbox" data-on="${esc(g.key)}" ${g.on ? 'checked' : ''}> Samenvoegen</label><button class="ghost mini" data-ign="${esc(g.key)}">Geen dubbel</button></div>`}</div>`).join('');
  if (state.tab === 'phone' || state.tab === 'addr' || state.tab === 'name') html = list.slice(0, state.shown).map(e => `<div class="item"><div class="head"><span class="name">${esc(gName(e.p))}</span>${openLink(e.p)}${e.result ? `<span class="badge ${e.result.ok ? 'ok' : 'err'}">${esc(e.result.msg)}</span>` : ''}</div>
      <ul class="changes">${e.ch.map((c, k) => `<li><label class="cmp2"><input type="checkbox" data-k="${esc(e.key)}" data-c="${k}" ${c.on ? 'checked' : ''}> <span class="old">${esc(c.from)}</span> → <span class="new">${esc(c.to)}</span></label>
        ${c.why ? `<div class="src" style="margin-left:27px">${esc(c.why.join(' · '))}</div>` : ''}<button class="ghost mini" style="margin-left:27px" data-ign2="${esc(e.key)}" data-c="${k}">Niet meer voorstellen</button></li>`).join('')}</ul></div>`).join('');
  if (state.tab === 'empty') html = list.slice(0, state.shown).map(e => `<div class="item"><div class="head"><label><input type="checkbox" data-k="${esc(e.key)}" ${e.on ? 'checked' : ''}> <span class="name">${esc(gName(e.p))}</span></label>${openLink(e.p)}<span class="badge warn">${esc(e.why)}</span>
      <button class="ghost mini" data-ign3="${esc(e.key)}">Laten staan</button></div>
      <div class="sub">${esc([primaryOrg(e.p) && orgText(primaryOrg(e.p)), ...(e.p.emailAddresses || []).map(x => x.value), e.p.biographies?.[0]?.value?.slice(0, 80)].filter(Boolean).join(' · ') || 'geen verdere gegevens')}</div></div>`).join('');
  if (state.tab === 'addr') {
    const all = pdokTodo(), miss = all.filter(({ p, a }) => state.pdok.get(p.resourceName + '|' + addrText(a)) === null && (a.country || /^\d{4}\s?[A-Z]{2}$/i.test(a.postalCode || ''))), open = all.filter(({ p, a }) => !state.pdok.has(p.resourceName + '|' + addrText(a)));
    $('#pdokStatus').textContent = !all.length ? 'Alle Nederlandse adressen hebben een postcode en plaats.' : open.length ? `${open.length} adres(sen) zonder postcode of plaats; klik op de knop om ze op te zoeken.` : `Opgezocht: ${all.filter(({ p, a }) => state.pdok.get(p.resourceName + '|' + addrText(a))).length} gevonden${miss.length ? `, ${miss.length} Nederlandse adres(sen) niet gevonden (zie onderaan)` : ''}.`;
    if (miss.length && !state.q) html += `<h3 style="margin:18px 0 4px;font-size:17px">Niet gevonden bij het Kadaster (${miss.length})</h3><p class="hint">Hier vond de app geen adres waarvan straat, huisnummer en plaats precies kloppen. Controleer de spelling of het huisnummer via <b>Openen</b> → ✎ Bewerken, en zoek daarna opnieuw.</p>`
      + miss.map(({ p, a }) => `<div class="item"><div class="head"><span class="name">${esc(gName(p))}</span>${openLink(p)}</div><div class="sub" style="margin-left:0">${esc(addrText(a))}</div></div>`).join('');
  }
  const rest = list.length - state.shown;
  $('#list').innerHTML = (html || `<div class="empty">${state.tab === 'dup' ? 'Geen dubbele contacten gevonden. 🎉' : 'Niets te doen. 🎉'}</div>`) + (rest > 0 ? `<button class="ghost more" id="more">Toon meer (nog ${rest})</button>` : '');
  const n = selected().length;
  $('#applyBar').hidden = false;
  $('#btnApply').textContent = state.tab === 'dup' ? 'Samenvoegen' : state.tab === 'empty' ? 'Verwijderen' : 'Doorvoeren';
  $('#btnApply').className = state.tab === 'empty' ? 'danger' : '';
  $('#btnApply').disabled = !n || state.busy;
  $('#summary').textContent = n ? `${n} ${state.tab === 'dup' ? 'groep(en) om samen te voegen' : state.tab === 'empty' ? 'contact(en) om te verwijderen' : 'wijziging(en) aangevinkt'}` : 'Niets aangevinkt';
}
function selected() {
  if (state.tab === 'dup') return state.dup.filter(g => g.on && !g.done);
  if (state.tab === 'empty') return state.empty.filter(e => e.on);
  return state[state.tab].flatMap(e => e.ch.filter(c => c.on).map(c => ({ e, c })));
}

/* ---------- gegevens uit de gedeelde kopie ---------- */
App.Data.onChange(d => {
  if (!d.people) return;
  state.people = d.people; state.byRes = new Map(d.people.map(p => [p.resourceName, p]));
  if (state.busy) return;
  recompute(); $('#gStatus').hidden = true; $('#main').hidden = false; render();
});
App.KeuzeSync.onPull(() => { dupIgnored = lsJSON('li2g.dupIgnored', {}); cleanIgnored = lsJSON('li2g.cleanIgnored', {}); recompute(); render(); });
$('#tabs').addEventListener('click', e => {
  const b = e.target.closest('[data-tab]'); if (!b) return;
  state.tab = b.dataset.tab; state.shown = 40;
  document.querySelectorAll('#tabs .tab').forEach(t => t.classList.toggle('on', t === b)); render();
});
$('#q').addEventListener('input', e => { state.q = e.target.value; state.shown = 40; render(); });
$('#selAll').addEventListener('click', () => { setAll(true); });
$('#selNone').addEventListener('click', () => { setAll(false); });
function setAll(v) { const list = state[state.tab].filter(matchQ); if (state.tab === 'empty') list.forEach(e => e.on = v); else list.forEach(e => e.ch.forEach(c => c.on = v)); render(); }
$('#list').addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.keep) { const g = state.dup.find(x => x.key === t.dataset.g); g.keep = t.dataset.keep; render(); return; }
  if (t.dataset.on) { state.dup.find(x => x.key === t.dataset.on).on = t.checked; render(); return; }
  if (t.dataset.k) {
    const e2 = state[state.tab].find(x => x.key === t.dataset.k);
    if (state.tab === 'empty') e2.on = t.checked; else e2.ch[+t.dataset.c].on = t.checked;
    render();
  }
});
$('#list').addEventListener('click', e => {
  const t = e.target;
  if (t.id === 'more') { state.shown += 40; render(); return; }
  if (t.dataset.ign) { dupIgnored[t.dataset.ign] = today(); save('li2g.dupIgnored', dupIgnored); state.dup = state.dup.filter(g => g.key !== t.dataset.ign); render(); return; }
  if (t.dataset.ign2) {
    const e2 = state[state.tab].find(x => x.key === t.dataset.ign2), c = e2.ch[+t.dataset.c];
    cleanIgnored[`${e2.key}|${{ phone: 'tel', addr: 'adr', name: 'naam' }[state.tab]}|${c.from}`] = today();
    save('li2g.cleanIgnored', cleanIgnored); e2.ch.splice(+t.dataset.c, 1); if (!e2.ch.length) state[state.tab] = state[state.tab].filter(x => x !== e2); render(); return;
  }
  if (t.dataset.ign3) { cleanIgnored[`${t.dataset.ign3}|leeg`] = today(); save('li2g.cleanIgnored', cleanIgnored); state.empty = state.empty.filter(x => x.key !== t.dataset.ign3); render(); }
});

/* ---------- doorvoeren ---------- */
async function fullPeople(rns) {
  const out = [];
  for (let i = 0; i < rns.length; i += 50) {
    const qs = rns.slice(i, i + 50).map(r => 'resourceNames=' + encodeURIComponent(r)).join('&');
    const d = await api(`people:batchGet?${qs}&personFields=${ALL}`);
    (d.responses || []).forEach(r => { if (r.person) out.push(r.person); });
  }
  return out;
}
async function copyPhoto(from, to) {
  const url = App.photoOf(from, 720); if (!url) return false;
  const r = await fetch(url); if (!r.ok) return false;
  const buf = new Uint8Array(await r.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  await api(`${to.resourceName}:updateContactPhoto`, { method: 'PATCH', body: { photoBytes: btoa(s), personFields: 'photos' } });
  return true;
}
$('#btnApply').addEventListener('click', async () => {
  const sel = selected(); if (!sel.length) return;
  const tab = state.tab;
  const msg = tab === 'dup' ? `Je gaat ${sel.length} groep(en) dubbele contacten samenvoegen. Per groep blijft het hoofdcontact over met alle gegevens; ${sel.reduce((n, g) => n + g.ps.length - 1, 0)} contact(en) worden daarna verwijderd.`
    : tab === 'empty' ? `Je gaat ${sel.length} contact(en) verwijderen uit Google Contacts.`
    : `Je gaat ${sel.length} ${{ phone: 'telefoonnummer(s)', addr: 'adres(sen)', name: 'naam/namen' }[tab]} aanpassen.`;
  if (!confirm(`${msg}\n\nEerst zet de app automatisch een back-up in je Google Drive (lukt dat niet, dan wordt hij gedownload), zodat je dit met Terugzetten kunt terugdraaien.\n\nDoorgaan?`)) return;
  state.busy = true; render(); const sum = $('#summary'); let stopped = false; App.Run.start();
  const bk = async (o, n) => { sum.textContent = 'Back-up maken…'; const r = await App.Backup.before(o, n); sum.textContent = r.where === 'drive' ? 'Back-up staat in je Google Drive.' : 'Back-up gedownload (Google Drive lukte niet).'; };
  try {
    if (tab === 'dup') {
      sum.textContent = 'Back-up maken…';
      const full = await fullPeople(sel.flatMap(g => g.ps.map(p => p.resourceName)));
      await bk(full, 'voor-opschonen-samenvoegen');
      const byRn = new Map(full.map(p => [p.resourceName, p]));
      let i = 0;
      for (const g of sel) {
        i++; sum.textContent = `Samenvoegen… ${i} van ${sel.length}`;
        let stage = 'voorbereiden';
        try {
          const keep = byRn.get(g.keep), others = g.ps.map(p => byRn.get(p.resourceName)).filter(p => p && p !== keep);
          if (!keep || others.length !== g.ps.length - 1) throw new Error('contact niet meer gevonden; synchroniseer en probeer opnieuw');
          const { fields, changed } = merge(keep, others);
          let upd = null; stage = 'bijwerken';
          if (changed.length) upd = await api(`${keep.resourceName}:updateContact?updatePersonFields=${changed.join(',')}&personFields=${App.Data.FIELDS}`, { method: 'PATCH', body: { etag: keep.etag, ...fields } });
          let photo = '';
          if (!(keep.photos || []).some(x => !x.default) && others.some(o => (o.photos || []).some(x => !x.default))) {
            try { if (await copyPhoto(others.find(o => (o.photos || []).some(x => !x.default)), keep)) photo = ' (met foto)'; } catch (e) { photo = ' (foto niet overgenomen)'; }
          }
          stage = 'verwijderen';
          await api('people:batchDeleteContacts', { method: 'POST', body: { resourceNames: others.map(o => o.resourceName) } });
          stage = 'klaar';
          const fresh = photo === ' (met foto)' || !upd ? await api(`${keep.resourceName}?personFields=${App.Data.FIELDS}`) : upd;
          await App.Data.put(fresh); await App.Data.remove(...others.map(o => o.resourceName));
          g.done = true; g.on = false; g.result = { ok: true, msg: `✓ samengevoegd tot “${gName(fresh)}”${photo}` };
        } catch (err) {
          g.result = { ok: false, msg: stage === 'verwijderen' ? `Half gelukt: het hoofdcontact is al aangevuld, maar het dubbel is nog niet verwijderd (${err.message}). Klik later gewoon opnieuw op Samenvoegen; dat gaat veilig.`
            : stage === 'klaar' ? '✓ samengevoegd (scherm wordt bijgewerkt)' : 'Fout: ' + err.message };
          if (stage === 'klaar') { g.done = true; g.result.ok = true; }
          if (App.isNetErr(err)) { stopped = true; break; }
        }
        await sleep(800);
      }
    }
    if (tab === 'phone' || tab === 'addr' || tab === 'name') {
      const per = new Map(); sel.forEach(({ e, c }) => { (per.get(e) || per.set(e, []).get(e)).push(c); });
      await bk([...per.keys()].map(e => e.p), { phone: 'voor-opschonen-telefoon', addr: 'voor-opschonen-adressen', name: 'voor-opschonen-namen' }[tab]);
      const list = [...per.entries()], field = { phone: 'phoneNumbers', addr: 'addresses', name: 'names' }[tab];
      for (let i = 0; i < list.length; i += 200) {
        const chunk = list.slice(i, i + 200), contacts = {};
        sum.textContent = `Bijwerken… ${i} van ${list.length}`;
        chunk.forEach(([e, cs]) => {
          const arr = clean(e.p[field] || []);
          cs.forEach(c => { if (tab === 'phone') arr[c.i] = { ...arr[c.i], value: c.to };
            else if (tab === 'name') arr[c.i] = { ...arr[c.i], unstructuredName: c.to };   // voor- en achternaam blijven precies zoals ze zijn
            else { const n = clean(c.toObj); delete n.formattedValue; arr[c.i] = n; } });
          contacts[e.p.resourceName] = { etag: e.p.etag, [field]: arr };
        });
        try {
          const d = await api('people:batchUpdateContacts', { method: 'POST', body: { contacts, updateMask: field, readMask: App.Data.FIELDS } });
          const done = [];
          chunk.forEach(([e]) => { const r = d.updateResult?.[e.p.resourceName];
            if (r?.person && !r.status?.code) { done.push(r.person); e.result = { ok: true, msg: '✓ bijgewerkt' }; } else e.result = { ok: false, msg: 'Fout: ' + (App.nlError(r?.status) || 'niet bijgewerkt') }; });
          if (done.length) await App.Data.put(...done);
        } catch (err) { chunk.forEach(([e]) => e.result = { ok: false, msg: 'Fout: ' + err.message }); if (App.isNetErr(err)) { stopped = true; break; } }
        await sleep(1000);
      }
    }
    if (tab === 'empty') {
      sum.textContent = 'Back-up maken…';
      const full = await fullPeople(sel.map(e => e.key));
      await bk({ app: 'opschonen', versie: App.VERSION, opgeslagen: new Date().toISOString(), verwijderd: full }, 'voor-opschonen-verwijderd');
      for (let i = 0; i < sel.length; i += 500) {
        const chunk = sel.slice(i, i + 500);
        sum.textContent = `Verwijderen… ${i} van ${sel.length}`;
        await api('people:batchDeleteContacts', { method: 'POST', body: { resourceNames: chunk.map(e => e.key) } });
        await App.Data.remove(...chunk.map(e => e.key));
        await sleep(1000);
      }
    }
  } catch (err) { stopped = true; alert('Gestopt: ' + err.message); }
  App.Run.stop();
  // is er iets misgegaan, haal dan eerst de echte stand bij Google op: dan zie je precies wat er nog openstaat
  const failed = [...state.dup, ...(Array.isArray(state[tab]) ? state[tab] : [])].some(x => x?.result && !x.result.ok);
  if (stopped || failed) { sum.textContent = 'Controleren wat er bij Google is aangekomen…'; try { await App.Data.sync(); } catch (e) {} }
  state.busy = false;
  const keepDup = state.dup.filter(g => g.done);
  recompute(); state.dup = [...keepDup, ...state.dup.filter(g => !keepDup.some(k => k.key === g.key))];
  render();
  if (stopped) sum.textContent = '⚠️ Gestopt: de verbinding viel weg of Google gaf een fout. Wat gelukt is, staat er niet meer tussen; wat overblijft kun je opnieuw aanvinken en doorvoeren.';
});
}
