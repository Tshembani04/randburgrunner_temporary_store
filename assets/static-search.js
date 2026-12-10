/* Static-site search: does in the browser what Shopify's predictive search and search page do on the live store.
   Matches brand, model, colour, running type and UK size against window.RR_PRODUCTS. */
(() => {
  const data = window.RR_PRODUCTS || {};
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s).toLowerCase().replace(/[’']/g, '').replace(/[-/·]/g, ' ').replace(/\s+/g, ' ').trim();
  const rands = p => 'R ' + String(p).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const MEN = ['men', 'mens', 'man', 'male', 'gents'], WOMEN = ['women', 'womens', 'woman', 'ladies', 'lady', 'female'];
  const SKIP = ['shoe', 'shoes', 'running', 'runner', 'runners', 'for', 'the', 'a', 'and', 'size', 'uk', 'in', 'sneakers', 'trainers'];

  const hay = {};
  for (const [h, p] of Object.entries(data)) {
    const colours = [...new Set((p.x || []).map(x => x[0]))].join(' ');
    const widths = [...new Set((p.x || []).map(x => x[1]))].join(' ');
    hay[h] = ' ' + norm([p.v, p.n || '', p.m || '', p.t, p.s, colours, widths].join(' ')) + ' ';
  }

  function match(q) {
    const toks = norm(q).replace(/\buk\s*(?=\d)/g, '').split(' ').filter(t => t && !SKIP.includes(t));
    if (!toks.length) return Object.keys(data);
    return Object.keys(data).filter(h => {
      const p = data[h];
      return toks.every(t => {
        if (MEN.includes(t)) return p.g === "Men's" || p.g === 'Unisex';
        if (WOMEN.includes(t)) return p.g === "Women's" || p.g === 'Unisex';
        if (/^\d{1,2}(\.5)?$/.test(t)) return (p.x || []).some(x => x[2] === t && x[3] === 1) || hay[h].includes(' ' + t + ' ');
        return hay[h].includes(t);
      });
    });
  }
  window.RRSearch = { match };

  const COLLECTIONS = [
    ['trail', 'Trail running', 'collection-{g}-trail-running.html'], ['road', 'Road running', 'collection-{g}-road-running.html'],
    ['stability', 'Stability', 'collection-{g}-stability.html'], ['race', 'Performance & race', 'collection-{g}-performance-racing.html'],
    ['walk', 'Walking', 'collection-{g}-walking-shoes.html'], ['new', 'New arrivals', 'collection-new-arrivals.html'],
  ];

  function predictiveHtml(q) {
    const hits = match(q);
    const nq = norm(q);
    const mark = s => { const i = norm(s).indexOf(nq); return i < 0 || !nq ? esc(s) : esc(s.slice(0, i)) + '<mark>' + esc(s.slice(i, i + nq.length)) + '</mark>' + esc(s.slice(i + nq.length)); };
    const brands = [...new Set(hits.map(h => data[h].v))].slice(0, 3);
    const g = WOMEN.some(w => nq.split(' ').includes(w)) ? 'women' : 'men';
    const cols = COLLECTIONS.filter(([k]) => nq.includes(k)).map(([, label, url]) => [label, url.replace('{g}', g)]);
    const models = [...new Set(hits.map(h => data[h].n.replace(/^(Men|Women)'s /, '')))].slice(0, 3);
    const products = hits.slice(0, 4).map(h => { const p = data[h]; return `<li> <a class="predictive__product" href="product-${h}.html"> <span class="media media--square"><img src="${esc(p.i)}" alt="" loading="lazy" width="800" height="800"></span> <span style="flex:1"> <span class="t-caption t-secondary">${esc(p.v)}</span><br> <strong>${esc(p.n)}</strong></span> <strong>${rands(p.p)}</strong> </a> </li>`; }).join('');
    const left = (models.length ? `<h4>Suggestions</h4> <ul>${models.map(m => `<li><a href="search.html?q=${encodeURIComponent(m)}">${mark(m)}</a></li>`).join('')}</ul>` : '') +
      ((brands.length || cols.length) ? `<h4>Brands &amp; collections</h4> <ul>${brands.map(b => `<li><a href="collection-${esc(b.toLowerCase().replace(/\s+/g, '-'))}.html">${esc(b)}</a></li>`).join('')}${cols.map(([l, u]) => `<li><a href="${u}">${esc(l)}</a></li>`).join('')}</ul>` : '') +
      `<h4>Services</h4> <ul><li><a href="booking.html">Gait analysis</a></li><li><a href="store.html">Visit the store</a></li></ul>`;
    const right = hits.length
      ? `<h4>Products</h4> <ul>${products}</ul><a class="link" href="search.html?q=${encodeURIComponent(q)}">See all ${hits.length} result${hits.length === 1 ? '' : 's'} for “${esc(q)}”</a>`
      : `<h4>Products</h4><p class="t-small" style="margin:0">No shoes match “${esc(q)}” online. We stock more in store, so pop in and ask.</p>`;
    return `<div data-predictive-section><div class="predictive__grid"> <div>${left}</div> <div>${right}</div> </div><div class="predictive__foot" style="margin-top:16px"> <span class="t-caption t-secondary">Results are never ranked by payment.</span> <button type="button" class="link" data-predictive-close>Close</button> </div></div>`;
  }

  // answer the theme's predictive-search request from the catalogue
  const prevFetch = window.fetch;
  window.fetch = function (input, init) {
    const u = typeof input === 'string' ? input : input.url;
    if (u && u.includes('search/suggest')) {
      const q = new URL(u, location.href).searchParams.get('q') || '';
      return Promise.resolve(new Response(predictiveHtml(q), { status: 200, headers: { 'Content-Type': 'text/html' } }));
    }
    return prevFetch.apply(this, arguments);
  };

  // search results page
  if (!/search\.html$/.test(location.pathname)) return;
  const params = new URLSearchParams(location.search);
  const q = (params.get('q') || '').trim();
  const h1 = document.querySelector('main h1');
  if (h1) h1.textContent = q ? `Results for “${q}”` : 'Search';
  document.title = (q ? `Results for “${q}”` : 'Search') + ' – Randburg Runner';
  const box = document.getElementById('SearchPage'); if (box) box.value = q;
  document.querySelectorAll('.facets__mobile-bar a[href^="search.html"]').forEach(a => { a.href = 'search.html?q=' + encodeURIComponent(q); });
  const form = document.querySelector('[data-facets-form]');
  if (form && !form.querySelector('input[name="q"]')) { const i = document.createElement('input'); i.type = 'hidden'; i.name = 'q'; i.value = q; form.prepend(i); }

  const hits = new Set(match(q));
  const grid = document.querySelector('.collection-layout .grid--products');
  let shown = 0;
  if (grid) Array.from(grid.children).forEach(li => {
    const c = li.querySelector('[data-handle]');
    if (c && !hits.has(c.dataset.handle)) li.hidden = true;
    if (!li.hidden) shown++;
  });
  const count = Array.from(document.querySelectorAll('main p.t-small.t-secondary')).find(p => /result/.test(p.textContent));
  if (count) count.textContent = `${shown} result${shown === 1 ? '' : 's'} · Results are never ranked by payment.`;
  if (grid && !shown) {
    const empty = document.createElement('div'); empty.className = 'stack'; empty.style.cssText = '--stack-gap:12px;padding:32px 0';
    empty.innerHTML = `<h2 class="t-h3">No shoes match “${esc(q)}” online</h2><p class="t-secondary" style="margin:0">We stock more than we show here. Come in and our team will help you find the right pair.</p><div class="cluster"><a class="btn btn--primary" href="store.html">Visit the store</a><a class="btn btn--secondary" href="collection.html">See all shoes</a></div>`;
    grid.after(empty);
  }

  // facet counts for this search
  const ps = [...hits].map(h => data[h]);
  const cnt = (fn) => { const c = {}; ps.forEach(p => [...new Set(fn(p))].forEach(k => { c[k] = (c[k] || 0) + 1; })); return c; };
  const maps = {
    'filter.p.m.custom.gender': cnt(p => [p.g]), 'filter.p.vendor': cnt(p => [p.v]),
    'filter.p.m.custom.terrain': cnt(p => [p.t]), 'filter.p.m.custom.support': cnt(p => [p.s]),
    'filter.v.option.size': cnt(p => p.x.filter(x => x[3]).map(x => x[2])), 'filter.v.option.width': cnt(p => p.x.map(x => x[1])),
    'filter.v.option.colour': cnt(p => p.x.filter(x => x[3]).map(x => x[0])), 'filter.v.availability': { 'In stock': ps.filter(p => p.a).length },
  };
  document.querySelectorAll('[data-facets-form] input[type=checkbox]').forEach(i => {
    const m = maps[i.name]; if (!m) return;
    const n = m[i.value] || 0, li = i.closest('li'), c = li && li.querySelector('.facet__count');
    if (c) c.textContent = `(${n})`;
    if (li) li.hidden = n === 0 && !i.checked;
  });
})();
