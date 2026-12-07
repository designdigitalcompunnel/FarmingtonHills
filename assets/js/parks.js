(function () {
  'use strict';
  const parks = window.HPC_PARKS;
  const steps = [...document.querySelectorAll('.step[data-stop]')];
  const intro = document.querySelector('#journeyIntro');
  const introStep = document.querySelector('.step--intro');
  const rail = document.querySelector('#progressRail');
  const jump = document.querySelector('#jumpList');
  const filter = document.querySelector('#parkFilter');
  const count = document.querySelector('#parkCount');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let active = -2, allowed = parks.map(() => true), scheduled = false;
  const map = window.HPCMap(document.querySelector('#map'), goTo);
  const links = parks.map((park, index) => {
    const a = document.createElement('a');
    a.href = '#' + park.id;
    a.textContent = park.name;
    a.addEventListener('click', e => {e.preventDefault();goTo(index);});
    jump.append(a);
    return a;
  });
  const buttons = parks.map((park, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = index + 1;
    button.setAttribute('aria-label', park.name);
    button.addEventListener('click', () => goTo(index));
    rail.append(button);
    return button;
  });
  function select(index) {
    if (index === active) return;
    active = index;
    const pastIntro = index >= 0;
    intro.classList.toggle('is-past', pastIntro);
    intro.inert = pastIntro;
    rail.classList.toggle('is-hidden', !pastIntro);
    rail.inert = !pastIntro;
    steps.forEach((step, i) => {
      step.classList.toggle('is-active', i === index);
      buttons[i].setAttribute('aria-current', String(i === index));
    });
    map.select(index);
  }
  function syncScroll() {
    scheduled = false;
    const middle = window.innerHeight * .5;
    if (introStep.getBoundingClientRect().bottom > middle) {select(-1);return;}
    const current = steps.findIndex((step,i) => allowed[i] && step.getBoundingClientRect().bottom > middle);
    select(current >= 0 ? current : steps.findLastIndex((step,i) => allowed[i]));
  }
  function goTo(index, writeHash = true) {
    if (!allowed[index]) {filter.value = '';applyFilter();}
    const step = steps[index];
    if (writeHash) history.replaceState(null, '', '#' + parks[index].id);
    window.scrollTo({top: step.offsetTop + document.querySelector('#journey').offsetTop + (step.offsetHeight-innerHeight)/2, behavior: reduce.matches ? 'instant' : 'smooth'});
    step.querySelector('h2').focus({preventScroll:true});
  }
  function applyFilter() {
    allowed = parks.map(park => !filter.value || park.amenities.includes(filter.value));
    steps.forEach((step, i) => {step.hidden = !allowed[i];links[i].hidden = !allowed[i];buttons[i].hidden = !allowed[i];});
    map.filter(allowed);
    const total = allowed.filter(Boolean).length;
    count.textContent = total + (total === 1 ? ' service' : ' services');
    syncScroll();
  }
  filter.value = new URLSearchParams(location.search).get('amenity') || '';
  filter.addEventListener('change', () => {
    const url = new URL(location.href);
    if (filter.value) url.searchParams.set('amenity', filter.value); else url.searchParams.delete('amenity');
    url.hash = '';
    history.replaceState(null, '', url);
    applyFilter();
  });
  window.addEventListener('scroll', () => {
    if (!scheduled) {scheduled = true;requestAnimationFrame(syncScroll);}
  }, {passive:true});
  window.addEventListener('resize', syncScroll);
  window.addEventListener('hashchange', followHash);
  function followHash() {
    const i = parks.findIndex(park => '#' + park.id === location.hash);
    if (i >= 0) goTo(i, false);
  }
  applyFilter();
  if (location.hash) requestAnimationFrame(followHash);
})();
