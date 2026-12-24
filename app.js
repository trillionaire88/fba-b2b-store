'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll('>','&gt;');
const money = n => 'AUD ' + n.toLocaleString('en-AU',{minimumFractionDigits:2, maximumFractionDigits:2});
const title = p => esc(p.name.replace(/^Factory Business Automation — /,''));
const CAPTIONS = ['Front studio view','Angle & detail view','Commercial application'];
function galleryOf(p){
  const seen=new Set(), out=[];
  const add=(src,label)=>{
    if(typeof src!=='string'||!src.trim()||seen.has(src))return;
    seen.add(src);
    out.push({src,label:label||'Studio view'});
  };
  if(Array.isArray(p.images))for(const im of p.images){
    if(typeof im==='string')add(im);
    else if(im&&typeof im==='object')add(im.src,im.label);
  }
  if(!out.length)add(p.img,'Studio view');
  return out;
}
const caption = (g,i) => CAPTIONS[i] || g[i].label || 'Product view';
const pendingPlate = p => `<div class="plate"><b>Photography pending</b><strong>${esc(p.category)}</strong><span>Multi-angle photos of this exact model are sent with your quote.</span></div>`;
const photo = (p,i=0) => {
  const g=p.gallery||galleryOf(p);
  if(!g.length) return pendingPlate(p);
  if(g.length===2){
    return `<span class="pair">${g.map((x,k)=>`<img loading="lazy" src="${esc(x.src)}" alt="${title(p)} — ${esc(caption(g,k))}">`).join('')}</span>${p.photocap?`<small>${esc(p.photocap)}</small>`:''}`;
  }
  return `<img loading="lazy" src="${esc(g[i].src)}" alt="${title(p)} — ${esc(caption(g,i))}">${p.photocap?`<small>${esc(p.photocap)}</small>`:''}`;
};
const specs = list => '<ul>'+list.map(s=>`<li>${esc(s)}</li>`).join('')+'</ul>';
const displaySku = p => p.sku;
const meta = p => `<div class="meta"><code>${esc(displaySku(p))}</code><span>${esc(p.category)}</span></div>`;
const price = p => `<div class="price">Est. ${money(p.price_num)}<small>Trade price · No GST added</small></div>`;
const closeButton = '<button data-close aria-label="Close">×</button>';
const key = 'quote-cart-v1';
const items = new Map(), cart = new Map();
let products=[], matches=[], division='', shown=0, saved=true, quoteItems;
const qty = n => Math.min(999999,Math.max(1,Math.floor(Number(n))||1));
const total = list => [...list].reduce((sum,[sku,n])=>sum+Math.round(items.get(sku).price_num*100)*n,0)/100;

