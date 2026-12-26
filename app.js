'use strict';
/*
  Factory Business Automation storefront.
  Settings, catalogue structure, cards, filtering and search, product window, comparison,
  quote cart, trade account, quick order, quote sheet, start-up.
*/
const $ = id => document.getElementById(id);
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = cents => 'A$' + (cents / 100).toLocaleString('en-AU', {minimumFractionDigits:2, maximumFractionDigits:2});
const BRAND = 'Factory Business Automation';
const SITE = 'factorybusinessautomation.com';
const SALES = 'jeremy@everyvoicegroup.com';
const SHIP_NOTE = 'Excludes shipping — AU sea/air freight quoted per order';
// Every Voice Pty Ltd is not GST-registered, so quotes stay ABN invoices with no GST added.
const LEGAL = `Invoicing: Every Voice Pty Ltd (ABN 37 696 098 218) issues an ABN invoice. This is not a GST tax invoice. Not registered for GST — no GST added. Prices are estimates in AUD until confirmed on the written quote. ${SHIP_NOTE}. Payment of an approved invoice is through Stripe.`;

const CART_KEY = 'quote-cart-v1';
const COMPARE_KEY = 'compare-v1';
const ACCOUNT_KEY = 'trade-account-v2';
const OLD_ACCOUNT_KEY = 'trade-details-v1'; // how the previous version of this site saved the same details
const VIEW_KEY = 'catalogue-view-v1';
const COMPARE_MAX = 4;
const MAIL_LIMIT = 1800; // longer email links are cut short by some mail apps

let products = [], matches = [], shown = 0, division = '', order = [], timer, toastTimer;
let active = '', divisions = [], niche = null, ready = false, loadFailed = false;
let sugIndex = -1, filterKey = '', quoteKind = 'trade', quoteIndustry = null;
const productGrid = document.querySelector('#catalogue #grid');
const presets = [1, 5, 10, 25, 50, 100];
// Approved volume rates as a percentage off list. 0 means "rate confirmed on the written quote".
// Set these only once a rate is approved: every total on the site, the spreadsheet and the quote sheet follows.
const VOLUME_RATES = {unit: 0, pallet: 0, c20: 0, c40: 0};
// Pallets per container are planning figures. Buyers can change them in the calculator.
const TIERS = [
  {id: 'unit', name: 'Units', one: 'unit', many: 'Units', load: 0},
  {id: 'pallet', name: 'Pallet', one: 'pallet', many: 'Pallets', load: 0},
  {id: 'c20', name: '20 ft container', one: '× 20 ft container', many: '20 ft containers', load: 10},
  {id: 'c40', name: '40 ft container', one: '× 40 ft container', many: '40 ft containers', load: 20}
];
const tierById = id => TIERS.find(t => t.id === id) || TIERS[0];

const departments = [
  ['manufacturing','Manufacturing','Fibre lasers and CNC, hydraulic presses, 3D print farms, moulding supply, process chillers and hydroponics.',
    'M3 21V10.5l6 3.5v-3.5l6 3.5V4h4.5v17ZM7.5 17.5h2m3.5 0h2',
    '3d-print-farms-au cnc-lasers-au hydraulic-press-au silicone-molds-au process-chillers-au hydroponics-au'],
  ['warehouse','Warehouse & Logistics','Pallet racking, forklift chargers, utility carts, scaffolding, trailer parts and label printers.',
    'M3 21V8l9-5 9 5v13M7 21V11h10v10M7 16h10M12 11v10',
    'pallet-racking-au forklift-chargers-au utility-carts-au scaffolding-au trailer-parts-au thermal-printers-au'],
  ['workshop','Workshop & Tools','Air compressors, pneumatic tools, tool cabinets, concrete grinders, dust extraction and ultrasonic cleaning.',
    'M20.5 7a5 5 0 0 1-6.8 5.1l-6.9 6.9a2 2 0 0 1-2.8-2.8l6.9-6.9A5 5 0 0 1 17 3.5l-3 3 .7 2.8 2.8.7Z',
    'air-compressors-au pneumatic-tools-au tool-cabinets-au concrete-grinders-au dust-extractors-au ultrasonic-cleaners-au'],
  ['cleaning','Cleaning & Packaging','Floor scrubbers, pressure washers, auto detailing, vacuum packers and packaging supply.',
    'M3 8l9-5 9 5v9l-9 5-9-5ZM3 8l9 5 9-5M12 13v9M7.5 5.5l9 5',
    'cleanforce pressure-washers-au auto-detailing-au eco-packaging-au vacuum-packers-au'],
  ['automation','Automation & Technology','Gate automation, laser survey, thermal imaging, POS hardware, sit-stand workstations and pet care systems.',
    'M7 7h10v10H7ZM10 10h4v4h-4ZM10 7V3m4 4V3m-4 18v-4m4 4v-4M7 10H3m4 4H3m18-4h-4m4 4h-4',
    'gate-openers-au laser-survey-au thermal-cameras-au pos-hardware-au standing-desks-au pet-automation-au']
];
const industries = [
  ['warehouses-3pl','3PL Warehouses & Freight Depots','pallet-racking-au forklift-chargers-au utility-carts-au thermal-printers-au eco-packaging-au cleanforce gate-openers-au tool-cabinets-au'],
  ['metal-cnc-fab','Metal Fabrication & CNC Machine Shops','cnc-lasers-au hydraulic-press-au air-compressors-au pneumatic-tools-au dust-extractors-au process-chillers-au ultrasonic-cleaners-au tool-cabinets-au thermal-cameras-au'],
  ['3d-print-prototyping','3D Print Farms & Prototyping Labs','3d-print-farms-au cnc-lasers-au silicone-molds-au dust-extractors-au process-chillers-au standing-desks-au eco-packaging-au thermal-printers-au ultrasonic-cleaners-au'],
  ['auto-workshops-detail','Auto Workshops, Fleets & Detailers','auto-detailing-au pressure-washers-au air-compressors-au pneumatic-tools-au tool-cabinets-au ultrasonic-cleaners-au hydraulic-press-au cleanforce thermal-cameras-au'],
  ['concrete-flooring','Concreters, Flooring & Surface Prep','concrete-grinders-au dust-extractors-au pressure-washers-au scaffolding-au laser-survey-au air-compressors-au pneumatic-tools-au utility-carts-au'],
  ['facilities-cleaning','Facilities & Cleaning Contractors','cleanforce pressure-washers-au dust-extractors-au utility-carts-au auto-detailing-au eco-packaging-au thermal-cameras-au gate-openers-au'],
  ['food-packing-hospo','Food Processors & Packaging Plants','vacuum-packers-au eco-packaging-au thermal-printers-au pressure-washers-au cleanforce process-chillers-au utility-carts-au pallet-racking-au pos-hardware-au'],
  ['ecommerce-fulfilment','E-Commerce & Fulfilment Centres','thermal-printers-au eco-packaging-au pallet-racking-au utility-carts-au pos-hardware-au standing-desks-au vacuum-packers-au forklift-chargers-au'],
  ['retail-hospitality-pos','Retail Stores, Cafes & Hospitality','pos-hardware-au thermal-printers-au eco-packaging-au vacuum-packers-au cleanforce standing-desks-au gate-openers-au utility-carts-au'],
  ['civil-survey-builders','Builders, Scaffolders & Surveyors','scaffolding-au laser-survey-au thermal-cameras-au concrete-grinders-au dust-extractors-au trailer-parts-au air-compressors-au gate-openers-au'],
  ['trailer-transport','Trailer Makers & Transport Fleets','trailer-parts-au pneumatic-tools-au air-compressors-au hydraulic-press-au tool-cabinets-au pressure-washers-au auto-detailing-au forklift-chargers-au gate-openers-au'],
  ['moulding-plastics','Resin, Silicone & Plastics Moulders','silicone-molds-au hydraulic-press-au process-chillers-au 3d-print-farms-au dust-extractors-au ultrasonic-cleaners-au cnc-lasers-au thermal-cameras-au'],
  ['hydroponics-agritech','Hydroponics, Nurseries & AgTech','hydroponics-au process-chillers-au pressure-washers-au utility-carts-au eco-packaging-au vacuum-packers-au thermal-cameras-au gate-openers-au'],
  ['property-gates-security','Strata, Estates & Fencing Contractors','gate-openers-au pressure-washers-au cleanforce thermal-cameras-au laser-survey-au trailer-parts-au utility-carts-au scaffolding-au'],
  ['pet-care-vets-offices','Pet Care, Vets & Modern Offices','pet-automation-au standing-desks-au pos-hardware-au thermal-printers-au cleanforce ultrasonic-cleaners-au eco-packaging-au gate-openers-au']
].map(([id, name, list]) => ({id, name, slugs: new Set(list.split(' '))}));
const departmentBySlug = new Map();
for (const [id,,,, slugs] of departments) {
  for (const slug of slugs.split(' ')) departmentBySlug.set(slug, id);
}
const departmentOf = slug => departmentBySlug.get(slug) || 'Other';

// Browser storage can be blocked or hold anything at all, so every read has a fallback.
const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } },
  drop(key) { try { localStorage.removeItem(key); } catch {} }
};
const cart = new Map();
// Pack size a buyer gave us for a product: {per: units per pallet, box: container tier, load: pallets per container}
const packs = new Map();
let compare = [], cleared = null;
const skuIndex = new Map();
const drafts = new Map();
let quoteKey = 'trade';

const quantity = n => Math.max(1, Math.min(999999, Math.floor(Number(n)) || 1));
const lines = () => Array.from(cart, ([p, q]) => ({p, q}));
const tierOf = (q, pack) => !pack?.per || q < pack.per ? 'unit' : pack.box && q >= pack.per * pack.load ? pack.box : 'pallet';
const unitCents = (p, q = 1, pack = packs.get(p)) => Math.round(p.cents * (100 - VOLUME_RATES[tierOf(q, pack)]) / 100);
const lineCents = (p, q, pack = packs.get(p)) => unitCents(p, q, pack) * q;
const total = rows => money(rows.reduce((sum, {p, q}) => sum + lineCents(p, q), 0)) + (rows.some(({p}) => !p.cents) ? ' + unpriced items' : '');
const price = (p, q = 1) => p.cents ? money(unitCents(p, q)) : 'On request';
const lineTotal = (p, q) => p.cents ? money(lineCents(p, q)) : 'On request';
const plural = (n, one) => `${n.toLocaleString('en-AU')} ${one}${n === 1 ? '' : 's'}`;
function packText(q, pack) {
  if (!pack?.per || q < pack.per) return '';
  const pallets = Math.floor(q / pack.per), rest = q % pack.per;
  if (pack.box && !rest && pallets % pack.load === 0) {
    const tier = tierById(pack.box);
    const boxes = pallets / pack.load;
    return `${plural(boxes, tier.one)}, ${plural(pack.load, 'pallet')} of ${pack.per}${boxes > 1 ? ' in each' : ''}`;
  }
  return `${plural(pallets, 'pallet')} of ${pack.per}${rest ? ` + ${plural(rest, 'unit')}` : ''}`;
}

