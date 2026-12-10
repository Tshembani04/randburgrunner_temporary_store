/* Static-site filters: does in the browser what Shopify Search & Discovery does on the live store.
   Reads the filter.* and sort_by values from the address bar, so filtered links stay shareable. */
(() => {
  const data = window.RR_PRODUCTS || {};
  const grid = document.querySelector('.collection-layout .grid--products');
  if (!grid) return;
  const params = new URLSearchParams(location.search);
  const sel = (k) => params.getAll(k);
  const P = { v: sel('filter.p.vendor'), g: sel('filter.p.m.custom.gender'), t: sel('filter.p.m.custom.terrain'), s: sel('filter.p.m.custom.support') };
  const V = { size: sel('filter.v.option.size'), width: sel('filter.v.option.width'), colour: sel('filter.v.option.colour') };
  const inStock = params.has('filter.v.availability');
  const min = parseFloat(params.get('filter.v.price.gte')), max = parseFloat(params.get('filter.v.price.lte'));

  // tick the boxes / fill the price boxes that match the address bar
  document.querySelectorAll('[data-facets-form] input[type=checkbox]').forEach(i => { if (sel(i.name).includes(i.value)) i.checked = true; });
  document.querySelectorAll('[data-facets-form] input[type=number]').forEach(i => { if (params.get(i.name)) i.value = params.get(i.name); });

  const matches = (d) => {
    if (!d) return true;
    for (const k of ['v', 'g', 't', 's']) if (P[k].length && !P[k].includes(d[k])) return false;
    if (!isNaN(min) && d.p < min) return false;
    if (!isNaN(max) && d.p > max) return false;
    const variantFilter = V.size.length || V.width.length || V.colour.length || inStock;
    if (!variantFilter) return true;
    // colour, width and size must all be true of the SAME sellable variant
    return d.x.some(([c, w, s, ok]) => (!V.colour.length || V.colour.includes(c)) && (!V.width.length || V.width.includes(w)) && (!V.size.length || V.size.includes(s)) && ((!V.size.length && !inStock) || ok));
  };

  const items = Array.from(grid.children);
  let shown = 0;
  items.forEach(li => { const card = li.querySelector('[data-handle]'); const ok = matches(card && data[card.dataset.handle]); li.hidden = !ok; if (ok) shown++; });

  const sort = params.get('sort_by');
  if (sort === 'price-ascending' || sort === 'price-descending') {
    const dir = sort === 'price-ascending' ? 1 : -1;
    items.sort((a, b) => { const pa = data[(a.querySelector('[data-handle]') || {}).dataset?.handle]?.p || 0, pb = data[(b.querySelector('[data-handle]') || {}).dataset?.handle]?.p || 0; return (pa - pb) * dir; }).forEach(li => grid.appendChild(li));
    const s = document.querySelector('[data-sort-select]'); if (s) s.value = sort;
  }

  const count = document.querySelector('.collection-toolbar .t-small.t-secondary');
  if (count) count.textContent = shown + (shown === 1 ? ' result' : ' results');

  // active filter chips
  const active = [];
  for (const [k, v] of params.entries()) if (k.startsWith('filter.') && v) active.push([k, v]);
  if (active.length) {
    const bar = document.createElement('div');
    bar.className = 'active-filters';
    active.forEach(([k, v]) => {
      const p2 = new URLSearchParams(location.search); const keep = p2.getAll(k).filter(x => x !== v); p2.delete(k); keep.forEach(x => p2.append(k, x));
      const a = document.createElement('a'); a.className = 'chip'; a.href = location.pathname + (p2.toString() ? '?' + p2 : '');
      const label = k.includes('price.gte') ? 'From R' + v : k.includes('price.lte') ? 'Up to R' + v : k.includes('availability') ? 'In stock' : k.includes('option.size') ? 'UK ' + v : v;
      a.innerHTML = label + ' <span aria-hidden="true">✕</span><span class="visually-hidden">Remove filter</span>'; bar.appendChild(a);
    });
    const clear = document.createElement('a'); clear.className = 'link'; clear.href = location.pathname; clear.textContent = 'Clear all'; bar.appendChild(clear);
    const layout = document.querySelector('[data-collection-layout]'); layout.parentNode.insertBefore(bar, layout);
  }

  if (!shown && items.length) {
    const empty = document.createElement('div'); empty.className = 'empty-state';
    empty.innerHTML = '<h2 class="t-h3">No shoes match all of these filters</h2><p class="t-secondary" style="margin:0">Try removing a filter, or let us help you choose in store.</p><div class="cluster"><a class="btn btn--secondary" href="' + location.pathname + '">Clear all</a></div>';
    grid.parentNode.insertBefore(empty, grid);
  }
})();
