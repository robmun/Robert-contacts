// Code van contacten.html (los bestand, zodat het beveiligingsbeleid geen code in de pagina hoeft toe te staan)
{
'use strict';
const { esc, api, gName, normText, clean, primaryOrg } = App;
const $ = s => document.querySelector(s);
const FIELDS = App.Data.FIELDS;
const state = { people: [], byRes: new Map(), groups: new Map(), sel: null, mode: 'view', form: null, hidden: new Set(), label: '', shot: false };
const MONTHS = ['januari','februari','maart','april','mei','juni','juli','augustus','september','oktober','november','december'];
const COLORS = ['#ff6b6b', '#f59f00', '#37b24d', '#1c7ed6', '#7048e8', '#e64980', '#0ca678', '#f76707', '#4263eb', '#ae3ec9'];
const TYPE = { mobile: 'mobiel', home: 'thuis', work: 'werk', other: 'overig', main: 'hoofdnummer', homeFax: 'fax thuis', workFax: 'fax werk', pager: 'pieper' };
const wide = () => matchMedia('(min-width:900px)').matches;

/* ---------- iconen per regel op de contactkaart ---------- */
const sv = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  mobile: sv('<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>'),
  phone: sv('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>'),
  phoneWork: sv('<path d="M4 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16"/><path d="M15 9h3a2 2 0 0 1 2 2v10"/><path d="M3 21h18M8 7h3M8 11h3M8 15h3"/>'),
  fax: sv('<path d="M7 9V3.5h10V9"/><rect x="3.5" y="9" width="17" height="8" rx="2"/><path d="M7 14.5h10V21H7z"/>'),
  pager: sv('<rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M7 10h10M7 14h5"/>'),
  mail: sv('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 7l8.5 6 8.5-6"/>'),
  at: sv('<circle cx="12" cy="12" r="4"/><path d="M16 12v1.5a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-3.5 7.1"/>'),
  home: sv('<path d="M4 11.5 12 4l8 7.5"/><path d="M6 10v10h12V10"/><path d="M10 20v-5h4v5"/>'),
  work: sv('<path d="M4 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16"/><path d="M15 9h3a2 2 0 0 1 2 2v10"/><path d="M3 21h18M8 7h3M8 11h3M8 15h3"/>'),
  pin: sv('<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
  cake: sv('<path d="M4 20h16v-6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2z"/><path d="M4 16c1.3 1 2.7 1 4 0s2.7-1 4 0 2.7 1 4 0 2.7-1 4 0"/><path d="M12 12V8M12 5.5c-.8-.8-.8-1.7 0-2.5.8.8.8 1.7 0 2.5z"/>'),
  linkedin: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="4" fill="currentColor"/><path d="M7.3 10v6.8M7.3 7.2v.1M11 16.8V10m0 3c0-1.7 1-3 2.6-3s2.4 1.1 2.4 3v3.8" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none"/></svg>',
  globe: sv('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>'),
  tag: sv('<path d="M3.5 12.5V4.5a1 1 0 0 1 1-1h8l8 8a1.5 1.5 0 0 1 0 2.1l-6.9 6.9a1.5 1.5 0 0 1-2.1 0z"/><circle cx="8" cy="8" r="1.4"/>'),
  note: sv('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>'),
  copy: sv('<rect x="8.5" y="8.5" width="12" height="12" rx="2.5"/><path d="M15.5 8.5V6a2.5 2.5 0 0 0-2.5-2.5H6A2.5 2.5 0 0 0 3.5 6v7A2.5 2.5 0 0 0 6 15.5h2.5"/>'),
  check: sv('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  people: sv('<circle cx="9" cy="8" r="3.2"/><path d="M3 19.5c.6-3.3 3-5.2 6-5.2s5.4 1.9 6 5.2"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 14.2c2.4.2 4.1 1.8 4.5 4.6"/>')
};
// kleuren per soort (zelfde tint in licht en donker)
const ICOL = { mobile: '#1aa775', phone: '#0f8a63', phoneWork: '#0f8a63', fax: '#8a8f98', pager: '#8a8f98', mail: '#2f86e0', at: '#1c64b3',
  home: '#e0663a', work: '#c2552f', pin: '#e0663a', cake: '#e0517f', linkedin: '#0a66c2', globe: '#6a5acd', tag: '#8a8f98', note: '#c9940a', people: '#d0568a' };
// Nederlands 06-nummer? Dan is het mobiel, ook als het in Google als "overig" of zonder soort staat
const isMobileNr = v => { const d = String(v || '').replace(/\(0\)/g, '').replace(/\D/g, '').replace(/^00/, ''); return /^316\d{8}$/.test(d) || /^06\d{8}$/.test(d); };
function phoneKind(x) {
  const t = x.type || '';
  if (/fax/i.test(t)) return { ic: 'fax', label: t === 'workFax' ? 'fax werk' : t === 'homeFax' ? 'fax thuis' : 'fax' };
  if (t === 'pager') return { ic: 'pager', label: 'pieper' };
  if (t === 'mobile' || isMobileNr(x.canonicalForm || x.value)) {
    const where = t === 'work' ? 'werk · ' : t === 'home' ? 'thuis · ' : '';
    return { ic: 'mobile', label: where + 'mobiel', mob: true };
  }
  if (t === 'work') return { ic: 'phoneWork', label: 'vast · werk' };
  if (t === 'main') return { ic: 'phone', label: 'hoofdnummer' };
  if (t === 'home') return { ic: 'phone', label: 'vast · thuis' };
  const own = x.formattedType && !TYPE[t] ? ' · ' + x.formattedType.toLowerCase() : '';
  return { ic: 'phone', label: 'vast' + own };
}
function mailKind(x) {
  if (x.type === 'work') return { ic: 'at', label: 'e-mail · werk' };
  if (x.type === 'home') return { ic: 'mail', label: 'e-mail · privé' };
  const own = x.formattedType && !TYPE[x.type] ? x.formattedType.toLowerCase() : TYPE[x.type] || '';
  return { ic: 'mail', label: 'e-mail' + (own ? ' · ' + own : '') };
}
function addrKind(a) {
  if (a.type === 'work') return { ic: 'work', label: 'adres · werk' };
  if (a.type === 'home') return { ic: 'home', label: 'adres · thuis' };
  const own = a.formattedType && !TYPE[a.type] ? a.formattedType.toLowerCase() : TYPE[a.type] || '';
  return { ic: 'pin', label: 'adres' + (own ? ' · ' + own : '') };
}
// "wordt 23 · over 65 dagen", "vandaag jarig", "morgen jarig"
function bdayInfo(b) {
  const d = b?.date; if (!d?.month || !d?.day) return '';
  const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // 29 februari valt in een gewoon jaar op 28 februari (net als op de pagina Verjaardagen)
  const on = y => new Date(y, d.month - 1, d.month === 2 && d.day === 29 && !(y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? 28 : d.day);
  let next = on(today.getFullYear());
  if (next < today) next = on(today.getFullYear() + 1);
  const days = Math.round((next - today) / 864e5), age = d.year ? next.getFullYear() - d.year : 0;
  const when = days === 0 ? 'vandaag jarig 🎉' : days === 1 ? 'morgen jarig' : `over ${days} dagen`;
  if (!age || age < 0 || age > 120) return when;
  return days === 0 ? `wordt vandaag ${age} 🎉` : `wordt ${age} · ${when}`;
}
const I = {
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3.5M7.5 8 12 3.5 16.5 8"/><path d="M8 11H6.5A2.5 2.5 0 0 0 4 13.5v5A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5v-5a2.5 2.5 0 0 0-2.5-2.5H16"/></svg>',
  msg: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3.5c-5 0-9 3.3-9 7.4 0 2.3 1.3 4.4 3.3 5.7-.2 1.4-.9 2.6-1.9 3.4 2 0 3.7-.7 4.9-1.8.9.2 1.8.3 2.7.3 5 0 9-3.3 9-7.4S17 3.5 12 3.5z"/></svg>',
  tel: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6.6 3.5l2.5 3.3-1.6 2.1a11 11 0 0 0 5.6 5.6l2.1-1.6 3.3 2.5-1 3c-.3.8-1 1.2-1.9 1.1C9 18.8 5.2 15 4.5 8.4c-.1-.9.3-1.6 1.1-1.9l1-3z"/></svg>',
  wa: '<svg viewBox="0 0 24 24"><path d="M4 20l1.3-3.9A8 8 0 1 1 8 18.7L4 20z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M9 9.5c.3 1.8 2.2 3.7 4 4l1-1 1.8.9c-.3 1-1.1 1.6-2.1 1.5-2.6-.3-5.3-3-5.6-5.6-.1-1 .5-1.8 1.5-2.1l.9 1.8-1 1z" fill="currentColor"/></svg>',
  mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3.5 7l8.5 6 8.5-6"/></svg>',
  route: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5l8.5 19-8.5-4-8.5 4z"/></svg>'
};

/* ---------- gegevens uit de gedeelde kopie ---------- */
App.Data.onChange(d => {
  if (!d.people) return;
  state.groups = new Map(d.groups.map(g => [g.resourceName, g.name]));
  state.people = d.people.slice(); state.byRes = new Map(state.people.map(p => [p.resourceName, p]));
  indexAll(); renderChips();
  $('#gStatus').hidden = true; $('#layout').hidden = false;
  const h = location.hash.match(/^#c(.+)$/);
  if (h && !state.deep && state.byRes.has('people/' + h[1])) { state.deep = true; state.sel = 'people/' + h[1]; state.mode = 'view'; openDetail(false); }
  if (location.hash === '#mijnkaart' && !state.deep) { state.deep = true; queueMicrotask(openMyCard); }
  renderList();
  if (state.mode === 'view' && (state.sel || wide())) { if (!state.sel && wide()) state.sel = state.people[0]?.resourceName || null; renderDetail(); }
});
setTimeout(() => { if (!App.Data.people) $('#gStatus').textContent = ''; }, 600);
const groupNames = p => (p.memberships || []).map(m => state.groups.get(m.contactGroupMembership?.contactGroupResourceName)).filter(Boolean);
const allLabels = p => groupNames(p);   // alleen de labels die echt in Google Contacts bestaan
const sortName = p => normText(p.names?.[0]?.givenName || gName(p)) + ' ' + normText(p.names?.[0]?.familyName || '');
function indexAll() {
  state.people.forEach(p => {
    p._hay = normText([gName(p), ...(p.organizations || []).flatMap(o => [o.name, o.title]), ...(p.emailAddresses || []).map(e => e.value),
      ...(p.addresses || []).flatMap(a => [a.city, a.streetAddress, a.extendedAddress, a.formattedValue]), ...allLabels(p), ...(p.relations || []).map(x => x.person)].filter(Boolean).join(' '))
      + ' ' + (p.phoneNumbers || []).map(x => { const d = (x.canonicalForm || x.value || '').replace(/\D/g, '').replace(/^00/, ''); return d + ' ' + (d.startsWith('31') ? '0' + d.slice(2) : ''); }).join(' ');
    p._sort = sortName(p);
  });
  state.relIdx = App.Rel.index(state.people);
  state.people.sort((a, b) => a._sort.localeCompare(b._sort, 'nl'));
}

/* ---------- labels en knoppen boven de lijst ---------- */
function renderChips() {
  const counts = new Map(); state.people.forEach(p => allLabels(p).forEach(l => counts.set(l, (counts.get(l) || 0) + 1)));
  const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 5).map(x => x[0]);
  const all = [...counts.keys()].sort((a, b) => a.localeCompare(b, 'nl'));
  const shown = [...new Set([...(state.label && !top.includes(state.label) ? [state.label] : []), ...top])];
  $('#chips').innerHTML = `<button class="chip2 do" id="btnNew">＋ Nieuw</button><button class="chip2 do" id="btnPaste" title="Plak een e-mailhandtekening, visitekaartje of profieltekst">📋 Uit tekst</button>
    <button class="chip2 ${!state.label ? 'on' : ''}" data-chip="">Alle</button>${shown.map(l => `<button class="chip2 ${state.label === l ? 'on' : ''}" data-chip="${esc(l)}">${esc(l)}</button>`).join('')}
    ${all.length > shown.length ? `<span class="chip2">Labels ▾<select id="lbl" aria-label="Kies een label"><option value="">Alle labels</option>${all.map(l => `<option ${l === state.label ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></span>` : ''}`;
}
$('#chips').addEventListener('click', e => {
  if (e.target.closest('#btnNew')) { state.sel = null; state.mode = 'edit'; state.form = toForm(null); state.pasteNote = ''; renderList(); renderDetail(); openDetail(); return; }
  if (e.target.closest('#btnPaste')) { state.sel = null; state.mode = 'paste'; state.pasteNote = ''; renderList(); renderDetail(); openDetail(); setTimeout(() => $('#ptext')?.focus(), 60); return; }
  const b = e.target.closest('[data-chip]'); if (!b) return; state.label = b.dataset.chip; renderChips(); renderList();
});
$('#chips').addEventListener('change', e => { if (e.target.id === 'lbl') { state.label = e.target.value; renderChips(); renderList(); } });

/* ---------- lijst ---------- */
const photoUrl = (p, px) => App.photoOf(p, px);
const colorOf = p => COLORS[[...gName(p)].reduce((s, c) => s + c.charCodeAt(0), 0) % COLORS.length];
function avatar(p, cls = 'av') {
  const u = photoUrl(p, cls === 'av' ? 112 : 480), ini = (gName(p).replace(/\(.*?\)/g, '').match(/\b\p{L}/gu) || ['?']).slice(0, 2).join('').toUpperCase();
  return `<span class="${cls}" style="background:${colorOf(p)}">${u ? `<img src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : esc(ini)}</span>`;
}
function filtered() {
  const raw = $('#q').value, q = normText(raw), digits = raw.replace(/\D/g, '');
  return state.people.filter(p => (!state.label || allLabels(p).includes(state.label)) &&
    (!q || q.split(' ').every(w => p._hay.includes(w)) || (digits.length >= 4 && p._hay.includes(digits))));
}
function renderList() {
  const list = filtered();
  $('#count').textContent = `${list.length}${list.length !== state.people.length ? ' van ' + state.people.length : ''} contacten`;
  const secs = new Map();
  list.forEach(p => { const c = (p._sort[0] || '#').toUpperCase(), L = /[A-Z]/.test(c) ? c : '#'; (secs.get(L) || secs.set(L, []).get(L)).push(p); });
  $('#rows').innerHTML = list.length ? [...secs].map(([L, ps]) => `<div class="sec" id="sec-${L === '#' ? 'hash' : L}"><h3>${L}</h3><div class="grp">${ps.map(p => {
    const o = primaryOrg(p), nm = gName(p), fam = p.names?.[0]?.familyName;
    const shown = fam && nm.endsWith(fam) && nm.length > fam.length ? `${esc(nm.slice(0, -fam.length))}<b>${esc(fam)}</b>` : `<b>${esc(nm)}</b>`;
    const meta = [o?.title, o?.name].filter(Boolean).join(' · ') || p.phoneNumbers?.[0]?.value || p.emailAddresses?.[0]?.value || '';
    return `<button class="crow${p.resourceName === state.sel ? ' on' : ''}" data-rn="${esc(p.resourceName)}">${avatar(p)}<span class="t"><span class="n">${shown}</span>${meta ? `<span class="o">${esc(meta)}</span>` : ''}</span></button>`;
  }).join('')}</div></div>`).join('') : '<div class="empty">Geen contacten gevonden.</div>';
  $('#abc').innerHTML = [...secs.keys()].map(l => `<span data-l="${l === '#' ? 'hash' : l}">${l}</span>`).join('');
  $('#abc').hidden = secs.size < 6;
}
let t = null;
$('#q').addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => renderList(), 110); });
$('#rows').addEventListener('click', e => {
  const b = e.target.closest('[data-rn]'); if (!b) return;
  state.sel = b.dataset.rn; state.mode = 'view'; state.hidden = new Set(); state.share = false; state.qr = false; state.shot = false; state.clean = false; state.pasteNote = '';
  document.querySelectorAll('.crow.on').forEach(r => r.classList.remove('on')); b.classList.add('on');
  renderDetail(); openDetail();
});
// toetsenbord op de laptop: pijltjes voor vorige/volgende contact
addEventListener('keydown', e => {
  if (!wide() || !(e.key === 'ArrowDown' || e.key === 'ArrowUp') || state.mode !== 'view') return;
  const ae = document.activeElement; if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && ae.id !== 'q') return;
  const rows = [...document.querySelectorAll('.crow[data-rn]')]; if (!rows.length) return;
  e.preventDefault();
  let i = rows.findIndex(r => r.dataset.rn === state.sel); i = i < 0 ? 0 : Math.max(0, Math.min(rows.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)));
  rows[i].click(); rows[i].scrollIntoView({ block: 'nearest' });
});
// alfabet langs de rand: met je duim schuiven
const bubble = $('#bubble');
function abcAt(y) {
  const spans = [...$('#abc').children]; if (!spans.length) return;
  const r = $('#abc').getBoundingClientRect(), i = Math.max(0, Math.min(spans.length - 1, Math.floor((y - r.top) / r.height * spans.length)));
  const l = spans[i].dataset.l; if (bubble.dataset.l === l && bubble.classList.contains('on')) return;
  bubble.dataset.l = l; bubble.textContent = spans[i].textContent; bubble.classList.add('on');
  const s = document.getElementById('sec-' + l); if (s) scrollTo({ top: s.getBoundingClientRect().top + scrollY - 56 });
}
$('#abc').addEventListener('pointerdown', e => { $('#abc').setPointerCapture(e.pointerId); abcAt(e.clientY); });
$('#abc').addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch') abcAt(e.clientY); });
['pointerup', 'pointercancel'].forEach(ev => $('#abc').addEventListener(ev, () => setTimeout(() => bubble.classList.remove('on'), 250)));