function slider(p){
  const g=p.gallery;
  if(g.length<3)return '';
  return `<button class="slide prev" data-slide="-1" aria-label="Previous photo">‹</button>
    <button class="slide next" data-slide="1" aria-label="Next photo">›</button>
    <span class="count" aria-live="polite">1 / ${g.length}</span>
    <div class="dots">${g.map((_,i)=>`<button class="dot" data-slide-to="${i}" aria-label="Show photo ${i+1}" aria-current="${i===0}"></button>`).join('')}</div>`;
}
function card(p){
  return `<article data-sku="${esc(p.sku)}" data-idx="0">
    <div class="frame"><button class="photo" data-detail aria-label="Open details for ${title(p)}">${photo(p)}</button>${slider(p)}</div>
    <div class="body">${meta(p)}<h3><button class="title" data-detail>${title(p)}</button></h3>
    <p>${esc(p.blurb)}</p>${specs(p.specs.slice(0,3))}${price(p)}
    <button class="primary" data-add>+ Add to Quote Cart</button><button data-quick>Quick Quote</button></div></article>`;
}
function slideCard(article,to){
  const p=items.get(article.dataset.sku), n=p.gallery.length;
  const i=((to%n)+n)%n;
  article.dataset.idx=i;
  const img=article.querySelector('.photo img');
  img.src=p.gallery[i].src;
  img.alt=`${p.name.replace(/^Factory Business Automation — /,'')} — ${caption(p.gallery,i)}`;
  const count=article.querySelector('.count');
  if(count)count.textContent=`${i+1} / ${n}`;
  article.querySelectorAll('.dot').forEach((d,k)=>d.setAttribute('aria-current',k===i));
}
function renderFeatured(){
  const list=products.filter(p=>p.featured).sort((a,b)=>(a.featured_rank||99)-(b.featured_rank||99));
  $('best-sellers').hidden=!list.length;
  $('featured-grid').innerHTML=list.map(card).join('');
}
const demand = p => p.badge==='Best seller'||p.badge==='Trade favourite';
const tier = p => p.featured?0:(p.gallery.length>1&&!p.photocap)?1:demand(p)?2:3;
const featuredOrder = (a,b) => tier(a)-tier(b) || (tier(a)===0?a.featured_rank-b.featured_rank:0);
function render(limit=24){
  const next=Math.min(matches.length,shown+limit);
  $('products').insertAdjacentHTML('beforeend',matches.slice(shown,next).map(card).join(''));
  shown=next;
  $('results').textContent=shown?`Showing ${shown} of ${matches.length} products`:'No matches. Try another search or division.';
  $('pages').hidden=shown===matches.length;
}
function filter(){
  const words=$('search').value.toLowerCase().trim().split(/\s+/);
  matches=products.filter(p=>(!industry||industry.slugs.includes(p.division_slug))&&(!department||department===p.department)&&(!division||division===p.division_slug)&&words.every(w=>p.search.includes(w)));
  const compare=[featuredOrder,(a,b)=>a.price_num-b.price_num,(a,b)=>b.price_num-a.price_num,(a,b)=>a.name.localeCompare(b.name)][$('sort').selectedIndex];
  if(compare) matches.sort(compare);
  shown=0;
  $('products').replaceChildren();
  render();
}
function openDialog(id){
  document.querySelector('dialog[open]')?.close();
  $(id).showModal();
  $(id).scrollTop=0;
}
let gallery={p:null,i:0};
function galleryHTML(){
  const {p,i}=gallery, g=p.gallery, multi=g.length>1;
  if(!g.length) return pendingPlate(p);
  const pics=g.length===2
    ? `<div class="pair">${g.map((x,k)=>`<img src="${esc(x.src)}" alt="${title(p)} — ${esc(caption(g,k))}">`).join('')}</div>`
    : `<img src="${esc(g[i].src)}" alt="${title(p)} — ${esc(caption(g,i))}">`;
  return `<div class="stage">${pics}
    ${p.photocap?`<small>${esc(p.photocap)}</small>`:''}
    ${g.length>2?`<button class="slide prev" data-dslide="-1" aria-label="Previous photo">‹</button><button class="slide next" data-dslide="1" aria-label="Next photo">›</button><span class="count" aria-live="polite">${i+1} / ${g.length}</span>`:''}</div>
    ${multi?`<p class="caption">${esc(caption(g,i))}</p><div class="thumbs" role="group" aria-label="Product photos">${g.map((x,k)=>
      `<button class="thumb" data-dthumb="${k}" aria-label="Show photo ${k+1}: ${esc(caption(g,k))}" aria-current="${k===i}"><img src="${esc(x.src)}" alt=""></button>`).join('')}</div>`:''}`;
}
function paintGallery(i){
  const n=gallery.p.gallery.length;
  gallery.i=((i%n)+n)%n;
  $('gallery').innerHTML=galleryHTML();
}
function gSafe(p,i){
  if(!p.gallery.length) return 0;
  return Math.min(Math.max(Number(i)||0,0),p.gallery.length-1);
}
function details(p,i=0){
  gallery={p,i:gSafe(p,i)};
  $('detail').innerHTML=`<div class="row">${meta(p)}${closeButton}</div><h2>${title(p)}</h2>
    <div class="gallery" id="gallery">${galleryHTML()}</div><p>${esc(p.blurb)}</p>
    ${specs(p.specs)}${price(p)}
    <div class="actions" data-sku="${esc(p.sku)}"><label>Qty <select id="quantity">${[1,5,10,25,50].map(n=>'<option>'+n+'</option>').join('')}</select></label>
    <button class="primary" data-add>+ Add to Quote Cart</button></div>`;
  openDialog('detail');
}
function refresh(){
  $('count').textContent=[...cart.values()].reduce((a,b)=>a+b,0);
  $('estimate').textContent='Est. '+money(total(cart));
}
function change(sku,n){
  if(!sku) cart.clear();
  else if(n===0) cart.delete(sku);
  else cart.set(sku,qty(n));
  try{localStorage.setItem(key,JSON.stringify([...cart])); saved=true}catch{saved=false}
  refresh();
  drawCart();
}
function drawCart(){
  const drawer=$('drawer');
  const position=drawer.open?drawer.scrollTop:0;
  drawer.innerHTML=`<div class="row"><h2>Trade Quote Cart</h2>${closeButton}</div>
    ${saved?'':'<p>Storage unavailable. Changes will last only on this page.</p>'}
    ${cart.size?'<button class="link" data-clear>Clear cart</button>':'<p>Your cart is empty. Add products from the catalogue to request a quote.</p><button data-close>Continue browsing</button>'}
    ${[...cart].map(([sku,n])=>{
      const p=items.get(sku);
      return `<div class="line" data-sku="${esc(sku)}">${meta(p)}<strong>${title(p)}</strong>
        <small>${money(p.price_num)} each</small>
        <div class="actions"><button data-delta="-1" aria-label="Decrease quantity" ${n===1?'disabled':''}>−</button>
        <input type="number" min="1" max="999999" aria-label="Quantity" value="${n}">
        <button data-delta="1" aria-label="Increase quantity">+</button>
        ${[1,5,10,25,50].map(x=>`<button data-set="${x}">${x}x</button>`).join('')}</div>
        <div class="row"><strong>${money(p.price_num*n)}</strong><button class="link" data-remove>Remove</button></div></div>`;
    }).join('')}
    ${cart.size?`<div class="price">Estimated subtotal · ${money(total(cart))}<small>No GST added · Freight confirmed by quote</small></div>
      <button class="primary" data-request>Request Formal Quote / Invoice</button>`:''}`;
  if(!drawer.open) openDialog('drawer');
  drawer.scrollTop=position;
}
$('drawer').onchange=e=>{
  if(e.target.matches('input')){
    const sku=e.target.closest('[data-sku]').dataset.sku;
    cart.set(sku,qty(e.target.value));
    e.target.value=cart.get(sku);
    // Keep the clicked control in place until the pointer action completes.
    refresh();
    try{localStorage.setItem(key,JSON.stringify([...cart]))}catch{saved=false}
    e.target.closest('.line').querySelector('.row strong').textContent=money(items.get(sku).price_num*cart.get(sku));
    e.target.closest('.line').querySelector('[data-delta]').disabled=cart.get(sku)===1;
    $('drawer').querySelector('.price').firstChild.nodeValue='Estimated subtotal · '+money(total(cart));
  }
};
function request(list,range=null){
  const notes=$('fields').elements.Notes;
  if(range){
    const draft=notes.value;
    notes.value='Factory Business Automation — '+range.name+' Full Range / Stockist Quote Request';
    $('quote').addEventListener('close',()=>{notes.value=draft},{once:true});
  }
  quoteItems=new Map(list);
  $('summary').innerHTML=quoteItems.size?`<div class="table"><table><thead><tr><th>SKU</th><th>Qty</th><th>Est. each</th><th>Est. total</th></tr></thead><tbody>
    ${[...quoteItems].map(([sku,n])=>`<tr><td>${esc(displaySku(items.get(sku)))}</td><td>${n}</td><td>${money(items.get(sku).price_num)}</td><td>${money(items.get(sku).price_num*n)}</td></tr>`).join('')}
    </tbody></table></div><p>Estimated subtotal · ${money(total(quoteItems))} · No GST added</p>`:range?'<p>Request pricing for the full industry range. Add stocking quantities or delivery requirements in Notes.</p>':'<p>Include product names or SKUs and quantities in Notes.</p>';
  $('manual').hidden=true;
  $('copy').textContent='Copy Quote Summary';
  openDialog('quote');
  preview();
}
const prefix='mailto:jeremy@everyvoicegroup.com?subject='+encodeURIComponent('Factory Business Automation — Trade quote request')+'&body=';
function summary(){
  return ['Please provide a formal trade quote for the following request.','',
    ...Array.from(new FormData($('fields')),([k,v])=>k+' — '+v.trim()),'',
    ...Array.from(quoteItems,([sku,n])=>`${displaySku(items.get(sku))} |${items.get(sku).name} | ${n} × ${money(items.get(sku).price_num)} = ${money(n*items.get(sku).price_num)}`),
    quoteItems.size?'Estimated subtotal '+money(total(quoteItems))+' · No GST added':''].join('\r\n');
}
function preview(){
  const body=encodeURIComponent(summary());
  const large=prefix.length+body.length>1800;
  $('notice').textContent=large?'Large request. Copy the full summary and paste it into the email draft before sending.':'Opens your email app for review. You can also copy the summary and send it to jeremy@everyvoicegroup.com.';
  return prefix+(large?encodeURIComponent('Please provide a formal trade quote.\r\n\r\n[Paste the full quote summary here]'):body);
}
$('fields').oninput=()=>{$('manual').hidden=true;preview()};
$('email').onclick=()=>{if($('fields').reportValidity())location.href=preview()};
$('copy').onclick=async()=>{
  const value=summary();
  try{await navigator.clipboard.writeText(value)}
  catch{
    $('manual').hidden=false;
    $('manual').value=value;
    $('manual').select();
    if(!document.execCommand?.('copy')){
      $('notice').textContent='Copy the selected summary manually.';
      return;
    }
    $('manual').hidden=true;
  }
  $('copy').textContent='Copied!';
  setTimeout(()=>$('copy').textContent='Copy Quote Summary',2000);
};
document.addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(!button)return;
  const d=button.dataset, sku=button.closest('[data-sku]')?.dataset.sku;
  if('close' in d)button.closest('dialog').close();
  if('detail' in d)details(items.get(sku),button.closest('article')?.dataset.idx);
  if('slide' in d)slideCard(button.closest('article'),Number(button.closest('article').dataset.idx)+Number(d.slide));
  if('slideTo' in d)slideCard(button.closest('article'),Number(d.slideTo));
  if('dslide' in d)paintGallery(gallery.i+Number(d.dslide));
  if('dthumb' in d)paintGallery(Number(d.dthumb));
  if('add' in d)change(sku,(cart.get(sku)||0)+(button.closest('dialog')?Number($('quantity').value):1));
  if('quick' in d)request([[sku,1]]);
  if('request' in d)request(cart);
  if('remove' in d)change(sku,0);
  if('clear' in d)change();
  if(d.delta)change(sku,cart.get(sku)+Number(d.delta));
  if(d.set)change(sku,d.set);
});
document.addEventListener('keydown',e=>{
  if(!$('detail').open||!gallery.p||gallery.p.gallery.length<2)return;
  if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
  if(e.target.closest?.('select,input,textarea'))return;
  e.preventDefault();
  paintGallery(gallery.i+(e.key==='ArrowRight'?1:-1));
});
$('bulk').onclick=()=>request(cart);
$('basket').onclick=drawCart;
$('more').onclick=()=>render();
$('all').onclick=()=>render(matches.length);
$('sort').onchange=filter;
const departments = [
  ['manufacturing', 'Manufacturing', '3d-print-farms-au cnc-lasers-au hydraulic-press-au silicone-molds-au process-chillers-au hydroponics-au',
    'M2 21V10l7-4v6l7-4v5l2-1V3h4v18z M6 17h2m3 0h2m3 0h2'],
  ['warehouse', 'Warehouse & Logistics', 'pallet-racking-au forklift-chargers-au utility-carts-au scaffolding-au trailer-parts-au thermal-printers-au',
    'M2 21V7l10-5 10 5v14H2z M6 21V10h12v11M6 14h12M6 17h12'],
  ['workshop', 'Workshop & Tools', 'air-compressors-au pneumatic-tools-au tool-cabinets-au concrete-grinders-au dust-extractors-au ultrasonic-cleaners-au',
    'M14 3a6 6 0 0 0-4 8L3 18a2.2 2.2 0 0 0 3 3l7-7a6 6 0 0 0 8-8l-4 4-3-1-1-3 3-3z'],
  ['cleaning', 'Cleaning & Packaging', 'cleanforce pressure-washers-au auto-detailing-au eco-packaging-au vacuum-packers-au',
    'M10 3Q3 12 3 15a7 7 0 0 0 14 0Q17 12 10 3z M7 15q0 3 3 3M19 2v6m-3-3h6'],
  ['automation', 'Automation & Technology', 'gate-openers-au laser-survey-au thermal-cameras-au pos-hardware-au standing-desks-au pet-automation-au',
    'M5 5h14v14H5z M9 9h6v6H9z M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3']
];
const groups = new Map(departments.flatMap(([id,,slugs]) =>
  slugs.split(' ').map(slug => [slug,id])));
