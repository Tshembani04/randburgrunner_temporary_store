/* Randburg Runner theme — core behaviour (no dependencies). */
(() => {
  'use strict';
  const RR = window.RR || {};
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const store = {
    get(key, fallback) { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; } },
    set(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* storage unavailable */ } }
  };
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover = window.matchMedia('(hover: hover)').matches;

  function toast(msg) {
    const t = $('[data-toast]'); if (!t) return;
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast.timer); toast.timer = setTimeout(() => { t.hidden = true; }, 3200);
  }
  function money(cents) {
    const fmt = (RR.settings && RR.settings.moneyFormat) || 'R {{amount}}';
    const amount = (cents / 100).toFixed(2);
    const withSep = (n, sep, dec) => { const [a, b] = n.split('.'); return a.replace(/\B(?=(\d{3})+(?!\d))/g, sep) + (b ? dec + b : ''); };
    return fmt.replace(/\{\{\s*(\w+)\s*\}\}/, (_, k) => {
      if (k === 'amount_no_decimals') return withSep(Math.round(cents / 100).toString(), ' ', '.');
      if (k === 'amount_with_comma_separator') return withSep(amount, '.', ',');
      if (k === 'amount_with_space_separator') return withSep(amount, ' ', ',');
      return withSep(amount, ',', '.');
    });
  }
  RR.toast = toast; RR.money = money; RR.store = store;

  /* ---------- UK / US size system ---------- */
  const Units = {
    get() { return store.get('rr-unit', (RR.settings && RR.settings.defaultUnit) || 'UK'); },
    set(u) { store.set('rr-unit', u); this.apply(); document.dispatchEvent(new CustomEvent('rr:unit', { detail: u })); },
    apply(root = document) {
      const u = this.get();
      $$('[data-unit-toggle] [data-unit]', root).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.unit === u)));
      $$('[data-size-label]', root).forEach(el => {
        const uk = el.dataset.uk, us = el.dataset.us;
        if (u === 'US' && us) { el.textContent = (el.dataset.prefix ? 'US ' : '') + us; el.removeAttribute('title'); }
        else { el.textContent = (el.dataset.prefix ? 'UK ' : '') + uk; if (u === 'US' && !us) el.title = 'US size not confirmed for this model — shown in UK'; }
      });
      $$('[data-unit-name]', root).forEach(el => { el.textContent = u; });
    }
  };
  RR.Units = Units;
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-unit-toggle] [data-unit]');
    if (b) Units.set(b.dataset.unit);
  });

  /* ---------- drawers (cart, mobile menu, filters) ---------- */
  let lastFocus = null;
  function openDrawer(el) {
    if (!el) return;
    lastFocus = document.activeElement;
    const ov = $('[data-drawer-overlay]');
    el.hidden = false; if (ov) ov.hidden = false;
    requestAnimationFrame(() => el.classList.add('is-open'));
    document.body.style.overflow = 'hidden';
    const f = el.querySelector('button, a, input'); if (f) f.focus();
  }
  function closeDrawers() {
    $$('.drawer.is-open').forEach(d => { d.classList.remove('is-open'); setTimeout(() => { d.hidden = true; }, 250); });
    const ov = $('[data-drawer-overlay]'); if (ov) ov.hidden = true;
    document.body.style.overflow = '';
    if (lastFocus) lastFocus.focus();
  }
  RR.openDrawer = openDrawer; RR.closeDrawers = closeDrawers;
  document.addEventListener('click', e => {
    if (e.target.closest('[data-drawer-close], [data-drawer-overlay]')) closeDrawers();
    const opener = e.target.closest('[data-drawer-open]');
    if (opener) { e.preventDefault(); openDrawer(document.getElementById(opener.dataset.drawerOpen)); }
    const cartLink = e.target.closest('[data-cart-link]');
    if (cartLink && $('[data-cart-drawer]') && !document.body.classList.contains('template-cart')) { e.preventDefault(); openDrawer($('[data-cart-drawer]')); }
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    closeDrawers(); closeMega(); closeQuickShop(); closePredictive();
  });

  /* ---------- mega menus & Brands spotlight ---------- */
  let megaTimer = null;
  function closeMega(except) {
    $$('[data-mega-trigger]').forEach(t => { if (t !== except) { t.setAttribute('aria-expanded', 'false'); const p = document.getElementById(t.getAttribute('aria-controls')); if (p) p.hidden = true; } });
  }
  function openMega(t) {
    closeMega(t); closePredictive();
    t.setAttribute('aria-expanded', 'true');
    const p = document.getElementById(t.getAttribute('aria-controls')); if (p) p.hidden = false;
  }
  $$('[data-mega-trigger]').forEach(t => {
    t.addEventListener('click', () => (t.getAttribute('aria-expanded') === 'true' ? closeMega() : openMega(t)));
    if (canHover) t.addEventListener('mouseenter', () => { clearTimeout(megaTimer); megaTimer = setTimeout(() => openMega(t), 80); });
  });
  $$('[data-nav-plain]').forEach(a => a.addEventListener('mouseenter', () => closeMega()));
  const navArea = $('[data-nav-area]');
  if (navArea && canHover) navArea.addEventListener('mouseleave', () => { clearTimeout(megaTimer); megaTimer = setTimeout(() => closeMega(), 150); });
  document.addEventListener('click', e => { if (!e.target.closest('[data-nav-area]')) closeMega(); });
  function showSpot(link) {
    const wrap = link.closest('[data-brands]'); if (!wrap) return;
    $$('[data-brand-link]', wrap).forEach(l => l.setAttribute('aria-current', String(l === link)));
    $$('[data-brand-spot]', wrap).forEach(s => { s.hidden = s.dataset.brandSpot !== link.dataset.brandLink; });
    $$('[data-brand-cats]', wrap).forEach(s => { s.hidden = s.dataset.brandCats !== link.dataset.brandLink; });
  }
  $$('[data-brand-link]').forEach(l => { l.addEventListener('mouseenter', () => showSpot(l)); l.addEventListener('focus', () => showSpot(l)); });

  /* ---------- predictive search ---------- */
  let searchCtl = null;
  function closePredictive() { $$('[data-predictive-results]').forEach(r => { r.hidden = true; }); $$('[data-predictive-input]').forEach(i => i.setAttribute('aria-expanded', 'false')); }
  $$('[data-predictive-input]').forEach(input => {
    const results = input.closest('[data-predictive]').querySelector('[data-predictive-results]');
    let timer = null;
    const run = async () => {
      const q = input.value.trim();
      if (q.length < 2) { results.innerHTML = results.dataset.emptyHtml || ''; results.hidden = !results.innerHTML.trim(); return; }
      if (searchCtl) searchCtl.abort();
      searchCtl = new AbortController();
      try {
        const url = `${RR.routes.predictiveSearch}?q=${encodeURIComponent(q)}&section_id=predictive-search&resources[type]=product,collection,page,article,query&resources[limit]=4&resources[options][unavailable_products]=last&resources[options][fields]=title,product_type,variants.title,vendor,tag`;
        const res = await fetch(url, { signal: searchCtl.signal });
        if (!res.ok) throw new Error(res.status);
        const html = await res.text();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const inner = doc.querySelector('[data-predictive-section]');
        results.innerHTML = inner ? inner.innerHTML : '';
        results.hidden = false; input.setAttribute('aria-expanded', 'true');
        Units.apply(results);
      } catch (err) { if (err.name !== 'AbortError') { results.hidden = true; } }
    };
    if (!results.dataset.emptyHtml) results.dataset.emptyHtml = results.innerHTML;
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 200); });
    input.addEventListener('focus', () => { closeMega(); if (input.value.trim().length < 2) { results.innerHTML = results.dataset.emptyHtml; results.hidden = !results.innerHTML.trim(); } else run(); });
    results.addEventListener('click', e => {
      const fill = e.target.closest('[data-search-fill]');
      if (fill) { e.preventDefault(); input.value = fill.dataset.searchFill; input.focus(); run(); }
      if (e.target.closest('[data-predictive-close]')) closePredictive();
    });
  });
  document.addEventListener('click', e => { if (!e.target.closest('[data-predictive]')) closePredictive(); });

  /* ---------- hero carousel + Shop the Look ---------- */
  $$('[data-hero]').forEach(hero => {
    const slides = $$('[data-slide]', hero), dots = $$('[data-dot]', hero);
    if (!slides.length) return;
    let i = 0, timer = null, paused = reduceMotion, hold = false;
    const delay = (parseInt(hero.dataset.autoplay, 10) || 0) * 1000;
    const pauseBtn = $('[data-hero-pause]', hero);
    const go = (n) => {
      $$('[data-look].is-open', hero).forEach(l => setLook(l, false));
      i = (n + slides.length) % slides.length;
      slides.forEach((s, k) => { s.classList.toggle('is-active', k === i); s.setAttribute('aria-hidden', String(k !== i)); s.inert = k !== i; });
      dots.forEach((d, k) => d.setAttribute('aria-current', String(k === i)));
    };
    const tick = () => { clearInterval(timer); if (delay && !paused && slides.length > 1) timer = setInterval(() => { if (!hold) go(i + 1); }, delay); };
    $('[data-prev]', hero) && $('[data-prev]', hero).addEventListener('click', () => go(i - 1));
    $('[data-next]', hero) && $('[data-next]', hero).addEventListener('click', () => go(i + 1));
    dots.forEach((d, k) => d.addEventListener('click', () => go(k)));
    if (pauseBtn) {
      if (!delay || slides.length < 2) pauseBtn.hidden = true;
      const label = () => { pauseBtn.textContent = paused ? pauseBtn.dataset.playLabel : pauseBtn.dataset.pauseLabel; pauseBtn.setAttribute('aria-pressed', String(paused)); };
      pauseBtn.addEventListener('click', () => { paused = !paused; label(); tick(); }); label();
    }
    hero.addEventListener('mouseenter', () => { hold = true; }); hero.addEventListener('mouseleave', () => { hold = false; });
    hero.addEventListener('focusin', () => { hold = true; }); hero.addEventListener('focusout', () => { hold = false; });
    function setLook(look, open) {
      look.classList.toggle('is-open', open);
      const btn = $('[data-look-toggle]', look), cards = $('[data-look-cards]', look);
      if (btn) btn.setAttribute('aria-expanded', String(open));
      if (cards) cards.hidden = !open;
      hold = open || hold;
    }
    $$('[data-look]', hero).forEach(look => {
      const btn = $('[data-look-toggle]', look);
      btn.addEventListener('click', () => setLook(look, !look.classList.contains('is-open')));
      if (canHover) { look.addEventListener('mouseenter', () => setLook(look, true)); look.addEventListener('mouseleave', () => setLook(look, false)); }
      look.addEventListener('focusin', () => setLook(look, true));
      look.addEventListener('focusout', e => { if (!look.contains(e.relatedTarget)) setLook(look, false); });
    });
    go(0); tick();
  });

  /* ---------- tabs ---------- */
  $$('[data-tabs]').forEach(wrap => {
    const tabs = $$('[role="tab"]', wrap);
    const select = (t) => tabs.forEach(x => { const on = x === t; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; const p = document.getElementById(x.getAttribute('aria-controls')); if (p) p.hidden = !on; });
    tabs.forEach((t, k) => {
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const n = tabs[(k + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]; select(n); n.focus(); } });
    });
  });

  /* ---------- carousels with buttons ---------- */
  $$('[data-scroller-wrap]').forEach(w => {
    const sc = $('[data-scroller]', w); if (!sc) return;
    const step = () => sc.clientWidth * 0.8;
    $('[data-scroll-prev]', w) && $('[data-scroll-prev]', w).addEventListener('click', () => sc.scrollBy({ left: -step(), behavior: reduceMotion ? 'auto' : 'smooth' }));
    $('[data-scroll-next]', w) && $('[data-scroll-next]', w).addEventListener('click', () => sc.scrollBy({ left: step(), behavior: reduceMotion ? 'auto' : 'smooth' }));
  });

  /* ---------- product cards: swatches, wishlist ---------- */
  document.addEventListener('click', e => {
    const sw = e.target.closest('[data-swatch]');
    if (sw) {
      const card = sw.closest('[data-product-card]');
      $$('[data-swatch]', card).forEach(s => s.setAttribute('aria-pressed', String(s === sw)));
      const img = $('[data-card-image] img.is-main', card);
      if (img && sw.dataset.image) { img.removeAttribute('srcset'); img.src = sw.dataset.image; }
      if (sw.dataset.variantUrl) $$('[data-card-link]', card).forEach(a => { a.href = sw.dataset.variantUrl; });
    }
    const wish = e.target.closest('[data-wishlist]');
    if (wish) {
      const list = store.get('rr-wishlist', []); const h = wish.dataset.wishlist;
      const on = !list.includes(h);
      store.set('rr-wishlist', on ? [...list, h] : list.filter(x => x !== h));
      syncWishlist(); toast(on ? 'Saved to your wishlist on this device' : 'Removed from wishlist');
    }
  });
  function syncWishlist() {
    const list = store.get('rr-wishlist', []);
    $$('[data-wishlist]').forEach(b => { const on = list.includes(b.dataset.wishlist); b.setAttribute('aria-pressed', String(on)); const svg = b.querySelector('svg'); if (svg) svg.style.fill = on ? 'currentColor' : 'none'; });
  }

  /* ---------- compare ---------- */
  const Compare = {
    list() { return store.get('rr-compare', []); },
    save(l) { store.set('rr-compare', l); this.sync(); },
    toggle(handle, title) {
      const l = this.list();
      if (l.find(x => x.handle === handle)) return this.save(l.filter(x => x.handle !== handle));
      if (l.length >= ((RR.settings && RR.settings.compareMax) || 3)) { toast('You can compare up to 3 shoes. Remove one first.'); this.sync(); return; }
      this.save([...l, { handle, title }]);
    },
    sync() {
      const l = this.list();
      $$('[data-compare-toggle]').forEach(c => { c.checked = !!l.find(x => x.handle === c.dataset.compareToggle); });
      const tray = $('[data-compare-tray]');
      if (tray) {
        tray.hidden = l.length === 0 || document.body.classList.contains('template-compare');
        $('[data-compare-count]', tray).textContent = l.length;
        $('[data-compare-names]', tray).textContent = l.map(x => x.title).join(' · ');
      }
      document.dispatchEvent(new CustomEvent('rr:compare', { detail: l }));
    }
  };
  RR.Compare = Compare;
  document.addEventListener('change', e => { const c = e.target.closest('[data-compare-toggle]'); if (c) Compare.toggle(c.dataset.compareToggle, c.dataset.compareTitle); });
  document.addEventListener('click', e => {
    if (e.target.closest('[data-compare-clear]')) Compare.save([]);
    const add = e.target.closest('[data-compare-add]');
    if (add) { Compare.toggle(add.dataset.compareAdd, add.dataset.compareTitle); }
  });

  /* ---------- cart ---------- */
  async function refreshCartDrawer(sectionsHtml) {
    let html = sectionsHtml && sectionsHtml['cart-drawer'];
    if (!html) { const r = await fetch(`${RR.routes.root}?section_id=cart-drawer`); html = await r.text(); }
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const body = doc.querySelector('[data-cart-drawer-body]');
    if (body && $('[data-cart-drawer-body]')) $('[data-cart-drawer-body]').innerHTML = body.innerHTML;
    const sub = doc.querySelector('[data-cart-subtotal]');
    if (sub) $$('[data-cart-subtotal]').forEach(s => { s.innerHTML = sub.innerHTML; });
    const count = doc.querySelector('[data-cart-count]');
    if (count) $$('[data-cart-count]').forEach(c => { c.textContent = count.textContent; c.hidden = count.textContent.trim() === '0'; });
  }
  async function addToCart(items) {
    const res = await fetch(`${RR.routes.cartAdd}.js`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ items, sections: 'cart-drawer', sections_url: window.location.pathname }) });
    const data = await res.json();
    if (!res.ok || data.status) throw new Error(data.description || data.message || RR.strings.error);
    await refreshCartDrawer(data.sections);
    return data;
  }
  RR.addToCart = addToCart;
  async function changeLine(payload) {
    const res = await fetch(`${RR.routes.cartChange}.js`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(payload) });
    if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(d.description || RR.strings.error); }
    return res.json();
  }
  document.addEventListener('click', async e => {
    const btn = e.target.closest('[data-line-qty], [data-line-remove]');
    if (!btn) return;
    e.preventDefault();
    const line = parseInt(btn.dataset.line, 10);
    let quantity = 0;
    if (btn.hasAttribute('data-line-qty')) quantity = Math.max(0, parseInt(btn.dataset.qty, 10));
    btn.classList.add('is-loading');
    try { await changeLine({ line, quantity }); window.location.reload(); }
    catch (err) { btn.classList.remove('is-loading'); toast(err.message); }
  });
  document.addEventListener('change', async e => {
    const r = e.target.closest('[data-who-for]');
    if (!r) return;
    const wrap = r.closest('[data-line-props]');
    let props = {};
    try { props = JSON.parse(wrap.dataset.lineProps || '{}'); } catch (err) { props = {}; }
    props['For'] = r.value;
    try { await changeLine({ line: parseInt(wrap.dataset.line, 10), quantity: parseInt(wrap.dataset.qty, 10), properties: props }); toast('Saved: ' + r.value); wrap.dataset.lineProps = JSON.stringify(props); }
    catch (err) { toast(err.message); }
  });

  /* ---------- product form (PDP + Quick Shop) ---------- */
  class ProductForm {
    constructor(root) {
      this.root = root;
      const json = $('[data-product-json]', root);
      this.data = JSON.parse(json.textContent);
      this.sizeIndex = this.data.sizeIndex; // 0-based or -1
      this.form = $('form[data-add-form]', root);
      this.idInput = $('input[name="id"]', this.form);
      this.addBtn = $('[data-add-button]', root);
      this.status = $('[data-stock-status]', root);
      this.note = $('[data-size-note]', root);
      this.notify = $('[data-notify]', root);
      root.addEventListener('change', e => { if (e.target.matches('[data-option]')) this.update(true); });
      this.form.addEventListener('submit', e => this.submit(e));
      document.addEventListener('rr:unit', () => this.update(false));
      this.update(false);
    }
    selected() {
      const vals = [];
      for (let p = 0; p < this.data.optionCount; p++) {
        const c = $(`[data-option="${p}"]:checked`, this.root);
        vals.push(c ? c.value : null);
      }
      return vals;
    }
    find(vals) { return this.data.variants.find(v => v.options.every((o, k) => vals[k] === null || vals[k] === o)); }
    exact(vals) { return vals.every(v => v !== null) ? this.data.variants.find(v => v.options.every((o, k) => vals[k] === o)) : null; }
    update(userChanged) {
      const vals = this.selected();
      // availability of each option value given the other current choices (exact size × width × colour intersection)
      for (let p = 0; p < this.data.optionCount; p++) {
        $$(`[data-option="${p}"]`, this.root).forEach(inp => {
          const test = vals.slice(); test[p] = inp.value;
          const ok = this.data.variants.some(v => v.available && v.options.every((o, k) => test[k] === null || test[k] === o));
          const label = inp.closest('.selector');
          label.classList.toggle('is-unavailable', !ok);
          const sr = $('[data-sr-state]', label); if (sr) sr.textContent = ok ? '' : ' — ' + RR.strings.soldOut;
          if (p === this.sizeIndex) {
            const anyWithSize = this.data.variants.find(v => v.options[p] === inp.value && v.us);
            const lab = $('[data-size-label]', label);
            if (lab && anyWithSize) lab.dataset.us = anyWithSize.us;
          }
        });
      }
      Units.apply(this.root);
      const v = this.exact(vals);
      const sizeMissing = this.sizeIndex > -1 && vals[this.sizeIndex] === null;
      if (this.notify) this.notify.hidden = true;
      if (sizeMissing) {
        this.setButton(false, RR.strings.selectSize);
        this.setStatus('', '');
        if (this.note) this.note.textContent = this.note.dataset.default || '';
      } else if (!v) {
        this.setButton(false, RR.strings.unavailable);
        this.setStatus(this.root.dataset.textUnavailable || 'This combination is not made', 'is-bad');
      } else {
        this.idInput.value = v.id;
        this.setButton(v.available, v.available ? RR.strings.addToBag : RR.strings.soldOut);
        this.setStatus(v.available ? (this.root.dataset.textInStock || 'In stock') : (this.root.dataset.textSoldOut || 'Sold out in this size, width and colour'), v.available ? 'is-ok' : 'is-bad');
        if (!v.available && this.notify) { this.notify.hidden = false; const f = $('[name="contact[body]"]', this.notify); if (f) f.value = `Back-in-stock request: ${this.data.title} — ${v.title} (SKU ${v.sku || 'n/a'})`; }
        if (this.note && this.sizeIndex > -1) {
          const uk = v.options[this.sizeIndex];
          this.note.textContent = v.us ? `Selected UK ${uk} = US ${v.us} · same shoe, same SKU` : `Selected UK ${uk}. US equivalent not yet confirmed for this model.`;
        }
        this.updatePrice(v);
        if (userChanged && v.media) document.dispatchEvent(new CustomEvent('rr:media', { detail: { id: v.media, root: this.root } }));
        if (userChanged && this.root.dataset.updateUrl === 'true') { const u = new URL(window.location.href); u.searchParams.set('variant', v.id); history.replaceState({}, '', u); }
      }
      if (userChanged && !sizeMissing && !v) { /* keep selection but nothing purchasable */ }
    }
    updatePrice(v) {
      const el = $('[data-price]', this.root); if (!el) return;
      if (v.compare_at_price > v.price) el.innerHTML = `<span class="t-price price__sale">${money(v.price)}</span><s class="price__was">${money(v.compare_at_price)}</s><span class="price__save">Save ${money(v.compare_at_price - v.price)}</span>`;
      else el.innerHTML = `<span class="t-price">${money(v.price)}</span>`;
    }
    setButton(enabled, text) { this.addBtn.disabled = !enabled; this.addBtn.textContent = text; const s = $('[data-sticky-add]'); if (s && !this.root.closest('[data-quick-shop-body]')) { s.textContent = enabled ? text : (this.sizeIndex > -1 ? RR.strings.selectSize : text); } }
    setStatus(text, cls) { if (!this.status) return; this.status.textContent = text; this.status.className = 'purchase__status ' + cls; }
    async submit(e) {
      e.preventDefault();
      if (this.addBtn.disabled) return;
      this.addBtn.classList.add('is-loading');
      try {
        window.location.href = 'store.html';
      } catch (err) { toast(err.message); }
      finally { this.addBtn.classList.remove('is-loading'); }
    }
  }
  RR.initProductForms = (root = document) => $$('[data-product-root]', root).forEach(r => { if (!r.__rr) { r.__rr = new ProductForm(r); } });

  /* gallery */
  function initGallery(g) {
    const items = $$('[data-media-id]', g.querySelector('[data-gallery-main]') || g);
    const thumbs = $$('[data-thumb]', g), dots = $$('[data-dot]', g);
    const main = $('[data-gallery-main]', g);
    const show = (id) => {
      items.forEach(it => it.classList.toggle('is-active', it.dataset.mediaId === String(id)));
      thumbs.forEach(t => t.setAttribute('aria-current', String(t.dataset.thumb === String(id))));
      const target = items.find(it => it.dataset.mediaId === String(id));
      if (target && main && window.innerWidth < 1024) main.scrollTo({ left: target.offsetLeft, behavior: reduceMotion ? 'auto' : 'smooth' });
    };
    thumbs.forEach(t => t.addEventListener('click', () => show(t.dataset.thumb)));
    if (main) main.addEventListener('scroll', () => { const k = Math.round(main.scrollLeft / main.clientWidth); dots.forEach((d, j) => d.classList.toggle('is-active', j === k)); }, { passive: true });
    document.addEventListener('rr:media', e => { if (g.closest('[data-product-section]') && e.detail.root.closest('[data-product-section]') === g.closest('[data-product-section]')) show(e.detail.id); });
  }
  $$('[data-gallery]').forEach(initGallery);

  /* sticky mobile CTA */
  const stickyBar = $('[data-sticky-cta]');
  const addBtn = $('[data-product-section] [data-add-button]');
  if (stickyBar && addBtn && 'IntersectionObserver' in window) {
    new IntersectionObserver(([en]) => stickyBar.classList.toggle('is-visible', !en.isIntersecting && en.boundingClientRect.top < 0), { threshold: 0 }).observe(addBtn);
    $('[data-sticky-add]', stickyBar).addEventListener('click', () => { const p = $('[data-purchase]'); if (p) p.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }); });
  }

  /* ---------- Quick Shop ---------- */
  function closeQuickShop() { const m = $('[data-quick-shop-modal]'); if (m && !m.hidden) { m.hidden = true; document.body.style.overflow = ''; if (lastFocus) lastFocus.focus(); } }
  document.addEventListener('click', async e => {
    if (e.target.closest('[data-quick-shop-close]')) { closeQuickShop(); return; }
    const t = e.target.closest('[data-quick-shop]');
    if (!t) return;
    e.preventDefault();
    lastFocus = t;
    const m = $('[data-quick-shop-modal]'), body = $('[data-quick-shop-body]', m);
    m.hidden = false; document.body.style.overflow = 'hidden';
    body.innerHTML = '<p class="t-secondary" style="padding:48px">Loading…</p>';
    try {
      const url = t.dataset.quickShop + (t.dataset.quickShop.includes('?') ? '&' : '?') + 'view=quick-shop';
      const res = await fetch(url); const html = await res.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const inner = doc.querySelector('[data-quick-shop-content]');
      body.innerHTML = inner ? inner.outerHTML : '<p style="padding:48px">Could not load this product.</p>';
      RR.initProductForms(body);
      $$('[data-gallery]', body).forEach(initGallery);
      const f = body.querySelector('input, button'); if (f) f.focus();
    } catch (err) { body.innerHTML = '<p style="padding:48px">Could not load this product.</p>'; }
  });

  /* ---------- facets ---------- */
  $$('[data-facets-form]').forEach(form => {
    const submit = () => {
      const fd = new FormData(form); const p = new URLSearchParams();
      for (const [k, v] of fd.entries()) if (v !== '') p.append(k, v);
      window.location.search = p.toString();
    };
    form.addEventListener('change', e => { if (!e.target.closest('[data-no-autosubmit]')) submit(); });
    form.addEventListener('submit', e => { e.preventDefault(); submit(); });
  });
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-facets-toggle]');
    if (t) {
      const layout = $('[data-collection-layout]'), facets = $('[data-facets]');
      if (window.innerWidth < 1024) { facets.classList.add('is-open'); document.body.style.overflow = 'hidden'; const f = facets.querySelector('summary, input, button'); if (f) f.focus(); }
      else { const col = layout.classList.toggle('is-collapsed'); t.setAttribute('aria-expanded', String(!col)); $('[data-facets-label]', t).textContent = col ? t.dataset.showLabel : t.dataset.hideLabel; }
    }
    if (e.target.closest('[data-facets-close]')) { $('[data-facets]').classList.remove('is-open'); document.body.style.overflow = ''; }
    const copy = e.target.closest('[data-copy-link]');
    if (copy) { navigator.clipboard && navigator.clipboard.writeText(window.location.href).then(() => toast('Link copied — it keeps your filters')); }
  });
  $$('[data-sort-select]').forEach(s => s.addEventListener('change', () => { const u = new URL(window.location.href); u.searchParams.set('sort_by', s.value); window.location.href = u.toString(); }));

  /* ---------- init ---------- */
  Units.apply();
  syncWishlist();
  Compare.sync();
  RR.initProductForms();
  window.RR = RR;
})();

