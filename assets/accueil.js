(() => {
  const contents = [...document.querySelectorAll('.cession-toc a')].map(link => ({
    link, section: document.getElementById(link.hash.slice(1))
  })).filter(item => item.section);
  let activeChapter, frame=0;
  function paint() {
    frame=0; let current;
    for(const item of contents) if(item.section.getBoundingClientRect().top <= document.documentElement.clientHeight*.32) current=item;
    if(current!==activeChapter){activeChapter?.link.removeAttribute('aria-current');current?.link.setAttribute('aria-current','location');activeChapter=current;}
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(paint);}
  document.querySelectorAll('.creation-index a').forEach(a=>a.addEventListener('click',()=>{const details=a.closest('details');if(details)details.open=false;}));
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule);
  paint();
})();

document.querySelectorAll('[data-booking-demo]').forEach(calendar => {
  const monthLabel = calendar.querySelector('[data-month-label]');
  const dayGrid = calendar.querySelector('[data-booking-days]');
  const dateLabel = calendar.querySelector('[data-booking-date]');
  const slotList = calendar.querySelector('[data-booking-slots]');
  const status = calendar.querySelector('[data-booking-status]');
  const monthControls = [...calendar.querySelectorAll('[data-month-change]')];
  const monthFormat = new Intl.DateTimeFormat('fr-FR', {month: 'long', year: 'numeric'});
  const dateFormat = new Intl.DateTimeFormat('fr-FR', {weekday: 'long', day: 'numeric', month: 'long'});
  const weekdays = ['Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.', 'Dim.'];
  const initialDate = new Date();
  initialDate.setHours(0, 0, 0, 0);
  const finalMonth = 2;
  let monthOffset = 0;

  function chooseDay(button, date) {
    dayGrid.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-pressed', 'true');
    dateLabel.textContent = 'Horaires d’exemple du ' + dateFormat.format(date);
    slotList.replaceChildren();
    status.textContent = '';
    const times = date.getDay() === 3 ? ['10 h 00', '11 h 30'] : ['9 h 30', '14 h 00', '16 h 30'];
    for (const time of times) {
      const slot = document.createElement('button');
      slot.type = 'button';
      slot.textContent = time;
      slot.setAttribute('aria-pressed', 'false');
      slot.addEventListener('click', () => {
        slotList.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
        slot.setAttribute('aria-pressed', 'true');
        status.textContent = 'Créneau de démonstration sélectionné à ' + time + '. Aucune réservation.';
      });
      slotList.append(slot);
    }
  }

  function showMonth() {
    const first = new Date(initialDate.getFullYear(), initialDate.getMonth() + monthOffset, 1);
    const skip = (first.getDay() + 6) % 7;
    const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    monthLabel.textContent = monthFormat.format(first);
    monthControls[0].setAttribute('aria-disabled', String(monthOffset === 0));
    monthControls[1].setAttribute('aria-disabled', String(monthOffset === finalMonth));
    dayGrid.replaceChildren();
    slotList.replaceChildren();
    status.textContent = '';
    dateLabel.textContent = 'Sélectionnez un jour pour voir les horaires d’exemple.';

    for (const weekday of weekdays) {
      const label = document.createElement('abbr');
      label.textContent = weekday;
      label.setAttribute('aria-hidden', 'true');
      dayGrid.append(label);
    }
    for (let i = 0; i < skip; i++) {
      const space = document.createElement('span');
      space.setAttribute('aria-hidden', 'true');
      dayGrid.append(space);
    }
    let firstExample;
    for (let day = 1; day <= lastDay; day++) {
      const date = new Date(first.getFullYear(), first.getMonth(), day);
      const weekday = date.getDay();
      const hasExamples = date >= initialDate && weekday >= 2 && weekday <= 4;
      const cell = document.createElement(hasExamples ? 'button' : 'span');
      cell.textContent = day;
      if (hasExamples) {
        cell.type = 'button';
        cell.setAttribute('aria-label', dateFormat.format(date) + ', créneaux fictifs');
        cell.setAttribute('aria-pressed', 'false');
        cell.addEventListener('click', () => chooseDay(cell, date));
        if (!firstExample) firstExample = {cell, date};
      }
      dayGrid.append(cell);
    }
    if (firstExample) {
      chooseDay(firstExample.cell, firstExample.date);
    } else {
      dateLabel.textContent = 'Affichez le mois suivant pour essayer un créneau.';
    }
  }

  monthControls.forEach(control => control.addEventListener('click', () => {
    if (control.getAttribute('aria-disabled') === 'true') return;
    monthOffset += Number(control.dataset.monthChange);
    showMonth();
  }));
  showMonth();
  calendar.hidden = false;
});