const groupFor = slug => groups.get(slug) || 'Other';
const storefront = slug => `https://${slug === 'cleanforce' ? slug : slug.replace(/-au$/, '')}.factorybusinessautomation.com`;
let department = '', divisions = [];

let industry=null;
const industries=[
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
].map(([id,name,slugs])=>({id,name,slugs:slugs.split(' ')}));

function buildHub(categories){
  const counts = new Map();
  for(const p of products){
    counts.set(p.division_slug,(counts.get(p.division_slug)||0)+1);
  }
  divisions = categories.map(c=>({...c,department:groupFor(c.slug),count:counts.get(c.slug)||0}));
  $('hero-products').textContent=products.length;
  $('hero-divisions').textContent=divisions.length;
  $('departments-grid').innerHTML=departments.map(([id,name,,path])=>{
    const list=divisions.filter(c=>c.department===id);
    const count=products.filter(p=>p.department===id).length;
    return `<button class="department" data-department="${id}" aria-pressed="false" aria-controls="catalogue">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>
      <strong>${name}</strong><small>${list.length} divisions · ${count} products</small>
    </button>`;
  }).join('');
  $('industry-grid').innerHTML=industries.map(range=>{
    range.count=range.slugs.reduce((sum,slug)=>sum+(counts.get(slug)||0),0);
    return `<button data-industry="${range.id}" aria-controls="catalogue" aria-label="${esc(range.name)}, ${range.count} products">
      ${esc(range.name)} <span>${range.count}</span></button>`;
  }).join('');
  updateScope();
}

