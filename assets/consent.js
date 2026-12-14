// Bandeau cookies LG Conseil : consent mode v2 avancé (refus par défaut posé dans le <head>).
// Le choix est gardé 6 mois sous la clé lgconseil_consent, puis redemandé.
(() => {
  const KEY = 'lgconseil_consent';
  const SIX_MONTHS = 15552000000;
  const GRANTED = {ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted', analytics_storage: 'granted'};
  const DENIED = {ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied'};
  const gtag = window.gtag || function () { (window.dataLayer = window.dataLayer || []).push(arguments); };

  function read() {
    try {
      const r = JSON.parse(localStorage.getItem(KEY) || 'null');
      return r && r.t && Date.now() - r.t < SIX_MONTHS ? r.v : null;
    } catch (e) { return null; }
  }
  function save(v) {
    try { localStorage.setItem(KEY, JSON.stringify({v, t: Date.now()})); } catch (e) {}
  }

  let banner = null;
  function close() { if (banner) { banner.remove(); banner = null; } }
  function choose(v) {
    save(v);
    gtag('consent', 'update', v === 'granted' ? GRANTED : DENIED);
    close();
  }
  function show() {
    if (banner) return;
    banner = document.createElement('div');
    banner.className = 'cookie-banner';
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', 'Cookies');
    banner.innerHTML =
      '<p>Nous utilisons des cookies pour mesurer l’audience du site et l’efficacité de nos annonces. ' +
      '<a href="/confidentialite/#cookies">En savoir plus</a></p>' +
      '<div class="cookie-actions"><button type="button" data-choice="denied">Refuser</button>' +
      '<button type="button" data-choice="granted">Accepter</button></div>';
    banner.addEventListener('click', ev => {
      const b = ev.target.closest('[data-choice]');
      if (b) choose(b.dataset.choice);
    });
    document.body.append(banner);
  }

  // « Gérer les cookies » (pied de page) et « Modifier mes choix » (politique de confidentialité).
  document.addEventListener('click', ev => {
    const t = ev.target.closest('[data-cookie-settings]');
    if (t) { ev.preventDefault(); show(); banner.querySelector('button').focus(); }
  });

  // Conversions : prise de rendez-vous (Lemcal), téléphone, e-mail.
  document.addEventListener('click', ev => {
    const a = ev.target.closest('a[href]');
    if (!a) return;
    const href = a.getAttribute('href');
    const page = location.pathname;
    if (/lemcal\.com/.test(href)) gtag('event', 'prise_rdv', {link_url: href, page_path: page, transport_type: 'beacon'});
    else if (href.startsWith('tel:')) gtag('event', 'clic_telephone', {numero: href.slice(4), page_path: page, transport_type: 'beacon'});
    else if (href.startsWith('mailto:')) gtag('event', 'clic_email', {adresse: href.slice(7), page_path: page, transport_type: 'beacon'});
  }, true);


  // Réservation confirmée dans l'agenda Lemcal intégré à la page : l'agenda envoie un POST
  // vers app.lemcal.com/api/lemcal/integrations/<utilisateur>/<type de rendez-vous>.
  if (window.fetch) {
    const nativeFetch = window.fetch;
    const BOOKING = /^https:\/\/app\.lemcal\.com\/api\/lemcal\/integrations\/[^/]+\/[^/?]+$/;
    window.fetch = function (input, init) {
      const url = typeof input === 'string' ? input : (input && input.url) || '';
      const method = ((init && init.method) || (input && input.method) || 'GET').toUpperCase();
      const result = nativeFetch.apply(this, arguments);
      if (method === 'POST' && BOOKING.test(url)) {
        result.then(r => { if (r.ok) gtag('event', 'prise_rdv', {mode: 'agenda_integre', page_path: location.pathname, transport_type: 'beacon'}); }).catch(() => {});
      }
      return result;
    };
  }

  if (!read()) show();
})();
