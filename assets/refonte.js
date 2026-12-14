// Booking links: reset the press before leaving, so the back/forward cache
// saves a black button rather than a transient touch state.
(() => {
  const links = [...document.querySelectorAll(':is(body.mouvement, body.accueil) a:is(.button, .btn)[href="https://app.lemcal.com/@lg-conseil"]')];
  if (!links.length) return;
  let navigationPending = false;
  let timer = 0;
  let firstFrame = 0;
  let secondFrame = 0;
  const resetPress = () => links.forEach(link => link.classList.remove('is-booking-pressed'));
  const reset = () => {
    resetPress();
    clearTimeout(timer);
    cancelAnimationFrame(firstFrame);
    cancelAnimationFrame(secondFrame);
    navigationPending = false;
  };

  for (const link of links) {
    link.addEventListener('pointerdown', event => {
      resetPress();
      if (event.isPrimary && event.button === 0 && !navigationPending) {
        link.classList.add('is-booking-pressed');
      }
    });
    link.addEventListener('lostpointercapture', resetPress);
    link.addEventListener('click', event => {
      resetPress();
      // Keep the normal behavior of modified clicks, downloads and new tabs.
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
          event.shiftKey || event.altKey || link.hasAttribute('download') ||
          (link.target && link.target !== '_self')) return;
      event.preventDefault();
      if (navigationPending) return;
      navigationPending = true;
      const destination = link.href;
      let started = false;
      const navigate = () => {
        if (started || !navigationPending) return;
        started = true;
        clearTimeout(timer);
        cancelAnimationFrame(firstFrame);
        cancelAnimationFrame(secondFrame);
        resetPress();
        window.location.assign(destination);
      };
      // Let a black frame paint before starting the external navigation.
      // The short timeout is a fallback when animation frames are paused.
      firstFrame = requestAnimationFrame(() => {
        secondFrame = requestAnimationFrame(navigate);
      });
      timer = setTimeout(navigate, 120);
    });
  }
  for (const event of ['pointerup', 'pointercancel']) {
    window.addEventListener(event, resetPress, {capture: true, passive: true});
  }
  window.addEventListener('blur', resetPress);
  window.addEventListener('pagehide', reset);
  window.addEventListener('pageshow', reset);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) resetPress();
  });
})();

const nav = document.querySelector('#primary');
const menu = document.querySelector('.menu-button');
const groups = [...document.querySelectorAll('[data-nav-group]')];

function setMenu(open) {
  nav.classList.toggle('is-open', open);
  menu.setAttribute('aria-expanded', String(open));
}