/* ---------- Product data ---------- */
const plainName = name => String(name ?? '').replace(/^Factory Business Automation — /, '');
// Some specs were cut short when the listing was split up ("5 kW" from "7.5 kW", or a bracket left open).
// The full wording is still in the name or description, so put the missing piece back.
function wholePiece(text, spec) {
  const at = text.toLowerCase().indexOf(spec.toLowerCase());
  if (at < 0) return null;
  let from = at, to = at + spec.length;
  const before = text.slice(0, from).match(/[\d.,]*\d[.,]$/), after = text.slice(to).match(/^[.,]\d.*?(?=,\s|;|\s—|\.\s+[A-Z]|\.?$)/);
  if (before && /^\d/.test(spec)) from -= before[0].length;
  if (after && /\d$/.test(spec)) to += after[0].length;
  const piece = text.slice(from, to), open = piece.split('(').length - piece.split(')').length;
  if (open > 0) to = text.indexOf(')', to) + 1 || to;
  if (open < 0) from = Math.max(0, text.lastIndexOf('(', from));
  return from === at && to === at + spec.length ? null : {text, from, to};
}
function mendSpecs(p) {
  const out = [];
  let last = null;
  for (const spec of p.specs) {
    const piece = wholePiece(p.name, spec) || wholePiece(p.blurb, spec);
    if (!piece) { out.push(spec); last = null; continue; }
    if (last?.text === piece.text && piece.from >= last.from && piece.from <= last.to + 1) {
      out.pop();
      piece.from = last.from;
      piece.to = Math.max(piece.to, last.to);
    }
    const whole = piece.text.slice(piece.from, piece.to);
    out.push(whole[0].toUpperCase() + whole.slice(1));
    last = piece;
  }
  return out;
}
const DEFAULT_VIEWS = ['Front studio view', 'Angle & detail view', 'Commercial application', 'Side profile view', 'Rear & ports view', 'Close-up detail', 'Overhead layout', 'Trade-scale deployment'];
const rootPath = src => /^(?:[a-z]+:)?\/\//i.test(src) || src.startsWith('/') ? src : '/' + src;
function galleryOf(p) {
  const out = [], seen = new Set();
  for (const item of Array.isArray(p.images) ? p.images : []) {
    const raw = typeof item === 'string' ? item : item && item.src;
    if (!raw) continue;
    const src = rootPath(raw);
    if (seen.has(src)) continue;
    seen.add(src);
    out.push({src, label: typeof item === 'string' ? '' : String(item.label || '')});
  }
  return out.length ? out.slice(0, 8) : [{src: p.img ? rootPath(p.img) : '/favicon.svg', label: 'Studio view'}];
}
// Captions follow the label on the photo, so a rear view is never called a side view. Position names only fill gaps.
const viewLabel = (g, i) => {
  const label = g[i].label;
  if (!label || label === 'New photo') return DEFAULT_VIEWS[i] || 'Product view';
  return label === 'Other side' ? 'Opposite side' : label;
};
const photoNote = p => [p.photocap && p.photocap + '.', p.photo_note || 'The exact model is confirmed on your written quote.'].filter(Boolean).join(' ');
const wrap = (i, n) => ((i % n) + n) % n;
const keyOf = text => String(text ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const findSku = text => skuIndex.get(keyOf(text));
const deptList = () => {
  const list = departments.map(([id, title]) => ({id, title}));
  if (divisions.some(d => d.department === 'Other')) list.push({id:'Other', title:'Other'});
  return list;
};
const wordsOf = value => String(value || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
const hasWords = (p, words) => words.every(w => p.search.includes(w));
// Closest SKU to a mistyped one: at most two wrong characters, otherwise the first product that matches the words.
function nearest(text) {
  const a = keyOf(text);
  let best = null, least = 3;
  if (a.length > 3) for (const p of products) {
    const b = p.key;
    if (Math.abs(a.length - b.length) > 2) continue;
    let row = Array.from({length: b.length + 1}, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      row = next;
    }
    if (row[b.length] < least) { least = row[b.length]; best = p; }
  }
  if (best) return best;
  const words = wordsOf(text).filter(w => /[a-z]{3}/.test(w));
  return words.length ? products.find(p => hasWords(p, words)) || null : null;
}
const motion = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

/* ---------- Product cards ---------- */
function info(p) {
  return `<div class="tags"><code>${escapeHTML(p.sku)}</code><button type="button" class="tag-btn" data-action="division">${escapeHTML(p.category)}</button></div>`;
}
function description(p) {
  return `<p>${escapeHTML(p.blurb)}</p><ul>${p.specs.slice(0, 3).map(s => `<li>${escapeHTML(s)}</li>`).join('')}</ul>
<div class="price">Est. ${price(p)}<small>Confirmed on your quote. No GST added.</small><small class="ship-note">${SHIP_NOTE}</small></div>`;
}
const compareBox = p => `<label class="cmp"><input type="checkbox" data-compare="${p.id}"${compare.includes(p.id) ? ' checked' : ''}>Compare<span class="sr-only"> ${escapeHTML(p.name)}</span></label>`;
function card(p) {
  const g = p.gallery;
  const multi = g.length > 1;
  const badge = p.badge ? `<span class="badge">${escapeHTML(p.badge)}</span>` : '';
  const cap = p.photocap ? `<span class="indicative">${escapeHTML(p.photocap)}</span>` : '';
  const controls = multi
    ? `<button type="button" class="slide prev" data-slide="-1" aria-label="Previous photo">‹</button><button type="button" class="slide next" data-slide="1" aria-label="Next photo">›</button><span class="counter" aria-live="polite">1 / ${g.length}</span>
<div class="dots">${g.map((_, i) => `<button type="button" data-slide-to="${i}" aria-label="Show photo ${i + 1} of ${g.length}" aria-current="${i === 0}"></button>`).join('')}</div><span class="photo-count" aria-hidden="true">${g.length} photos</span>`
    : '';
  return `<article data-id="${p.id}" data-idx="0"><div class="photo-wrap"><button type="button" class="photo" data-action="view" aria-label="View details: ${escapeHTML(p.name)}"><figure><img loading="lazy" decoding="async" src="${escapeHTML(g[0].src)}" alt="${escapeHTML(p.name)} — ${escapeHTML(viewLabel(g, 0))}"></figure></button>${badge}${cap}${controls}</div>
<div class="body">${info(p)}<h3><button type="button" data-action="view">${escapeHTML(p.name)}</button></h3>${description(p)}
<div class="buy"><label class="qty">Qty<input type="number" min="1" max="999999" value="1" inputmode="numeric" aria-label="Quantity for ${escapeHTML(p.name)}" data-qty></label><button type="button" class="primary" data-action="add">Add to quote</button></div>
<div class="card-foot">${compareBox(p)}<button type="button" class="linkish" data-action="view">View specs<span class="sr-only"> for ${escapeHTML(p.name)}</span></button></div></div></article>`;
}
function setCardSlide(art, p, i) {
  const g = p.gallery;
  i = wrap(i, g.length);
  art.dataset.idx = i;
  const img = art.querySelector('.photo img');
  img.src = g[i].src;
  img.alt = `${p.name} — ${viewLabel(g, i)}`;
  const counter = art.querySelector('.counter');
  if (counter) counter.textContent = `${i + 1} / ${g.length}`;
  art.querySelectorAll('.dots button').forEach((d, k) => d.setAttribute('aria-current', k === i));
}

/* ---------- Filtering and search ---------- */
function scopeName() {
  if (division) return divisions.find(d => d.slug === division)?.name || '';
  if (active) return deptList().find(d => d.id === active)?.title || '';
  if (niche) return niche.name;
  return '';
}
function resultText() {
  const scope = scopeName();
  const q = $('search').value.trim();
  let text = `Showing ${shown} of ${plural(matches.length, 'product')}`;
  if (scope) text += ` in ${scope}`;
  if (q) text += ` for "${q}"`;
  return text;
}
// Phones show one card per row, so they load half as many at a time.
const pageSize = () => matchMedia('(max-width: 760px)').matches ? 12 : 24;
function append(size = pageSize()) {
  const batch = matches.slice(shown, shown + size);
  productGrid.insertAdjacentHTML('beforeend', batch.map(card).join(''));
  shown += batch.length;
  $('results').textContent = resultText();
  $('pages').hidden = shown >= matches.length || !matches.length;
  if (!shown) {
    const q = $('search').value.trim();
    const scope = scopeName();
    const near = q && nearest(q);
    productGrid.innerHTML = `<p class="empty">Nothing matches${q ? ` "${escapeHTML(q)}"` : ''}${scope ? ` in ${escapeHTML(scope)}` : ''}. <button type="button" id="reset">Clear filters</button>${near ? `<br>Closest match: <button type="button" data-near="${near.id}">${escapeHTML(near.sku)}, ${escapeHTML(near.name)}</button>` : ''}</p>`;
  }
}
// How close a product is to a search: its SKU, the start of its name, anywhere in the name, every word in the name, then the rest of the listing.
function closeness(p, words, code) {
  const name = p.name.toLowerCase(), q = words.join(' ');
  return code.length > 1 && p.key.startsWith(code) ? 0 : name.startsWith(q) ? 1 : name.includes(q) ? 2 : words.every(w => name.includes(w)) ? 3 : 4;
}
function sortMatches() {
  const sort = $('sort').value;
  if (sort === 'name') matches.sort((a, b) => a.name.localeCompare(b.name, 'en'));
  else if (sort === 'price-asc' || sort === 'price-desc') {
    const dir = sort === 'price-asc' ? 1 : -1;
    matches.sort((a, b) => a.cents && b.cents ? dir * (a.cents - b.cents) : b.cents - a.cents);
  } else {
    // Products named in the search come first, and featured lines lead inside each group.
    const words = wordsOf($('search').value), code = keyOf($('search').value);
    const group = new Map(words.length ? matches.map(p => [p, [0, 1, 1, 1, 2][closeness(p, words, code)]]) : []);
    matches.sort((a, b) => (group.get(a) || 0) - (group.get(b) || 0) || a.tier - b.tier || a.featured_rank - b.featured_rank);
  }
}
function renderActive() {
  const chips = [];
  const q = $('search').value.trim();
  if (q) chips.push(['q', `Search: ${q}`]);
  if (niche) chips.push(['industry', niche.name]);
  if (active) chips.push(['dept', deptList().find(d => d.id === active)?.title || active]);
  if (division) chips.push(['division', divisions.find(d => d.slug === division)?.name || division]);
  $('activeFilters').innerHTML = chips.map(([k, v]) => `<button type="button" data-clear="${k}" aria-label="Remove filter: ${escapeHTML(v)}">${escapeHTML(v)} <span aria-hidden="true">×</span></button>`).join('')
    + (chips.length > 1 ? '<button type="button" data-clear="all">Clear all</button>' : '');
}
function syncURL() {
  const params = new URLSearchParams();
  const q = $('search').value.trim();
  if (q) params.set('q', q);
  if (niche) params.set('industry', niche.id);
  if (active) params.set('dept', active);
  if (division) params.set('division', division);
  if ($('sort').value !== 'featured') params.set('sort', $('sort').value);
  const qs = params.toString();
  // Safari refuses rapid address updates while someone types; the next keystroke catches up.
  try { history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash); } catch {}
}
function runFilter() {
  if (!products.length) return;
  const text = $('search').value, words = wordsOf(text), code = keyOf(text);
  matches = products.filter(p =>
    (!niche || niche.slugs.has(p.division_slug)) &&
    (!active || p.department === active) &&
    (!division || division === p.division_slug) &&
    (hasWords(p, words) || (code.length > 3 && p.key.startsWith(code))));
  sortMatches();
  shown = 0;
  productGrid.replaceChildren();
  append();
  renderActive();
  syncURL();
  toggleClear();
}
function hideSuggest() {
  $('suggest').hidden = true;
  $('suggest').innerHTML = '';
  $('search').setAttribute('aria-expanded', 'false');
  $('search').removeAttribute('aria-activedescendant');
  sugIndex = -1;
}
function paintSug() {
  const items = [...$('suggest').children];
  items.forEach((li, i) => {
    li.setAttribute('aria-selected', i === sugIndex);
    if (i === sugIndex) {
      $('search').setAttribute('aria-activedescendant', li.id);
      li.scrollIntoView({block:'nearest'});
    }
  });
  if (sugIndex < 0) $('search').removeAttribute('aria-activedescendant');
}
function renderSuggest() {
  const words = wordsOf($('search').value);
  if (!words.length || document.activeElement !== $('search')) return hideSuggest();
  const code = keyOf(words.join(''));
  const source = matches.length ? matches : products.filter(p => hasWords(p, words));
  const score = new Map(source.map(p => [p, closeness(p, words, code)]));
  const rows = source.slice().sort((a, b) => score.get(a) - score.get(b) || a.name.localeCompare(b.name, 'en')).slice(0, 8);
  if (!rows.length) return hideSuggest();
  sugIndex = -1;
  $('suggest').innerHTML = rows.map((p, i) => `<li role="option" id="sug-${i}" data-id="${p.id}" aria-selected="false"><span class="sug-name">${escapeHTML(p.name)}</span><span class="sug-meta"><code>${escapeHTML(p.sku)}</code><span>${escapeHTML(p.category)}</span></span></li>`).join('');
  $('suggest').hidden = false;
  $('search').setAttribute('aria-expanded', 'true');
}
function chooseSuggest(p) {
  $('search').value = p.name;
  hideSuggest();
  const hidden = (active && p.department !== active) || (division && p.division_slug !== division) || (niche && !niche.slugs.has(p.division_slug));
  if (hidden) apply({dept:'', industry:null, slug:'', scroll:true});
  else {
    runFilter();
    toCatalogue();
  }
}
const toCatalogue = () => $('catalogue').scrollIntoView({block:'start', behavior:motion()});
function toggleClear() {
  $('searchClear').hidden = !$('search').value;
}
function paintPressed() {
  for (const card of $('deptGrid').children) card.setAttribute('aria-pressed', card.dataset.dept === active && !niche);
  for (const button of $('deptChips').children) button.setAttribute('aria-pressed', (button.dataset.dept || '') === active && !niche);
  for (const button of $('industryGrid').children) button.setAttribute('aria-pressed', button.dataset.industry === niche?.id);
  $('allIndustries').setAttribute('aria-pressed', !niche);
  for (const button of $('filters').children) {
    if (button.tagName === 'BUTTON') button.setAttribute('aria-pressed', (button.dataset.slug || '') === division);
  }
}
function applyDivFind() {
  const q = $('divFind').value.trim().toLowerCase();
  let found = 0;
  for (const button of $('filters').querySelectorAll('button')) {
    if (!button.dataset.slug) { button.hidden = false; continue; }
    button.hidden = !!q && !button.textContent.toLowerCase().includes(q);
    if (!button.hidden) found++;
  }
  $('divNone').hidden = !q || found > 0;
}
function renderDivisionChips() {
  const group = niche ? niche.group : active ? divisions.filter(d => d.department === active) : divisions;
  const key = `${niche?.id || ''}|${active}|${group.map(d => d.slug).join(',')}`;
  const label = niche ? 'All in this industry' : active ? 'All in this department' : 'All divisions';
  if (key !== filterKey) {
    filterKey = key;
    $('filters').innerHTML = `<button type="button" data-slug="">${label}</button>` + group.map(d =>
      `<button type="button" data-slug="${escapeHTML(d.slug)}">${escapeHTML(d.name)} <b>${d.count}</b></button>`).join('');
    $('filters').hidden = !group.length;
    $('filters').scrollLeft = 0;
  }
  applyDivFind();
  paintPressed();
  if (division) {
    // Bring the chosen chip into view inside its own row, without moving the page.
    const row = $('filters'), chip = row.querySelector(`[data-slug="${CSS.escape(division)}"]`);
    if (chip) row.scrollLeft = Math.max(0, chip.offsetLeft - row.offsetLeft - 60);
  }
}
function apply({dept = '', industry = null, slug = '', scroll = false, clearSearch = false} = {}) {
  if (clearSearch) $('search').value = '';
  if (industry) dept = '';
  if (slug) {
    const found = divisions.find(d => d.slug === slug);
    if (!found) slug = '';
    else if (industry && !industry.slugs.has(slug)) slug = '';
    else if (dept && found.department !== dept) slug = '';
  }
  niche = industry;
  active = dept;
  division = slug;
  $('nicheBanner').hidden = !niche;
  if (niche) {
    $('nicheName').textContent = niche.name;
    $('nicheRange').textContent = `${niche.group.length} divisions · ${niche.count} products in this industry`;
  }
  renderDivisionChips();
  runFilter();
  if (scroll) {
    toCatalogue();
    if (ready && !$('catalogue').contains(document.activeElement)) $('catTitle').focus({preventScroll:true});
  }
}
function renderHub() {
  const cards = departments.slice();
  if (divisions.some(d => d.department === 'Other')) {
    cards.push(['Other', 'Other', 'Additional industrial divisions.', 'M4 4h16v16H4ZM4 12h16M12 4v16']);
  }
  $('deptGrid').innerHTML = cards.map(([id, title, desc, path]) => {
    const group = divisions.filter(d => d.department === id);
    const count = group.reduce((sum, d) => sum + d.count, 0);
    return `<button type="button" class="dept-card" data-dept="${id}" aria-pressed="false" aria-controls="catalogue">
      <span class="dept-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${path}"/></svg></span>
      <span class="dept-title">${escapeHTML(title)}</span>
      <span class="dept-desc">${escapeHTML(desc)}</span>
      <span class="dept-meta"><b>${group.length}</b> divisions · <b>${count}</b> products</span>
      <span class="dept-go">Show this department</span></button>`;
  }).join('');
}
function renderIndustries() {
  $('industryGrid').innerHTML = industries.map(item => {
    item.group = divisions.filter(d => item.slugs.has(d.slug));
    item.count = item.group.reduce((sum, d) => sum + d.count, 0);
    return `<button type="button" data-industry="${item.id}" aria-pressed="false" aria-controls="catalogue">${escapeHTML(item.name)} <b aria-label="${item.count} products">${item.count}</b></button>`;
  }).join('');
}
function renderDeptChips() {
  const rest = deptList().map(({id, title}) => {
    const count = divisions.filter(d => d.department === id).reduce((sum, d) => sum + d.count, 0);
    return `<button type="button" data-dept="${escapeHTML(id)}">${escapeHTML(title)} <b>${count}</b></button>`;
  }).join('');
  $('deptChips').innerHTML = '<button type="button" data-dept="">All departments</button>' + rest;
}
function renderBrowse() {
  const chunks = [];
  for (const {id, title} of deptList()) {
    const group = divisions.filter(d => d.department === id);
    if (!group.length) continue;
    chunks.push(`<section class="bm-dept"><h3>${escapeHTML(title)}</h3><div class="bm-divs">${group.map(d =>
      `<button type="button" data-dept="${escapeHTML(id)}" data-slug="${escapeHTML(d.slug)}">${escapeHTML(d.name)} <b>${d.count}</b></button>`).join('')}</div></section>`);
  }
  $('browseGrid').innerHTML = chunks.join('') || '<p>No divisions loaded.</p>';
}
function setBrowse(open) {
  $('browseMenu').hidden = !open;
  $('browseBtn').setAttribute('aria-expanded', String(open));
  if (open) hideSuggest();
}
function setView(mode) {
  const list = mode === 'list';
  document.body.classList.toggle('view-list', list);
  $('viewGrid').setAttribute('aria-pressed', String(!list));
  $('viewList').setAttribute('aria-pressed', String(list));
  store.set(VIEW_KEY, list ? 'list' : 'grid');
}
function measureHeader() {
  document.documentElement.style.setProperty('--header-h', $('siteHeader').offsetHeight + 'px');
}

/* ---------- Messages ---------- */
const VIEW_CART = {label: 'View quote cart', run: () => drawer()};
// Dialogs sit in the browser's top layer, so messages have to live inside whichever one is open.
const topHost = () => $('lightbox').open ? $('lightbox') : $('panel').open ? $('panel') : document.body;
function toast(message, action = null) {
  if ($('toast').parentNode !== topHost()) topHost().append($('toast'));
  $('toastMsg').textContent = message;
  $('toastView').hidden = !action;
  if (action) $('toastView').textContent = action.label;
  $('toastView').onclick = () => { $('toast').hidden = true; action?.run(); };
  $('toast').hidden = false;
  say(message);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 5000);
}
function say(message) {
  if ($('live').parentNode !== topHost()) topHost().append($('live'));
  $('live').textContent = '';
  setTimeout(() => { $('live').textContent = message; }, 80); // screen readers need a beat to notice a moved live region
}
const notReady = () => toast(loadFailed ? 'The catalogue did not load. Refresh the page.' : 'The catalogue is still loading.');
function updateCardTotal(input) {
  const art = input.closest('article');
  const p = products[art?.dataset.id];
  const n = Math.floor(Number(input.value));
  if (!art || !p || !n || n < 1) return;
  const priceEl = art.querySelector('.price');
  if (!priceEl?.firstChild) return;
  priceEl.firstChild.nodeValue = n > 1 ? `Est. ${lineTotal(p, quantity(n))}` : `Est. ${price(p)}`;
  priceEl.querySelector('small').textContent = n > 1 ? `Estimate for ${quantity(n).toLocaleString('en-AU')}. Confirmed on your quote. No GST added.` : 'Confirmed on your quote. No GST added.';
}