function updateScope(){
  const active=departments.find(([id])=>id===department);
  for(const card of $('departments-grid').children){
    card.setAttribute('aria-pressed',card.dataset.department===department);
  }
  for(const tab of $('industry-grid').children){
    tab.setAttribute('aria-pressed',tab.dataset.industry===industry?.id);
  }
  const list=divisions.filter(c=>industry?industry.slugs.includes(c.slug):c.department===department);
  $('nicheBanner').hidden=!industry;
  if(industry){
    $('range-name').textContent=industry.name;
    $('range-count').textContent=`Full stockist range · ${list.length} divisions · ${industry.count} products`;
  }
  $('scope-note').innerHTML=`<span class="eyebrow">${esc(industry?.name || active?.[1] || 'All departments')}</span>
    <strong>${industry||active?'Filter by division':'Select a department or industry above to narrow the catalogue'}</strong>`;
  const scopeLabel=industry?'All in this industry':department?'All in this department':`All ${divisions.length} divisions`;
  $('filters').innerHTML=`<button data-slug="" aria-pressed="${!division}">${scopeLabel}</button>`+
    list.map(c=>{
      const site=storefront(c.slug);
      return `<div class="division-card"><button data-slug="${esc(c.slug)}" aria-pressed="${division===c.slug}">${esc(c.name)} (${c.count})</button><a class="division-site" href="${site}" target="_blank" rel="noopener">${esc(site.replace(/^https:\/\//,''))}</a></div>`;
    }).join('');
}

