// Code van verjaardagen.html (los bestand, zodat het beveiligingsbeleid geen code in de pagina hoeft toe te staan)
{
'use strict';
const { esc, api, gName, normText } = App;
const $ = s => document.querySelector(s);
const MONTHS = ['januari','februari','maart','april','mei','juni','juli','augustus','september','oktober','november','december'];
const SHORT = ['jan','feb','mrt','apr','mei','jun','jul','aug','sep','okt','nov','dec'];
const COLORS = ['#0a66c2','#127a3a','#9a5b00','#7a3fb0','#b42318','#0e7c86','#5b6b00','#a3367a'];
const state = { people: [], groups: new Map(), list: [], total: 0 };

const midnight = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const isLeap = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
// volgende verjaardag (29 februari valt in een gewoon jaar op 28 februari)
function next(b, from) {
  for (const y of [from.getFullYear(), from.getFullYear() + 1]) {
    const d = b.month === 2 && b.day === 29 && !isLeap(y) ? 28 : b.day;
    const dt = new Date(y, b.month - 1, d); if (dt >= from) return dt;
  }
}
function avatar(p, big) {
  const ph = App.photoOf(p, 200) ? { url: App.photoOf(p, 200) } : null, name = gName(p);
  const ini = (name.match(/\b\p{L}/gu) || ['?']).slice(0, 2).join('').toUpperCase();
  const col = COLORS[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % COLORS.length];
  return `<span class="av${big ? ' big' : ''}" style="background:${col}">${ph ? `<img src="${esc(ph.url)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : esc(ini)}</span>`;
}
const ICON = {
  wa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.3-3.9A8 8 0 1 1 8 18.7L4 20z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 9.5c.3 1.8 2.2 3.7 4 4l1-1 1.8.9c-.3 1-1.1 1.6-2.1 1.5-2.6-.3-5.3-3-5.6-5.6-.1-1 .5-1.8 1.5-2.1l.9 1.8-1 1z" fill="currentColor"/></svg>',
  tel: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 3.5l2.5 3.3-1.6 2.1a11 11 0 0 0 5.6 5.6l2.1-1.6 3.3 2.5-1 3c-.3.8-1 1.2-1.9 1.1C9 18.8 5.2 15 4.5 8.4c-.1-.9.3-1.6 1.1-1.9l1-3z" fill="currentColor"/></svg>',
  mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4 7l8 6 8-6" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
  user: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="3.8" fill="currentColor"/><path d="M4.5 20c.7-4 3.7-6 7.5-6s6.8 2 7.5 6z" fill="currentColor"/></svg>'
};
function actions(p) {
  const tel = p.phoneNumbers?.[0], mail = p.emailAddresses?.[0]?.value, id = p.resourceName.split('/')[1];
  const wa = tel ? (tel.canonicalForm || tel.value).replace(/\D/g, '').replace(/^00/, '').replace(/^0(?=6)/, '31') : '';
  const b = (cls, href, icon, label, ext) => `<a class="ib ${cls}" href="${href}"${ext ? ' target="_blank" rel="noopener"' : ''} title="${label}"><span class="ic">${ICON[icon]}</span><span class="lb">${label}</span></a>`;
  return `<div class="acts">${tel ? b('wa', `https://wa.me/${esc(wa)}`, 'wa', 'WhatsApp', true) + b('', `tel:${esc(tel.canonicalForm || tel.value)}`, 'tel', 'Bellen') : ''}${mail ? b('', `mailto:${esc(mail)}?subject=${encodeURIComponent('Gefeliciteerd!')}`, 'mail', 'Mailen') : ''}${b('', `contacten.html#c${esc(id)}`, 'user', 'Contact')}</div>`;
}

/* ---------- gegevens uit de gedeelde kopie ---------- */
App.Data.onChange(d => {
  if (!d.people) return;
  state.groups = new Map(d.groups.map(g => [g.resourceName, g.name]));
  const people = d.people;
  state.total = people.length;
  // relaties: wie noemt wie als partner, kind, enz.? → "kind van Esther" onder de naam
  const idx = App.Rel.index(people), rel = new Map(), add = (t, txt) => { if (!rel.has(t)) rel.set(t, []); if (!rel.get(t).includes(txt)) rel.get(t).push(txt); };
  people.forEach(o => (o.relations || []).forEach(r => { const t = r.person && App.Rel.find(idx, r.person, o); if (!t || t === o) return;
    add(t, `${App.Rel.label(r)} van ${gName(o)}`);
    if (['partner', 'spouse', 'domesticPartner'].includes(r.type)) add(o, `partner van ${gName(t)}`); }));
  state.list = people.map(p => {
    const b = (p.birthdays || []).map(x => x.date).find(x => x?.month && x?.day);
    if (!b) return null;
    const labels = new Map();
    (p.memberships || []).forEach(m => { const n = state.groups.get(m.contactGroupMembership?.contactGroupResourceName); if (n) labels.set(normText(n), n); });
    return { p, b, name: gName(p), labels, rel: (rel.get(p) || []).slice(0, 2).join(' · ') };
  }).filter(Boolean);
  const all = new Map(); state.list.forEach(x => x.labels.forEach((v, k) => all.set(k, v)));
  const cur = $('#lbl').value;
  $('#lbl').innerHTML = '<option value="">Alle labels</option>' + [...all.entries()].sort((a, b) => a[1].localeCompare(b[1], 'nl')).map(([k, v]) => `<option value="${esc(k)}">${esc(v)}</option>`).join('');
  $('#lbl').value = cur;
  $('#gStatus').hidden = true; $('#content').hidden = false; render();
});

/* ---------- tonen ---------- */
function shown() {
  const q = normText($('#q').value), l = $('#lbl').value;
  return state.list.filter(x => (!q || normText(x.name).includes(q)) && (!l || x.labels.has(l)));
}
function render() {
  const now = midnight(new Date()), list = shown();
  const withNext = list.map(x => { const n = next(x.b, now); return { ...x, n, days: Math.round((n - now) / 864e5), age: x.b.year ? n.getFullYear() - x.b.year : null }; })
    .sort((a, b) => a.days - b.days || a.name.localeCompare(b.name, 'nl'));
  const tod = withNext.filter(x => x.days === 0);
  $('#today').innerHTML = `<h2>🎉 Vandaag jarig</h2>` + (tod.length ? tod.map(x => `<div class="who">${avatar(x.p, true)}<div><div class="nm">${esc(x.name)}</div>${x.rel ? `<div class="rel">${esc(x.rel)}</div>` : ''}
    <div class="age">${x.age ? `wordt vandaag ${x.age}` : 'is vandaag jarig'}</div>${actions(x.p)}</div></div>`).join('')
    : `<p class="none" style="margin:0">Vandaag is er niemand jarig.${withNext[0] ? ` De volgende is <b>${esc(withNext[0].name)}</b>, ${withNext[0].days === 1 ? 'morgen' : `over ${withNext[0].days} dagen`}.` : ''}</p>`);
  const up = withNext.filter(x => x.days > 0 && x.days <= 30);
  $('#upcoming').innerHTML = up.length ? up.map(x => `<li><span class="dchip"><b>${x.n.getDate()}</b><span>${SHORT[x.n.getMonth()]}</span></span>${avatar(x.p)}
    <div style="min-width:0"><b>${esc(x.name)}</b>${x.rel ? `<span class="rel">${esc(x.rel)}</span>` : ''}${actions(x.p)}</div>
    <span class="when">${x.age ? `wordt ${x.age} ` : ''}<b>${x.days === 1 ? 'morgen' : `over ${x.days} dagen`}</b></span></li>`).join('')
    : '<li class="status" style="display:block">Niemand jarig in de komende 30 dagen.</li>';
  // jaarkalender, beginnend bij de huidige maand
  const m0 = now.getMonth(); let html = '';
  for (let k = 0; k < 12; k++) {
    const m = (m0 + k) % 12, y = now.getFullYear() + (m0 + k >= 12 ? 1 : 0);
    const rows = list.filter(x => x.b.month === m + 1).sort((a, b) => a.b.day - b.b.day || a.name.localeCompare(b.name, 'nl'));
    html += `<div class="month${k === 0 ? ' now' : ''}"><h3>${MONTHS[m]} ${y !== now.getFullYear() ? y : ''}<span>${rows.length || ''}</span></h3>` +
      (rows.length ? rows.map(x => {
        const isTod = k === 0 && x.b.day === now.getDate(), past = k === 0 && x.b.day < now.getDate();
        return `<div class="mrow${isTod ? ' tod' : ''}${past ? ' past' : ''}" title="${esc(x.name + (x.rel ? ' (' + x.rel + ')' : ''))}"><span class="d">${x.b.day}</span><span class="n">${esc(x.name)}</span><span class="a">${x.b.year ? (y - x.b.year) : ''}</span></div>`;
      }).join('') : '<div class="empty status">—</div>') + '</div>';
  }
  $('#year').innerHTML = html;
  const nm = state.total - state.list.length;
  $('#missing').innerHTML = `${nm} ${nm === 1 ? 'contact heeft' : 'contacten hebben'} nog geen verjaardag. Aanvullen kan op de pagina <a href="contacten.html">Contacten</a> (✎ Bewerken). Het getal achter een naam is de leeftijd die iemand dat jaar wordt, als het geboortejaar bekend is.`;
}
$('#q').addEventListener('input', render);
$('#lbl').addEventListener('change', render);

/* ---------- agenda-bestand ---------- */
$('#ics').addEventListener('click', () => {
  const list = shown(), pad = n => String(n).padStart(2, '0');
  const escI = s => String(s).replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
  const now = new Date(), stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T000000Z`;
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//linkedin-google-contacts//verjaardagen//NL', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Verjaardagen'];
  list.forEach(x => {
    const y = x.b.year && x.b.year >= 1900 ? x.b.year : 2000;
    lines.push('BEGIN:VEVENT', `UID:${x.p.resourceName.replace('/', '-')}@verjaardagen`, `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${y}${pad(x.b.month)}${pad(x.b.day)}`, `RRULE:FREQ=YEARLY${x.b.month === 2 && x.b.day === 29 ? ';BYMONTH=2;BYMONTHDAY=-1' : ''}`,
      `SUMMARY:${escI('🎂 ' + x.name)}`, ...(x.b.year ? [`DESCRIPTION:${escI('Geboren in ' + x.b.year)}`] : []), 'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT8H', `DESCRIPTION:${escI('🎂 ' + x.name + ' is vandaag jarig')}`, 'END:VALARM', 'END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar' }));
  a.download = 'verjaardagen.ics'; document.body.appendChild(a); a.click(); a.remove();
});
}
