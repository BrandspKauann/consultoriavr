(function () {
  const dataLayer = window.dataLayer = window.dataLayer || [];
  const track = (event, params) => dataLayer.push(Object.assign({ event }, params || {}));
  document.querySelectorAll('[data-track]:not([data-track="contact_cta_click"])').forEach((node) => node.addEventListener('click', () => track(node.dataset.track, { placement: node.dataset.placement || 'unknown' })));
  const menu = document.querySelector('.menu-toggle'); const nav = document.querySelector('#main-nav');
  menu?.addEventListener('click', () => { const open = nav.classList.toggle('open'); menu.setAttribute('aria-expanded', String(open)); });
  nav?.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => { nav.classList.remove('open'); menu?.setAttribute('aria-expanded', 'false'); }));
})();