$('stockist').onclick=()=>request([],industry);
$('industry-grid').onclick=e=>{
  const tab=e.target.closest('[data-industry]');
  if(tab)selectScope('',industries.find(range=>range.id===tab.dataset.industry));
};
function selectScope(id,range=null){
  industry=range;
  department=id;
  division='';
  $('search').value='';
  updateScope();
  filter();
  $('catalogue').scrollIntoView();
}
$('departments-grid').onclick=e=>{
  const card=e.target.closest('[data-department]');
  if(card)selectScope(card.dataset.department);
};
$('search').oninput=()=>filter();
$('search').addEventListener('keydown',e=>{if(e.key==='Enter'){$('catalogue').scrollIntoView();e.preventDefault();}});
$('filters').onclick=e=>{
  const pill=e.target.closest('button[data-slug]');
  if(!pill)return;
  if(!pill.dataset.slug)return selectScope('');
  division=division===pill.dataset.slug?'':pill.dataset.slug;
  for(const b of $('filters').querySelectorAll('button[data-slug]'))b.setAttribute('aria-pressed',!!division&&b.dataset.slug===division);
  filter();
};
async function init(){
  const [data,categories]=await Promise.all(['products','categories'].map(async name=>{
    const r=await fetch('/data/'+name+'.json');
    if(!r.ok)throw Error(name);
    return r.json();
  }));
  products=data;
  for(const [idx,p] of data.entries()){
    p.idx=idx;
    p.department=groupFor(p.division_slug);
    p.gallery=galleryOf(p);
    items.set(p.sku,p);
    p.search=[p.sku,displaySku(p),p.name,p.category,p.division_slug,p.department,p.blurb,...p.specs].join(' ').toLowerCase();
  }
  try{
    for(const [sku,n] of JSON.parse(localStorage.getItem(key)||'[]'))if(items.has(sku))cart.set(sku,qty(n));
  }catch{saved=false}
  buildHub(categories);
  renderFeatured();
  refresh();
  filter();
}
init().catch(()=>{$('results').innerHTML='Catalogue unavailable. <a href="./">Reload to retry</a>'});