/* Size system toggle (UK / US). Remembers the choice in this browser. */
(() => {
  const KEY = 'rr-size-unit';
  let unit = 'UK';
  try { unit = localStorage.getItem(KEY) === 'US' ? 'US' : 'UK'; } catch (e) { /* storage unavailable */ }
  const sync = () => {
    document.documentElement.setAttribute('data-size-unit', unit);
    document.querySelectorAll('.unit-toggle [data-unit]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.unit === unit)));
    document.querySelectorAll('[data-size-unit-label]').forEach(l => { l.textContent = '(' + unit + ')'; });
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('.unit-toggle [data-unit]');
    if (!b) return;
    unit = b.dataset.unit;
    try { localStorage.setItem(KEY, unit); } catch (err) { /* storage unavailable */ }
    sync();
  });
  // Quick Shop loads its size picker later, so keep new toggles in step.
  new MutationObserver(() => { if (document.querySelector('.unit-toggle [aria-pressed="true"]:not([data-unit="' + unit + '"])')) sync(); })
    .observe(document.documentElement, { childList: true, subtree: true });
  sync();
})();

/* Colour picker: show the chosen colour's name and photos straight away, before a size is picked. */
(function () {
  document.addEventListener('change', function (e) {
    var inp = e.target;
    if (!inp.matches || !inp.matches('[data-product-root] [data-option]')) return;
    var root = inp.closest('[data-product-root]');
    var out = root.querySelector('[data-option-value="' + inp.dataset.option + '"]');
    if (out) out.textContent = inp.value;
    if (inp.dataset.option !== '0') return;
    var data; try { data = JSON.parse(root.querySelector('[data-product-json]').textContent); } catch (err) { return; }
    var v = data.variants.find(function (x) { return x.options[0] === inp.value; });
    if (!v || !v.media) return;
    if (root.closest('[data-product-section]')) {
      document.dispatchEvent(new CustomEvent('rr:media', { detail: { id: v.media, root: root } }));
      return;
    }
    var box = root.closest('[data-quick-shop-content]');
    if (!box) return;
    var items = box.querySelectorAll('[data-gallery-main] [data-media-id]'), dots = box.querySelectorAll('[data-dot]');
    items.forEach(function (it, i) {
      var on = it.dataset.mediaId === String(v.media);
      it.classList.toggle('is-active', on);
      if (dots[i]) dots[i].classList.toggle('is-active', on);
      if (on) { var img = it.querySelector('img'); if (img) img.loading = 'eager'; }
    });
  });
})();