/* ---------- contactkaart openen en sluiten (iPhone: schuift over het scherm) ---------- */
function openDetail(push = true) {
  const d = $('#detail'); if (wide()) return;
  if (!d.classList.contains('open')) { d.classList.add('open'); if (push) history.pushState({ detail: 1 }, '', state.sel && state.mode === 'view' ? '#c' + state.sel.split('/')[1] : location.hash || '#'); }
  d.scrollTop = 0;
}
function closeDetail() { $('#detail').classList.remove('open'); }
addEventListener('popstate', () => { if (!wide() && $('#detail').classList.contains('open')) { closeDetail(); if (state.mode !== 'view') { state.mode = 'view'; } } });
const goBack = () => { if (history.state?.detail) history.back(); else closeDetail(); };

/* ---------- contactkaart ---------- */
const bdayText = b => { const d = b?.date; if (!d?.month) return b?.text || ''; return `${d.day} ${MONTHS[d.month - 1]}${d.year ? ' ' + d.year : ''}`; };
const addrText = App.addrText;
function topbar(title, right = '') { return `<div class="ftop"><button class="rbtn" id="${state.mode === 'review' || state.mode === 'delete' ? 'backedit' : 'cancel'}" aria-label="Terug">${state.mode === 'review' || state.mode === 'delete' ? I.back : I.close}</button><h2>${title}</h2>${right}</div>`; }
function renderDetail() {
  const el = $('#detail');
  if (state.mode === 'paste') { el.innerHTML = topbar('Nieuw contact uit tekst') + `<div class="fbody pastebox">${pasteHtml()}</div>`; return; }
  if (state.mode === 'edit') { const isNew = !state.sel; el.innerHTML = topbar(isNew ? 'Nieuw contact' : 'Bewerken: ' + esc(gName(state.byRes.get(state.sel)))) + `<div class="fbody">${state.pasteNote || ''}${formHtml()}</div>`; return; }
  if (state.mode === 'delete') { el.innerHTML = topbar('Contact verwijderen') + `<div class="fbody">${deleteHtml()}</div>`; return; }
  if (state.mode === 'review') { el.innerHTML = topbar(state.sel ? 'Wijzigingen opslaan' : 'Nieuw contact aanmaken') + `<div class="fbody">${reviewHtml()}</div>`; return; }
  const p = state.byRes.get(state.sel);
  if (!p) { el.innerHTML = '<div class="empty-detail">Kies een contact uit de lijst</div>'; return; }
  const o = primaryOrg(p), u = photoUrl(p, 480), id = esc(p.resourceName.split('/')[1]);
  const tel = p.phoneNumbers?.[0], mob = (p.phoneNumbers || []).find(x => x.type === 'mobile') || tel, mail = p.emailAddresses?.[0]?.value, adr = p.addresses?.[0];
  const wa = mob ? (mob.canonicalForm || mob.value).replace(/\D/g, '').replace(/^00/, '').replace(/^0(?=6)/, '31') : '';
  const act = (cls, href, icon, label, ok, ext, extra = '') => `<a class="act ${cls} ${ok ? '' : 'off'}" ${ok ? `href="${href}"` : ''}${ext ? ' target="_blank" rel="noopener"' : ''}${extra}><span class="c">${I[icon]}</span>${label}</a>`;
  // elk veld kan tijdelijk verborgen worden (voor een schermafbeelding); de × staat alleen in die stand in beeld
  // o.ic = icoon, o.acts = snelknoppen rechts, o.pill = extra info (leeftijd, afstand)
  const f = (label, v, key, o = {}) => { if (!v || state.hidden.has(key)) return '';
    const ico = o.ic ? `<span class="ico" style="--ic:${ICOL[o.ic]}">${IC[o.ic]}</span>` : '';
    const acts = o.acts && !state.shot && !state.clean ? `<span class="ras">${o.acts}</span>` : '';
    return `<div class="f${ico ? ' has-ico' : ''}">${ico}<div><div class="l">${label}</div><div class="v">${v}</div>${o.pill || ''}</div>${acts}${state.shot ? `<button class="hide" data-hide="${key}" aria-label="Verbergen">×</button>` : ''}</div>`; };
  const ra = (href, icon, label, col, ext) => `<a class="ra" href="${href}" aria-label="${label}" title="${label}" style="--rc:${col}"${ext ? ' target="_blank" rel="noopener"' : ''}>${typeof icon === 'string' && icon.startsWith('<') ? icon : I[icon]}</a>`;
  const waOf = x => (x.canonicalForm || x.value).replace(/\(0\)/g, '').replace(/\D/g, '').replace(/^00/, '').replace(/^0(?=6)/, '31');
  const clean = state.clean;
  const card = rows => { const r = rows.filter(Boolean); return r.length ? `<div class="dcard">${r.join('')}</div>` : ''; };
  const typ = x => esc(TYPE[x.type] || x.formattedType?.toLowerCase() || '');
  const fotoQ = encodeURIComponent(gName(p).replace(/\s*\(.*?\)\s*/g, ' ').trim());
  const note = App.noteOf(p), labels = groupNames(p);
  const photoHidden = state.hidden.has('photo');
  el.classList.toggle('clean', !!clean); document.body.classList.toggle('shotmode', !!(clean || state.shot));
  el.innerHTML = `${clean ? '<div class="shottoast">📸 Maak nu je schermafbeelding<br><span style="font-weight:400">tik op de kaart om terug te gaan</span></div>' : `<div class="topbtns"><button class="rbtn back" id="back" aria-label="Terug">${I.back}</button>
      <span style="display:flex;gap:8px"><button class="rbtn" id="share" aria-label="Delen">${I.share}</button><button class="pbtn" id="edit">Wijzig</button></span></div>`}
    <div class="hero">${u && !photoHidden ? `<div class="bgimg" style="background-image:url('${esc(u)}')"></div>` : `<div class="bgimg" style="background:radial-gradient(circle at 50% 40%,${colorOf(p)},transparent 70%)"></div>`}
      ${photoHidden ? '' : `<div class="bigwrap">${avatar(p, 'bigav')}${state.shot ? '<button class="hide" data-hide="photo" aria-label="Foto verbergen">×</button>' : ''}</div>`}
      <h2>${esc(gName(p))}</h2>${o && !state.hidden.has('org') ? `<div class="org">${esc([o.title, o.name].filter(Boolean).join(' · '))}${state.shot ? ' <button class="hide" data-hide="org" aria-label="Verbergen">×</button>' : ''}</div>` : ''}
      ${state.shot || clean ? '' : `<div class="acts">${act('', mob ? 'sms:' + esc(mob.canonicalForm || mob.value) : '', 'msg', 'bericht', !!mob)}${act('', tel ? 'tel:' + esc(tel.canonicalForm || tel.value) : '', 'tel', 'bel', !!tel)}${act('wa', 'https://wa.me/' + esc(wa), 'wa', 'WhatsApp', !!wa, true)}${act('', mail ? 'mailto:' + esc(mail) : '', 'mail', 'mail', !!mail)}${(App.isIOS() ? act('', '#', 'route', 'route', !!adr, false, adr ? ` data-route="${esc(addrText(adr))}"` : '') : act('', adr ? esc(App.routeUrl(addrText(adr))) : '', 'route', 'route', !!adr, true))}</div>`}
      ${clean ? '' : `<div class="shotbar">${state.shot ? `<span class="status" style="width:100%">Tik op <b>×</b> bij wat niet op de schermafbeelding moet.</span><button class="mini" id="shotOff">Klaar${state.hidden.size ? ` (${state.hidden.size} verborgen)` : ''}</button>${state.hidden.size ? '<button class="ghost mini" id="unhide">Alles weer tonen</button>' : ''}`
        : `<a class="chipbtn" href="https://contacts.google.com/person/${id}" target="_blank" rel="noopener">Google Contacts ↗</a><a class="chipbtn" href="https://photos.google.com/search/${fotoQ}" target="_blank" rel="noopener">Google Foto's ↗</a><button class="chipbtn" id="shotOn" style="border:0;min-height:0">✂︎ Schermafbeelding</button>${state.hidden.size ? `<button class="chipbtn" id="unhide" style="border:0;min-height:0">Alles weer tonen (${state.hidden.size})</button>` : ''}`}</div>`}
    </div>
    <div class="cards">
      ${state.share ? shareHtml(p) : ''}
      ${card((p.phoneNumbers || []).map((x, i) => { const k = phoneKind(x), n = esc(x.canonicalForm || x.value);
        const acts = k.mob ? ra('https://wa.me/' + esc(waOf(x)), 'wa', 'WhatsApp', 'var(--wa)', true) + ra('sms:' + n, 'msg', 'Bericht', 'var(--acc)')
          : k.ic === 'fax' || k.ic === 'pager' ? '' : ra('tel:' + n, 'tel', 'Bellen', ICOL.phone);
        return f(esc(k.label), `<a href="tel:${n}">${esc(x.value)}</a>`, 'tel' + i, { ic: k.ic, acts }); }))}
      ${card((p.emailAddresses || []).map((x, i) => { const k = mailKind(x);
        return f(esc(k.label), `<a href="mailto:${esc(x.value)}">${esc(x.value)}</a>`, 'email' + i, { ic: k.ic, acts: `<button class="ra" data-copy="${esc(x.value)}" aria-label="Kopiëren" title="Kopiëren">${IC.copy}</button>` }); }))}
      ${card((p.addresses || []).map((a, i) => { const tx = addrText(a), q = encodeURIComponent(tx), k = addrKind(a);
        return f(esc(k.label), `${esc(tx)}${state.shot || clean ? '' : `<div class="minis"><a class="chipbtn" href="https://www.google.com/maps/search/?api=1&query=${q}" target="_blank" rel="noopener">🗺 Kaart</a>${App.routeMenu(tx)}</div>`}`, 'adr' + i,
          { ic: k.ic, pill: state.shot || clean ? '' : `<span class="pill" data-dist="${i}" style="--pc:${ICOL.home}"></span>` }); }))}
      ${card([f('verjaardag', esc(bdayText(p.birthdays?.[0])), 'bday', { ic: 'cake', pill: (b => b ? `<span class="pill" style="--pc:${ICOL.cake}">${b}</span>` : '')(bdayInfo(p.birthdays?.[0])) })])}
      ${card(relRows(p).map((x, i) => f(esc(x.label), x.to ? `<a href="#c${esc(x.to.resourceName.split('/')[1])}">${esc(x.name)}</a>` : esc(x.name), 'rel' + i,
        { ic: 'people', pill: x.to && !state.shot && !clean && bdayInfo(x.to.birthdays?.[0]) ? `<span class="pill" style="--pc:${ICOL.cake}">🎂 ${esc(bdayInfo(x.to.birthdays[0]))}</span>` : '' })))}
      ${card((p.urls || []).map((x, i) => { const li = App.liSlug(x.value);
        return f(li ? 'LinkedIn' : (x.type === 'blog' ? 'blog' : x.type === 'homePage' ? 'website' : 'link'), `<a href="${esc(/^https?:/.test(x.value) ? x.value : 'https://' + x.value)}" target="_blank" rel="noopener">${esc(x.value.replace(/^https?:\/\/(www\.)?/, ''))}</a>`, 'url' + i, { ic: li ? 'linkedin' : 'globe' }); }))}
      ${card([f('labels', esc(labels.join(', ')), 'labels', { ic: 'tag' }), f('notitie', esc(note), 'note', { ic: 'note' })])}
    </div>`;
  if (!state.shot && !clean) fillDistances(p);
}
$('#detail').addEventListener('click', e => {
  const rt = e.target.closest('[data-route]'); if (rt) { e.preventDefault(); App.routeSheet(rt.dataset.route); return; }
  const cp = e.target.closest('[data-copy]');
  if (cp && !state.clean) { const done = () => { cp.classList.add('done'); cp.innerHTML = IC.check; cp.setAttribute('aria-label', 'Gekopieerd'); setTimeout(() => { cp.classList.remove('done'); cp.innerHTML = IC.copy; cp.setAttribute('aria-label', 'Kopiëren'); }, 1500); };
    (navigator.clipboard?.writeText(cp.dataset.copy) || Promise.reject()).then(done, () => { prompt('Kopieer dit adres:', cp.dataset.copy); }); return; }
  if (state.clean) { e.preventDefault(); state.clean = false; renderDetail(); return; }   // schone weergave: één tik = terug
  const id = e.target.closest('[id]')?.id;
  const h = e.target.closest('[data-hide]'); if (h) { state.hidden.add(h.dataset.hide); renderDetail(); return; }
  if (id === 'shotOn') { state.shot = true; renderDetail(); return; }
  if (id === 'shotOff') { state.shot = false; state.clean = true; renderDetail(); $('#detail').scrollTop = 0; scrollTo({ top: 0 }); return; }
  if (id === 'shareShot') {
    document.querySelectorAll('[data-sh]').forEach(c => { state.shareItems[+c.dataset.sh].on = c.checked; });
    state.hidden = new Set(state.shareItems.filter(x => !x.on).map(x => x.hk)); if (state.hidden.has('org')) state.hidden.add('org');
    state.share = false; state.clean = true; renderDetail(); $('#detail').scrollTop = 0; scrollTo({ top: 0 }); return;
  }
  if (id === 'unhide') { state.hidden = new Set(); renderDetail(); return; }
  if (id === 'share') { state.share = !state.share; state.qr = false; renderDetail(); if (state.share) setTimeout(() => $('.sharebox')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50); return; }
  if (id === 'pasteGo') { pasteGo(); return; }
  if (id === 'pasteMerge') { const m = state.byRes.get(e.target.dataset.rn); state.sel = m.resourceName; state.form = mergeForm(toForm(m), state.parsed); state.pasteNote = `<div class="pastenote ok">Gegevens uit de tekst zijn toegevoegd aan <b>${esc(gName(m))}</b>. Controleer ze en klik op <b>Bekijk wijzigingen</b>.</div>`; state.mode = 'edit'; renderList(); renderDetail(); return; }
  if (id === 'shareCancel') { state.share = false; state.qr = false; if (location.hash === '#mijnkaart') history.replaceState(history.state, '', '#c' + state.sel.split('/')[1]); renderDetail(); return; }
  if (id === 'shareQr') { document.querySelectorAll('[data-sh]').forEach(c => { state.shareItems[+c.dataset.sh].on = c.checked; }); makeQr(state.byRes.get(state.sel)); return; }
  if (id === 'qrBack') { const keep = state.qrItems.map(x => x.on); state.qr = false; renderDetail(); state.shareItems.forEach((x, i) => { x.on = keep[i]; }); document.querySelectorAll('[data-sh]').forEach(c => { c.checked = state.shareItems[+c.dataset.sh].on; }); return; }
  if (id === 'qrMine') { const on = e.target.closest('#qrMine').checked;
    if (on) App.lsSet(MINE, JSON.stringify({ rn: state.sel, keys: state.qrItems.filter(x => x.on).map(x => x.hk) })); else { try { localStorage.removeItem(MINE); } catch (er) {} }
    App.Bar.note(on ? '📇 Bewaard: dit is je visitekaartje. Je vindt het voortaan achter het rondje met je initialen.' : 'Niet meer je eigen visitekaartje.'); setTimeout(() => App.Bar.note(''), 5000); return; }
  if (id === 'shareGo' || id === 'shareDl') { shareCard(id === 'shareDl'); return; }
  if (id === 'back') { state.shot = false; document.body.classList.remove('shotmode'); goBack(); return; }
  if (id === 'edit') { state.form = toForm(state.byRes.get(state.sel)); state.mode = 'edit'; renderDetail(); $('#detail').scrollTop = 0; return; }
  if (id === 'cancel') { const wasNew = !state.sel; state.mode = 'view'; state.pasteNote = ''; state.pasteText = ''; if (wasNew) { if (wide()) state.sel = state.people[0]?.resourceName || null; else goBack(); } renderDetail(); return; }
  if (id === 'review') { readForm(); const ch = diff(); if (!ch.length) { $('#fmsg').textContent = 'Er is niets veranderd.'; return; } if (!state.form.given && !state.form.family && !state.form.company) { $('#fmsg').textContent = 'Vul minstens een naam of bedrijf in.'; return; } state.mode = 'review'; renderDetail(); $('#detail').scrollTop = 0; return; }
  if (id === 'backedit') { state.mode = 'edit'; renderDetail(); return; }
  if (id === 'save') { save(); return; }
  if (id === 'delAsk') { readForm(); state.mode = 'delete'; renderDetail(); $('#detail').scrollTop = 0; return; }
  if (id === 'delYes') { removeContact(); return; }
  if (id === 'photoDel') { readForm(); state.form.photo = { del: true }; renderDetail(); return; }
  if (id === 'photoUndo') { readForm(); state.form.photo = null; renderDetail(); return; }
  const b = e.target.closest('[data-addrow]'); if (b) { readForm(); const k = b.dataset.addrow;
    state.form[k].push(k === 'addrs' ? { street: '', street2: '', l2: 'ext', postal: '', city: '', country: '', type: 'home', orig: -1 } : { value: '', type: k === 'phones' ? 'mobile' : k === 'emails' ? 'home' : k === 'rels' ? 'partner' : '' }); renderDetail(); return; }
  const x = e.target.closest('[data-delrow]'); if (x) { readForm(); state.form[x.dataset.delrow].splice(+x.dataset.i, 1); renderDetail(); }
});