/* ---------- The panel: product, cart, compare, quote, account and quick order share one dialog ---------- */
let detail = null;
const mode = () => $('panel').open ? $('panel').className : '';
function openPanel(title, html, kind) {
  detail = null;
  $('toast').hidden = true;
  setBrowse(false);
  hideSuggest();
  $('heading').textContent = title;
  $('content').innerHTML = html;
  $('request').hidden = !(kind === 'quote' || (kind === 'drawer' && cart.size));
  $('foot').hidden = !(kind === 'drawer' && cart.size);
  $('panel').className = kind;
  if (!$('panel').open) $('panel').showModal();
  $('panel').scrollTop = 0;
  if (kind === 'quote') (firstMissing() || $('request').elements.notes).focus({preventScroll:true});
  else $('close').focus();
}
function thumbs(p, i, attr) {
  const g = p.gallery;
  return g.map((x, k) => `<button type="button" ${attr}="${k}" aria-label="Photo ${k + 1}: ${escapeHTML(viewLabel(g, k))}" aria-current="${k === i}"><img src="${escapeHTML(x.src)}" alt="" loading="lazy"></button>`).join('');
}
function viewer(p, i) {
  const g = p.gallery;
  const n = g.length;
  return `<div class="viewer"><div class="vmain"><button type="button" class="vopen" id="vopen" aria-label="Enlarge photos of ${escapeHTML(p.name)}"><img id="vimg" src="${escapeHTML(g[i].src)}" alt="${escapeHTML(p.name)} — ${escapeHTML(viewLabel(g, i))}"><span class="vhint" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/></svg>Enlarge</span></button>`
    + (n > 1 ? `<button type="button" class="slide prev" data-vslide="-1" aria-label="Previous photo">‹</button><button type="button" class="slide next" data-vslide="1" aria-label="Next photo">›</button><span class="counter" id="vcount">${i + 1} / ${n}</span>` : '')
    + `</div><p class="vcap" id="vcap">${escapeHTML(viewLabel(g, i))}</p>`
    + (n > 1 ? `<div class="thumbs" role="group" aria-label="Product photos">${thumbs(p, i, 'data-vthumb')}</div>` : '')
    + `<p class="photo-note">${escapeHTML(photoNote(p))}</p></div>`;
}
function setDetailSlide(i) {
  if (!detail) return;
  const {p} = detail;
  const g = p.gallery;
  i = wrap(i, g.length);
  detail.i = i;
  const img = $('vimg');
  img.src = g[i].src;
  img.alt = `${p.name} — ${viewLabel(g, i)}`;
  $('vcap').textContent = viewLabel(g, i);
  if ($('vcount')) $('vcount').textContent = `${i + 1} / ${g.length}`;
  for (const thumb of $('content').querySelectorAll('[data-vthumb]')) {
    const on = +thumb.dataset.vthumb === i;
    thumb.setAttribute('aria-current', on);
    if (on) thumb.scrollIntoView({block:'nearest', inline:'nearest'});
  }
}
function openDetail(p, i = 0) {
  i = Math.min(Math.max(0, i), p.gallery.length - 1);
  const pack = packs.get(p);
  calc = {p, tier: 'unit', n: 1, per: pack?.per || 0, load: Object.fromEntries(TIERS.map(t => [t.id, pack?.box === t.id ? pack.load : t.load]))};
  openPanel(p.name, `<div class="pd"><div class="pd-media">${viewer(p, i)}</div>
  <div class="pd-info">${info(p)}<p class="pd-blurb">${escapeHTML(p.blurb)}</p>
  <ul class="pd-specs">${p.specs.map(s => `<li>${escapeHTML(s)}</li>`).join('')}</ul>
  <div class="price">Est. ${price(p)} <span class="per">each</span><small>Confirmed on your quote. No GST added.</small><small class="ship-note">${SHIP_NOTE}</small></div>
  ${calcHTML()}
  <div class="card-foot">${compareBox(p)}<button type="button" class="linkish" id="oneQuote">Quote this item only</button></div></div></div>`, 'detail');
  detail = {p, i};
  paintCalc();
}

// Volume calculator. Uses the list estimate unless a rate has been approved in VOLUME_RATES.
let calc = null;
const tierUnits = id => id === 'unit' ? 1 : id === 'pallet' ? calc.per : calc.per * calc.load[id];
const tierPack = id => id === 'unit' || !calc.per ? undefined : id === 'pallet' ? {per: calc.per} : {per: calc.per, box: id, load: calc.load[id]};
const presetHTML = tier => (tierById(tier).load ? [1, 2, 3, 4, 5, 10] : presets).map(n => `<button type="button" data-preset="${n}">${n}</button>`).join('');
function calcHTML() {
  return `<form class="calc" id="calc" novalidate>
  <h3 id="calcTitle">Volume, pallet and container estimate</h3>
  <div class="tiers" role="radiogroup" aria-labelledby="calcTitle">${TIERS.map(t => `<label class="tier"><input type="radio" name="tier" value="${t.id}"${t.id === calc.tier ? ' checked' : ''}><span class="t-name">${t.name}</span><span class="t-units" data-units="${t.id}"></span><span class="t-total" data-total="${t.id}"></span></label>`).join('')}</div>
  <div class="calc-in"><label><span id="unitsLabel"></span><input id="units" type="number" min="1" max="999999" value="${calc.n}" inputmode="numeric"></label>
  <label>Units per pallet<input id="perPallet" type="number" min="1" max="99999" value="${calc.per || ''}" placeholder="Not set" inputmode="numeric"></label>
  <label id="loadWrap" hidden>Pallets per container<input id="perLoad" type="number" min="1" max="99" inputmode="numeric"></label></div>
  <div class="qty-presets" id="presets" role="group" aria-label="Quick quantities">${presetHTML('unit')}</div>
  <div class="calc-out" aria-live="polite"><strong id="calcTotal"></strong><span id="calcMath"></span></div>
  <p class="calc-note">Estimated in AUD. ${SHIP_NOTE}. No GST added. <span id="calcRate"></span></p>
  <button type="submit" class="primary" id="include"></button></form>`;
}
function paintCalc() {
  const {p, tier, n, per, load} = calc;
  for (const t of TIERS) {
    const units = tierUnits(t.id);
    $('content').querySelector(`[data-units="${t.id}"]`).textContent = t.id === 'unit' ? 'List estimate, each'
      : t.id === 'pallet' ? (per ? plural(per, 'unit') : 'Enter units per pallet')
        : per ? `${plural(load[t.id], 'pallet')}, ${plural(units, 'unit')}` : `About ${plural(load[t.id], 'pallet')}`;
    $('content').querySelector(`[data-total="${t.id}"]`).textContent = !units ? '' : p.cents ? money(lineCents(p, units, tierPack(t.id))) : 'On request';
  }
  const t = tierById(tier), units = quantity(tierUnits(tier) * n), known = tierUnits(tier) > 0, pack = tierPack(tier);
  const rate = known ? VOLUME_RATES[tierOf(units, pack)] : 0;
  $('unitsLabel').textContent = t.many;
  $('loadWrap').hidden = !t.load;
  if (t.load && document.activeElement !== $('perLoad')) $('perLoad').value = load[tier];
  $('perPallet').classList.toggle('want', !known);
  $('calcTotal').textContent = !known ? 'Pack size needed' : p.cents ? `Est. ${money(lineCents(p, units, pack))}` : 'Price on request';
  $('calcMath').textContent = !known ? 'Enter the units per pallet, or ask us to confirm the pack size on your quote.'
    : p.cents ? `${plural(units, 'unit')} × ${money(unitCents(p, units, pack))}${pack ? ` · ${packText(units, pack)}` : ''}` : plural(units, 'unit');
  $('calcRate').textContent = rate ? `Includes the ${rate}% ${t.name.toLowerCase()} rate.` : 'Volume, pallet and container rates are confirmed on your written quote.';
  $('include').textContent = !known ? `Request ${t.name.toLowerCase()} pricing` : units === 1 ? 'Add to quote cart' : `Add ${plural(units, 'unit')} to quote cart`;
}
function readCalc(el) {
  const n = Math.floor(Number(el.value)) || 0;
  if (el.name === 'tier') { calc.tier = el.value; $('presets').innerHTML = presetHTML(calc.tier); }
  else if (el.id === 'units') calc.n = quantity(n);
  else if (el.id === 'perPallet') calc.per = Math.min(99999, Math.max(0, n));
  else if (el.id === 'perLoad') calc.load[calc.tier] = Math.min(99, Math.max(1, n));
  paintCalc();
}
function submitCalc() {
  const {p, tier, n} = calc, each = tierUnits(tier);
  if (!each) {
    quote([]);
    const notes = $('request').elements.notes;
    const ask = `Please quote ${plural(n, tierById(tier).one)} of ${p.name} (${p.sku}) and confirm the units per pallet.`;
    if (!notes.value.includes(ask)) notes.value = [notes.value.trim(), ask].filter(Boolean).join('\n');
    refresh();
    return;
  }
  const pack = tierPack(tier);
  if (pack) packs.set(p, pack);
  add(p, quantity(each * n));
}

