/* Shared template navigation, search, footer and reveal behavior. */
(function () {
  'use strict';
  document.documentElement.classList.remove('no-js');
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const REDUCED = preference.matches;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  function isCurrentPageAnchor(url) {
    return url.origin === location.origin && url.pathname === location.pathname &&
      url.search === location.search && Boolean(url.hash);
  }

  function focusAnchor(url) {
    const target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
    if (target) {
      target.setAttribute('tabindex', '-1');
      target.focus({preventScroll: true});
    }
  }

  function initHeader() {
    const header = $('#header');
    if (!header) return;
    const onScroll = () => header.classList.toggle('is-solid', window.scrollY > 60);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const items = $$('.nav-item');
    const closeAll = except => items.forEach(it => {
      if (it === except) return;
      it.classList.remove('is-open');
      const b = $('.nav-toggle', it); if (b) b.setAttribute('aria-expanded', 'false');
    });
    items.forEach(it => {
      const btn = $('.nav-toggle', it);
      if (!btn) return;
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const open = !it.classList.contains('is-open');
        closeAll(it);
        it.classList.toggle('is-open', open);
        btn.setAttribute('aria-expanded', String(open));
      });
      it.addEventListener('keydown', e => {
        if (e.key === 'Escape' && it.classList.contains('is-open')) {
          it.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false'); btn.focus();
        }
      });
      it.addEventListener('focusout', e => {
        if (window.innerWidth > 1100 && !it.contains(e.relatedTarget)) {
          it.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false');
        }
      });
    });
    document.addEventListener('click', e => { if (!e.target.closest('.nav-item')) closeAll(); });

    const burger = $('#burger');
    function setMobileMenu(open) {
      document.body.classList.toggle('nav-open', open);
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      document.body.style.overflow = open ? 'hidden' : '';
    }
    if (burger) {
      burger.addEventListener('click', () => setMobileMenu(!document.body.classList.contains('nav-open')));
      header.addEventListener('click', e => {
        const link = e.target.closest('a[href]');
        if (!link || !document.body.classList.contains('nav-open')) return;
        const url = new URL(link.href);
        if (isCurrentPageAnchor(url)) {
          setMobileMenu(false);
          closeAll();
          focusAnchor(url);
        }
      });
    }
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && document.body.classList.contains('nav-open')) {
        setMobileMenu(false);
        burger.focus();
      }
    });
  }

  /* ------------------------------------------------------------------------
     SEARCH — runs in the browser against window.SEARCH_INDEX, which
     build_site.py generates from the pages themselves.
     ------------------------------------------------------------------------ */
  function initSearch() {
    const panel = $('#searchPanel'), input = $('#searchInput'), results = $('#searchResults'), opener = $('#searchOpen');
    if (!panel || !input) return;
    const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    function score(r, terms) {
      const t = norm(r.title), x = norm(r.text), k = norm(r.kind);
      let total = 0;
      for (const term of terms) {
        let s = 0;
        if (t === term) s = 120; else if (t.startsWith(term)) s = 80;
        else if (new RegExp('\\b' + reEsc(term)).test(t)) s = 60; else if (t.includes(term)) s = 40;
        if (k.includes(term)) s = Math.max(s, 40);
        if (x.includes(term)) s = Math.max(s, new RegExp('\\b' + reEsc(term)).test(x) ? 22 : 10);
        if (!s) return 0;
        total += s;
      }
      return total + (r.kind === 'Page' ? 8 : 0);
    }
    function mark(str, terms, limit) {
      let out = str;
      if (limit && out.length > limit) {
        const first = terms.map(t => norm(out).indexOf(t)).filter(i => i >= 0).sort((a, b) => a - b)[0] || 0;
        const from = Math.max(0, first - 40);
        out = (from ? '…' : '') + out.slice(from, from + limit) + (out.length > from + limit ? '…' : '');
      }
      out = esc(out);
      terms.forEach(t => { out = out.replace(new RegExp('(' + reEsc(t) + ')', 'ig'), '<mark>$1</mark>'); });
      return out;
    }
    let cursor = -1;
    function render(q) {
      const terms = norm(q).split(/\s+/).filter(t => t.length > 1);
      cursor = -1; input.removeAttribute('aria-activedescendant');
      if (!terms.length) { results.innerHTML = ''; results.classList.remove('is-open'); return; }
      const hits = (window.SEARCH_INDEX || []).map(r => ({ r, s: score(r, terms) }))
        .filter(h => h.s > 0).sort((a, b) => b.s - a.s).slice(0, 8).map(h => h.r);
      results.classList.add('is-open');
      if (!hits.length) {
        results.innerHTML = `<p class="search-empty" role="status">Nothing matches <b>${esc(q)}</b>.<span>Try a service, department or topic.</span></p>`;
        return;
      }
      results.innerHTML = hits.map((r, i) =>
        `<a class="search-hit" role="option" id="hit-${i}" aria-selected="false" href="${r.url}">
           <span class="hit-kind">${esc(r.kind)}</span>
           <span class="hit-main"><b>${mark(r.title, terms)}</b><em>${mark(r.text, terms, 130)}</em></span></a>`).join('') +
        `<p class="search-count" role="status">${hits.length} result${hits.length === 1 ? '' : 's'} · Enter opens the first</p>`;
    }
    function move(step) {
      const items = $$('.search-hit', results); if (!items.length) return;
      if (cursor >= 0) items[cursor].setAttribute('aria-selected', 'false');
      cursor = (cursor + step + items.length) % items.length;
      items[cursor].setAttribute('aria-selected', 'true');
      items[cursor].scrollIntoView({ block: 'nearest' });
      input.setAttribute('aria-activedescendant', items[cursor].id);
    }
    let timer;
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => render(input.value.trim()), 110); });
    input.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      else if (e.key === 'Enter') { const items = $$('.search-hit', results); if (items.length) { e.preventDefault(); items[Math.max(cursor, 0)].click(); } }
    });
    let lastFocus = null;
    const show = () => { lastFocus = document.activeElement; panel.hidden = false; requestAnimationFrame(() => panel.classList.add('is-open')); document.body.style.overflow = 'hidden'; setTimeout(() => input.focus(), 60); };
    const hide = () => { panel.classList.remove('is-open'); document.body.style.overflow = ''; input.value = ''; render(''); setTimeout(() => { panel.hidden = true; }, 300); (lastFocus || opener).focus(); };
    if (opener) opener.addEventListener('click', show);
    $('#searchClose').addEventListener('click', hide);
    panel.addEventListener('click', e => {
      if (e.target === panel) {
        hide();
        return;
      }
      const hit = e.target.closest('.search-hit');
      if (!hit) return;
      const url = new URL(hit.href);
      if (isCurrentPageAnchor(url)) {
        hide();
        focusAnchor(url);
      }
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && panel.classList.contains('is-open')) hide();
      if (e.key === '/' && !panel.classList.contains('is-open') && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) { e.preventDefault(); show(); }
      if (e.key === 'Tab' && panel.classList.contains('is-open')) trap(e, panel);
    });
  }

  function trap(e, root) {
    const f = $$('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])', root).filter(el => el.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function mountRidge() {
    const host = $('#mtnFront'); if (!host) return;
    const d = 'M0,83 C210,83 275,30 500,46 S770,108 1020,94 S1300,48 1511,54 S1760,100 2010,92 S2250,42 2510,46 S2790,83 3022,83 L3022,140 H0 Z';
    const tile = `<svg viewBox="0 0 3022 140" preserveAspectRatio="none" aria-hidden="true"><path fill="var(--c-brand-deep)" d="${d}"/></svg>`;
    host.innerHTML = tile + tile;
  }

  /* ------------------------------------------------------------------------
     SCROLL REVEAL
     ------------------------------------------------------------------------ */
  let io;
  function revealAll(root) {
    const els = $$('.reveal:not(.is-in)', root || document);
    if (!els.length) return;
    if (REDUCED || !('IntersectionObserver' in window)) { els.forEach(el => el.classList.add('is-in')); return; }
    io = io || new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } }),
      { rootMargin: '0px 0px -10% 0px', threshold: 0.06 });
    els.forEach(el => io.observe(el));
  }

  window.HPC = {revealAll, motionOff: () => preference.matches};
  initHeader();
  initSearch();
  mountRidge();
  revealAll();
})();