// Een ander contact via het adres (#c123), bijvoorbeeld vanuit Verjaardagen of het Logboek
window.addEventListener('hashchange', () => {
  if (location.hash === '#mijnkaart') { openMyCard(); return; }
  const h = location.hash.match(/^#c(.+)$/); if (!h || !state.byRes.has('people/' + h[1])) return;
  state.sel = 'people/' + h[1]; state.mode = 'view'; state.hidden = new Set(); state.share = false; state.qr = false; state.shot = false; state.pasteNote = '';
  renderList(); renderDetail(); openDetail(false);
});

/* ---------- relaties op de kaart: wat bij dit contact staat, en wie dit contact zelf noemt ("kind van Esther") ---------- */
function relRows(p) {
  const out = [], seen = new Set();
  (p.relations || []).filter(x => x.person).forEach(x => { const to = App.Rel.find(state.relIdx, x.person, p); if (to) seen.add(to); out.push({ label: App.Rel.label(x), name: to ? gName(to) : x.person, to }); });
  App.Rel.backrefs(state.people, state.relIdx, p).forEach(({ by, rel }) => { if (seen.has(by)) return; seen.add(by); out.push({ label: App.Rel.label(rel) + ' van', name: gName(by), to: by }); });
  return out;
}

/* ---------- afstand tot een adres ("12 km van je") ----------
   Alleen als je locatie al bekend is: via de GPS-knop op de kaart (laatste uur), of als je de app
   eerder toestemming gaf. De app vraagt hier zelf nooit om toestemming. Adressen worden via dezelfde
   lijst als de kaart omgezet (in deze browser onthouden); NL-adressen die nog niet bekend zijn via PDOK. */
let mePos = null;
async function myPos() {
  if (mePos && Date.now() - mePos.t < 6e5) return mePos;
  try { const m = JSON.parse(localStorage.getItem('li2g.pos') || 'null'); if (m && Date.now() - m.t < 36e5) mePos = m; } catch (e) {}
  try {
    const st = await navigator.permissions?.query({ name: 'geolocation' });
    if (st?.state === 'granted') {
      const pos = await new Promise((ok, no) => navigator.geolocation.getCurrentPosition(ok, no, { maximumAge: 6e5, timeout: 8000 }));
      mePos = { lat: pos.coords.latitude, lon: pos.coords.longitude, t: Date.now() };
      try { localStorage.setItem('li2g.pos', JSON.stringify(mePos)); } catch (e) {}
    }
  } catch (e) {}
  return mePos;
}
async function geoOf(a) {
  const q = App.addrText(a).replace(/\s+/g, ' ').trim(); if (!q) return null;
  let g = {}; try { g = JSON.parse(localStorage.getItem('li2g.geo') || '{}') || {}; } catch (e) {}
  const key = q.toLowerCase(); if (g[key]) return g[key].fail ? null : g[key];
  const nl = (a.countryCode || '').toUpperCase() === 'NL' || /nederland|netherlands/i.test(a.country || '') || (!a.country && !a.countryCode && /\b\d{4}\s?[a-z]{2}\b/i.test(a.postalCode || ''));
  if (!nl || !navigator.onLine) return null;
  try {
    const r = await fetch('https://api.pdok.nl/bzk/locatieserver/search/v3_1/free?rows=1&fl=centroide_ll,type&q=' + encodeURIComponent([a.streetAddress, a.postalCode, a.city].filter(Boolean).join(' ') || q));
    if (!r.ok) return null;
    const doc = (await r.json()).response?.docs?.[0], m = doc?.centroide_ll?.match(/POINT\(([-\d.]+) ([-\d.]+)\)/);
    const res = m ? { lat: +m[2], lon: +m[1], exact: doc.type === 'adres' } : null;
    try { const g2 = JSON.parse(localStorage.getItem('li2g.geo') || '{}') || {}; g2[key] = res || { fail: true }; localStorage.setItem('li2g.geo', JSON.stringify(g2)); } catch (e) {}
    return res;
  } catch (e) { return null; }
}
const kmBetween = (a, b) => { const R = 6371, r = x => x * Math.PI / 180, dLa = r(b.lat - a.lat), dLo = r(b.lon - a.lon);
  return 2 * R * Math.asin(Math.sqrt(Math.sin(dLa / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLo / 2) ** 2)); };
const distText = km => km < 0.1 ? 'hier vlakbij' : km < 1 ? Math.round(km * 1000 / 50) * 50 + ' m van je' : (km < 10 ? km.toFixed(1).replace('.', ',') : Math.round(km)) + ' km van je';
async function fillDistances(p) {
  if (!(p.addresses || []).length) return;
  const me = await myPos(); if (!me) return;
  for (const [i, a] of p.addresses.entries()) {
    const g = await geoOf(a); if (!g || state.sel !== p.resourceName) continue;
    const el = document.querySelector(`#detail [data-dist="${i}"]`); if (el) el.textContent = distText(kmBetween(me, g));
  }
}

/* ---------- nieuw contact uit geplakte tekst ---------- */
function pasteHtml() {
  return `<h2 style="margin-bottom:6px">Nieuw contact uit tekst</h2>
    <p class="hint">Plak hieronder een e-mailhandtekening, de tekst van een visitekaartje of een profiel. De app haalt er naam, functie, bedrijf, telefoon, e-mail, adres en website uit en vult het formulier in. Jij controleert alles voordat er iets wordt opgeslagen.</p>
    <textarea id="ptext" rows="10" style="width:100%;font:inherit;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--fg)" placeholder="Bijvoorbeeld:&#10;Met vriendelijke groet,&#10;Jan de Vries&#10;Accountmanager&#10;Voorbeeld B.V.&#10;Kerkstraat 1, 1234 AB Bussum&#10;M: 06 12 34 56 78&#10;jan@voorbeeld.nl">${esc(state.pasteText || '')}</textarea>
    <div class="row" style="margin-top:10px"><button id="pasteGo">Herkennen</button><button class="ghost" id="cancel">Annuleren</button><span class="status" id="pmsg"></span></div>`;
}
const PHONE_RE = /(?:\+|00)\s?\d{1,3}[\s().\/-]*\d(?:[\s().\/-]*\d){6,12}|\b0\d(?:[\s().\/-]*\d){8}\b/g;
const FREE_MAIL = /^(gmail|googlemail|hotmail|outlook|live|msn|icloud|me|mac|yahoo|ziggo|kpnmail|kpnplanet|planet|xs4all|home|chello|casema|hetnet|tele2|online|upcmail|quicknet|zeelandnet|proton|protonmail)\./i;
const GREET = /^(met )?(vriendelijke|hartelijke|beste|warme|zonnige|sportieve)? ?(groet(en|jes)?|mvg|m\.v\.g\.?|kind regards|best regards|regards|best|cheers|thanks|bedankt|dank je( wel)?|hoi|hallo|beste|groetjes)\b[\s,!.]*$/i;
const COMPANY_RE = /\b(b\.\s?v\.?|n\.\s?v\.?|bv|nv|vof|gmbh|ltd|inc|llc|holding|groep|group|advocaten|notarissen|notaris|accountants|consultancy|consulting|stichting|vereniging|gemeente|ministerie|universiteit|hogeschool|ziekenhuis|bank|makelaars?)\b/i;
const PARTS = new Set(['de', 'van', 'der', 'den', 'het', 'ten', 'ter', 'te', "'t", 'in', 'op', 'la', 'le', 'du', 'von', 'di', 'da', 'dos', 'del', 'zu']);
function splitName(l) {
  const w = l.split(' ').filter(x => x && !/^\(.*\)$/.test(x));
  let k = w.findIndex((x, j) => j > 0 && PARTS.has(x.toLowerCase())); if (k < 0) k = w.length - 1;
  return { given: w.slice(0, k).join(' '), family: w.slice(k).join(' ') };
}
function parseText(txt) {
  const L = txt.replace(/\r/g, '').split('\n').flatMap(l => l.split(/\s+[|•·]\s+/)).map(l => l.replace(/[\u200B-\u200F\u202A-\u202E\uFEFF]/g, '').replace(/\s+/g, ' ').replace(/^[|•·\-–]\s*/, '').trim()).filter(Boolean);
  const f = toForm(null), used = new Set();
  L.forEach((l, i) => {
    for (const m of l.matchAll(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g)) { if (!f.emails.some(e => e.value.toLowerCase() === m[0].toLowerCase())) f.emails.push({ value: m[0], type: FREE_MAIL.test(m[0].split('@')[1]) ? 'home' : 'work' }); used.add(i); }
    for (const m of l.matchAll(/\b(?:https?:\/\/|www\.)[^\s,;<>]+|\b(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[^\s,;<>]+/gi)) {
      let v = m[0].replace(/[).,]+$/, ''); if (!/^https?:/i.test(v)) v = 'https://' + v;
      if (!f.links.some(x => x.value === v)) f.links.push({ value: v, type: '' }); used.add(i);
    }
    const noMail = l.replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, ' ').replace(/\b(?:https?:\/\/|www\.)\S+/gi, ' ');
    for (const m of noMail.matchAll(PHONE_RE)) {
      const digits = m[0].replace(/\D/g, ''); if (digits.length < 9 || digits.length > 15) continue;
      const v = m[0].trim(), d = v.replace(/\(0\)/, '').replace(/[^\d+]/g, '');
      if (f.phones.some(x => App.phoneKey(x.value) === App.phoneKey(v))) continue;
      const lab = l.toLowerCase().slice(0, m.index + 1);
      const type = /fax/.test(lab) ? 'workFax' : /^(\+316|00316|06)/.test(d) || /\b(m|mob|mobiel|gsm|cell)\b/.test(lab) ? 'mobile' : /(prive|privé|thuis|home)/.test(lab) ? 'home' : 'work';
      f.phones.push({ value: v, type }); used.add(i);
    }
  });
  L.forEach((l, i) => {
    const m = l.match(/\b(\d{4})\s?([A-Z]{2})\b\s*,?\s*([A-Za-zÀ-ÿ'.\- ]{2,40})?/); if (!m) return;
    let street = l.slice(0, m.index).replace(/[,\s|·•-]+$/, '').replace(/^(adres|address|bezoekadres|postadres)\s*:?\s*/i, '').trim();
    if (!(street && /\d/.test(street))) { street = ''; const prev = L[i - 1]; if (prev && !used.has(i - 1) && /[A-Za-zÀ-ÿ].*\s\d+\s?[a-zA-Z]?(-\d+)?$/.test(prev)) { street = prev.replace(/^(adres|address|bezoekadres)\s*:?\s*/i, ''); used.add(i - 1); } }
    f.addrs.push({ street, postal: m[1] + ' ' + m[2], city: (m[3] || '').replace(/\b(nederland|the netherlands|nl)\b/i, '').trim(), country: 'Nederland', type: 'work', orig: -1 }); used.add(i);
  });
  const rest = L.map((l, i) => ({ l: l.replace(/^(naam|name|functie|title|bedrijf|company)\s*:\s*/i, ''), i })).filter(x => !used.has(x.i) && !/\d|@|https?:|www\./i.test(x.l) && !GREET.test(x.l) && x.l.length <= 70 && !/^(t|m|e|w|f|tel|mob|mobiel|telefoon|email|e-mail|web|website|adres|fax)\s*[:.]?$/i.test(x.l));
  const isName = l => { const w = l.split(' '); return w.length >= 2 && w.length <= 6 && !COMPANY_RE.test(l) && w.every(x => /^[A-ZÀ-Ý(]/.test(x) || PARTS.has(x.toLowerCase()) || /^[A-Z]\.$/.test(x)); };
  const ni = rest.findIndex(x => isName(x.l));
  if (ni >= 0) Object.assign(f, splitName(rest[ni].l));
  const others = rest.filter((x, k) => k !== ni && (ni < 0 || x.i > rest[ni].i));
  const comp = others.find(x => COMPANY_RE.test(x.l));
  const tl = others.find(x => x !== comp);
  if (comp) f.company = comp.l;
  if (tl) {
    const m = tl.l.match(/^(.+?)\s+(?:bij|at|@|\||–|-)\s+(.+)$/i);
    if (m && !f.company) { f.title = m[1].trim(); f.company = m[2].trim(); }
    else { f.title = tl.l; if (!f.company) { const c2 = others.find(x => x !== tl && x.i > tl.i); if (c2) f.company = c2.l; } }
  }
  if (!f.company) { const dom = f.emails.map(e => e.value.split('@')[1]).find(d => d && !FREE_MAIL.test(d)); if (dom) { const b = dom.split('.').slice(-2, -1)[0]; f.company = b.charAt(0).toUpperCase() + b.slice(1); } }
  if (!f.given && !f.family && f.emails[0]) { const lp = f.emails[0].value.split('@')[0].split(/[._-]/).filter(x => x.length > 1); if (lp.length >= 2) Object.assign(f, splitName(lp.map(x => PARTS.has(x) ? x : x[0].toUpperCase() + x.slice(1)).join(' '))); }
  return f;
}
function findExisting(f) {
  const em = new Set(f.emails.map(e => e.value.toLowerCase())), ph = new Set(f.phones.map(x => App.phoneKey(x.value)).filter(k => k.length >= 9));
  const nk = (f.given || f.family) ? App.nameKey(f.given, f.family) : '';
  let best = null, why = '';
  for (const p of state.byRes.values()) {
    if ((p.emailAddresses || []).some(e => em.has((e.value || '').toLowerCase()))) { best = p; why = 'zelfde e-mailadres'; break; }
    if ((p.phoneNumbers || []).some(x => ph.has(App.phoneKey(x.value)))) { best = p; why = 'zelfde telefoonnummer'; break; }
    if (!best && nk && nk.includes(' ') && p.names?.[0] && App.nameKey(p.names[0].givenName || '', p.names[0].familyName || '') === nk) { best = p; why = 'zelfde naam'; }
  }
  return best && { p: best, why };
}
function mergeForm(base, add) {
  ['given', 'family', 'title', 'company'].forEach(k => { if (!base[k] && add[k]) base[k] = add[k]; });
  add.emails.forEach(e => { if (!base.emails.some(x => x.value.toLowerCase() === e.value.toLowerCase())) base.emails.push(e); });
  add.phones.forEach(e => { if (!base.phones.some(x => App.phoneKey(x.value) === App.phoneKey(e.value))) base.phones.push(e); });
  add.links.forEach(e => { if (!base.links.some(x => x.value.replace(/\/+$/, '').toLowerCase() === e.value.replace(/\/+$/, '').toLowerCase())) base.links.push(e); });
  add.addrs.forEach(a => { if (!base.addrs.some(x => normText(x.street + ' ' + x.postal) === normText(a.street + ' ' + a.postal))) base.addrs.push(a); });
  return base;
}
function pasteGo() {
  const txt = $('#ptext').value; state.pasteText = txt;
  if (!txt.trim()) { $('#pmsg').textContent = 'Plak eerst een stuk tekst.'; return; }
  const f = parseText(txt); state.parsed = f;
  const found = [f.given || f.family ? 'naam' : '', f.title ? 'functie' : '', f.company ? 'bedrijf' : '', f.phones.length ? f.phones.length + ' telefoon' : '', f.emails.length ? f.emails.length + ' e-mail' : '', f.addrs.length ? 'adres' : '', f.links.length ? 'website' : ''].filter(Boolean);
  if (!found.length) { $('#pmsg').textContent = 'In deze tekst heb ik geen contactgegevens gevonden.'; return; }
  const ex = findExisting(f);
  state.form = JSON.parse(JSON.stringify(f)); state.sel = null; state.mode = 'edit';
  state.pasteNote = `<div class="pastenote">Herkend: ${esc(found.join(', '))}. Controleer en verbeter wat nodig is.${ex ? `<div style="margin-top:8px"><b>Let op:</b> dit lijkt op <b>${esc(gName(ex.p))}</b> (${ex.why}). <button class="mini" id="pasteMerge" data-rn="${esc(ex.p.resourceName)}">Dat contact aanvullen</button></div>` : ''}</div>`;
  renderDetail();
}

/* ---------- delen als visitekaartje (.vcf) ---------- */
function shareItems(p) {
  const o = primaryOrg(p), it = [], n = {};
  const push = x => { const i = n[x.k] = (n[x.k] ?? -1) + 1; x.hk = ['photo', 'org', 'bday', 'labels', 'note'].includes(x.k) ? x.k : x.k + i; it.push(x); };
  const hasPhoto = !!photoUrl(p);
  if (hasPhoto) push({ k: 'photo', label: 'Foto', text: '', on: true });
  if (o && (o.title || o.name)) push({ k: 'org', label: 'Functie', text: [o.title, o.name].filter(Boolean).join(' @ '), on: true, v: o });
  (p.phoneNumbers || []).forEach(x => push({ k: 'tel', label: TYPE[x.type] || x.formattedType || 'telefoon', text: x.value, on: true, v: x }));
  (p.emailAddresses || []).forEach(x => push({ k: 'email', label: 'e-mail', text: x.value, on: true, v: x }));
  (p.addresses || []).forEach(a => push({ k: 'adr', label: 'adres', text: addrText(a), on: true, v: a }));
  if (p.birthdays?.[0]?.date?.month) push({ k: 'bday', label: 'verjaardag', text: bdayText(p.birthdays[0]), on: true, v: p.birthdays[0].date });
  (p.urls || []).forEach(u => push({ k: 'url', label: App.liSlug(u.value) ? 'LinkedIn' : 'link', text: u.value, on: true, v: u }));
  const labels = groupNames(p); if (labels.length) push({ k: 'labels', label: 'labels', text: labels.join(', '), on: false });
  const note = App.noteOf(p); if (note) push({ k: 'note', label: 'notitie', text: note, on: false, v: note });
  return it;
}
function shareHtml(p) {
  if (state.qr) return qrHtml(p);
  state.shareItems = shareItems(p);
  return `<div class="sharebox"><b>Delen</b><div class="status">Kies wat er mee gaat. Als <b>visitekaartje</b>: de ontvanger tikt erop en kan het opslaan in zijn of haar contacten. Of als <b>schermafbeelding</b>: je ziet de kaart met alleen wat je hebt aangevinkt, zonder knoppen, klaar om een schermafbeelding van te maken.</div>
    <div class="shitems">${state.shareItems.map((x, i) => `<label><input type="checkbox" data-sh="${i}" ${x.on ? 'checked' : ''}> <span class="shl">${esc(x.label)}</span> ${esc(x.text.length > 80 ? x.text.slice(0, 80) + '…' : x.text)}</label>`).join('')}</div>
    <div class="row">${navigator.share ? '<button id="shareGo">📤 Visitekaartje…</button>' : ''}<button class="ghost" id="shareDl">⬇ Visitekaartje (.vcf)</button><button class="ghost" id="shareQr">▦ QR-code</button><button class="ghost" id="shareShot">✂︎ Schermafbeelding</button><button class="ghost" id="shareCancel">Annuleren</button><span class="status" id="shareMsg"></span></div></div>`;
}
/* ---------- QR-code: het visitekaartje (zonder foto) als code die je met de camera van een telefoon scant ---------- */
const MINE = 'li2g.mijnkaart';
const myStored = () => { try { return JSON.parse(App.lsGet(MINE) || 'null'); } catch (e) { return null; } };
// je eigen contact: wat je zelf als "mijn kaartje" aanwees, anders het contact met het e-mailadres van je Google-account
function myContact() {
  const st = myStored(); if (st?.rn && state.byRes.has(st.rn)) return state.byRes.get(st.rn);
  let me = App.Data.me; try { me = me?.email ? me : JSON.parse(App.lsGet('li2g.me') || 'null'); } catch (e) {}
  const em = (me?.email || '').toLowerCase(); if (!em) return null;
  return state.people.find(p => (p.emailAddresses || []).some(x => (x.value || '').toLowerCase() === em)) || null;
}
let qrLib;
const loadQr = () => qrLib || (qrLib = new Promise((ok, no) => { if (window.qrcode) return ok();
  const sc = document.createElement('script'); sc.src = 'qr.js?v=' + (window.APP_V || ''); sc.onload = ok; sc.onerror = () => { qrLib = null; no(new Error('QR-onderdeel kon niet laden (geen internet?)')); }; document.head.appendChild(sc); }));
async function makeQr(p) {
  const msg = $('#shareMsg'); if (msg) msg.textContent = 'QR-code maken…';
  const items = state.shareItems.map(x => ({ ...x }));   // vastleggen: de lijst kan tijdens het wachten opnieuw getekend worden
  try {
    await loadQr(); qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
    const text = await buildVcard(p, items.map(x => x.k === 'photo' ? { ...x, on: false } : x));
    try { const q = qrcode(0, 'M'); q.addData(text, 'Byte'); q.make(); state.qrSvg = q.createSvgTag({ cellSize: 6, margin: 4, scalable: true }); state.qrErr = ''; }
    catch (e) { state.qrSvg = ''; state.qrErr = 'Te veel gegevens voor één QR-code. Ga terug en vink een paar dingen uit (bijvoorbeeld de notitie of een adres).'; }
    state.qrItems = items; state.qr = true; renderDetail(); setTimeout(() => $('.qrbox')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
  } catch (e) { if (msg) { msg.className = 'status err'; msg.textContent = e.message; } }
}
function qrHtml(p) {
  const mine = myContact() === p, chosen = state.qrItems.filter(x => x.on && x.k !== 'photo').map(x => x.k === 'org' ? 'functie' : x.label).filter((v, i, a) => a.indexOf(v) === i);
  return `<div class="sharebox qrbox"><b>QR-code${mine ? ' · mijn visitekaartje' : ''}</b>
    ${state.qrErr ? `<p class="status err">${esc(state.qrErr)}</p>` : `<div class="qr">${state.qrSvg}</div>
    <p class="status">Laat de ander dit scannen met de camera van zijn of haar telefoon. Er verschijnt dan een contactkaartje om op te slaan, zonder app en zonder internet. Erin staan: naam, ${esc(chosen.join(', ') || 'alleen de naam')}. (Een foto past niet in een QR-code.)</p>`}
    <label class="mine"><input type="checkbox" id="qrMine" ${mine && myStored()?.rn === p.resourceName ? 'checked' : ''}><span>Dit is <b>mijn eigen</b> visitekaartje (met deze keuze van gegevens)</span></label>
    <div class="row"><button class="ghost" id="qrBack">← Andere gegevens kiezen</button><button class="ghost" id="shareCancel">Klaar</button></div></div>`;
}
function openMyCard() {
  if (!state.people?.length) return;
  const p = myContact();
  if (!p) { App.Bar.note('📇 De app weet nog niet welk contact jij bent. Open je eigen contact, tik op Delen → ▦ QR-code en vink "Dit is mijn eigen visitekaartje" aan.'); setTimeout(() => App.Bar.note(''), 9000); return; }
  state.sel = p.resourceName; state.mode = 'view'; state.hidden = new Set(); state.shot = false; state.clean = false; state.share = true; state.qr = false;
  renderList(); renderDetail(); openDetail(false);
  // standaard: functie, telefoon, e-mail en links; adres, verjaardag, labels en notitie niet (tenzij je zelf iets anders bewaarde)
  const keys = myStored()?.rn === p.resourceName ? myStored().keys : null;
  state.shareItems.forEach(x => { x.on = keys ? keys.includes(x.hk) : ['org', 'tel', 'email', 'url'].includes(x.k); });
  makeQr(p);
}
const vEsc = s => String(s ?? '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
async function photoB64(p) {
  const url0 = photoUrl(p, 400); if (!url0) return '';
  const r = await fetch(url0); if (!r.ok) return '';
  const buf = new Uint8Array(await r.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  return btoa(s);
}
async function buildVcard(p, items) {
  const n = p.names?.[0] || {}, on = k => items.filter(x => x.on && x.k === k);
  const L = ['BEGIN:VCARD', 'VERSION:3.0', `N:${vEsc(n.familyName)};${vEsc(n.givenName)};${vEsc(n.middleName)};${vEsc(n.honorificPrefix)};${vEsc(n.honorificSuffix)}`, `FN:${vEsc(gName(p))}`];
  on('org').forEach(x => { if (x.v.name) L.push(`ORG:${vEsc(x.v.name)}`); if (x.v.title) L.push(`TITLE:${vEsc(x.v.title)}`); });
  const TT = { mobile: 'CELL', home: 'HOME', work: 'WORK', homeFax: 'HOME,FAX', workFax: 'WORK,FAX', main: 'MAIN' };
  on('tel').forEach(x => L.push(`TEL;TYPE=${TT[x.v.type] || 'VOICE'}:${vEsc(x.v.value)}`));
  on('email').forEach(x => L.push(`EMAIL;TYPE=INTERNET${x.v.type === 'work' ? ',WORK' : x.v.type === 'home' ? ',HOME' : ''}:${vEsc(x.v.value)}`));
  on('adr').forEach(x => { const a = x.v; const st = a.streetAddress || (!a.city && !a.postalCode ? (a.formattedValue || '').replace(/\n/g, ', ') : '');
    L.push(`ADR;TYPE=${a.type === 'work' ? 'WORK' : a.type === 'home' ? 'HOME' : 'OTHER'}:;${vEsc(a.extendedAddress)};${vEsc(st)};${vEsc(a.city)};${vEsc(a.region)};${vEsc(a.postalCode)};${vEsc(a.country)}`); });
  on('bday').forEach(x => { const d = x.v, mm = String(d.month).padStart(2, '0'), dd = String(d.day).padStart(2, '0');
    L.push(d.year ? `BDAY:${d.year}-${mm}-${dd}` : `BDAY;X-APPLE-OMIT-YEAR=1604:1604-${mm}-${dd}`); });
  on('url').forEach(x => L.push(`URL:${vEsc(/^https?:/.test(x.v.value) ? x.v.value : 'https://' + x.v.value)}`));
  on('note').forEach(x => L.push(`NOTE:${vEsc(x.v)}`));
  if (on('photo').length) { try { const b = await photoB64(p); if (b) L.push(`PHOTO;ENCODING=b;TYPE=JPEG:${b}`); } catch (e) {} }
  L.push('END:VCARD');
  return L.join('\r\n') + '\r\n';
}
async function shareCard(download) {
  const p = state.byRes.get(state.sel); if (!p) return;
  document.querySelectorAll('[data-sh]').forEach(c => { state.shareItems[+c.dataset.sh].on = c.checked; });
  const msg = $('#shareMsg'); msg.textContent = 'Kaartje maken…';
  const text = await buildVcard(p, state.shareItems);
  const fname = (gName(p).replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'contact') + '.vcf';
  const file = new File([text], fname, { type: 'text/vcard' });
  if (!download && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: gName(p) }); msg.textContent = ''; return; }
    catch (e) { if (e.name === 'AbortError') { msg.textContent = ''; return; } }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = fname;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  msg.textContent = download ? 'Gedownload.' : 'Delen kan hier niet; het kaartje is gedownload.';
}

/* ---------- formulier ---------- */
function toForm(p) {
  const n = p?.names?.[0] || {}, o = p ? primaryOrg(p) : null, b = p?.birthdays?.[0]?.date || {};
  const list = (arr, def) => (arr || []).map(x => ({ value: x.value || '', type: x.type || def }));
  return { given: n.givenName || '', family: n.familyName || '', title: o?.title || '', company: o?.name || '',
    emails: list(p?.emailAddresses, 'home'), phones: list(p?.phoneNumbers, 'mobile'), links: list(p?.urls, ''),
    rels: (p?.relations || []).filter(x => x.person).map(x => ({ value: x.person, type: x.type === 'domesticPartner' ? 'partner' : (x.type || 'partner') })),
    addrs: (p?.addresses || []).map(addrForm),
    bd: b.day || '', bm: b.month || '', by: b.year || '', note: p ? App.noteOf(p) : '', groups: p ? (p.memberships || []).map(m => m.contactGroupMembership?.contactGroupResourceName).filter(r => state.groups.has(r)) : [] };
}
// Een adres in het formulier; orig verwijst naar het adres in Google, zodat ongewijzigde adressen precies zo blijven staan
function addrForm(a, i) {
  const onlyText = !a.streetAddress && !a.extendedAddress && !a.city && !a.postalCode && a.formattedValue;
  // straatregel 2: als extra regel in streetAddress ('nl') of als extendedAddress ('ext'); bij opslaan wordt dezelfde vorm gebruikt
  const st = (a.streetAddress || '').split(/\r\n|\r|\n|\u2028/).map(s => s.trim()).filter(Boolean);
  const nl = st.length > 1;
  return { street: onlyText ? a.formattedValue.replace(/\n/g, ', ') : (st[0] || ''), street2: nl ? st.slice(1).join(', ') : (a.extendedAddress || ''), l2: nl ? 'nl' : 'ext',
    postal: a.postalCode || '', city: a.city || '', country: a.country || '', type: a.type || 'home', orig: i };
}
const ATYPES = [['home', 'thuis'], ['work', 'werk'], ['other', 'overig']];
const addrLine = x => [x.street, x.street2, [x.postal, x.city].filter(Boolean).join(' '), x.country].filter(Boolean).join(', ');
const sameAddr = (a, b) => ['street', 'street2', 'postal', 'city', 'country', 'type'].every(k => (a[k] || '') === (b[k] || ''));
function addrBlock() {
  const rows = state.form.addrs.map((a, i) => `<div class="abox"><div class="ahead"><span class="flabel">Adres ${state.form.addrs.length > 1 ? i + 1 : ''}</span>
      <select data-a="${i}" data-k="type">${ATYPES.map(([v, l]) => `<option value="${v}" ${v === a.type ? 'selected' : ''}>${l}</option>`).join('')}${ATYPES.some(t => t[0] === a.type) ? '' : `<option value="${esc(a.type)}" selected>${esc(a.type)}</option>`}</select>
      <button class="ghost x" data-delrow="addrs" data-i="${i}" aria-label="adres verwijderen" title="adres verwijderen">×</button></div>
    <div class="agrid"><input class="wide" data-a="${i}" data-k="street" value="${esc(a.street)}" placeholder="Straat en huisnummer (of gebouw)">
      <input class="wide" data-a="${i}" data-k="street2" value="${esc(a.street2 || '')}" placeholder="Adresregel 2 (bijv. straat en huisnummer, toevoeging)">
      <input data-a="${i}" data-k="postal" value="${esc(a.postal)}" placeholder="Postcode"><input data-a="${i}" data-k="city" value="${esc(a.city)}" placeholder="Plaats">
      <input data-a="${i}" data-k="country" value="${esc(a.country)}" placeholder="Land"></div></div>`).join('');
  return `<div class="full"><span class="flabel">Adressen</span>${rows}<button class="ghost mini" data-addrow="addrs" style="margin-top:6px">+ adres toevoegen</button></div>`;
}
const TYPES = { emails: [['home', 'privé'], ['work', 'werk'], ['other', 'overig']], phones: [['mobile', 'mobiel'], ['home', 'thuis'], ['work', 'werk'], ['other', 'overig']], links: [['', 'link'], ['profile', 'profiel'], ['work', 'werk'], ['homePage', 'website']], rels: App.Rel.TYPES };
const ADD = { phones: 'telefoonnummer', emails: 'e-mailadres', links: 'link', rels: 'persoon' };
function multi(key, label, ph) {
  const rows = state.form[key].map((x, i) => `<div class="mrow"><input data-m="${key}" data-i="${i}" data-k="value" value="${esc(x.value)}" placeholder="${ph}"${key === 'rels' ? ' list="cnames" autocomplete="off"' : ''}>
    <select data-m="${key}" data-i="${i}" data-k="type">${TYPES[key].map(([v, l]) => `<option value="${v}" ${v === x.type ? 'selected' : ''}>${l}</option>`).join('')}${TYPES[key].some(t => t[0] === x.type) ? '' : `<option value="${esc(x.type)}" selected>${esc(x.type)}</option>`}</select>
    <button class="ghost x" data-delrow="${key}" data-i="${i}" aria-label="verwijderen" title="verwijderen">×</button></div>`).join('');
  return `<div class="full multi"><span class="flabel">${label}</span>${rows}<button class="ghost mini" data-addrow="${key}" style="margin-top:6px">+ ${ADD[key]} toevoegen</button></div>`;
}
function formHtml() {
  const f = state.form, isNew = !state.sel;
  const inp = (k, l, extra = '') => `<label>${l}<input data-f="${k}" value="${esc(f[k])}" ${extra}></label>`;
  const months = '<option value="">maand</option>' + MONTHS.map((m, i) => `<option value="${i + 1}" ${+f.bm === i + 1 ? 'selected' : ''}>${m}</option>`).join('');
  const glist = [...state.groups.entries()].sort((a, b) => a[1].localeCompare(b[1], 'nl'));
  return `<h2 style="margin-bottom:14px">${isNew ? 'Nieuw contact' : 'Bewerken: ' + esc(gName(state.byRes.get(state.sel)))}</h2>
  ${photoBlock()}
  <div class="fgrid">
    ${inp('given', 'Voornaam', 'autocomplete="off"')}${inp('family', 'Achternaam (met tussenvoegsel)', 'autocomplete="off"')}
    ${inp('title', 'Functie')}${inp('company', 'Werkgever')}
    ${multi('phones', 'Telefoonnummers', '+31 6 12345678')}
    ${multi('emails', 'E-mailadressen', 'naam@voorbeeld.nl')}
    ${addrBlock()}
    <div><span class="flabel">Verjaardag (jaar mag leeg)</span><div class="bday"><input data-f="bd" value="${esc(f.bd)}" inputmode="numeric" placeholder="dag" maxlength="2"><select data-f="bm">${months}</select><input data-f="by" value="${esc(f.by)}" inputmode="numeric" placeholder="jaar" maxlength="4"></div></div>
    ${multi('rels', 'Partner, kinderen en familie', 'naam (kies uit je contacten of typ een naam)')}
    <datalist id="cnames">${state.people.map(x => `<option value="${esc(gName(x))}">`).join('')}</datalist>
    ${multi('links', 'Links', 'https://www.linkedin.com/in/…')}
    ${glist.length ? `<div class="full"><span class="flabel">Labels</span><div class="lchips">${glist.map(([rn, n]) => `<label><input type="checkbox" data-g="${esc(rn)}" ${f.groups.includes(rn) ? 'checked' : ''}>${esc(n)}</label>`).join('')}</div></div>` : ''}
    <label class="full">Notitie<textarea data-f="note">${esc(f.note)}</textarea></label>
  </div>
  <div class="row" style="margin-top:16px"><button id="review">Bekijk wijzigingen</button><button class="ghost" id="cancel">Annuleren</button><span id="fmsg" class="status err"></span></div>
  ${isNew ? '' : `<div class="delzone"><button class="danger" id="delAsk">Contact verwijderen…</button></div>`}`;
}
/* ---------- profielfoto: toevoegen, vervangen, verwijderen ---------- */
// Google kent twee soorten foto's: een foto die je zelf bij het contact zette (die kun je verwijderen)
// en de profielfoto van iemands eigen Google-account (die kun je alleen vervangen door een eigen foto).
const ownPhoto = p => (p?.photos || []).find(x => !x.default && x.metadata?.source?.type === 'CONTACT' && x.url);
function photoBlock() {
  const f = state.form, p = state.sel ? state.byRes.get(state.sel) : null;
  const cur = p ? photoUrl(p, 300) : null, own = ownPhoto(p);
  const show = f.photo?.set ? f.photo.url : f.photo?.del ? null : cur;
  const ini = ((f.given || '') + ' ' + (f.family || '')).trim() || (p ? gName(p) : '?');
  const pv = show ? `<img src="${esc(show)}" alt="" referrerpolicy="no-referrer">` : esc((ini.replace(/\(.*?\)/g, '').match(/\b\p{L}/gu) || ['?']).slice(0, 2).join('').toUpperCase());
  const note = f.photo?.set ? 'Nieuwe foto gekozen. Hij wordt pas opgeslagen na <b>Bekijk wijzigingen</b> en <b>Opslaan</b>.'
    : f.photo?.del ? 'De foto wordt verwijderd na <b>Bekijk wijzigingen</b> en <b>Opslaan</b>.'
    : cur && !own ? 'Deze foto komt van het eigen Google-profiel van deze persoon. Die kun je niet verwijderen, wel vervangen door een eigen foto.'
    : 'Kies een foto uit je fotobibliotheek of maak er een met de camera. Hij wordt vierkant bijgesneden; daarna kun je hem verschuiven en inzoomen.';
  return `<div class="photoedit"><span class="pv" style="background:${p ? colorOf(p) : 'var(--acc)'}">${pv}</span>
    <div class="pside"><div class="pbtns"><label class="filebtn">📷 ${show ? 'Andere foto' : 'Foto toevoegen'}<input type="file" accept="image/*" id="photoFile" hidden></label>
      ${own && !f.photo ? '<button class="ghost danger" id="photoDel">Foto verwijderen</button>' : ''}${f.photo ? '<button class="ghost" id="photoUndo">Ongedaan maken</button>' : ''}</div>
      <div class="hint" style="margin:8px 0 0">${note}</div>
      ${f.photo?.set ? `<div class="crop"><label>Zoom<input type="range" id="cropZ" min="1" max="3" step="0.01" value="${f.photo.z}"></label>
        <label>Links/rechts<input type="range" id="cropX" min="0" max="1" step="0.01" value="${f.photo.x}"></label><label>Boven/onder<input type="range" id="cropY" min="0" max="1" step="0.01" value="${f.photo.y}"></label></div>` : ''}</div></div>`;
}
// foto inlezen en vierkant bijsnijden (zoom en positie instelbaar), als JPEG van max. 720×720
function cropPhoto() {
  const ph = state.form.photo, img = ph.img, side = Math.min(img.width, img.height) / ph.z;
  const sx = (img.width - side) * ph.x, sy = (img.height - side) * ph.y, out = Math.min(720, Math.round(side));
  const c = document.createElement('canvas'); c.width = c.height = out;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, sx, sy, side, side, 0, 0, out, out);
  ph.url = c.toDataURL('image/jpeg', 0.88); ph.set = ph.url.split(',')[1];
}
async function loadPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error('Deze foto kan ik niet openen.')); i.src = url; });
    readForm(); state.form.photo = { img, z: 1, x: .5, y: .5 }; cropPhoto(); renderDetail();
  } catch (e) { $('#fmsg').textContent = e.message; } finally { setTimeout(() => URL.revokeObjectURL(url), 5000); }
}
$('#detail').addEventListener('change', e => { if (e.target.id === 'photoFile' && e.target.files?.[0]) loadPhoto(e.target.files[0]); });
$('#detail').addEventListener('input', e => {
  const m = { cropZ: 'z', cropX: 'x', cropY: 'y' }[e.target.id]; if (!m || !state.form?.photo?.img) return;
  state.form.photo[m] = +e.target.value; cropPhoto();
  const im = document.querySelector('.photoedit .pv img'); if (im) im.src = state.form.photo.url;
});

