/* Knoppenbalk en versienummer voor alle pagina's */
(() => {
  const items = [['./', '🔄 LinkedIn-sync'], ['kaart.html', '🗺 Contactenkaart'], ['labels.html', '🏷 Labelcontrole'],
    ['notities.html', '📝 Labels → notities'], ['aanvullen.html', '➕ Aanvullen'], ['herstel.html', '↩ Terugzetten']];
  let here = location.pathname.split('/').pop(); if (!here || here === 'index.html') here = './';
  document.querySelectorAll('nav.appnav').forEach(n => {
    n.innerHTML = items.map(([h, t]) => `<a href="${h}"${h === here ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  });
  document.querySelectorAll('.ver').forEach(v => { v.textContent = 'versie ' + (window.App?.VERSION || ''); });
})();