document.querySelectorAll('[data-cession-tabs]').forEach(group => {
  const controls = group.querySelector('.cession-tab-controls');
  const tabs = [...controls.querySelectorAll('button')];
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
  controls.setAttribute('role', 'tablist');
  tabs.forEach(tab => tab.setAttribute('role', 'tab'));
  panels.forEach(panel => panel.setAttribute('role', 'tabpanel'));
  group.classList.add('is-ready');

  function show(index) {
    tabs.forEach((tab, i) => {
      const current = i === index;
      tab.tabIndex = current ? 0 : -1;
      tab.setAttribute('aria-selected', String(current));
      panels[i].hidden = !current;
    });
  }

  function showLinkedPanel() {
    const index = panels.findIndex(panel => '#' + panel.id === location.hash);
    if (index < 0) return false;
    show(index);
    panels[index].scrollIntoView();
    return true;
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => show(i));
    tab.addEventListener('keydown', event => {
      const indexes = {ArrowLeft: (i + tabs.length - 1) % tabs.length,
        ArrowRight: (i + 1) % tabs.length, Home: 0, End: tabs.length - 1};
      const next = indexes[event.key];
      if (typeof next !== 'number') return;
      event.preventDefault();
      show(next);
      tabs[next].focus();
    });
  });

  if (!showLinkedPanel()) show(0);
  controls.hidden = false;
  window.addEventListener('hashchange', showLinkedPanel);
});

document.querySelectorAll('[data-mission-orbit]').forEach(orbit => {
  const controls = [...orbit.querySelectorAll('[data-mission-family]')];
  const panels = [...orbit.querySelectorAll('[data-family-panel]')];
  if (!controls.length || controls.length !== panels.length) return;
  const tracer = orbit.querySelector('.orbit-tracer');
  const spokes = [...orbit.querySelectorAll('[data-orbit-spoke]')];
  let angle = 0;
  let selected = 0;
  function select(index) {
    // Rotate via the shortest arc, including from the last stage to the first.
    const delta = ((index - selected + 3) % 3);
    angle += (delta === 2 ? -1 : delta) * 120;
    selected = index;
    if (tracer) tracer.style.transform = 'rotate(' + angle + 'deg)';
    spokes.forEach((spoke, i) => spoke.classList.toggle('is-current', index === i));
    controls.forEach((control, i) => control.setAttribute('aria-expanded', String(index === i)));
    panels.forEach((panel, i) => { panel.hidden = index !== i; });
  }
  orbit.classList.add('is-enhanced');
  controls.forEach((control, i) => control.addEventListener('click', () => select(i)));
  select(0);
});

document.querySelectorAll('[data-creation-steps]').forEach(grid => {
  const controls = [...grid.querySelectorAll('[data-creation-step]')];
  const panels = [...grid.querySelectorAll('[data-step-detail]')];
  if (!controls.length || controls.length !== panels.length) return;
  grid.classList.add('is-enhanced');
  panels.forEach(panel => panel.hidden = true);
  controls.forEach((control, i) => {
    control.addEventListener('click', () => {
      const expanded = control.getAttribute('aria-expanded') === 'true';
      controls.forEach((button, j) => {
        const active = j === i && !expanded;
        button.setAttribute('aria-expanded', String(active));
        panels[j].hidden = !active;
      });
    });
  });
});

// Mobile signals: a short list of accessible disclosures, not six large
// stacked panels. The same heading, icon and prose are reused on desktop.
// Without scripting, all descriptions remain visible in the lighter list.
document.querySelectorAll('.alert-grid').forEach(grid => {
  const narrow = matchMedia('(max-width: 780px)');
  const entries = [...grid.children].map(item => {
    const heading = item.querySelector('h3');
    const detail = item.querySelector('.alert-description');
    if (!heading || !detail) return null;
    const control = document.createElement('button');
    control.type = 'button';
    control.className = 'alert-disclosure';
    control.setAttribute('aria-controls', detail.id);
    let expanded = false;
    function show() {
      control.setAttribute('aria-expanded', String(expanded));
      detail.hidden = narrow.matches && !expanded;
    }
    control.addEventListener('click', () => { expanded = !expanded; show(); });
    function adapt() {
      if (narrow.matches) {
        if (!heading.contains(control)) {
          control.append(...heading.childNodes);
          heading.append(control);
        }
      } else if (heading.contains(control)) {
        control.replaceWith(...control.childNodes);
      }
      show();
    }
    return {adapt};
  }).filter(Boolean);
  function adapt() {
    grid.classList.toggle('alerts-disclosed', narrow.matches);
    entries.forEach(entry => entry.adapt());
  }
  adapt();
  narrow.addEventListener('change', adapt);
});