function readForm() {
  const f = state.form;
  document.querySelectorAll('#detail [data-f]').forEach(i => { f[i.dataset.f] = i.value.trim(); });
  document.querySelectorAll('#detail [data-m]').forEach(i => { f[i.dataset.m][+i.dataset.i][i.dataset.k] = i.dataset.k === 'value' ? i.value.trim() : i.value; });
  document.querySelectorAll('#detail [data-a]').forEach(i => { f.addrs[+i.dataset.a][i.dataset.k] = i.dataset.k === 'type' ? i.value : i.value.trim(); });
  if (document.querySelector('#detail [data-g]')) f.groups = [...document.querySelectorAll('#detail [data-g]')].filter(i => i.checked).map(i => i.dataset.g);
  if (f.note === undefined) f.note = '';
}

/* ---------- wijzigingen bepalen ---------- */
const listText = (arr, key) => arr.filter(x => x.value).map(x => x.value + (TYPES[key].find(t => t[0] === x.type)?.[1] && key !== 'links' ? ` (${TYPES[key].find(t => t[0] === x.type)[1]})` : '')).join('; ');
function diff() {
  const f = state.form, o = toForm(state.sel ? state.byRes.get(state.sel) : null), ch = [];
  const cmp = (label, a, b, field) => { if ((a || '') !== (b || '')) ch.push({ label, from: a, to: b, field }); };
  cmp('Naam', [o.given, o.family].filter(Boolean).join(' '), [f.given, f.family].filter(Boolean).join(' '), 'names');
  cmp('Functie/werkgever', [o.title, o.company].filter(Boolean).join(' @ '), [f.title, f.company].filter(Boolean).join(' @ '), 'organizations');
  cmp('Telefoon', listText(o.phones, 'phones'), listText(f.phones, 'phones'), 'phoneNumbers');
  cmp('E-mail', listText(o.emails, 'emails'), listText(f.emails, 'emails'), 'emailAddresses');
  const at = list => list.filter(a => addrLine(a)).map(a => addrLine(a) + ` (${ATYPES.find(t => t[0] === a.type)?.[1] || a.type})`).join('\n');
  cmp('Adressen', at(o.addrs), at(f.addrs), 'addresses');
  const bt = x => x.bm ? `${x.bd} ${MONTHS[x.bm - 1]}${x.by ? ' ' + x.by : ''}` : '';
  cmp('Verjaardag', bt(o), bt(f), 'birthdays');
  cmp('Links', listText(o.links, 'links'), listText(f.links, 'links'), 'urls');
  cmp('Partner, kinderen en familie', listText(o.rels, 'rels'), listText(f.rels, 'rels'), 'relations');
  cmp('Notitie', o.note, f.note, 'biographies');
  if (f.photo?.set || f.photo?.del) { const p = state.sel ? state.byRes.get(state.sel) : null; ch.push({ label: 'Profielfoto', from: p && photoUrl(p) ? 'huidige foto' : '', to: f.photo.set ? 'nieuwe foto' : '', field: 'photo', fromImg: p ? photoUrl(p) : null, toImg: f.photo.url || null }); }
  const gn = rs => rs.map(r => state.groups.get(r)).sort((a, b) => a.localeCompare(b, 'nl')).join(', ');
  cmp('Labels', gn(o.groups), gn(f.groups), 'groups');
  return ch;
}
function reviewHtml() {
  const ch = diff(), isNew = !state.sel;
  const bad = [];
  const f = state.form;
  if (f.bm && !(+f.bd >= 1 && +f.bd <= 31)) bad.push('Vul bij de verjaardag een geldige dag in (1–31).');
  if (f.by && !/^\d{4}$/.test(f.by)) bad.push('Het geboortejaar moet uit 4 cijfers bestaan, of leeg zijn.');
  if (f.bd && !f.bm) bad.push('Kies bij de verjaardag ook een maand.');
  return `<h2 style="margin-bottom:6px">${isNew ? 'Nieuw contact aanmaken' : 'Wijzigingen opslaan'}</h2><p class="hint">Dit wordt in Google Contacts ${isNew ? 'aangemaakt' : 'aangepast'}:</p>
    <ul class="review" style="list-style:none;padding:0">${ch.map(c => c.field === 'photo' ? `<li><b>Profielfoto</b><div class="phcmp">${isNew ? '' : `<span><span class="tag">nu</span>${c.fromImg ? `<img src="${esc(c.fromImg)}" alt="" class="old" referrerpolicy="no-referrer">` : '<span class="none">(geen foto)</span>'}</span><span class="arr">→</span>`}
        <span><span class="tag">wordt</span>${c.toImg ? `<img src="${esc(c.toImg)}" alt="" class="new">` : '<span class="none">(geen foto)</span>'}</span></div></li>`
      : `<li><b>${esc(c.label)}</b>${isNew ? '' : `<div class="cmp"><span class="tag">nu</span><span class="${c.from ? 'old pre' : 'none'}">${esc(c.from) || '(leeg)'}</span></div>`}
      <div class="cmp"><span class="tag">wordt</span><span class="${c.to ? 'new pre' : 'none'}">${esc(c.to) || '(leeg)'}</span></div></li>`).join('')}</ul>
    ${bad.length ? `<p class="status err">${bad.map(esc).join('<br>')}</p>` : ''}
    <div class="row" style="margin-top:14px"><button id="save" ${bad.length ? 'disabled' : ''}>${isNew ? 'Aanmaken' : 'Opslaan'} in Google</button><button class="ghost" id="backedit">← Terug naar bewerken</button><span id="smsg" class="status"></span></div>`;
}