(function(){
  const f=document.getElementById('enquiry-form');if(!f)return;
  const st=document.getElementById('enq-status');
  const say=(m,ok)=>{st.textContent=m;st.className=ok?'ok':'err'};
  function text(){
    return ['Trade enquiry for Factory Business Automation','',
      ...Array.from(new FormData(f),([k,v])=>k+': '+String(v).trim())].join('\r\n');
  }
  function valid(){
    const e=f.elements;
    if(!e.Name.value.trim()||!e.Company.value.trim()||!e.Message.value.trim()){say('Please fill in your name, company and message.',false);f.reportValidity();return false}
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.Email.value.trim())){say('Please enter a valid email address.',false);e.Email.focus();return false}
    return true;
  }
  f.onsubmit=ev=>{
    ev.preventDefault();
    if(!valid())return;
    const url='mailto:jeremy@everyvoicegroup.com?subject='+encodeURIComponent('Trade enquiry — '+f.elements.Company.value.trim())+'&body='+encodeURIComponent(text());
    location.href=url;
    say('Opening your email app. If nothing opens, use "Copy Enquiry Details" and email jeremy@everyvoicegroup.com.',true);
  };
  document.getElementById('enq-copy').onclick=async()=>{
    if(!valid())return;
    const v=text();
    try{await navigator.clipboard.writeText(v);say('Copied. Paste it into an email to jeremy@everyvoicegroup.com.',true)}
    catch{
      const t=document.getElementById('enq-manual');t.value=v;t.hidden=false;t.select();
      say('Select and copy the text below, then email it to jeremy@everyvoicegroup.com.',true);
    }
  };
})();
