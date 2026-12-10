/* Compare page: renders up to 3 shoes from the device's compare list. */
(() => {
  const root = document.querySelector('[data-compare-page]');
  if (!root) return;
  const out = root.querySelector('[data-compare-output]');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const scaleDefs = [['cushioning', 'Cushioning', 'Firm', 'Plush'], ['responsiveness', 'Responsiveness', 'Damped', 'Springy'], ['flexibility', 'Flexibility', 'Stiff', 'Flexible'], ['stability', 'Stability', 'Neutral', 'Very stable']];
  const scale = (v, lo, hi, label) => {
    const n = parseInt(v, 10);
    if (!n) return '<span class="t-secondary">—</span>';
    let bars = ''; for (let i = 1; i <= 5; i++) bars += `<span${i === n ? ' class="is-on"' : ''}></span>`;
    return `<div class="scale"><div class="scale__bar" role="img" aria-label="${esc(label)}: position ${n} of 5, from ${esc(lo)} to ${esc(hi)}">${bars}</div><div class="scale__ends"><span>${esc(lo)}</span><span>${esc(hi)}</span></div></div>`;
  };
  const val = (v, unit) => (v === null || v === undefined || v === '') ? '<span class="t-secondary">—</span>' : esc(v) + (unit ? ' ' + unit : '');
  async function render() {
    const list = (window.RR && RR.Compare) ? RR.Compare.list() : [];
    if (!list.length) { out.innerHTML = `<div class="empty-state"><p class="t-h3" style="margin:0">${esc(root.dataset.emptyText)}</p><a class="btn btn--primary" href="${(window.RR && RR.routes.root) || '/'}collections/all">Browse shoes</a></div>`; return; }
    const items = await Promise.all(list.map(x => fetch(`${(window.RR && RR.routes.root) || '/'}products/${encodeURIComponent(x.handle)}?view=compare-data`).then(r => r.ok ? r.json() : null).catch(() => null)));
    const shoes = items.filter(Boolean);
    const head = shoes.map(s => `<td><div class="stack" style="--stack-gap:8px">
        <div class="media media--square">${s.image ? `<img src="${esc(s.image)}" alt="" loading="lazy">` : ''}</div>
        <span class="product-card__vendor">${esc(s.vendor)}</span><span class="t-product">${esc(s.title)}</span><span class="t-price">${s.price}</span>
        <a class="btn btn--primary btn--small" href="${esc(s.url)}">Shop this shoe</a>
        <button type="button" class="link t-small" data-remove="${esc(s.handle)}">Remove</button></div></td>`).join('');
    const pad = (n) => '<td></td>'.repeat(Math.max(0, 3 - n));
    const row = (label, cells, hint) => `<tr><th scope="row">${esc(label)}${hint ? `<br><span class="t-caption t-secondary">${esc(hint)}</span>` : ''}</th>${cells}${pad(shoes.length)}</tr>`;
    let body = '';
    body += row('Terrain', shoes.map(s => `<td>${val(s.specs.terrain)}</td>`).join(''));
    body += row('Support', shoes.map(s => `<td>${val(s.specs.support)}</td>`).join(''));
    body += row('Weight', shoes.map(s => `<td>${val(s.specs.weight_g, 'g')}</td>`).join(''), 'as listed by the manufacturer');
    body += row('Drop', shoes.map(s => `<td>${val(s.specs.drop_mm, 'mm')}</td>`).join(''), 'heel to toe');
    body += row('Stack', shoes.map(s => `<td>${s.specs.stack_heel_mm ? esc(s.specs.stack_heel_mm) + ' / ' + esc(s.specs.stack_forefoot_mm || '–') + ' mm' : '<span class="t-secondary">—</span>'}</td>`).join(''), 'heel / forefoot');
    body += row('Foam', shoes.map(s => `<td>${val(s.specs.foam)}</td>`).join(''));
    body += row('Plate', shoes.map(s => `<td>${val(s.specs.plate)}</td>`).join(''));
    scaleDefs.forEach(([k, label, lo, hi]) => { body += row(label, shoes.map(s => `<td>${scale(s.scales[k], lo, hi, label)}</td>`).join(''), 'five positions'); });
    const add = shoes.length < 3 ? `<td><a class="card-box" style="display:flex;align-items:center;justify-content:center;min-height:200px;text-decoration:none" href="${(window.RR && RR.routes.root) || '/'}collections/all">+ Add a shoe</a></td>` + '<td></td>'.repeat(Math.max(0, 2 - shoes.length)) : '';
    out.innerHTML = `<table class="compare-table"><caption class="visually-hidden">Shoe comparison</caption><thead><tr><td></td>${head}${add}</tr></thead><tbody>${body}</tbody></table>`;
  }
  out.addEventListener('click', e => { const b = e.target.closest('[data-remove]'); if (b && window.RR) { RR.Compare.save(RR.Compare.list().filter(x => x.handle !== b.dataset.remove)); } });
  document.addEventListener('rr:compare', render);
  if (window.RR && RR.Compare) render(); else window.addEventListener('load', render);
})();