/* ---------- Photo lightbox: a native scroll-snap track, so touch swipes and button clicks share one mechanism ---------- */
let lb = null;
function openLightbox(p, i) {
  const g = p.gallery;
  lb = {p, i, goal: i, zoom: false, x: 50, y: 50, last: null};
  $('lbTitle').textContent = p.name;
  $('lbNote').textContent = photoNote(p);
  $('lbTrack').innerHTML = g.map((x, k) => `<figure class="lb-slide"><img src="${escapeHTML(x.src)}" alt="${escapeHTML(p.name)} — ${escapeHTML(viewLabel(g, k))}" draggable="false" decoding="async"></figure>`).join('');
  $('lbThumbs').innerHTML = thumbs(p, i, 'data-lb');
  for (const id of ['lbPrev', 'lbNext', 'lbCount', 'lbThumbs']) $(id).hidden = g.length < 2;
  $('lightbox').showModal();
  $('lbClose').focus();
  showSlide(i, true);
}
function showSlide(i, instant = false) {
  const n = lb.p.gallery.length, to = wrap(i, n), track = $('lbTrack');
  setZoom(false);
  lb.i = to;
  // Ignore scroll positions passed on the way to the chosen photo. Already there means there is nothing to wait for.
  lb.goal = Math.abs(track.scrollLeft - to * track.clientWidth) < 2 ? null : to;
  track.scrollTo({left: to * track.clientWidth, behavior: instant || to !== i ? 'instant' : motion()});
  paintLightbox();
}
function paintLightbox() {
  const g = lb.p.gallery;
  $('lbCount').textContent = `${lb.i + 1} of ${g.length}`;
  $('lbCap').textContent = viewLabel(g, lb.i);
  [...$('lbTrack').children].forEach((slide, k) => slide.setAttribute('aria-hidden', k !== lb.i));
  [...$('lbThumbs').children].forEach((thumb, k) => {
    thumb.setAttribute('aria-current', k === lb.i);
    if (k === lb.i) thumb.scrollIntoView({block: 'nearest', inline: 'nearest'});
  });
}
function setZoom(on, x = 50, y = 50) {
  lb.zoom = on;
  $('lbStage').classList.toggle('zoomed', on);
  $('lbZoom').textContent = on ? 'Zoom out' : 'Zoom in';
  panTo(x, y);
}
function panTo(x, y) {
  lb.x = Math.min(100, Math.max(0, x));
  lb.y = Math.min(100, Math.max(0, y));
  const img = $('lbTrack').children[lb.i]?.firstElementChild;
  if (img) img.style.transformOrigin = `${lb.x}% ${lb.y}%`;
}
const lbPoint = e => {
  const r = $('lbTrack').getBoundingClientRect();
  return [(e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100];
};

/* ---------- Comparison ---------- */
// Listed details are filed by topic and shown word for word. Nothing is converted or filled in.
// "33 CFM at 8 bar" belongs under both flow rate and pressure, so a detail goes under every topic it covers.
// Units are matched exactly, capitals included, so R134a gas is not read as 134 amps.
const unit = list => new RegExp(`\\d[\\s-]?(?:${list})(?![\\w/²³]|\\sper\\s(?:hour|min))`);
const TOPICS = [
  ['Power', unit('kW|W|HP|hp')],
  ['Electrical', /\d\s?(?:V|A|Ah|kVA|Hz|[Aa]mps?)\b|\b(?:[Ss]ingle|[Tt]hree|1|3)[- ][Pp]hase/],
  ['Pressure', /\d\s?(?:m?bar|psi|[MkK]Pa)\b/i],
  ['Flow rate', /\bCFM\b|\bLPM\b|\bair\s?flow\b|(?:L|m³)\/(?:min|hr?)\b/i],
  ['Speed and work rate', /\brpm\b|\bmm\/s|\bm\/min\b|\bkm\/h\b|m²\s?(?:\/|per\s)h/i],
  ['Load and weight', unit('kgf?|[Tt]onnes?|t|g')],
  ['Volume', unit('L|m[Ll]|[Ll]itres?|[Gg]allons?')],
  ['Temperature', /°[CF]\b/],
  ['Size and range', unit('mm\\/m|mm|cm|m²|m³|m|[Ii]nch(?:es)?|[µμ]m|[Mm]icrons?')],
  ['Standards', /\b(?:AS|NZS|AS\/NZS|ADR|ISO|EN|IEC)\s?\d(?!\d*\staper)|\bCE\b|\bIP\s?\d\d|\bATEX\b|\bIECEx\b|\b[Cc]ertif/],
  ['Warranty', /\bwarranty\b|\bguarantee\b/i],
  ['Other details', /(?!)/]
];
function topicsOf(p) {
  const out = {};
  // Commas separate details, except inside brackets and in runs of figures such as "24, 36, 48 and 80 V".
  for (const part of p.specs.flatMap(s => s.split(/[,;]\s+(?![^(]*\)|\d+(?:,\s|\s(?:and|or)\b))|\s\|\s/)).map(s => s.trim()).filter(Boolean)) {
    const names = TOPICS.filter(([, test]) => test.test(part)).map(([name]) => name);
    if (!names.length) names.push(/\bmotor\b/i.test(part) ? 'Power' : 'Other details');
    for (const name of names) (out[name] ??= []).push(part);
  }
  return out;
}
const cmp = {qty: 1, only: false};
function toggleCompare(p, on) {
  if (on && !compare.includes(p.id)) {
    if (compare.length >= COMPARE_MAX) {
      toast(`You can compare up to ${COMPARE_MAX} products. Remove one first.`, {label: 'Open comparison', run: openCompare});
      return paintCompare();
    }
    compare.push(p.id);
    say(`${p.name} added to compare. ${compare.length} of ${COMPARE_MAX}.`);
  } else if (!on) compare = compare.filter(id => id !== p.id);
  paintCompare();
}
function paintCompare({save = true} = {}) {
  const n = compare.length;
  $('tray').hidden = !n;
  document.body.classList.toggle('has-tray', n > 0);
  $('trayItems').innerHTML = compare.map(id => products[id]).map(p => `<li><img src="${escapeHTML(p.gallery[0].src)}" alt=""><button type="button" data-uncompare="${p.id}" aria-label="Remove ${escapeHTML(p.name)} from compare">×</button></li>`).join('');
  $('trayText').textContent = n === 1 ? 'Add another product to compare' : `${n} of ${COMPARE_MAX} products to compare`;
  for (const box of document.querySelectorAll('[data-compare]')) box.checked = compare.includes(+box.dataset.compare);
  if (save) store.set(COMPARE_KEY, compare.map(id => products[id].sku));
}
function compareRows(items) {
  const rows = [];
  const row = (label, cells, keys = cells) => rows.push({label, cells, same: items.length > 1 && keys.every(k => k === keys[0])});
  const priced = items.map(p => p.cents).filter(Boolean), low = Math.min(...priced), spread = priced.length > 1 && Math.max(...priced) > low;
  row('Est. unit price', items.map(p => `<b class="cmp-price">${price(p)}</b>` + (!spread || !p.cents ? '' : p.cents === low ? '<small class="best">Lowest estimate</small>'
    : `<small>${money(p.cents - low)} more${p.cents < low * 3 ? ` (${Math.round((p.cents / low - 1) * 100) || '<1'}%)` : ''}</small>`)), items.map(p => p.cents));
  if (cmp.qty > 1) row(`Est. total for ${cmp.qty.toLocaleString('en-AU')}`, items.map(p => `<b class="cmp-price">${lineTotal(p, cmp.qty)}</b>`));
  row('SKU', items.map(p => `<code>${escapeHTML(p.sku)}</code>`));
  row('Division', items.map(p => escapeHTML(p.category)));
  const topics = items.map(topicsOf);
  for (const [name] of TOPICS) {
    if (!topics.some(t => t[name])) continue;
    row(name, topics.map(t => t[name] ? `<ul>${t[name].map(s => `<li>${escapeHTML(s)}</li>`).join('')}</ul>` : '<span class="none">Not listed</span>'));
  }
  return rows;
}
function compareHTML() {
  const items = compare.map(id => products[id]);
  if (!items.length) return `<p class="panel-lead">Nothing to compare yet. Tick Compare on any product, then open it here.</p><div class="actions"><button type="button" class="btn-quiet" id="browse">Browse the catalogue</button></div>`;
  const last = items[items.length - 1];
  const options = products.filter(p => p.division_slug === last.division_slug && !compare.includes(p.id)).sort((a, b) => a.name.localeCompare(b.name, 'en'));
  return `<div class="cmp-bar"><label>Quantity<input type="number" id="cmpQty" min="1" max="999999" value="${cmp.qty}" inputmode="numeric"></label>
  ${items.length < COMPARE_MAX && options.length ? `<label class="cmp-pick">Add from ${escapeHTML(last.category)}<select id="cmpAdd"><option value="">Choose a product</option>${options.map(p => `<option value="${p.id}">${escapeHTML(p.name)}</option>`).join('')}</select></label>` : ''}
  ${items.length > 1 ? `<label class="cmp"><input type="checkbox" id="cmpOnly"${cmp.only ? ' checked' : ''}>Only show differences</label>` : ''}</div>
  <div class="cmp-scroll" tabindex="0" role="region" aria-label="Product comparison">${compareTable(items)}</div>
  <p class="fine">Estimated unit prices in AUD, confirmed on your quote. ${SHIP_NOTE}. No GST added. Specifications are shown as listed.</p>`;
}
function compareTable(items) {
  const rows = compareRows(items), shownRows = cmp.only ? rows.filter(r => !r.same) : rows;
  return `<table class="cmp-table" style="--n:${items.length}">
  <thead><tr><td></td>${items.map(p => `<th scope="col"><img src="${escapeHTML(p.gallery[0].src)}" alt=""><button type="button" class="linkish" data-cmp-open="${p.id}">${escapeHTML(p.name)}</button><button type="button" class="btn-text" data-uncompare="${p.id}">Remove<span class="sr-only"> ${escapeHTML(p.name)}</span></button></th>`).join('')}</tr></thead>
  <tbody>${shownRows.map(r => `<tr${r.same ? ' class="same"' : ''}><th scope="row">${r.label}</th>${r.cells.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>
  <tfoot><tr><td></td>${items.map(p => `<td><button type="button" class="primary" data-cmp-add="${p.id}">Add ${cmp.qty > 1 ? cmp.qty.toLocaleString('en-AU') + ' ' : ''}to quote<span class="sr-only">: ${escapeHTML(p.name)}</span></button></td>`).join('')}</tr></tfoot></table>`;
}
function openCompare() {
  openPanel('Compare products', compareHTML(), 'compare');
}
function renderCompare(focusId) {
  const scroll = $('content').querySelector('.cmp-scroll'), left = scroll?.scrollLeft || 0, top = scroll?.scrollTop || 0;
  $('content').innerHTML = compareHTML();
  $('content').querySelector('.cmp-scroll')?.scrollTo(left, top);
  ($(focusId) || $('content').querySelector('[data-uncompare]') || $('close')).focus();
}

/* ---------- Quote cart ---------- */
function add(p, q) {
  cart.set(p, quantity((cart.get(p) || 0) + q));
  sync();
  const name = p.name.length > 72 ? p.name.slice(0, 69) + '…' : p.name;
  toast(`Added ${q.toLocaleString('en-AU')} × ${name}`, VIEW_CART);
}
function sync({save = true} = {}) {
  const rows = lines(), units = rows.reduce((sum, row) => sum + row.q, 0), sum = total(rows);
  $('count').textContent = units > 99999 ? '99,999+' : units.toLocaleString('en-AU');
  $('estimate').innerHTML = `<span>Est. ${sum}</span><span>Excludes shipping</span>`;
  $('cart').setAttribute('aria-label', `Trade Quote Cart, ${plural(units, 'unit')}, estimated ${sum}. ${SHIP_NOTE}`);
  for (const p of packs.keys()) if (!cart.has(p)) packs.delete(p);
  if (save) store.set(CART_KEY, rows.map(({p, q}) => packs.has(p) ? [p.sku, q, packs.get(p)] : [p.sku, q]));
}
// Reads every shape the cart has been saved in: [[sku, qty, pack?]], [{sku, qty}] and {sku: qty}. Unknown SKUs are skipped.
function readCart() {
  const saved = store.get(CART_KEY);
  const rows = Array.isArray(saved) ? saved : saved && typeof saved === 'object' ? Object.entries(saved) : [];
  cart.clear();
  packs.clear();
  for (const row of rows) {
    const [sku, q, pack] = Array.isArray(row) ? row : [row?.sku, row?.qty ?? row?.quantity ?? row?.q, row?.pack];
    const p = findSku(sku);
    if (!p || !(Number(q) > 0)) continue;
    cart.set(p, quantity((cart.get(p) || 0) + Number(q)));
    if (pack?.per > 0) packs.set(p, {per: quantity(pack.per), ...(tierById(pack.box).load && pack.load > 0 ? {box: pack.box, load: quantity(pack.load)} : {})});
  }
}
function readCompare() {
  const saved = store.get(COMPARE_KEY);
  const ids = (Array.isArray(saved) ? saved : []).map(x => findSku(typeof x === 'string' ? x : x?.sku)?.id).filter(id => id !== undefined);
  compare = [...new Set(ids)].slice(0, COMPARE_MAX);
}
function drawerHTML(rows) {
  if (!rows.length) {
    return `<p class="panel-lead">Your quote cart is empty. Add products from the catalogue, or paste a list of SKUs with Quick Order.</p>
    <div class="actions"><button type="button" class="primary" id="browse">Browse the catalogue</button><button type="button" class="btn-quiet" id="emptyPad">Quick Order by SKU</button>${cleared ? '<button type="button" class="btn-text" id="restore">Undo clear cart</button>' : ''}</div>`;
  }
  return rows.map(({p, q}) => `<section class="line" data-id="${p.id}"><img src="${escapeHTML(p.gallery[0].src)}" alt="">
  <div class="l-name"><strong>${escapeHTML(p.name)}</strong><small>${escapeHTML(p.sku)} · ${escapeHTML(p.category)}</small><small><span class="l-each">${price(p, q)}</span> each</small></div>
  <button type="button" class="btn-text" data-remove aria-label="Remove ${escapeHTML(p.name)}">Remove</button>
  <div class="l-qty"><div class="stepper"><button type="button" data-step="-1" aria-label="Decrease quantity">−</button><input aria-label="Quantity for ${escapeHTML(p.name)}" type="number" min="1" max="999999" value="${q}" inputmode="numeric"><button type="button" data-step="1" aria-label="Increase quantity">+</button></div>
  <div class="l-sets" role="group" aria-label="Set quantity">${presets.map(n => `<button type="button" data-set="${n}">${n}</button>`).join('')}</div></div>
  <div class="l-foot"><small class="l-pack">${packText(q, packs.get(p))}</small><p><strong class="l-sum">${lineTotal(p, q)}</strong><small class="ship-note">${SHIP_NOTE}</small></p></div></section>`).join('');
}
function footHTML(rows) {
  return !rows.length ? '' : `<div class="row"><b>Estimated subtotal</b><button type="button" class="btn-text" id="clear">Clear cart</button></div>
  <div class="price" id="subtotal">${total(rows)}<small>Confirmed on your written quote. No GST added.</small><small class="ship-note">${SHIP_NOTE}</small></div>
  <button type="submit" form="request" class="primary" id="formal">Request a written quote</button>
  <div class="cart-more"><button type="button" class="btn-quiet" id="cartSheet">Print or save as PDF</button><button type="button" class="btn-quiet" id="cartCsv">Download spreadsheet</button><button type="button" class="btn-quiet" id="cartCopy">Copy summary</button></div>`;
}
function drawer({form = false} = {}) {
  setRequest({rows: lines()});
  $('foot').innerHTML = footHTML(order);
  openPanel('Trade quote cart', drawerHTML(order), 'drawer');
  if (form && order.length) toForm();
}
function updateLine(el) {
  const line = el.closest('.line');
  const p = products[line?.dataset.id];
  if (!p) return;
  if (el.hasAttribute('data-remove')) cart.delete(p);
  else {
    const q = quantity(el.dataset.set ?? (el.dataset.step ? (cart.get(p) || 1) + Number(el.dataset.step) : el.value));
    cart.set(p, q);
    line.querySelector('input').value = q;
    line.querySelector('.l-sum').textContent = lineTotal(p, q);
    line.querySelector('.l-each').textContent = price(p, q);
    line.querySelector('.l-pack').textContent = packText(q, packs.get(p));
  }
  sync();
  if (!cart.size) return drawer();
  if (!cart.has(p)) {
    // Keep keyboard focus in the cart after its button disappears.
    const next = line.nextElementSibling?.matches('.line') ? line.nextElementSibling : line.previousElementSibling;
    line.remove();
    (next?.querySelector('[data-remove]') || $('close')).focus();
  }
  order = lines();
  $('subtotal').firstChild.nodeValue = total(order);
  refresh();
}

/* ---------- Trade account: details kept on this device ---------- */
const ACCOUNT_FIELDS = [
  ['company', 'Company Name', 'autocomplete="organization" required', 'Company name'],
  ['tax', 'ABN / Tax ID', 'autocomplete="off"', 'Your ABN'],
  ['contact', 'Contact Name', 'autocomplete="name" required', 'Contact name'],
  ['email', 'Email', 'type="email" autocomplete="email" required', 'Email'],
  ['phone', 'Phone', 'type="tel" autocomplete="tel"', 'Phone'],
  ['delivery', 'Delivery Suburb, Postcode & Country', 'autocomplete="off"', 'Delivery city and country'],
  ['reference', 'Trade Account Reference (if you have one)', 'autocomplete="off"', 'Trade account reference']
];
let sessionAccount = null; // used only when the browser refuses to store anything
function loadAccount() {
  const saved = store.get(ACCOUNT_KEY);
  if (saved && typeof saved === 'object' && !Array.isArray(saved)) return saved;
  const old = store.get(OLD_ACCOUNT_KEY);
  if (!old || typeof old !== 'object' || Array.isArray(old)) return sessionAccount;
  // Details saved by the previous version of the site carry over once, then live under the new name.
  const account = Object.fromEntries(ACCOUNT_FIELDS.map(([name,,, was]) => [name, String(old[was] ?? old[name] ?? '').trim()]));
  if (!Object.values(account).some(Boolean)) return null;
  if (store.set(ACCOUNT_KEY, account)) store.drop(OLD_ACCOUNT_KEY);
  return account;
}
function saveAccount(details) {
  const account = {...loadAccount(), ...details};
  const kept = store.set(ACCOUNT_KEY, account);
  sessionAccount = account;
  fillForms(true);
  return kept;
}
function forgetAccount() {
  store.drop(ACCOUNT_KEY);
  store.drop(OLD_ACCOUNT_KEY);
  sessionAccount = null;
  for (const [name] of ACCOUNT_FIELDS) if ($('request').elements[name]) $('request').elements[name].value = '';
  $('request').elements.ordertype.value = '';
  $('request').elements.remember.checked = false;
  for (const name of ['name', 'company', 'email', 'phone']) $('enqForm').elements[name].value = '';
  renderAccountStatus();
}
// Saved details fill the quote and enquiry forms. Anything already typed there stays, unless the buyer has just saved new details.
function fillForms(replace = false) {
  const account = loadAccount();
  if (!account) return;
  const put = (form, name, value) => {
    const el = form.elements[name];
    if (replace ? value !== undefined : value && !el.value.trim()) el.value = value;
  };
  for (const name of ['company', 'tax', 'contact', 'email', 'phone', 'delivery', 'ordertype']) put($('request'), name, account[name]);
  for (const [name, from] of [['name', 'contact'], ['company', 'company'], ['email', 'email'], ['phone', 'phone']]) put($('enqForm'), name, account[from]);
  $('request').elements.remember.checked = true;
  renderAccountStatus();
}
function renderAccountStatus() {
  const account = loadAccount();
  $('accountStatus').hidden = !account?.company;
  $('accountStatus').textContent = account?.company ? `${account.company} is saved on this device. Quote and enquiry forms fill themselves in.` : '';
  $('accountOpen').textContent = account?.company ? 'View or edit trade details' : 'Open a Trade Account';
}
function saveAccountChoice() {
  const f = $('request').elements;
  if (f.remember.checked) saveAccount(Object.fromEntries(['company', 'tax', 'contact', 'email', 'phone', 'delivery', 'ordertype'].map(name => [name, f[name].value.trim()])));
  else {
    store.drop(ACCOUNT_KEY);
    store.drop(OLD_ACCOUNT_KEY);
    sessionAccount = null;
    renderAccountStatus();
  }
}
function accountHTML(editing) {
  const account = loadAccount();
  if (account?.company && !editing) {
    return `<p class="panel-lead">These details fill in every quote, quote sheet and enquiry on this device. They are only sent to us when you email a request.</p>
    <dl class="acct">${ACCOUNT_FIELDS.filter(([name]) => account[name]).map(([name, label]) => `<div><dt>${escapeHTML(label.replace(' (if you have one)', ''))}</dt><dd>${escapeHTML(account[name])}</dd></div>`).join('')}</dl>
    <div class="actions"><button type="button" class="primary" id="acctEdit">Edit details</button><button type="button" class="btn-quiet" id="acctEmail">Email registration request</button><button type="button" class="btn-text" id="acctForget">Forget saved details</button></div>`;
  }
  const values = account || Object.fromEntries(ACCOUNT_FIELDS.map(([name]) => [name, $('request').elements[name]?.value || '']));
  return `<p class="panel-lead">Save your business details once and every quote, quote sheet and enquiry fills itself in. They stay on this device until you email us a request.</p>
  <form id="accountForm" class="rfq-form">${ACCOUNT_FIELDS.map(([name, label, attrs]) => `<label${name === 'reference' ? ' class="rfq-wide"' : ''}>${escapeHTML(label)}<input name="${name}" ${attrs} value="${escapeHTML(values[name] || '')}"></label>`).join('')}
  <p class="acct-status" id="acctStatus" role="status"></p>
  <div class="actions"><button class="primary">${account ? 'Save changes' : 'Save trade details'}</button>${account?.company ? '<button type="button" id="acctCancel">Cancel</button>' : ''}${account ? '<button type="button" class="linkish" id="acctForget">Forget saved details</button>' : ''}</div>
  <p class="rfq-legal">Every Voice Pty Ltd (ABN 37 696 098 218) issues ABN invoices, not GST tax invoices, until GST-registered. No GST is added.</p></form>`;
}
function openAccount(editing = false) {
  openPanel('Trade account', accountHTML(editing), 'account');
  if ($('accountForm')) {
    checkAbn($('accountForm').elements.tax);
    [...$('accountForm').elements].find(el => el.name && !el.value)?.focus({preventScroll:true});
  }
}
function submitAccount() {
  const f = $('accountForm').elements;
  const kept = saveAccount(Object.fromEntries(ACCOUNT_FIELDS.map(([name]) => [name, f[name].value.trim()])));
  if (!kept) {
    $('acctStatus').textContent = 'This browser is blocking storage, so these details last only while this page is open.';
    return;
  }
  openAccount();
  toast('Trade details saved on this device.');
}
function emailAccount() {
  const account = loadAccount();
  const rows = ACCOUNT_FIELDS.filter(([name]) => account[name]).map(([name, label]) => `${label.replace(' (if you have one)', '')}: ${account[name]}`);
  location.href = mailLink(`${BRAND} | Trade account registration — ${account.company}`,
    [`Please register this business as a ${BRAND} trade account for repeat quotes and stockist pricing.`, '', ...rows, '', LEGAL].join('\r\n'));
}
// Every ABN carries a check digit pair, so a typing mistake shows up without looking it up. Overseas tax IDs pass through.
function checkAbn(el) {
  const digits = el.value.replace(/\D/g, '');
  const wrong = digits.length === 11 && !/[a-z]/i.test(el.value)
    && [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19].reduce((sum, weight, i) => sum + weight * (Number(digits[i]) - (i ? 0 : 1)), 0) % 89 !== 0;
  el.setCustomValidity(wrong ? 'Check this ABN. These 11 digits do not add up to a valid number.' : '');
  return digits.length === 11 && !wrong && !/[a-z]/i.test(el.value) ? digits.replace(/^(\d\d)(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3 $4') : el.value;
}

/* ---------- Written quote request ---------- */
// Same items on the same day give the same reference, so a printed sheet can be matched to its email.
function quoteRef(rows) {
  let hash = 2166136261;
  for (const ch of rows.map(({p, q}) => `${p.sku}*${q}`).sort().join('|')) hash = Math.imul(hash ^ ch.codePointAt(0), 16777619);
  const now = new Date(), two = n => String(n).padStart(2, '0');
  return `TQ-${now.getFullYear()}${two(now.getMonth() + 1)}${two(now.getDate())}-${(hash >>> 0).toString(36).toUpperCase().padStart(7, '0').slice(-5)}`;
}
const qtyText = (p, q) => q + (packText(q, packs.get(p)) ? ` (${packText(q, packs.get(p))})` : '');
function summary() {
  const f = $('request').elements;
  const pairs = [
    ['Company', f.company.value],
    ['ABN / Tax ID', f.tax.value],
    ['Contact', f.contact.value],
    ['Email', f.email.value],
    ['Phone', f.phone.value],
    ['Delivery', f.delivery.value],
    ['Trade account reference', loadAccount()?.reference || ''],
    ['Order type', f.ordertype.value],
    ['Required by', f.needed.value],
    ['Notes', f.notes.value]
  ].filter(([, value]) => String(value).trim()).map(([label, value]) => `${label}: ${String(value).trim()}`);
  const intro = quoteKind === 'industry'
    ? `Please quote the full ${quoteIndustry.name} range (${quoteIndustry.count} products) from ${BRAND}.`
    : `Please provide a ${BRAND} trade quote.`;
  const itemLines = order.length ? [
    `Reference: ${quoteRef(order)}`,
    `Estimated subtotal: ${total(order)}. ${SHIP_NOTE}.`,
    'SKU | Product | Division | Quantity | Est. unit price | Est. line total',
    ...order.map(({p, q}) => [p.sku, p.name, p.category, qtyText(p, q), price(p, q), lineTotal(p, q)].join(' | ')),
    ''
  ] : [];
  return [intro, '', ...pairs, '', ...itemLines, 'Please confirm price, volume rates, stock, lead time and freight.', LEGAL].join('\r\n');
}
function subjectLine() {
  const company = $('request').elements.company.value.trim();
  const base = quoteKind === 'industry' ? `${BRAND} | ${quoteIndustry.name} stockist quote` : `${BRAND} | Trade quote`;
  return company ? `${base} — ${company}` : base;
}
const mailLink = (subject, body) => `mailto:${SALES}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
function refresh() {
  clearTimeout(timer);
  for (const id of ['copy', 'cartCopy']) if ($(id)) $(id).textContent = 'Copy summary';
  $('manual').hidden = true;
  $('csv').hidden = $('formSheet').hidden = !order.length;
  $('notice').textContent = mailLink(subjectLine(), summary()).length > MAIL_LIMIT
    ? `This request is long, so we copy the summary for you to paste into the email to ${SALES}.`
    : 'This opens your email app so you can review the request before it sends.';
}
const REQUIRED = ['company', 'contact', 'email'];
const firstMissing = () => REQUIRED.map(name => $('request').elements[name]).find(el => !el.value.trim() || !el.checkValidity());
// One request form serves the cart, single items, stockist ranges and general quotes. Notes are kept apart for each.
function setRequest({rows = [], industry = null} = {}) {
  const notes = $('request').elements.notes;
  drafts.set(quoteKey, notes.value);
  quoteKind = industry ? 'industry' : 'trade';
  quoteIndustry = industry;
  quoteKey = industry?.id || 'trade';
  notes.value = drafts.get(quoteKey) || (industry ? `Full ${industry.name} range.` : '');
  order = rows;
  fillForms();
  refresh();
}
function toForm() {
  $('request').scrollIntoView({block:'start', behavior:motion()});
  (firstMissing() || $('request').elements.notes).focus({preventScroll:true});
}
function quote(rows, industry = null) {
  setRequest({rows, industry});
  const lead = industry
    ? `<p class="panel-lead">Ask for stockist pricing across ${industry.count} products in ${industry.group.length} divisions. Add your delivery location and expected volumes in Notes.</p>`
    : rows.length
      ? `<div class="items"><table><thead><tr><th>SKU</th><th>Product</th><th>Qty</th><th>Est. unit</th></tr></thead><tbody>
        ${rows.map(({p, q}) => `<tr><td>${escapeHTML(p.sku)}</td><td>${escapeHTML(p.name)}</td><td>${escapeHTML(qtyText(p, q))}</td><td>${price(p, q)}</td></tr>`).join('')}
        </tbody></table></div><p class="panel-lead">Estimated subtotal <b>${total(rows)}</b>, confirmed on your written quote. No GST added. ${SHIP_NOTE}.</p>`
      : '<p class="panel-lead">Tell us the products and quantities you need in Notes. Pallet and container rates are confirmed on the quote. To quote exact items, <button type="button" class="linkish" id="emptyPad">paste your SKUs into Quick Order</button> instead.</p>';
  openPanel(industry ? 'Stockist quote' : 'Trade quote', lead, 'quote');
}
// "Request a bulk quote" continues with the cart when there is one.
const bulkQuote = () => !ready && !loadFailed ? notReady() : cart.size ? drawer({form: true}) : quote([]);

function csvCell(value) {
  let cell = String(value ?? '');
  if (/^[=+\-@]/.test(cell)) cell = "'" + cell;
  return /[",\r\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell;
}
function downloadCsv(rows = order) {
  const packed = rows.some(({p, q}) => packText(q, packs.get(p)));
  const header = ['SKU', 'Product', 'Division', 'Quantity', 'Est unit AUD (excl. shipping)', 'Est line AUD (excl. shipping)', 'Shipping', 'GST', ...(packed ? ['Pack size given by buyer'] : [])];
  const body = rows.map(({p, q}) => [
    p.sku, p.name, p.category, q,
    p.cents ? (unitCents(p, q) / 100).toFixed(2) : '',
    p.cents ? (lineCents(p, q) / 100).toFixed(2) : '',
    SHIP_NOTE, 'No GST added',
    ...(packed ? [packText(q, packs.get(p))] : [])
  ].map(csvCell).join(','));
  // The byte-order mark makes Excel read ×, — and ² correctly.
  const blob = new Blob(['\ufeff' + [header.join(','), ...body].join('\r\n')], {type:'text/csv;charset=utf-8'});
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `factory-business-automation-quote-${quoteRef(rows)}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/* ---------- Printed quote sheet ---------- */
function sheetHTML(rows) {
  const f = $('request').elements, value = name => f[name].value.trim();
  const needed = value('needed') ? new Date(value('needed') + 'T00:00').toLocaleDateString('en-AU', {dateStyle: 'long'}) : '';
  const field = (label, text) => `<div><dt>${label}</dt><dd>${escapeHTML(text) || '<span class="rule"></span>'}</dd></div>`;
  // Page margin boxes put the reference and page number on every sheet in browsers that support them.
  return `<style>@page{@bottom-left{content:"${BRAND} quote sheet ${quoteRef(rows)}";font:8pt Barlow,sans-serif;color:#516175}@bottom-right{content:"Page " counter(page) " of " counter(pages);font:8pt Barlow,sans-serif;color:#516175}}</style>
  <header class="sh-head"><div class="sh-brand"><svg viewBox="0 0 40 40" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M2 36V15L14 8v10L26 11v8l5-3V4h6v32zM8 25v6h5v-6zm9 0v6h5v-6zm9 0v6h5v-6z"/></svg><p><b>${BRAND}</b>Industrial B2B Supply</p></div>
  <div class="sh-title"><h1>Commercial Quote Sheet</h1><p>Reference <b>${quoteRef(rows)}</b></p><p>Date <b>${new Date().toLocaleDateString('en-AU', {dateStyle: 'long'})}</b></p></div></header>
  <div class="sh-parties"><section><h2>Supplier</h2><p><b>Every Voice Pty Ltd</b><br>ABN 37 696 098 218 · ACN 696 098 218<br>Business name: ${BRAND}<br>Brisbane, QLD, Australia<br>${SALES}<br>${SITE}</p></section>
  <section><h2>Prepared for</h2><dl>${field('Company', value('company'))}${field('ABN / Tax ID', value('tax'))}${field('Contact', [value('contact'), value('email'), value('phone')].filter(Boolean).join('\n'))}${field('Delivery to', value('delivery'))}${needed ? field('Required by', needed) : ''}${value('ordertype') ? field('Order type', value('ordertype')) : ''}</dl></section></div>
  <table><thead><tr><th>Item</th><th>SKU</th><th>Description</th><th>Qty</th><th>Est. unit (AUD)</th><th>Est. total (AUD)</th></tr></thead>
  <tbody>${rows.map(({p, q}, i) => `<tr><td>${i + 1}</td><td>${escapeHTML(p.sku)}</td><td><b>${escapeHTML(p.name)}</b><small>${escapeHTML(p.category)}${packText(q, packs.get(p)) ? ` · ${escapeHTML(packText(q, packs.get(p)))}, pack size given by buyer` : ''}</small></td><td>${q.toLocaleString('en-AU')}</td><td>${price(p, q)}</td><td>${lineTotal(p, q)}</td></tr>`).join('')}</tbody></table>
  <dl class="sh-totals"><div><dt>Estimated subtotal</dt><dd>${total(rows)}</dd></div><div><dt>Shipping</dt><dd>Excluded. AU sea/air freight quoted per order</dd></div><div><dt>GST</dt><dd>No GST added</dd></div><div class="sum"><dt>Estimated total (excludes shipping)</dt><dd>${total(rows)}</dd></div></dl>
  ${value('notes') ? `<section class="sh-notes"><h2>Buyer notes</h2><p>${escapeHTML(value('notes'))}</p></section>` : ''}
  <section class="sh-terms"><h2>Terms</h2><ol><li>Prices are estimates in Australian dollars until confirmed on a written quote.</li><li>${SHIP_NOTE}.</li><li>Stock, lead time, and any volume, pallet or container rate are confirmed in writing before you pay.</li><li>Not registered for GST — no GST added. Every Voice Pty Ltd issues ABN invoices (not GST tax invoices) until GST-registered.</li><li>Payment of an approved invoice is through Stripe.</li></ol></section>
  <dl class="sh-sign">${['Approved by', 'Purchase order no.', 'Date'].map(label => `<div><dd><span class="rule"></span></dd><dt>${label}</dt></div>`).join('')}</dl>
  <p class="sh-send">To confirm this quote, email it to ${SALES} with the reference above.</p>`;
}
const pageTitle = document.title;
function stageSheet(rows) {
  $('sheet').innerHTML = sheetHTML(rows);
  document.body.classList.add('printing');
  document.title = `${BRAND} quote sheet ${quoteRef(rows)}`; // becomes the suggested PDF file name
}
function clearSheet() {
  document.body.classList.remove('printing');
  document.title = pageTitle;
  $('sheet').replaceChildren();
}
function printSheet(rows) {
  if (!rows.length) return;
  stageSheet(rows);
  print();
}

/* ---------- Quick order ---------- */
// Reads "SKU, 4", "4 x SKU", "SKU 1,200", "SKU (5 pcs)", "SKU<tab>4<tab>description" and similar lines from a pasted list.
// A number after the SKU wins over one before it, because the first column is often only a line number.
const COUNT = /^(?:qty|quantity|x|×)?[\s:=]*(\d{1,3}(?:,\d{3})+|\d+)\s*(?:x|×|ea|each|pcs?|pieces?|units?|off)?$/i;
function parseOrder(text) {
  const matched = new Map(), missed = [];
  text.split(/\r?\n/).forEach((raw, index) => {
    const line = raw.replace(/["()[\]]/g, ' ').trim();
    if (!line) return;
    // Thousands separators go first, so splitting at commas cannot turn 1,200 into 1.
    const cells = (line.includes('\t') ? line.split('\t') : line.replace(/(^|\s)(\d{1,3}(?:,\d{3})+)(?=\s|$)/g, (m, gap, n) => gap + n.replaceAll(',', '')).split(/[,;|]+|\s+/)).map(s => s.trim()).filter(Boolean);
    const counts = cells.map(c => c.match(COUNT));
    const start = Math.max(0, cells.findIndex((c, i) => !counts[i] && !/^(?:x|×|qty|quantity)[:=]?$/i.test(c)));
    let first = cells.findIndex(c => findSku(c)), last = first;
    // A SKU typed with spaces: join neighbouring cells until they make one.
    if (first < 0) for (let end = cells.length; end > start && first < 0; end--) if (findSku(cells.slice(start, end).join(''))) { first = start; last = end - 1; }
    const p = first < 0 ? null : findSku(cells.slice(first, last + 1).join(''));
    if (!p && !/\d/.test(line) && /\b(sku|part|code|item|qty|quantity|product|description)\b/i.test(line)) return; // a heading row
    const [from, to] = p ? [first, last] : [start, start];
    const found = counts.find((m, i) => m && i > to) || counts.find((m, i) => m && i < from);
    const amount = found ? Number(found[1].replaceAll(',', '')) : 1;
    if (!amount) return; // people paste whole price lists with a 0 beside whatever they do not want
    if (p) matched.set(p, quantity((matched.get(p) || 0) + amount));
    else missed.push({index, raw: raw.trim(), code: cells.filter((c, i) => !counts[i]).join(' ') || line, q: quantity(amount)});
  });
  return {matched: Array.from(matched, ([p, q]) => ({p, q})), missed};
}
let padText = '', padTimer;
function openQuickOrder() {
  if (!ready) return notReady();
  openPanel('Quick Order by SKU', `<p class="panel-lead">Copy the SKU and quantity columns from a spreadsheet and paste them here, or type one product per line. Commas, tabs and spaces all work.</p>
  <textarea id="pad" rows="6" spellcheck="false" autocapitalize="characters" autocomplete="off" aria-label="SKUs and quantities, one product per line" placeholder="AC-7KW-SCR, 2&#10;RP-SELECTIVE-BAY, 10">${escapeHTML(padText)}</textarea>
  <p id="padDone" class="account-status" hidden></p>
  <div id="padReport"></div>
  <div class="actions pad-actions"><button type="button" class="primary" id="padGo"></button><button type="button" class="btn-quiet" id="padCart" hidden>View quote cart</button><button type="button" class="btn-text" id="padClear">Clear list</button></div>`, 'pad');
  paintPad();
  $('pad').focus();
}
function paintPad() {
  const {matched, missed} = parseOrder(padText), units = matched.reduce((sum, {q}) => sum + q, 0);
  $('padReport').innerHTML = (matched.length ? `<div class="items pad-items"><table><thead><tr><th>SKU</th><th>Product</th><th>Qty</th><th>Est. total</th></tr></thead><tbody>${matched.map(({p, q}) =>
    `<tr><td>${escapeHTML(p.sku)}</td><td>${escapeHTML(p.name)}</td><td>${q.toLocaleString('en-AU')}</td><td>${lineTotal(p, q)}</td></tr>`).join('')}</tbody></table></div>
    <p class="panel-lead"><b>Est. ${total(matched)}</b> for ${plural(units, 'unit')}. No GST added. ${SHIP_NOTE}.</p>` : '')
    + (missed.length ? `<div class="pad-miss"><p><b>${missed.length === 1 ? '1 line has no matching SKU' : `${missed.length} lines have no matching SKU`}</b></p><ul>${missed.map(({index, raw, code}, i) => {
      const near = i < 25 && nearest(code);
      return `<li><span>${escapeHTML(raw)}</span>${near ? ` <button type="button" class="linkish" data-fix="${index}" data-sku="${escapeHTML(near.sku)}">Use ${escapeHTML(near.sku)}<span class="fix-name">, ${escapeHTML(near.name)}</span></button>` : ''}</li>`;
    }).join('')}</ul></div>` : '');
  $('padGo').disabled = !matched.length;
  $('padGo').textContent = matched.length ? `Add ${plural(matched.length, 'product')} to quote cart` : 'Add to quote cart';
  $('padClear').hidden = !padText.trim();
  return {matched, missed};
}
function runPad() {
  const {matched, missed} = parseOrder(padText);
  if (!matched.length) return $('pad').focus();
  for (const {p, q} of matched) cart.set(p, quantity((cart.get(p) || 0) + q));
  sync();
  // Lines that did not match stay in the box to be fixed.
  $('pad').value = padText = missed.map(m => m.raw).join('\n');
  paintPad();
  const done = `Added ${plural(matched.length, 'product')} to your quote cart.${missed.length ? ' The lines below still need a valid SKU.' : ''}`;
  $('padDone').hidden = $('padCart').hidden = false;
  $('padDone').textContent = done;
  say(done);
  (missed.length ? $('pad') : $('padCart')).focus();
}
function fixPad(button) {
  const rows = padText.split(/\r?\n/), index = +button.dataset.fix;
  const miss = parseOrder(padText).missed.find(m => m.index === index);
  rows[index] = `${button.dataset.sku}, ${miss?.q || 1}`;
  $('pad').value = padText = rows.join('\n');
  paintPad();
  ($('padReport').querySelector('[data-fix]') || $('padGo')).focus();
}

/* ---------- Events ---------- */
function cardClick(e) {
  const button = e.target.closest('button');
  if (!button) return;
  if (button.id === 'reset') {
    $('divFind').value = '';
    return apply({clearSearch:true});
  }
  if (button.dataset.near) return openDetail(products[button.dataset.near]);
  const art = button.closest('article');
  const p = products[art?.dataset.id];
  if (!p) return;
  const q = () => quantity(art.querySelector('[data-qty]')?.value || 1);
  if (button.dataset.slide) return setCardSlide(art, p, +art.dataset.idx + Number(button.dataset.slide));
  if (button.dataset.slideTo !== undefined) return setCardSlide(art, p, +button.dataset.slideTo);
  if (button.dataset.action === 'division') return apply({dept: p.department, slug: p.division_slug, scroll:true, clearSearch:true});
  if (button.dataset.action === 'add') return add(p, q());
  openDetail(p, +art.dataset.idx || 0);
}

$('search').addEventListener('input', () => { runFilter(); renderSuggest(); });
$('search').addEventListener('keydown', e => {
  const open = !$('suggest').hidden;
  const items = open ? [...$('suggest').children] : [];
  if (e.key === 'ArrowDown' && items.length) {
    e.preventDefault();
    sugIndex = (sugIndex + 1) % items.length;
    paintSug();
  } else if (e.key === 'ArrowUp' && items.length) {
    e.preventDefault();
    sugIndex = (sugIndex - 1 + items.length) % items.length;
    paintSug();
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (open && sugIndex >= 0) chooseSuggest(products[items[sugIndex].dataset.id]);
    else { hideSuggest(); toCatalogue(); }
  } else if (e.key === 'Escape' && open) {
    e.preventDefault();
    hideSuggest();
  }
});
$('searchClear').onclick = () => {
  $('search').value = '';
  hideSuggest();
  runFilter();
  toggleClear();
  $('search').focus();
};
$('suggest').addEventListener('mousedown', e => e.preventDefault());
$('suggest').onclick = e => {
  const item = e.target.closest('[data-id]');
  if (item) chooseSuggest(products[item.dataset.id]);
};
$('sort').onchange = runFilter;
// Move focus to the first new product, so keyboard users carry on from there when the button goes away.
const showMore = size => {
  const first = shown;
  append(size);
  productGrid.children[first]?.querySelector('h3 button').focus({preventScroll:true});
};
$('more').onclick = () => showMore();
$('all').onclick = () => showMore(matches.length);
$('viewGrid').onclick = () => setView('grid');
$('viewList').onclick = () => setView('list');
$('deptChips').onclick = e => {
  const button = e.target.closest('button');
  if (!button) return;
  const id = button.dataset.dept || '';
  apply({dept: id && id === active && !niche ? '' : id});
};
$('deptGrid').onclick = e => {
  const card = e.target.closest('[data-dept]');
  if (!card) return;
  const id = card.dataset.dept;
  apply({dept: id === active && !division && !niche ? '' : id, scroll:true});
};
$('industryGrid').onclick = e => {
  const item = industries.find(entry => entry.id === e.target.closest('[data-industry]')?.dataset.industry);
  if (item) apply({industry: niche?.id === item.id ? null : item, scroll:true});
};
$('allIndustries').onclick = () => apply({scroll:true});
$('filters').onclick = e => {
  const pill = e.target.closest('button');
  if (!pill || pill.hidden) return;
  const slug = pill.dataset.slug || '';
  apply({dept:active, industry:niche, slug: slug && slug === division ? '' : slug});
};
$('divFind').addEventListener('input', applyDivFind);
$('divFind').addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  const first = [...$('filters').querySelectorAll('button')].find(button => button.dataset.slug && !button.hidden);
  if (first && $('divFind').value.trim()) first.click();
});
$('activeFilters').onclick = e => {
  const button = e.target.closest('[data-clear]');
  if (!button) return;
  const kind = button.dataset.clear;
  if (kind === 'all') {
    $('divFind').value = '';
    apply({clearSearch:true});
  } else apply({
    dept: kind === 'dept' || kind === 'industry' ? '' : active,
    industry: kind === 'industry' ? null : niche,
    slug: kind === 'q' ? division : '',
    clearSearch: kind === 'q'
  });
  // The chip that had focus is gone, so carry on from the next one.
  ($('activeFilters').querySelector('button') || $('catTitle')).focus({preventScroll:true});
};
$('browseBtn').onclick = () => setBrowse($('browseMenu').hidden);
$('browseGrid').onclick = e => {
  const button = e.target.closest('[data-slug]');
  if (!button) return;
  setBrowse(false);
  apply({dept: button.dataset.dept || '', slug: button.dataset.slug, scroll:true, clearSearch:true});
};
$('browseMenu').addEventListener('click', e => { if (e.target.closest('a')) setBrowse(false); });
document.addEventListener('click', e => {
  if (!$('browseMenu').hidden && !e.target.closest('#browseMenu') && !e.target.closest('#browseBtn')) setBrowse(false);
  if (!e.target.closest('.search')) hideSuggest();
});
document.addEventListener('keydown', e => {
  const typing = e.target.closest?.('input,select,textarea');
  if (e.key === '/' && !typing && !$('panel').open && !$('lightbox').open && !e.metaKey && !e.ctrlKey && !e.altKey) {
    e.preventDefault();
    $('search').focus();
    $('search').select();
    return;
  }
  if (e.key === 'Escape') {
    if (!$('suggest').hidden) { hideSuggest(); return; }
    if (!$('browseMenu').hidden) { setBrowse(false); $('browseBtn').focus(); return; }
  }
  if (!detail || !$('panel').open || $('lightbox').open || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || typing) return;
  e.preventDefault();
  setDetailSlide(detail.i + (e.key === 'ArrowRight' ? 1 : -1));
});
document.addEventListener('input', e => { if (e.target.matches?.('[data-qty]')) updateCardTotal(e.target); });
$('heroBrowse').addEventListener('click', () => {
  if (!ready) return;
  $('divFind').value = '';
  apply({clearSearch:true});
});
$('close').onclick = () => $('panel').close();
$('panel').onclose = () => { if (!$('panel').open) detail = calc = null; };
// Close on a click outside, but not when a text selection only ends there.
let pressed = null;
$('panel').onpointerdown = e => { pressed = e.target; };
$('panel').onclick = e => {
  if (e.target !== $('panel') || pressed !== $('panel')) return;
  const rect = e.target.getBoundingClientRect();
  if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) $('panel').close();
};
productGrid.onclick = cardClick;
$('featuredGrid').onclick = cardClick;
$('cart').onclick = () => { if (ready) drawer(); };
$('content').oninput = e => {
  if (calc && e.target.closest('#calc')) return readCalc(e.target);
  if (e.target.id === 'pad') {
    padText = e.target.value;
    clearTimeout(padTimer);
    padTimer = setTimeout(() => {
      if (mode() !== 'pad') return;
      const {matched, missed} = paintPad();
      if (padText.trim()) { $('padDone').hidden = true; say(`${plural(matched.length, 'product')} matched${missed.length ? `, ${plural(missed.length, 'line')} not found` : ''}.`); }
    }, 180);
    return;
  }
  if (e.target.name === 'tax') return void checkAbn(e.target);
  // Repaint while typing, not on blur, so the click that follows still lands on its button.
  if (e.target.id !== 'cmpQty') return;
  cmp.qty = quantity(e.target.value);
  $('content').querySelector('.cmp-scroll').innerHTML = compareTable(compare.map(id => products[id]));
};
$('content').onsubmit = e => {
  e.preventDefault();
  if (e.target.id === 'accountForm') submitAccount();
  else if (calc) submitCalc();
};
$('content').onchange = e => {
  const el = e.target;
  if (el.id === 'units' && calc) { el.value = calc.n; return; }
  if (el.id === 'perPallet' && calc) { el.value = calc.per || ''; return; }
  if (el.id === 'perLoad' && calc) { el.value = calc.load[calc.tier]; return; }
  if (el.id === 'cmpAdd') { if (el.value) toggleCompare(products[el.value], true); return renderCompare('cmpAdd'); }
  if (el.id === 'cmpOnly') { cmp.only = el.checked; return renderCompare('cmpOnly'); }
  if (el.id === 'cmpQty') { el.value = cmp.qty; return; }
  if (el.name === 'tax') { el.value = checkAbn(el); return; }
  updateLine(el);
};
$('content').onclick = e => {
  const button = e.target.closest('button');
  if (!button) return;
  if (button.dataset.action === 'division' && detail?.p) {
    const p = detail.p;
    $('panel').close();
    return apply({dept: p.department, slug: p.division_slug, scroll:true, clearSearch:true});
  }
  if (button.dataset.vslide) return setDetailSlide(detail.i + Number(button.dataset.vslide));
  if (button.dataset.vthumb !== undefined) return setDetailSlide(+button.dataset.vthumb);
  if (button.dataset.preset && $('units')) { $('units').value = button.dataset.preset; return readCalc($('units')); }
  if (button.dataset.cmpOpen) return openDetail(products[button.dataset.cmpOpen]);
  if (button.dataset.cmpAdd) return add(products[button.dataset.cmpAdd], cmp.qty);
  if (button.dataset.uncompare) { toggleCompare(products[button.dataset.uncompare], false); return renderCompare(); }
  if (button.dataset.fix) return fixPad(button);
  switch (button.id) {
    case 'vopen': return openLightbox(detail.p, detail.i);
    case 'oneQuote': return quote([{p: calc.p, q: quantity((tierUnits(calc.tier) || 1) * calc.n)}]);
    case 'restore':
      for (const {p, q} of cleared.rows) cart.set(p, q);
      for (const [p, pack] of cleared.packs) packs.set(p, pack);
      cleared = null;
      sync();
      return drawer();
    case 'browse': $('panel').close(); return toCatalogue();
    case 'emptyPad': return openQuickOrder();
    case 'padGo': return runPad();
    case 'padCart': return drawer();
    case 'padClear': $('pad').value = padText = ''; $('padDone').hidden = $('padCart').hidden = true; paintPad(); return $('pad').focus();
    case 'acctEdit': return openAccount(true);
    case 'acctCancel': return openAccount();
    case 'acctEmail': return emailAccount();
    case 'acctForget': forgetAccount(); openAccount(true); return toast('Saved details removed from this device.');
    case 'include': return;
  }
  updateLine(button);
};
$('foot').onclick = async e => {
  const button = e.target.closest('button');
  if (!button) return;
  if (button.id === 'formal') {
    // First press takes a new buyer to the form. Once the details are in, the same button sends the request.
    const missing = firstMissing(), box = missing?.getBoundingClientRect();
    if (missing && (box.top < 60 || box.bottom > $('foot').getBoundingClientRect().top)) { e.preventDefault(); toForm(); }
    return;
  }
  if (button.id === 'cartSheet') return printSheet(lines());
  if (button.id === 'cartCsv') return downloadCsv(lines());
  if (button.id === 'cartCopy') return copyAndTell();
  if (button.id === 'clear') { cleared = {rows: lines(), packs: new Map(packs)}; cart.clear(); sync(); drawer(); }
};
$('bulk').onclick = $('catQuote').onclick = bulkQuote;
$('nicheRfq').onclick = () => quote([], niche);
for (const id of ['padOpen', 'padOpen2', 'padOpen3']) $(id).onclick = openQuickOrder;
$('accountOpen').onclick = () => openAccount();
document.body.addEventListener('click', e => {
  const kind = e.target.closest('[data-open]')?.dataset.open;
  if (kind === 'pad') openQuickOrder();
  else if (kind === 'account') openAccount();
  else if (kind === 'quote') bulkQuote();
});

// Hero drawing: plain clicks filter the catalogue here, anything else follows the storefront link.
document.querySelector('.site').addEventListener('click', e => {
  const space = e.target.closest('a[data-slug]');
  if (!space || !ready || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  const slug = space.dataset.slug;
  $('divFind').value = '';
  apply({dept: departmentOf(slug), slug, scroll:true, clearSearch:true});
});

document.addEventListener('change', e => {
  if (e.target.matches?.('[data-compare]')) toggleCompare(products[e.target.dataset.compare], e.target.checked);
});
$('trayGo').onclick = openCompare;
$('trayClear').onclick = () => { compare = []; paintCompare(); say('Comparison cleared.'); };
$('trayItems').onclick = e => {
  const button = e.target.closest('[data-uncompare]');
  if (!button) return;
  toggleCompare(products[button.dataset.uncompare], false);
  if (compare.length) $('trayGo').focus();
};

$('lbClose').onclick = () => $('lightbox').close();
$('lightbox').onclose = () => {
  if (lb && detail?.p === lb.p) setDetailSlide(lb.i);
  lb = null;
  $('lbTrack').replaceChildren();
};
$('lbPrev').onclick = () => showSlide(lb.i - 1);
$('lbNext').onclick = () => showSlide(lb.i + 1);
$('lbZoom').onclick = () => setZoom(!lb.zoom);
$('lbThumbs').onclick = e => {
  const thumb = e.target.closest('[data-lb]');
  if (thumb) showSlide(+thumb.dataset.lb);
};
$('lightbox').addEventListener('keydown', e => {
  const step = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[e.key];
  if (!step || !lb) return;
  e.preventDefault();
  if (lb.zoom) panTo(lb.x + step[0] * 12, lb.y + step[1] * 12);
  else if (step[0]) showSlide(lb.i + step[0]);
});
$('lbTrack').addEventListener('scroll', () => {
  if (!lb) return;
  const i = Math.round($('lbTrack').scrollLeft / $('lbTrack').clientWidth);
  if (lb.goal !== null) { if (i === lb.goal) lb.goal = null; return; }
  if (i !== lb.i && lb.p.gallery[i]) { lb.i = i; paintLightbox(); }
}, {passive:true});
$('lbTrack').addEventListener('click', e => {
  if (e.target.tagName === 'IMG') setZoom(!lb.zoom, ...lbPoint(e));
  else $('lightbox').close();
});
$('lbTrack').addEventListener('pointerdown', e => { if (lb) { lb.goal = null; lb.last = [e.clientX, e.clientY]; } });
$('lbTrack').addEventListener('pointermove', e => {
  if (!lb?.zoom) return;
  if (e.pointerType === 'mouse') return panTo(...lbPoint(e));
  const [x, y] = lb.last || [e.clientX, e.clientY];
  panTo(lb.x - (e.clientX - x) / $('lbTrack').clientWidth * 110, lb.y - (e.clientY - y) / $('lbTrack').clientHeight * 110);
  lb.last = [e.clientX, e.clientY];
});
addEventListener('resize', () => { if (lb) showSlide(lb.i, true); });

$('formSheet').onclick = () => printSheet(order);
// Ctrl+P from the cart or quote form prints the quote sheet instead of the page behind it.
addEventListener('beforeprint', () => {
  if (document.body.classList.contains('printing')) return;
  const rows = mode() === 'drawer' ? lines() : mode() === 'quote' ? order : [];
  if (rows.length) stageSheet(rows);
});
addEventListener('afterprint', clearSheet);
$('request').oninput = e => {
  if (e.target.name === 'tax') checkAbn(e.target);
  refresh();
};
$('request').onchange = e => { if (e.target.name === 'tax') e.target.value = checkAbn(e.target); };
$('request').onsubmit = async e => {
  e.preventDefault();
  saveAccountChoice();
  const link = mailLink(subjectLine(), summary());
  if (link.length <= MAIL_LIMIT) { location.href = link; return; }
  // Too long for an email link: copy the summary first, because the email asks the buyer to paste it.
  if (!await copySummary()) return;
  $('notice').textContent = 'Summary copied. Paste it into the email that opens, then send.';
  location.href = mailLink(subjectLine(), `${BRAND} trade request${order.length ? ` ${quoteRef(order)}` : ''}. Paste the copied summary into this email before sending.`);
};
// Copies text. If the browser refuses, shows it selected in the given box so it can be copied by hand.
async function copyText(value, box) {
  try { await navigator.clipboard.writeText(value); return true; }
  catch {
    box.hidden = false;
    box.value = value;
    box.select();
    if (!document.execCommand?.('copy')) return false;
    box.hidden = true;
    return true;
  }
}
async function copySummary() {
  const done = await copyText(summary(), $('manual'));
  if (!done) $('notice').textContent = `Copy the selected summary below and email it to ${SALES}.`;
  return done;
}
async function copyAndTell() {
  if (!await copySummary()) return;
  for (const id of ['copy', 'cartCopy']) if ($(id)) $(id).textContent = 'Copied';
  say('Quote summary copied.');
  clearTimeout(timer);
  timer = setTimeout(refresh, 2500);
}
$('copy').onclick = copyAndTell;
$('csv').onclick = () => downloadCsv();
document.querySelector('.rail-btns').addEventListener('click', e => {
  const button = e.target.closest('[data-rail]');
  if (button) $('featuredGrid').scrollBy({left: $('featuredGrid').clientWidth * 0.85 * Number(button.dataset.rail), behavior:motion()});
});
// Keep two open tabs in agreement instead of letting the older one overwrite the newer cart.
addEventListener('storage', e => {
  if (!ready) return;
  const every = e.key === null;
  if (every || e.key === CART_KEY) { readCart(); sync({save:false}); if (mode() === 'drawer') drawer(); }
  if (every || e.key === COMPARE_KEY) { readCompare(); paintCompare({save:false}); if (mode() === 'compare') renderCompare(); }
  if (every || e.key === ACCOUNT_KEY) { fillForms(); renderAccountStatus(); }
});
addEventListener('resize', measureHeader);
document.fonts?.ready?.then(measureHeader);
if (store.get(VIEW_KEY) === 'list') setView('list');
measureHeader();
fillForms();
renderAccountStatus();

/* ---------- Trade enquiries ---------- */
{
  const form = $('enqForm'), status = $('enqNotice');
  let wait;
  const check = () => {
    const data = Object.fromEntries(['name', 'company', 'email', 'phone', 'message'].map(name => [name, form.elements[name].value.trim()]));
    for (const field of form.elements) field.removeAttribute('aria-invalid');
    const fail = (name, message) => {
      const field = form.elements[name];
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', 'enqNotice');
      field.focus();
      status.textContent = message;
      return null;
    };
    const missing = [['name', 'your name'], ['company', 'your company'], ['email', 'your email address'], ['message', 'a message']].find(([name]) => !data[name]);
    if (missing) return fail(missing[0], `Enter ${missing[1]}.`);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) return fail('email', 'Enter an email address like name@company.com.');
    return data;
  };
  const subject = data => `${BRAND} | Trade enquiry — ${data.company}`;
  const body = data => [`Name: ${data.name}`, `Company: ${data.company}`, `Email: ${data.email}`, ...(data.phone ? [`Phone: ${data.phone}`] : []), '', 'Message / Product Interest:', data.message, '', LEGAL].join('\r\n');
  const copyEnquiry = data => copyText([`To: ${SALES}`, `Subject: ${subject(data)}`, '', body(data)].join('\r\n'), $('enqManual'));
  form.addEventListener('input', e => { e.target.removeAttribute('aria-invalid'); $('enqManual').hidden = true; });
  form.onsubmit = async e => {
    e.preventDefault();
    const data = check();
    if (!data) return;
    const link = mailLink(subject(data), body(data));
    if (link.length <= MAIL_LIMIT) {
      status.textContent = 'Opening your email app so you can review the enquiry before it sends.';
      location.href = link;
      return;
    }
    if (!await copyEnquiry(data)) { status.textContent = `Copy the selected text and email it to ${SALES}.`; return; }
    status.textContent = 'This enquiry is long, so it has been copied. Paste it into the email that opens, then send.';
    location.href = mailLink(subject(data), 'Paste the copied enquiry into this email before sending.');
  };
  $('enqCopy').onclick = async () => {
    const data = check();
    if (!data) return;
    if (!await copyEnquiry(data)) { status.textContent = `Copy the selected text and email it to ${SALES}.`; return; }
    $('enqCopy').textContent = 'Copied';
    status.textContent = `Enquiry copied. Paste it into an email to ${SALES}.`;
    clearTimeout(wait);
    wait = setTimeout(() => { $('enqCopy').textContent = 'Copy Enquiry'; }, 2500);
  };
}

/* ---------- Start-up ---------- */
let moved = false;
for (const type of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(type, () => { moved = true; }, {once:true, passive:true});
async function load() {
  const get = async file => {
    const response = await fetch('/data/' + file + '.json');
    if (!response.ok) throw Error(file);
    return response.json();
  };
  // Division names also sit on every product, so a missing category list is not fatal.
  const [data, categories] = await Promise.all([get('products'), get('categories').catch(() => [])]);
  const names = new Map(categories.map(c => [c.slug, c.name]));
  const counts = new Map();
  for (const p of data) {
    const slug = p.division_slug;
    if (!names.has(slug)) names.set(slug, p.category || slug || 'Other');
    counts.set(slug, (counts.get(slug) || 0) + 1);
  }
  divisions = Array.from(names, ([slug, name]) => ({slug, name, department: departmentOf(slug), count: counts.get(slug) || 0}));
  products = data.map((p, id) => {
    const item = {...p, id, name: plainName(p.name), category: p.category || names.get(p.division_slug), blurb: p.blurb || '', specs: p.specs || [],
      department: departmentOf(p.division_slug), cents: Math.round(Number(p.price_num || 0) * 100) || 0, key: keyOf(p.sku)};
    item.specs = mendSpecs(item);
    item.search = [p.sku, item.key, item.name, item.category, names.get(p.division_slug), p.division_slug, p.division_full_name, item.blurb, ...item.specs].join(' ').toLowerCase();
    item.gallery = galleryOf(p);
    item.tier = item.featured ? 0 : /best seller/i.test(item.badge || '') ? 1 : item.gallery.length > 1 ? 2 : 3;
    item.featured_rank = item.featured ? Number(item.featured_rank) || 99 : 99;
    return item;
  });
  skuIndex.clear();
  for (const p of products) if (!skuIndex.has(p.key)) skuIndex.set(p.key, p);
  const figures = {products: data.length, divisions: divisions.length, departments: deptList().length, industries: industries.length};
  for (const [id, value] of [['productCount', figures.products], ['divisionCount', figures.divisions], ['deptCount', figures.departments], ['industryCount', figures.industries], ['storeCount', figures.divisions]]) $(id).textContent = value;
  for (const el of document.querySelectorAll('[data-figure]')) el.textContent = figures[el.dataset.figure];
  $('year').textContent = new Date().getFullYear();
  const flagship = products.filter(p => p.featured).sort((a, b) => a.featured_rank - b.featured_rank);
  $('featuredGrid').innerHTML = flagship.map(card).join('');
  $('best-sellers').hidden = !flagship.length;
  renderHub();
  renderIndustries();
  renderBrowse();
  renderDeptChips();
  readCart();
  readCompare();
  sync({save:false});
  paintCompare({save:false});
  // The drawing and the storefront cards carry printed counts, so keep them in step with the catalogue.
  for (const {slug, count} of divisions) {
    const bay = document.querySelector(`.site a[data-slug="${CSS.escape(slug)}"]`), shop = document.querySelector(`.storefront-card[data-slug="${CSS.escape(slug)}"] .storefront-count`);
    if (shop) shop.textContent = count;
    if (!bay) continue;
    bay.querySelector('tspan').textContent = count;
    bay.setAttribute('aria-label', bay.getAttribute('aria-label').replace(/\d+(?= products)/, count));
  }
  for (const id of ['cart', 'bulk', 'padOpen', 'padOpen2', 'padOpen3', 'accountOpen', 'catQuote']) $(id).disabled = false;

  // Links from before the redesign used other names for some settings, so both spellings work.
  const params = new URLSearchParams(location.search), asked = (...names) => names.map(n => params.get(n)).find(Boolean) || '';
  const askedQ = asked('q'), askedDiv = asked('division'), askedDept = asked('dept', 'department'), askedSku = asked('sku');
  const askedSort = {low: 'price-asc', high: 'price-desc'}[asked('sort')] || asked('sort');
  if (askedQ && !$('search').value.trim()) $('search').value = askedQ;
  if ([...$('sort').options].some(o => o.value === askedSort)) $('sort').value = askedSort;
  const slug = divisions.some(d => d.slug === askedDiv) ? askedDiv : '';
  const industry = !slug && industries.find(item => item.id === asked('industry')) || null;
  const dept = slug ? departmentOf(slug) : !industry && deptList().some(d => d.id === askedDept) ? askedDept : '';
  apply({dept, industry, slug, scroll: Boolean((askedQ || slug || dept || industry) && !askedSku && !location.hash && !moved)});
  ready = true;
  if (askedSku && findSku(askedSku)) openDetail(findSku(askedSku));
  else if (location.hash === '#quick-order') openQuickOrder();
  else if (location.hash === '#how-it-works') $('how-to-order').scrollIntoView();
  // The sections above just filled in, so a link straight to one of the lower sections needs a second look.
  else if (location.hash.length > 1 && !moved) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
load().catch(() => {
  loadFailed = true;
  document.body.classList.add('load-failed');
  $('results').textContent = 'The catalogue did not load.';
  for (const id of ['best-sellers', 'departments', 'industries']) $(id).hidden = true;
  for (const id of ['bulk', 'accountOpen']) $(id).disabled = false;
  const help = `<a href="">refresh the page</a>, <a href="/products/">browse the full product list</a>, or email <a href="mailto:${SALES}">${SALES}</a>.`;
  productGrid.innerHTML = `<p class="empty">You can still order: ${help}</p>`;
  $('browseGrid').innerHTML = `<p class="bm-loading">Divisions did not load. ${help}</p>`;
});