/* ---------- opslaan ---------- */
function buildPerson(p) {
  const f = state.form, out = {};
  const names = clean(p?.names || []); names[0] = { ...(names[0] || {}), givenName: f.given, familyName: f.family }; delete names[0].middleName;
  out.names = names;
  const orgs = clean(p?.organizations || []); const po = p ? primaryOrg(p) : null; const oi = po ? p.organizations.indexOf(po) : -1;
  if (f.title || f.company) { const next = { title: f.title, name: f.company }; if (oi >= 0) orgs[oi] = { ...orgs[oi], ...next }; else orgs.unshift({ ...next, current: true }); }
  else if (oi >= 0) orgs.splice(oi, 1);
  out.organizations = orgs;
  out.phoneNumbers = f.phones.filter(x => x.value).map(x => ({ value: x.value, type: x.type }));
  out.emailAddresses = f.emails.filter(x => x.value).map(x => ({ value: x.value, type: x.type }));
  out.urls = f.links.filter(x => x.value).map(x => ({ value: x.value, ...(x.type ? { type: x.type } : {}) }));
  const src = p?.addresses || [];
  out.addresses = f.addrs.filter(a => addrLine(a)).map(a => {
    const o = a.orig >= 0 ? src[a.orig] : null;
    if (o && sameAddr(addrForm(o, a.orig), a)) return clean(o);          // ongewijzigd: precies laten staan
    const n = { ...(o ? clean(o) : {}), type: a.type }; delete n.formattedValue; delete n.extendedAddress;
    const l2 = (a.street2 || '').trim();
    const st = l2 && a.l2 === 'nl' ? [a.street, l2].filter(Boolean).join('\n') : a.street;
    if (l2 && a.l2 !== 'nl') n.extendedAddress = l2;
    [['streetAddress', st], ['postalCode', a.postal], ['city', a.city], ['country', a.country]].forEach(([k, v]) => { if (v) n[k] = v; else delete n[k]; });
    return n;
  });
  out.relations = f.rels.filter(x => x.value).map(x => ({ person: x.value, type: x.type }));
  out.birthdays = f.bm ? [{ date: { day: +f.bd, month: +f.bm, ...(f.by ? { year: +f.by } : {}) } }] : [];
  out.biographies = f.note ? [{ value: f.note, contentType: 'TEXT_PLAIN' }] : [];
  return out;
}
/* ---------- contact verwijderen: eerst bevestigen, dan back-up in Drive, dan weg (terug te draaien in het Logboek) ---------- */
const ALLF = 'addresses,biographies,birthdays,calendarUrls,clientData,emailAddresses,events,externalIds,genders,imClients,interests,locales,locations,memberships,miscKeywords,names,nicknames,occupations,organizations,phoneNumbers,photos,relations,sipAddresses,urls,userDefined,metadata';
function deleteHtml() {
  const p = state.byRes.get(state.sel); if (!p) return '';
  const o = primaryOrg(p), n = (k, een, meer) => { const c = (p[k] || []).length; return c ? `${c} ${c === 1 ? een : meer}` : ''; };
  const what = [n('phoneNumbers', 'telefoonnummer', 'telefoonnummers'), n('emailAddresses', 'e-mailadres', 'e-mailadressen'), n('addresses', 'adres', 'adressen'),
    (p.birthdays || []).length ? 'verjaardag' : '', App.noteOf(p) ? 'notitie' : ''].filter(Boolean).join(', ');
  return `<div class="delcard">${avatar(p, 'av big')}<div><b>${esc(gName(p))}</b>${o ? `<small>${esc([o.title, o.name].filter(Boolean).join(' @ '))}</small>` : ''}${what ? `<small>${esc(what)}</small>` : ''}</div></div>
    <p>Dit contact wordt uit <b>Google Contacts</b> verwijderd, en dus ook van je iPhone en andere toestellen.</p>
    <p class="hint">Vooraf zet de app een back-up van dit contact in je Google Drive. Spijt? In het <b>Logboek</b> zet je het met <b>↶ Terugdraaien</b> terug (het krijgt dan wel een nieuw intern nummer).</p>
    <div class="row" style="margin-top:14px"><button class="danger" id="delYes">Ja, verwijderen</button><button class="ghost" id="backedit">← Terug</button><span id="dmsg" class="status"></span></div>`;
}
async function removeContact() {
  const p = state.byRes.get(state.sel), msg = $('#dmsg'); if (!p) return;
  $('#delYes').disabled = true; msg.className = 'status'; msg.textContent = 'Back-up maken…';
  App.Run.start();
  try {
    const full = (await api(`people:batchGet?resourceNames=${encodeURIComponent(p.resourceName)}&personFields=${ALLF}`)).responses?.[0]?.person || p;
    await App.Backup.before({ app: 'contacten', versie: App.VERSION, opgeslagen: new Date().toISOString(), verwijderd: [full] }, 'voor-contacten-verwijderd');
    msg.textContent = 'Verwijderen…';
    await api('people:batchDeleteContacts', { method: 'POST', body: { resourceNames: [p.resourceName] } });
    const name = gName(p);
    state.sel = null; state.mode = 'view'; state.hidden = new Set(); state.form = null;
    if (!wide()) goBack();
    await App.Data.remove(p.resourceName);   // kopie bijwerken; lijst en detail worden opnieuw getekend
    App.Bar.note(`🗑 ${name} is verwijderd uit Google Contacts (terug te draaien in het Logboek)`); setTimeout(() => App.Bar.note(''), 6000);
  } catch (e) { msg.className = 'status err'; msg.textContent = 'Mislukt: ' + e.message; $('#delYes').disabled = false; }
  finally { App.Run.stop(); }
}
async function save() {
  const msg = $('#smsg'); $('#save').disabled = true; msg.className = 'status'; msg.textContent = 'Opslaan…';
  const f = state.form, ch = diff(), isNew = !state.sel;
  try {
    let p = isNew ? null : state.byRes.get(state.sel);
    const person = buildPerson(p);
    if (isNew) {
      for (const k of Object.keys(person)) if (!person[k].length) delete person[k];
      person.memberships = ['contactGroups/myContacts', ...f.groups].map(r => ({ contactGroupMembership: { contactGroupResourceName: r } }));
      p = await api(`people:createContact?personFields=${FIELDS}`, { method: 'POST', body: person });
    } else {
      const fields = [...new Set(ch.map(c => c.field).filter(x => x !== 'groups' && x !== 'photo'))];
      if (fields.length) {
        const body = { etag: p.etag }; fields.forEach(k => body[k] = person[k]);
        p = await api(`${p.resourceName}:updateContact?updatePersonFields=${fields.join(',')}&personFields=${FIELDS}`, { method: 'PATCH', body });
      }
      const before = toForm(state.byRes.get(state.sel)).groups;
      const add = f.groups.filter(r => !before.includes(r)), rem = before.filter(r => !f.groups.includes(r));
      for (const r of [...new Set([...add, ...rem])]) await api(`${r}/members:modify`, { method: 'POST', body: { resourceNamesToAdd: add.includes(r) ? [p.resourceName] : [], resourceNamesToRemove: rem.includes(r) ? [p.resourceName] : [] } });
      if (add.length || rem.length || !fields.length) p = await api(`${p.resourceName}?personFields=${FIELDS}`);
    }
    // profielfoto als laatste (ook bij een nieuw contact)
    if (f.photo?.set) { msg.textContent = 'Foto opslaan…'; const r = await api(`${p.resourceName}:updateContactPhoto`, { method: 'PATCH', body: { photoBytes: f.photo.set, personFields: FIELDS } }); if (r.person) p = r.person; }
    else if (f.photo?.del && !isNew) { const r = await api(`${p.resourceName}:deleteContactPhoto?personFields=${FIELDS}`, { method: 'DELETE' }); if (r.person) p = r.person; }
    state.sel = p.resourceName; state.mode = 'view'; state.hidden = new Set(); state.pasteNote = ''; state.pasteText = '';
    await App.Data.put(p);   // kopie bijwerken; lijst en detail worden opnieuw getekend
    App.Bar.note(`✓ ${gName(p)} ${isNew ? 'aangemaakt' : 'opgeslagen'} in Google Contacts`); setTimeout(() => App.Bar.note(''), 4000);
  } catch (e) { msg.className = 'status err'; msg.textContent = 'Mislukt: ' + e.message; $('#save').disabled = false; }
}
}