if (nav && menu) {
  menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') === 'false'));
  groups.forEach(group => {
    group.addEventListener('toggle', () => {
      if (group.open) groups.filter(other => other !== group).forEach(other => { other.open = false; });
    });
  });
  document.addEventListener('click', event => {
    if (!nav.contains(event.target) && event.target !== menu) {
      groups.forEach(group => { group.open = false; });
      setMenu(false);
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const active = groups.find(group => group.open);
    if (active) {
      active.open = false;
      active.querySelector('summary').focus();
    } else if (menu.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      menu.focus();
    }
  });
}

const index = document.querySelector('.chapter-index');
if (index) {
  const indexDetails = index.querySelector('details');
  const anchors = [...index.querySelectorAll('a[href^="#"]')];
  const narrow = matchMedia('(max-width:780px)');
  if (narrow.matches) indexDetails.open = false;
  function showChapter(id) {
    const target = document.getElementById(id);
    if (target?.tagName === 'DETAILS') target.open = true;
    anchors.forEach(anchor => {
      if (anchor.hash.slice(1) === id) anchor.setAttribute('aria-current', 'location');
      else anchor.removeAttribute('aria-current');
    });
    return target;
  }
  anchors.forEach(anchor => {
    anchor.addEventListener('click', () => {
      const target = showChapter(anchor.hash.slice(1));
      if (narrow.matches) indexDetails.open = false;
      const heading = target?.querySelector('h2');
      if (heading) {
        heading.setAttribute('tabindex', '-1');
        requestAnimationFrame(() => heading.focus({preventScroll: true}));
      }
    });
  });
  const syncHash = () => {
    const id = location.hash.slice(1);
    const target = id && showChapter(id);
    const openChapter = target?.closest('details.chapter');
    if (openChapter && !openChapter.open) openChapter.open = true;
    if (target) target.scrollIntoView();
  };
  if (location.hash) syncHash();
  window.addEventListener('hashchange', syncHash);
}

// Keep the source formulas, with explicit states for missing/invalid figures.
(() => {
  function number(id) {
    const field = document.getElementById(id);
    const raw = (field?.value || "").replace(/\s/g, "").replace(",", ".");
    const value = /^[+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw) ? Number(raw) : NaN;
    return Number.isFinite(value) && value >= 0 ? value : NaN;
  }
  const euros = x => Math.round(x).toLocaleString('fr-FR').replace(/\s/g, ' ') + ' €';
  const jours = x => Math.round(x).toLocaleString('fr-FR') + ' jours';
  const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
  const bfrForm = document.getElementById('form-bfr');
  if (bfrForm) {
    const calculate = () => {
      const ca=number('b-ca'), stock=number('b-stock'), clients=number('b-clients'), suppliers=number('b-fournisseurs');
      if (![stock,clients,suppliers].every(Number.isFinite)) {
        set('b-res','—'); set('b-jours','Renseignez les stocks, créances et dettes avec des montants valides.'); return;
      }
      const bfr=stock+clients-suppliers;
      set('b-res',euros(bfr));
      set('b-jours',Number.isFinite(ca)&&ca>0 ? 'soit '+jours(bfr/ca*365)+' de chiffre d’affaires' : 'Saisissez un chiffre d’affaires positif pour obtenir le nombre de jours.');
    };
    bfrForm.addEventListener('input',calculate); calculate();
  }
  const thresholdForm = document.getElementById('form-seuil');
  if (thresholdForm) {
    const calculate = () => {
      const ca=number('s-ca'), cv=number('s-cv'), cf=number('s-cf');
      if (![ca,cv,cf].every(Number.isFinite)||ca<=0) {
        set('s-taux','—'); set('s-res','—'); set('s-date','Renseignez les trois montants, avec un chiffre d’affaires strictement positif.'); return;
      }
      const rate=(ca-cv)/ca;
      set('s-taux',(rate*100).toLocaleString('fr-FR',{maximumFractionDigits:1})+' %');
      if(rate<=0) {
        set('s-res','Non calculable'); set('s-date','Le taux de marge sur coûts variables doit être positif.'); return;
      }
      const threshold=cf/rate;
      set('s-res',euros(threshold));
      set('s-date','atteint au bout de '+jours(threshold/ca*365)+' d’activité');
    };
    thresholdForm.addEventListener('input',calculate); calculate();
  }
})();

// On small screens a long table of contents should not delay the reading.
if (document.body.classList.contains('editorial')) {
  const toc = document.querySelector('.cession-toc details');
  if (toc) {
    const compact = matchMedia('(max-width:780px)');
    if (compact.matches) toc.open = false;
    for (const link of toc.querySelectorAll('a[href^="#"]')) {
      link.addEventListener('click', () => { if (compact.matches) toc.open = false; });
    }
  }
}

if (document.body.classList.contains('mouvement')) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const progress = document.createElement('div');
  progress.className = 'motion-progress';
  progress.setAttribute('aria-hidden', 'true');
  const progressFill = document.createElement('span');
  progress.append(progressFill);
  document.body.prepend(progress);
  const scene = document.querySelector('.scroll-scene');
  const sceneInner = document.querySelector('.scroll-scene-inner');
  const words = [...document.querySelectorAll('[data-scroll-word]')];
  const pageTitle = document.querySelector('.page-hero h1');
  const pageHero = document.querySelector('.page-hero');
  const sectionTitles = [...document.querySelectorAll('.chapter h2, .home-block h2, .contenu > h2')];
  let frameScheduled = false;

  function updateScroll() {
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const fraction = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
    progressFill.style.transform = 'scaleX(' + fraction + ')';
    const phase = reducedMotion.matches ? 0 : fraction;
    const channel = (start, end) => Math.round(start + (end - start) * phase);
    const red = channel(255, 19);
    const green = channel(255, 16);
    const blue = channel(255, 24);
    const linear = value => {
      const color = value / 255;
      return color <= .04045 ? color / 12.92 : ((color + .055) / 1.055) ** 2.4;
    };
    const luminance = .2126 * linear(red) + .7152 * linear(green) + .0722 * linear(blue);
    const darkText = (luminance + .05) / .05 >= 1.05 / (luminance + .05);
    const ink = darkText ? '#000000' : '#ffffff';
    const background = 'rgb(' + red + ',' + green + ',' + blue + ')';
    const main = document.querySelector('#contenu');
    main.style.setProperty('--reading-bg', background);
    main.style.setProperty('--reading-ink', ink);
    main.style.setProperty('--reading-line', darkText ? '#00000055' : '#ffffff77');
    if (scene && sceneInner) {
      const introPhase = reducedMotion.matches ? 0 : Math.min(1, Math.max(0, -scene.getBoundingClientRect().top / Math.max(1, scene.offsetHeight)));
      sceneInner.style.setProperty('--headline-scale', 1 - introPhase * .07);
      sceneInner.style.setProperty('--headline-shift', (introPhase * 12) + 'px');
      const current = Math.min(words.length - 1, Math.floor(introPhase * words.length));
      words.forEach((word, index) => word.classList.toggle('is-current', !reducedMotion.matches && index === current));
    }
    if (pageTitle && pageHero) {
      const rect = pageHero.getBoundingClientRect();
      const titlePhase = reducedMotion.matches ? 0 : Math.min(1, Math.max(0, -rect.top / Math.max(1, rect.height)));
      pageTitle.style.setProperty('--page-title-shift', (titlePhase * 8) + 'px');
      pageTitle.style.setProperty('--page-title-scale', 1 - titlePhase * .07);
    }
    for (const title of sectionTitles) {
      const position = title.getBoundingClientRect().top / Math.max(1, window.innerHeight);
      const phase = reducedMotion.matches ? 1 : Math.max(0, Math.min(1, 1 - position));
      title.style.setProperty('--section-title-shift', ((1 - phase) * 10) + 'px');
    }
    frameScheduled = false;
  }

  function scheduleScroll() {
    if (frameScheduled) return;
    frameScheduled = true;
    window.requestAnimationFrame(updateScroll);
  }

  window.addEventListener('scroll', scheduleScroll, {passive: true});
  window.addEventListener('resize', scheduleScroll);
  document.addEventListener('toggle', scheduleScroll, true);
  reducedMotion.addEventListener('change', scheduleScroll);
  scheduleScroll();

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        if (!reducedMotion.matches) entry.target.classList.add('motion-revealed');
        observer.unobserve(entry.target);
      });
    }, {threshold: 0.12});
    document.querySelectorAll('.motion-opening-grid, .mouvement .home-block, .motion-people-heading, .mouvement .chapter, .mouvement .page-body > .contenu')
      .forEach(element => observer.observe(element));
  }
}
