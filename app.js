'use strict';
/*
  Factory Business Automation storefront

   1 Helpers              6 Quote cart          11 Photo viewer
   2 Catalogue data       7 Quote sheet         12 Trade details and forms
   3 Product markup       8 Quick order pad     13 Menus and page events
   4 Catalogue filters    9 Calculator          14 Start-up
   5 Search              10 Comparison

  Buttons say what they do with data-do="name". The matching function is in `actions` (section 13).
*/

/* ---------- 1 Helpers ---------- */
const $ = id => document.getElementById(id);
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll('>','&gt;');
const num = n => n.toLocaleString('en-AU');
const money = n => 'AUD ' + n.toLocaleString('en-AU',{minimumFractionDigits:2, maximumFractionDigits:2});
const plural = (n,one,many=one+'s') => `${num(n)} ${n===1?one:many}`;
const clamp = (n,max) => Math.min(max,Math.max(1,Math.floor(Number(n))||1));
const qty = n => clamp(n,999999);
const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const media = query => matchMedia(query).matches;
const glide = () => media('(prefers-reduced-motion: reduce)')?'instant':'smooth';
// Trips up and down the page. A long product list is only drawn near the screen, so a smooth scroll past it would miss its mark.
// The page jumps instead, and stays lined up for the few frames it takes to draw the cards near the target.
const longList = () => $('products').classList.contains('many');
function travel(el,block='start'){
  if(!longList()) return el.scrollIntoView({behavior:glide(),block});
  let frames=8;
  const settle=()=>{el.scrollIntoView({behavior:'instant',block}); if(--frames) requestAnimationFrame(settle)};
  settle();
}
const later = (fn,ms) => {let t; return (...a)=>{clearTimeout(t); t=setTimeout(()=>fn(...a),ms)}};

const EMAIL = 'jeremy@everyvoicegroup.com';
const SHIP_NOTE = 'Excludes shipping — AU sea/air freight quoted per order';
const closeButton = `<button type="button" class="x" data-do="close" aria-label="Close">${icon('close')}</button>`;

// Browsers can block storage (private windows, strict settings), so every read and write is allowed to fail.
const store = {
  get(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}},
  set(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}},
  drop(key){try{localStorage.removeItem(key)}catch{}}
};
const CART_KEY='quote-cart-v1', TARGET_KEY='quote-targets-v1', DETAILS_KEY='trade-details-v1', COMPARE_KEY='compare-v1';

async function copyText(text){
  try{await navigator.clipboard.writeText(text);return true}catch{}
  const box=document.createElement('textarea'), was=document.activeElement;
  box.value=text; box.className='sr';
  (document.querySelector('dialog[open]')||document.body).append(box);
  box.select();
  let ok=false;
  try{ok=document.execCommand('copy')}catch{}
  box.remove();
  was?.focus({preventScroll:true});
  return ok;
}

/* ---------- 2 Catalogue data ---------- */
const items = new Map(), bySku = new Map(), cart = new Map(), targets = new Map();
let products=[], divisions=[], matches=[], ready=false;

const departments = [
  {id:'manufacturing', name:'Manufacturing', photo:'FC-FIBRE-1K5', slugs:'3d-print-farms-au cnc-lasers-au hydraulic-press-au silicone-molds-au process-chillers-au hydroponics-au'},
  {id:'warehouse', name:'Warehouse & Logistics', photo:'RP-SELECTIVE-BAY', slugs:'pallet-racking-au forklift-chargers-au utility-carts-au scaffolding-au trailer-parts-au thermal-printers-au'},
  {id:'workshop', name:'Workshop & Tools', photo:'AC-7KW-SCR', slugs:'air-compressors-au pneumatic-tools-au tool-cabinets-au concrete-grinders-au dust-extractors-au ultrasonic-cleaners-au'},
  {id:'cleaning', name:'Cleaning & Packaging', photo:'CF-T55PRO', slugs:'cleanforce pressure-washers-au auto-detailing-au eco-packaging-au vacuum-packers-au'},
  {id:'automation', name:'Automation & Technology', photo:'TS-CAM-256', slugs:'gate-openers-au laser-survey-au thermal-cameras-au pos-hardware-au standing-desks-au pet-automation-au'}
].map(d=>({...d,slugs:d.slugs.split(' ')}));
const groupFor = slug => departments.find(d=>d.slugs.includes(slug))?.id || 'other';
const storefront = slug => `https://${slug.replace(/-au$/,'')}.factorybusinessautomation.com`;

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
].map(([id,name,slugs])=>({id,name,slugs:slugs.split(' ')}));

const plainName = p => p.name.replace(/^Factory Business Automation — /,'');
const title = p => esc(plainName(p));
const keyOf = text => String(text).toUpperCase().replace(/[^A-Z0-9]/g,'');
const findSku = text => bySku.get(keyOf(text));
const lineTotal = (p,n) => Math.round(p.price_num*100)*n/100;
const total = list => [...list].reduce((sum,[sku,n])=>sum+Math.round(items.get(sku).price_num*100)*n,0)/100;

// Some specifications in the data are cut in the middle of a figure or a bracket, so "0.91 kg Trial Unit" arrives as "91 kg Trial Unit".
// The product name and description still have the full wording, so a cut piece is replaced from there. Everything else is left alone.
function wholePiece(text,spec){
  const at=text.toLowerCase().indexOf(spec.toLowerCase());
  if(at<0) return null;
  let from=at, to=at+spec.length;
  const before=text.slice(0,from).match(/[\d.,]*\d[.,]$/), after=text.slice(to).match(/^[.,]\d.*?(?=,\s|;|\s—|\.\s+[A-Z]|\.?$)/);
  if(before&&/^\d/.test(spec)) from-=before[0].length;
  if(after&&/\d$/.test(spec)) to+=after[0].length;
  const piece=text.slice(from,to), open=piece.split('(').length-piece.split(')').length;
  if(open>0) to=text.indexOf(')',to)+1||to;
  if(open<0) from=Math.max(0,text.lastIndexOf('(',from));
  return from===at&&to===at+spec.length?null:{text,from,to};
}
function mendSpecs(p){
  const out=[];
  let last=null;
  for(const spec of p.specs){
    const piece=wholePiece(plainName(p),spec)||wholePiece(p.blurb,spec);
    if(!piece){out.push(spec); last=null; continue}
    // Two halves of the same figure join up again as one line.
    if(last?.text===piece.text&&piece.from>=last.from&&piece.from<=last.to+1){out.pop(); piece.from=last.from; piece.to=Math.max(piece.to,last.to)}
    const whole=piece.text.slice(piece.from,piece.to);
    out.push(whole[0].toUpperCase()+whole.slice(1));
    last=piece;
  }
  return out;
}

/* ---------- 3 Product markup ---------- */
// The catalogue labels each photo, so captions follow the label and never the photo's position.
// Every product can carry up to eight views, in this order; the older labels map to the same readable names.
const DEFAULT_VIEWS = ['Front studio view','Angle & detail view','Commercial application','Side profile view','Rear & ports view','Close-up detail','Overhead layout','Trade-scale deployment'];
const VIEWS = {
  'Studio view':'Front view','Front studio view':'Front view','New photo':'Angle view','Rear view':'Rear view','Other side':'Opposite side','In use':'In use',
  'Angle & detail view':'Angle & detail view','Commercial application':'Commercial application','Side profile view':'Side profile view','Rear & ports view':'Rear & ports view','Close-up detail':'Close-up detail','Overhead layout':'Overhead layout','Trade-scale deployment':'Trade-scale deployment'
};
function galleryOf(p){
  const seen=new Set(), out=[];
  const add=(src,label)=>{
    if(typeof src!=='string'||!src.trim()||seen.has(src))return;
    seen.add(src);
    out.push({src:/^(https?:)?\//.test(src)?src:'/'+src, view:VIEWS[label]||label||DEFAULT_VIEWS[out.length]||'Product view'});
  };
  for(const im of Array.isArray(p.images)?p.images:[]) typeof im==='string'?add(im):add(im?.src,im?.label);
  if(!out.length)add(p.img,'Studio view');
  return out;
}
const altFor = (p,i) => `${plainName(p)}, ${p.gallery[i].view.toLowerCase()}`;
const picture = (p,i=0) => p.gallery.length
  ?`<img src="${esc(p.gallery[i].src)}" alt="${esc(altFor(p,i))}" width="640" height="480" loading="lazy" decoding="async">`
  :`<span class="no-photo"><b>Photography pending</b>${esc(p.photo_note||'Photos of this exact model are sent with your quote.')}</span>`;
const thumb = p => p.gallery.length?`<img src="${esc(p.gallery[0].src)}" alt="" width="640" height="480" loading="lazy" decoding="async">`:'<span class="no-thumb"></span>';
const specs = list => `<ul class="specs">${list.map(s=>`<li>${esc(s)}</li>`).join('')}</ul>`;
const meta = p => `<p class="meta"><code>${esc(p.sku)}</code><span>${esc(p.category)}</span></p>`;
const price = p => `<div class="price"><p><b>Est. ${money(p.price_num)}</b> each</p><small class="ship-note">${SHIP_NOTE}. No GST added.</small></div>`;

const PRESETS = [1,5,10,25,50];
const qtyControl = (value=1,{id='',label='Quantity'}={}) => `<div class="qty" data-qty>
  <div class="presets" role="group" aria-label="Quick quantities">${PRESETS.map(n=>`<button type="button" data-do="preset" data-n="${n}" aria-pressed="${n===value}">${n}</button>`).join('')}</div>
  <div class="stepper"><button type="button" data-do="step" data-n="-1" aria-label="One fewer"${value<=1?' disabled':''}>−</button><input${id?` id="${id}"`:''} type="number" min="1" max="999999" step="1" inputmode="numeric" value="${value}" aria-label="${label}"><button type="button" data-do="step" data-n="1" aria-label="One more">+</button></div></div>`;
const addLabel = n => n>1?`Add ${num(n)} to quote cart`:'Add to quote cart';
function setQty(input,n){
  input.value=qty(n);
  for(const type of ['input','change']) input.dispatchEvent(new Event(type,{bubbles:true}));
}
// Keeps the quick quantities, the minus button and the add button in step with the number typed.
function syncQty(box){
  const n=qty(box.querySelector('input').value);
  for(const b of box.querySelectorAll('[data-do=preset]')) b.setAttribute('aria-pressed',Number(b.dataset.n)===n);
  box.querySelector('[data-n="-1"]').disabled=n<=1;
  const add=box.closest('[data-buy]')?.querySelector('[data-do=add]');
  if(add) add.textContent=addLabel(n);
}

const compareButton = p => {
  const on=picked.includes(p.sku);
  return `<button type="button" class="link" data-do="compare" aria-pressed="${on}">${icon(on?'check':'compare')}<span>${on?'Comparing':'Compare'}</span></button>`;
};
function card(p){
  const g=p.gallery, many=g.length>1, dots=g.length<=8;
  return `<article class="card" data-sku="${esc(p.sku)}" data-idx="0">
    <div class="frame"><button type="button" class="photo" data-do="detail" tabindex="-1" aria-hidden="true">${picture(p)}</button>
      ${p.photocap?`<small class="tag">${esc(p.photocap)}</small>`:''}${p.badge?`<small class="tag badge">${esc(p.badge)}</small>`:''}
      ${many?`<button type="button" class="slide prev" data-do="slide" data-n="-1" aria-label="Previous photo of ${title(p)}">${icon('left')}</button><button type="button" class="slide next" data-do="slide" data-n="1" aria-label="Next photo of ${title(p)}">${icon('right')}</button><span class="shots photo-count">${g.length} photos</span>${dots?`<div class="dots" role="group" aria-label="Photos of ${title(p)}">${g.map((_,k)=>`<button type="button" class="dot" data-do="dot" data-n="${k}" aria-label="Show photo ${k+1} of ${g.length}" aria-current="${k===0}"></button>`).join('')}</div>`:''}`:''}</div>
    <div class="body">${meta(p)}<h3><button type="button" class="title" data-do="detail">${title(p)}</button></h3>
      ${specs(p.specs.slice(0,3))}${p.specs.length<2?`<p class="blurb">${esc(p.blurb)}</p>`:''}${price(p)}
      <div class="buy" data-buy>${qtyControl()}<button type="button" class="solid" data-do="add">Add to quote cart</button>
      <div class="card-links"><button type="button" class="link" data-do="quick">Quote this quantity</button>${compareButton(p)}</div></div></div></article>`;
}
function slideCard(el,to){
  const p=items.get(el.dataset.sku), n=p.gallery.length, i=((to%n)+n)%n, im=el.querySelector('.photo img');
  el.dataset.idx=i;
  im.src=p.gallery[i].src;
  im.alt=altFor(p,i);
  for(const d of el.querySelectorAll('.dots .dot')) d.setAttribute('aria-current',Number(d.dataset.n)===i);
  announce(`Photo ${i+1} of ${n}: ${p.gallery[i].view}`,{quiet:true});
}

/* ---------- 4 Catalogue filters ---------- */
let department='', industry=null, division='', shown=0, filteredText='';
const PAGE=24;

const demand = p => p.badge==='Best seller'||p.badge==='Trade favourite';
const tier = p => p.featured?0:(p.gallery.length>1&&!p.photocap)?1:demand(p)?2:3;
const ORDER = {
  featured:(a,b)=>tier(a)-tier(b)||(tier(a)===0?a.featured_rank-b.featured_rank:0)||a.idx-b.idx,
  low:(a,b)=>a.price_num-b.price_num,
  high:(a,b)=>b.price_num-a.price_num,
  name:(a,b)=>plainName(a).localeCompare(plainName(b),'en-AU',{numeric:true})
};
const inScope = p => (!industry||industry.slugs.includes(p.division_slug))&&(!department||department===p.department)&&(!division||division===p.division_slug);
function textMatch(text){
  const words=text.toLowerCase().trim().split(/\s+/).filter(Boolean), key=keyOf(text);
  return p=>words.every(w=>p.search.includes(w))||(key.length>2&&p.key.includes(key));
}
// One description of the current range, used by the banner, the results line and full-range quotes.
function scopeInfo(){
  const d=divisions.find(x=>x.slug===division);
  if(d) return {name:d.name, detail:`${plural(d.count,'product')} from ${money(d.min)} to ${money(d.max)}`, site:storefront(d.slug)};
  const group=industry||departments.find(x=>x.id===department);
  if(!group) return null;
  const list=divisions.filter(x=>group.slugs.includes(x.slug));
  return {name:group.name, detail:`${plural(list.length,'division')}, ${plural(list.reduce((s,x)=>s+x.count,0),'product')}`};
}
function setScope({dep='',ind=null,div='',text}={},{scroll=true}={}){
  department=dep; industry=ind; division=div;
  if(text!==undefined) $('search').value=text;
  paintScope();
  filter();
  if(scroll) toCatalogue();
}
// The view and the keyboard focus move together, so the next Tab carries on from the results.
// The filter list keeps its own focus, because people often try several divisions in a row.
const toResults = () => $('results').focus({preventScroll:true});
function toCatalogue(){
  travel($('catalogue'));
  if(!$('filters').contains(document.activeElement)) toResults();
}

function paintScope(){
  for(const b of document.querySelectorAll('[data-do=department]')) b.setAttribute('aria-pressed',b.dataset.id===department);
  for(const b of document.querySelectorAll('[data-do=industry]')) b.setAttribute('aria-pressed',b.dataset.id===industry?.id);
  paintRibbon();
  const info=scopeInfo();
  $('scope').hidden=!info;
  if(info){
    $('scope-name').textContent=info.name;
    $('scope-meta').textContent=info.detail+'. Quote the full range, or add single products below.';
    $('scope-site').hidden=!info.site;
    if(info.site){$('scope-site').href=info.site; $('scope-site').textContent='Visit '+info.site.replace('https://','')}
  }
  $('filter-label').textContent=info?info.name:'Filter by division';
  const held=$('filters').contains(document.activeElement)?document.activeElement.dataset:null;
  const row=(d,cls)=>`<button type="button" class="${cls}" data-do="division" data-id="${esc(d.slug)}" aria-pressed="${division===d.slug}"><span>${esc(d.name)}</span><small>${d.count}</small></button>`;
  $('filters').innerHTML=`<button type="button" class="f-top" data-do="everything" aria-pressed="${!info}"><span>All products</span><small>${products.length}</small></button>`+
    departments.map(dep=>{
      const list=divisions.filter(d=>d.department===dep.id&&(!industry||industry.slugs.includes(d.slug)));
      if(!list.length) return '';
      const n=list.reduce((s,d)=>s+d.count,0);
      return `<div class="f-group"><button type="button" class="f-top" data-do="department" data-id="${dep.id}" aria-pressed="${department===dep.id}"><span>${esc(dep.name)}</span><small>${n}</small></button>${list.map(d=>row(d,'f-item')).join('')}</div>`;
    }).join('');
  findDivision();
  if(held) [...$('filters').querySelectorAll('button')].find(b=>b.dataset.do===held.do&&b.dataset.id===held.id)?.focus({preventScroll:true});
}
function findDivision(){
  const q=$('division-query').value.trim().toLowerCase();
  let hits=0;
  for(const b of $('filters').querySelectorAll('.f-item')){b.hidden=!!q&&!b.textContent.toLowerCase().includes(q); if(!b.hidden)hits++}
  for(const g of $('filters').querySelectorAll('.f-group')) g.hidden=!!q&&!g.querySelector('.f-item:not([hidden])');
  $('division-hint').textContent=!q?'':hits?`${plural(hits,'division')} found`:'No division has that name. Try the main search for products.';
}

function chips(){
  const bits=[], q=$('search').value.trim();
  if(q) bits.push(['search',`Search: ${q}`]);
  if(department) bits.push(['department',departments.find(d=>d.id===department).name]);
  if(industry) bits.push(['industry',industry.name]);
  if(division) bits.push(['division',divisions.find(d=>d.slug===division).name]);
  $('active-filters').hidden=!bits.length;
  $('active-filters').innerHTML=bits.map(([kind,label])=>`<button type="button" data-do="unfilter" data-id="${kind}" aria-label="Remove filter: ${esc(label)}">${esc(label)}${icon('close')}</button>`).join('')
    +(bits.length>1?'<button type="button" class="link" data-do="unfilter" data-id="all">Clear all</button>':'');
}
function render(limit=PAGE){
  const q=$('search').value.trim(), info=scopeInfo(), first=shown;
  $('clear-search').hidden=!$('search').value;
  chips();
  if(!matches.length){
    const elsewhere=info?products.filter(textMatch(q)).length:0;
    $('products').innerHTML=elsewhere
      ?`<div class="empty"><h3>Nothing in ${esc(info.name)} matches “${esc(q)}”</h3><p>${plural(elsewhere,'product')} in the full catalogue ${elsewhere===1?'does':'do'}.</p>
      <div class="actions"><button type="button" class="solid" data-do="everything">Search every division</button><button type="button" data-do="unfilter" data-id="search">Clear the search</button></div></div>`
      :`<div class="empty"><h3>Nothing matches${q?` “${esc(q)}”`:''}</h3><p>Check the spelling or SKU, or try fewer words. If you have a specification, send it to us and we will look for a match.</p>
      <div class="actions"><button type="button" class="solid" data-do="unfilter" data-id="all">Clear filters</button><button type="button" data-do="ask">Ask sales about this</button></div></div>`;
    $('results').textContent='No products match.';
    $('pages').hidden=true;
    return;
  }
  shown=Math.min(matches.length,shown+limit);
  $('products').classList.toggle('many',shown>PAGE*2);
  $('products').insertAdjacentHTML('beforeend',matches.slice(first,shown).map(card).join(''));
  $('results').textContent=`Showing ${num(shown)} of ${plural(matches.length,'product')}${info?` in ${info.name}`:''}${q?` matching “${q}”`:''}`;
  $('pages').hidden=shown===matches.length;
  $('all').textContent=`Show all ${num(matches.length)}`;
  if(first) $('products').children[first]?.querySelector('.title').focus({preventScroll:true});
}
function filter(){
  filteredText=$('search').value;
  matches=products.filter(p=>inScope(p)).filter(textMatch(filteredText)).sort(ORDER[$('sort').value]||ORDER.featured);
  shown=0;
  $('products').replaceChildren();
  render();
  keepUrl();
}
// The address bar follows the filters, so a filtered view can be bookmarked, shared or reloaded.
const keepUrl = later(()=>{
  const q=new URLSearchParams(), text=$('search').value.trim();
  if(text) q.set('q',text);
  if(department) q.set('department',department);
  if(industry) q.set('industry',industry.id);
  if(division) q.set('division',division);
  if($('sort').value!=='featured') q.set('sort',$('sort').value);
  const s=q.toString();
  try{history.replaceState(null,'',location.pathname+(s?'?'+s:'')+location.hash)}catch{}
},400);
function readUrl(){
  const q=new URLSearchParams(location.search);
  // Someone may already be typing by the time the catalogue arrives.
  if(!$('search').value) $('search').value=(q.get('q')||'').slice(0,120);
  if(ORDER[q.get('sort')]) $('sort').value=q.get('sort');
  department=departments.find(d=>d.id===q.get('department'))?.id||'';
  industry=industries.find(d=>d.id===q.get('industry'))||null;
  division=divisions.find(d=>d.slug===q.get('division'))?.slug||'';
  return !!($('search').value||department||industry||division);
}
function unfilter(kind){
  const all=kind==='all';
  setScope({dep:all||kind==='department'?'':department, ind:all||kind==='industry'?null:industry, div:all||kind==='division'?'':division,
    text:all||kind==='search'?'':undefined},{scroll:false});
}

/* ---------- 5 Search ---------- */
function rank(query,limit){
  const q=query.trim().toLowerCase(), key=keyOf(q), hit=textMatch(q), out=[];
  if(!q) return [];
  for(const p of products){
    let score=0;
    if(key.length>1&&p.key===key) score=100;
    else if(key.length>1&&p.key.startsWith(key)) score=60;
    else if(hit(p)){
      score=10+(p.featured?4:0);
      for(const w of q.split(/\s+/)) score+=p.lower.startsWith(w)?8:p.lower.includes(' '+w)?6:p.lower.includes(w)?3:0;
    }
    if(score) out.push([score,p]);
  }
  return out.sort((a,b)=>b[0]-a[0]||a[1].idx-b[1].idx).slice(0,limit).map(x=>x[1]);
}
// Closest SKU to a mistyped one: at most two wrong characters, otherwise the best text match.
function nearest(text){
  const a=keyOf(text);
  let best=null, least=3;
  if(a.length>3) for(const p of products){
    const b=p.key;
    if(Math.abs(a.length-b.length)>2) continue;
    let row=Array.from({length:b.length+1},(_,i)=>i);
    for(let i=1;i<=a.length;i++){
      const next=[i];
      for(let j=1;j<=b.length;j++) next[j]=Math.min(row[j]+1,next[j-1]+1,row[j-1]+(a[i-1]===b[j-1]?0:1));
      row=next;
    }
    if(row[b.length]<least){least=row[b.length]; best=p}
  }
  return best||rank(text,1)[0]||null;
}
const productOption = p => `${thumb(p)}<span><b>${title(p)}</b><small><code>${esc(p.sku)}</code> Est. ${money(p.price_num)}</small></span>`;

// Suggestion list for any text box: arrow keys move, Enter picks, Escape closes.
// Without an `enter` action of its own, a box picks its first suggestion on Enter.
function suggest(input,{find,pick,enter}){
  const list=document.createElement('ul');
  Object.assign(list,{id:input.id+'-options',className:'options',hidden:true});
  list.setAttribute('role','listbox');
  list.setAttribute('aria-label','Suggestions');
  input.closest('[data-combo]').append(list);
  for(const [k,v] of Object.entries({role:'combobox','aria-autocomplete':'list','aria-expanded':'false','aria-controls':list.id,autocomplete:'off',spellcheck:'false'})) input.setAttribute(k,v);
  let found=[], at=-1;
  const close=()=>{list.hidden=true; at=-1; input.setAttribute('aria-expanded','false'); input.removeAttribute('aria-activedescendant')};
  const open=()=>{
    found=input.value.trim()&&ready?find(input.value):[];
    if(!found.length) return close();
    list.innerHTML=found.map((o,i)=>`<li role="option" id="${list.id}-${i}" data-at="${i}" aria-selected="false">${o.html}</li>`).join('');
    list.hidden=false; list.scrollTop=0; at=-1;
    input.setAttribute('aria-expanded','true');
    input.removeAttribute('aria-activedescendant');
  };
  const mark=i=>{
    at=i;
    [...list.children].forEach((li,k)=>li.setAttribute('aria-selected',k===i));
    input.setAttribute('aria-activedescendant',list.children[i].id);
    list.children[i].scrollIntoView({block:'nearest'});
  };
  const choose=i=>{const o=found[i]; close(); pick(o)};
  input.addEventListener('input',open);
  input.addEventListener('blur',close);
  input.addEventListener('keydown',e=>{
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      if(list.hidden) open();
      if(list.hidden) return;
      e.preventDefault();
      mark(e.key==='ArrowDown'?(at+1)%found.length:at<1?found.length-1:at-1);
    }else if(e.key==='Enter'){
      e.preventDefault();
      if(!list.hidden&&(at>=0||!enter)) choose(Math.max(0,at));
      else{close(); enter?.()}
    }else if(e.key==='Escape'&&!list.hidden){e.preventDefault(); e.stopPropagation(); close()}
  });
  for(const type of ['pointerdown','mousedown']) list.addEventListener(type,e=>e.preventDefault());
  list.addEventListener('click',e=>{const li=e.target.closest('[data-at]'); if(li) choose(Number(li.dataset.at))});
}
const productsFor = text => rank(text,7).map(p=>({p,html:productOption(p)}));
function searchFor(text){
  const words=text.toLowerCase().trim().split(/\s+/), all=products.filter(textMatch(text)).length;
  if(!all) return [{html:`${icon('search')}<span><b>Nothing matches “${esc(text.trim())}”</b><small>Ask sales to find it for you</small></span>`,go:askSales}];
  return [
    ...divisions.filter(d=>words.every(w=>(d.name+' '+d.slug).toLowerCase().includes(w))).slice(0,3).map(d=>({
      html:`${icon('filter')}<span><b>${esc(d.name)}</b><small>Division with ${plural(d.count,'product')}</small></span>`,go:()=>setScope({div:d.slug,text:''})})),
    ...rank(text,6).map(p=>({html:productOption(p),go:()=>openDetail(p.sku)})),
    {html:`${icon('search')}<span><b>Show ${all===1?'the 1 result':`all ${num(all)} results`}</b><small>Open them in the catalogue</small></span>`,go:()=>setScope()}
  ];
}
function askSales(){
  const text=$('search').value.trim(), box=$('enquiry-form').elements.Message;
  if(text&&!box.value.trim()) box.value=`I am looking for: ${text}\nQuantity: \nDelivery city: `;
  travel($('enquiries'));
  box.focus({preventScroll:true});
}

/* ---------- 6 Quote cart ---------- */
let saved=true, undo=null;

// Messages go inside the open dialog when there is one, because the page behind it is out of reach.
function announce(text,{quiet=false,label='Review cart',act=openCart}={}){
  const live=[...document.querySelectorAll('dialog[open] [data-live]')].pop()||$('live');
  live.textContent='';
  requestAnimationFrame(()=>{live.textContent=text});
  if(quiet||live!==$('live')||(label==='Review cart'&&media('(max-width:760px)'))) return;
  $('toast-text').textContent=text;
  $('toast-action').textContent=label;
  $('toast-action').onclick=()=>{$('toast').hidden=true; act()};
  $('toast').hidden=false;
  clearTimeout(announce.timer);
  announce.timer=setTimeout(()=>{$('toast').hidden=true},5000);
}
function saveCart(){
  saved=store.set(CART_KEY,[...cart]);
  for(const sku of targets.keys()) if(!cart.has(sku)) targets.delete(sku);
  targets.size?store.set(TARGET_KEY,[...targets]):store.drop(TARGET_KEY);
}
function loadCart(){
  cart.clear(); targets.clear();
  const rows=store.get(CART_KEY,[]), wanted=store.get(TARGET_KEY,[]);
  if(Array.isArray(rows)) for(const [sku,n] of rows) if(items.has(sku)) cart.set(sku,qty(n));
  if(Array.isArray(wanted)) for(const [sku,n] of wanted) if(cart.has(sku)&&n>0) targets.set(sku,Number(n));
}
function change(sku,n){
  n>0?cart.set(sku,qty(n)):cart.delete(sku);
  saveCart();
  refresh();
}
function refresh(){
  const units=[...cart.values()].reduce((a,b)=>a+b,0), est=`Est. ${money(total(cart))} excl. shipping`;
  $('count').textContent=num(units);
  $('estimate').textContent=est;
  $('dock-count').textContent=plural(units,'item');
  $('dock-est').textContent=est;
  $('dock').hidden=!units;
  paintHeroSheet();
}
function openDialog(id){
  menu(false);
  for(const d of document.querySelectorAll('dialog[open]')) if(d.id!==id) d.close();
  if(!$(id).open) $(id).showModal();
  $(id).scrollTop=0;
}
function openCart(){drawCart(); openDialog('drawer')}
function drawCart(){
  const lines=[...cart].map(([sku,n])=>{
    const p=items.get(sku), want=targets.get(sku);
    return `<li class="line" data-sku="${esc(sku)}">${thumb(p)}
      <div class="line-text"><button type="button" class="title" data-do="detail">${title(p)}</button><p><code>${esc(sku)}</code> ${money(p.price_num)} each</p></div>
      <button type="button" class="x" data-do="remove" aria-label="Remove ${title(p)}">${icon('bin')}</button>
      <div class="line-buy">${qtyControl(n,{label:`Quantity of ${title(p)}`})}<strong class="line-total">${money(lineTotal(p,n))}</strong></div>
      ${want?`<p class="target">Your target price is ${money(want)} each<button type="button" class="link" data-do="untarget">Remove target</button></p>`:''}
      <small class="ship-note">${SHIP_NOTE}</small></li>`;
  }).join('');
  $('drawer').innerHTML=`<div class="dlg-head"><h2 id="drawer-title" tabindex="-1">Quote cart</h2>${closeButton}</div><p class="sr" role="status" data-live></p>
    ${saved?'':'<p class="notice">This browser is blocking storage, so the cart lasts only while this page is open.</p>'}
    ${cart.size?`<ul class="lines">${lines}</ul>
      <div class="cart-foot"><p class="cart-sum"><span>Estimated subtotal</span><b id="cart-total">${money(total(cart))}</b></p>
      <small class="ship-note">${SHIP_NOTE}. No GST added. Volume pricing is confirmed on the quote.</small>
      <button type="button" class="primary" data-do="request">Request ABN Invoice quote</button>
      <button type="button" data-do="print">${icon('print')}Print or save as PDF</button>
      <div class="card-links"><button type="button" class="link" data-do="preview">Preview quote sheet</button><button type="button" class="link" data-do="clear">Clear cart</button></div></div>`
    :`<div class="empty"><h3>Your quote cart is empty</h3><p>Add products from the catalogue, or type SKUs into the quick order pad. Everything goes on one ABN Invoice quote.</p>
      <div class="actions">${undo?'<button type="button" class="solid" data-do="undo">Undo clear</button>':''}<button type="button" data-do="goto" data-id="catalogue">Browse the catalogue</button><button type="button" data-do="goto" data-id="quick-order">Quick order by SKU</button></div></div>`}`;
}
function redrawCart(message){
  const top=$('drawer').scrollTop;
  drawCart();
  $('drawer').scrollTop=top;
  ($('drawer').querySelector('[data-do=undo],[data-do=remove]')||$('drawer-title')).focus({preventScroll:true});
  announce(message);
}
function addToCart(sku,n,button){
  change(sku,(cart.get(sku)||0)+n);
  if(button){
    button.textContent='Added';
    clearTimeout(button.timer);
    button.timer=setTimeout(()=>{button.textContent=addLabel(qty(button.closest('[data-buy]')?.querySelector('[data-qty] input')?.value))},1600);
  }
  announce(`Added ${num(n)} × ${plainName(items.get(sku))} to the quote cart.`);
}

/* ---------- 7 Quote sheet, email and copy ---------- */
let quoteItems=new Map(), printing=null;
const pageTitle=document.title;
const today = () => new Date().toLocaleDateString('en-AU',{day:'numeric',month:'long',year:'numeric'});
const buyer = () => Object.fromEntries([...new FormData($('fields'))].map(([k,v])=>[k,String(v).trim()]));

// The same lines on the same day always give the same reference, so the printed sheet and the email agree.
function quoteRef(list){
  const d=new Date(), day=`${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`;
  let h=2166136261;
  for(const c of day+[...list].map(([s,n])=>s+n).join()) h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;
  let code='';
  for(let i=0;i<5;i++){code+='23456789CDEGHJKLMNPQRTVWXYZ'[h%27]; h=Math.floor(h/27)}
  return `TQ-${day}-${code}`;
}
function sheetHTML(list){
  const b=buyer(), sum=total(list);
  const row=(label,value)=>`<div><dt>${label}</dt><dd>${value?esc(value):''}</dd></div>`;
  return `<article class="sheet">
    <div class="sheet-top"><div class="sheet-brand"><svg class="mark" viewBox="0 0 40 40" aria-hidden="true">${$('i-mark').innerHTML}</svg><div><strong>Factory Business Automation</strong><p>A registered business name of Every Voice Pty Ltd<br>ABN 37 696 098 218, ACN 696 098 218<br>Brisbane, QLD, Australia<br>${EMAIL}<br>factorybusinessautomation.com</p></div></div>
    <div class="sheet-id"><h2>Formal commercial quote sheet</h2><dl>${row('Reference',quoteRef(list))}${row('Date',today())}${row('Currency','Australian dollars (AUD)')}${row('GST','No GST added')}</dl></div></div>
    <div class="sheet-who"><section><h3>Prepared for</h3><dl>${row('Company',b['Company name'])}${row('ABN',b['Your ABN'])}${row('Contact',b['Contact name'])}${row('Email',b.Email)}${row('Phone',b.Phone)}</dl></section>
    <section><h3>Order details</h3><dl>${row('Deliver to',b['Delivery city and country'])}${row('Needed by',b['Needed by'])}${row('Purchase order',b['Purchase order'])}${row('Trade account',b['Trade account reference'])}</dl></section></div>
    <table><thead><tr><th scope="col">Line</th><th scope="col">Product</th><th scope="col">Qty</th><th scope="col">Est. each (AUD)</th><th scope="col">Est. total (AUD)</th></tr></thead><tbody>
    ${[...list].map(([sku,n],i)=>{
      const p=items.get(sku), want=targets.get(sku);
      return `<tr><td>${i+1}</td><td><b>${title(p)}</b><span>${esc(sku)}, ${esc(p.category)}</span>${want?`<span>Buyer's target price: ${money(want)} each</span>`:''}</td><td>${num(n)}</td><td>${money(p.price_num).slice(4)}</td><td>${money(lineTotal(p,n)).slice(4)}</td></tr>`;
    }).join('')}</tbody></table>
    <div class="sheet-end"><div>${b.Notes?`<h3>Notes</h3><p class="sheet-notes">${esc(b.Notes)}</p>`:''}</div>
    <dl class="sheet-sum"><div><dt>Estimated subtotal</dt><dd>${money(sum)}</dd></div><div><dt>GST</dt><dd>No GST added</dd></div><div><dt>Freight</dt><dd>${SHIP_NOTE}</dd></div><div class="grand"><dt>Estimated total before freight</dt><dd>${money(sum)}</dd></div></dl></div>
    <div class="sheet-terms"><h3>About this quote sheet</h3><p>Prices are single-unit trade estimates from factorybusinessautomation.com on ${today()}. Every Voice Pty Ltd confirms price, volume pricing, stock, lead time and freight in writing before you accept. Every Voice Pty Ltd (ABN 37 696 098 218) then issues an ABN Invoice. The company is not registered for GST, so this is not a GST Tax Invoice and no GST is added.</p></div>
    <div class="sheet-sign"><h3>Buyer approval</h3><dl>${row('Name')}${row('Signature')}${row('Date')}${row('Purchase order',b['Purchase order'])}</dl></div>
  </article>`;
}
function prepareSheet(list){
  $('print-root').innerHTML=sheetHTML(list);
  document.documentElement.classList.add('print-sheet');
  // Printed at the foot of every page, so the pages of a long quote can be put back in order.
  document.documentElement.style.setProperty('--sheet-ref',`"${quoteRef(list)}"`);
  document.title=`${quoteRef(list)} quote sheet, Factory Business Automation`;
}
function printSheet(list){
  if(!list.size) return announce('Add a product to the quote cart first.',{label:'Browse',act:toCatalogue});
  if(typeof window.print!=='function') return openPreview(list);
  printing=list;
  prepareSheet(list);
  window.print();
}
// Ctrl+P prints the quote sheet while a quote is open, and the normal page the rest of the time.
addEventListener('beforeprint',()=>{
  const list=printing||($('quote').open?quoteItems:$('drawer').open||$('preview').open?cart:null);
  if(list?.size) prepareSheet(list);
  else{document.documentElement.classList.remove('print-sheet'); document.documentElement.style.removeProperty('--sheet-ref')}
});
addEventListener('afterprint',()=>{printing=null; setTimeout(()=>{document.title=pageTitle},500)});
function openPreview(list){
  $('preview').innerHTML=`<div class="dlg-head"><h2>Quote sheet</h2><button type="button" class="solid" data-do="print">${icon('print')}<span class="wide">Print or save as PDF</span><span class="narrow">Print or PDF</span></button>${closeButton}</div><div class="sheet-view">${sheetHTML(list)}</div>`;
  openDialog('preview');
}

function request(list,range=null){
  const notes=$('fields').elements.Notes;
  quoteItems=new Map(list);
  if(range){
    const draft=notes.value;
    notes.value=`${range.name}: full range quote. Please confirm stockist or project quantities.`;
    $('quote').addEventListener('close',()=>{notes.value=draft},{once:true});
  }
  $('summary').innerHTML=quoteItems.size
    ?`<div class="table"><table><thead><tr><th scope="col">Product</th><th scope="col">Qty</th><th scope="col">Est. each</th><th scope="col">Est. total</th></tr></thead><tbody>
      ${[...quoteItems].map(([sku,n])=>{const p=items.get(sku), want=targets.get(sku); return `<tr><td>${title(p)}<code>${esc(sku)}</code>${want?`<small>Your target price: ${money(want)} each</small>`:''}</td><td>${num(n)}</td><td>${money(p.price_num)}</td><td>${money(lineTotal(p,n))}</td></tr>`}).join('')}</tbody></table></div>
      <p class="cart-sum"><span>Estimated subtotal</span><b>${money(total(quoteItems))}</b></p><small class="ship-note">${SHIP_NOTE}. No GST added. Volume pricing is confirmed on the quote.</small>`
    :range?`<p>You are asking for pricing across the full ${esc(range.name)} range. Add quantities and the delivery site in the notes.</p>`
    :'<p>There are no products in this quote yet. List the products or SKUs and quantities in the notes, or add them from the catalogue first.</p>';
  $('quote-print').hidden=!quoteItems.size;
  $('manual').hidden=true;
  $('copy').textContent='Copy quote summary';
  $('remember').checked=!!store.get(DETAILS_KEY,null);
  clearErrors($('fields'));
  fillDetails();
  noticeText();
  openDialog('quote');
}
function summary(){
  const out=['Trade quote request for Factory Business Automation'];
  if(quoteItems.size) out.push('Reference: '+quoteRef(quoteItems));
  out.push('');
  for(const [k,v] of Object.entries(buyer())) if(v) out.push(`${k}: ${v}`);
  if(quoteItems.size){
    out.push('');
    [...quoteItems].forEach(([sku,n],i)=>{
      const p=items.get(sku), want=targets.get(sku);
      out.push(`${i+1}. ${sku} | ${plainName(p)} | ${n} × ${money(p.price_num)} = ${money(lineTotal(p,n))}${want?` | Target price ${money(want)} each`:''}`);
    });
    out.push('',`Estimated subtotal: ${money(total(quoteItems))}`);
  }
  out.push(`${SHIP_NOTE}. No GST added.`,'','Please confirm price, volume pricing, stock, lead time and freight.','Every Voice Pty Ltd (ABN 37 696 098 218) issues an ABN Invoice. This is not a GST Tax Invoice.');
  return out.join('\r\n');
}
// Email links stop working past about 2,000 characters. Longer requests are copied so they can be pasted.
function mailto(subject,body){
  const head=`mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=`, full=head+encodeURIComponent(body);
  return full.length>1800?{long:true,url:head+encodeURIComponent('[Paste the copied details here]')}:{long:false,url:full};
}
const quoteMail = () => mailto('Trade quote request: '+(buyer()['Company name']||'Factory Business Automation'),summary());
function noticeText(){
  $('notice').className='';
  $('notice').textContent=quoteMail().long?'This is a long request. We copy the full summary for you, then open your email app so you can paste it in.':'This opens your email app with the request filled in, so you can check it before you send.';
}
async function sendQuote(){
  const form=$('fields'), needNotes=!quoteItems.size&&!form.elements.Notes.value.trim();
  const ok=checkForm(form);
  if(needNotes) fieldError(form.elements.Notes,'List the products and quantities you need.');
  if(!ok||needNotes) return focusError(form);
  rememberDetails();
  const {url,long}=quoteMail(), copied=!long||await copyText(summary());
  $('notice').className='ok';
  $('notice').textContent=!long?`Your email app is opening. If nothing happens, copy the summary and email it to ${EMAIL}.`
    :copied?'The full summary is copied. Paste it into the email that is opening, then send it.'
    :'Copy the summary below into the email that is opening, then send it.';
  if(!copied){$('manual').hidden=false; $('manual').value=summary()}
  location.href=url;
}
async function copyQuote(){
  const text=summary();
  rememberDetails();
  if(await copyText(text)){
    $('copy').textContent='Copied';
    setTimeout(()=>{$('copy').textContent='Copy quote summary'},2000);
    $('notice').textContent=`Copied. Paste it into an email to ${EMAIL}.`;
    return;
  }
  $('manual').hidden=false; $('manual').value=text; $('manual').select();
  $('notice').textContent=`Copy the selected text, then email it to ${EMAIL}.`;
}

// The sheet in the hero: the visitor's own quote, or a labelled example until they add something.
const EXAMPLE = [['AC-7KW-SCR',1],['RP-SELECTIVE-BAY',4],['LC-48V-100A',2]];
function paintHeroSheet(){
  const own=cart.size>0, all=own?[...cart]:EXAMPLE.filter(([sku])=>items.has(sku)), rows=all.slice(own&&all.length>4?-3:-4), rest=all.length-rows.length;
  if(!all.length) return;
  $('hero-sheet').classList.toggle('own',own);
  $('hero-sheet').innerHTML=`<div class="mini-top"><svg class="mark" aria-hidden="true"><use href="#i-mark"/></svg><p><b>${own?'Your quote sheet':'Example quote sheet'}</b><span>${own?quoteRef(all):'Every Voice Pty Ltd, ABN 37 696 098 218'}</span></p></div>
    <table><thead><tr><th scope="col">Qty</th><th scope="col">Product</th><th scope="col">Est. AUD</th></tr></thead><tbody>
    ${rows.map(([sku,n])=>{const p=items.get(sku); return `<tr><td>${num(n)}</td><td>${title(p)}<code>${esc(sku)}</code></td><td>${money(lineTotal(p,n)).slice(4)}</td></tr>`}).join('')}</tbody></table>
    ${rest>0?`<p class="mini-more">and ${plural(rest,'more line')}</p>`:''}
    <p class="mini-sum"><span>Estimated subtotal</span><b>${money(total(all))}</b></p>
    <p class="mini-note">${SHIP_NOTE}. No GST added.</p>
    ${own?`<div class="actions"><button type="button" class="solid" data-do="print">${icon('print')}Print or save as PDF</button><button type="button" data-do="cart">Open cart</button></div>`
      :'<p class="mini-hint">Add any product and this becomes your own sheet, ready to print.</p>'}`;
}

/* ---------- 8 Quick order pad ---------- */
let padCount=0;
function padRow(sku='',n=''){
  const id='pad-'+(++padCount), tr=document.createElement('tr');
  tr.innerHTML=`<td data-combo><input id="${id}" class="pad-sku" type="text" aria-label="SKU or product name" placeholder="SKU or name" value="${esc(sku)}"></td><td class="pad-name"></td>
    <td><input class="pad-qty" type="number" min="1" max="999999" step="1" inputmode="numeric" placeholder="Qty" aria-label="Quantity" value="${esc(n)}"></td><td class="pad-sum"></td>
    <td><button type="button" class="x" data-do="pad-remove" aria-label="Remove this line">${icon('close')}</button></td>`;
  $('pad-rows').append(tr);
  const input=tr.querySelector('.pad-sku'), toQty=()=>{const q=tr.querySelector('.pad-qty'); q.focus(); q.select()};
  suggest(input,{find:productsFor,pick:({p})=>{input.value=p.sku; checkRow(tr); toQty()},enter:()=>{
    const only=findSku(input.value)?[]:rank(input.value,2);
    if(only.length===1) input.value=only[0].sku;
    checkRow(tr); toQty();
  }});
  checkRow(tr);
  return tr;
}
function checkRow(tr,final=true){
  const text=tr.querySelector('.pad-sku').value.trim(), amount=tr.querySelector('.pad-qty'), p=findSku(text), name=tr.querySelector('.pad-name');
  tr.dataset.state=!text?'':p?'ok':final?'bad':'';
  tr.querySelector('.pad-sku').setAttribute('aria-invalid',tr.dataset.state==='bad');
  if(p&&!amount.value) amount.value=1;
  const near=tr.dataset.state==='bad'&&ready?nearest(text):null;
  const html=p?`${title(p)}<small>${money(p.price_num)} each</small>`
    :tr.dataset.state!=='bad'?''
    :!ready?'The catalogue has not loaded yet.'
    :`No product has this SKU.${near?`<button type="button" class="link" data-do="pad-fix" data-sku="${esc(near.sku)}">Use ${esc(near.sku)}, ${title(near)}</button>`:''}`;
  // Redrawing the same text would remove the button while it is being clicked.
  if(tr.shown!==html) name.innerHTML=tr.shown=html;
  tr.querySelector('.pad-sum').textContent=p?money(lineTotal(p,qty(amount.value))):'';
  padTotal();
}
function padList(){
  const list=new Map();
  for(const tr of $('pad-rows').children){
    const p=findSku(tr.querySelector('.pad-sku').value);
    if(p) list.set(p.sku,qty((list.get(p.sku)||0)+qty(tr.querySelector('.pad-qty').value)));
  }
  return list;
}
function padTotal(){
  const list=padList(), units=[...list.values()].reduce((a,b)=>a+b,0), bad=$('pad-rows').querySelectorAll('[data-state=bad]').length;
  $('pad-total').innerHTML=(list.size?`<b>${money(total(list))}</b> for ${plural(units,'item')} on ${plural(list.size,'line')}. ${SHIP_NOTE}.`:'Your estimate appears here as you type.')
    +(bad?` <span class="bad">${plural(bad,'line needs','lines need')} a valid SKU.</span>`:'');
}
// Reads "SKU, 4", "4 x SKU", "SKU 1,200", "SKU (5 pcs)", "SKU<tab>4<tab>description" and similar lines from a pasted list.
// A number after the SKU wins over one before it, because the first column is often only a line number.
const COUNT=/^(?:qty|quantity|x|×)?[\s:=]*(\d{1,3}(?:,\d{3})+|\d+)\s*(?:x|×|ea|each|pcs?|pieces?|units?|off)?$/i;
function parseList(text){
  const out=[];
  for(const raw of text.split(/\r?\n/)){
    const line=raw.replace(/["()[\]]/g,' ').trim();
    if(!line||(!/\d/.test(line)&&/\b(sku|part|code|item|qty|quantity)\b/i.test(line))) continue;
    // Thousands separators go first, so splitting at commas cannot turn 1,200 into 1.
    const cells=(line.includes('\t')?line.split('\t'):line.replace(/(^|\s)(\d{1,3}(?:,\d{3})+)(?=\s|$)/g,(m,gap,n)=>gap+n.replaceAll(',','')).split(/[,;|]+|\s+/)).map(s=>s.trim()).filter(Boolean);
    const counts=cells.map(c=>c.match(COUNT)), words=cells.filter((c,i)=>!counts[i]&&!/^(x|×|qty|quantity)[:=]?$/i.test(c));
    const sku=findSku(words.join(''))?.sku||words.map(findSku).find(Boolean)?.sku||words[0];
    if(!sku) continue;
    const at=Math.max(cells.findIndex(findSku),cells.indexOf(words[0]));
    const found=counts.find((m,i)=>m&&i>at)||counts.find(Boolean), amount=found?Number(found[1].replaceAll(',','')):1;
    // People paste whole price lists with a 0 beside whatever they do not want.
    if(amount) out.push([sku,qty(amount)]);
  }
  return out;
}
const PAD_MAX=300;
function fillPad(rows){
  for(const tr of [...$('pad-rows').children]) if(!tr.querySelector('.pad-sku').value.trim()) tr.remove();
  const room=Math.max(0,PAD_MAX-$('pad-rows').children.length), rest=rows.slice(room), added=rows.length-rest.length;
  for(const [sku,n] of rows.slice(0,room)) padRow(sku,n);
  if(!$('pad-rows').children.length) padRow();
  // Lines that do not fit wait in the paste box, so none of a long order goes missing.
  $('pad-text').value=rest.map(([sku,n])=>`${sku}, ${n}`).join('\n');
  $('pad-paste').open=!!rest.length;
  $('pad-note').hidden=!rest.length;
  $('pad-note').textContent=rest.length?`The pad holds ${PAD_MAX} lines at a time. ${plural(rest.length,'line is','lines are')} waiting below. Add the pad to your quote cart, then fill it again.`:'';
  const bad=$('pad-rows').querySelectorAll('[data-state=bad]').length;
  announce(`${plural(added,'line')} added to the pad${bad?`, ${num(bad)} without a matching SKU`:''}${rest.length?`. ${num(rest.length)} did not fit and are waiting in the paste box`:''}.`,{quiet:true});
}
const padSize = () => media('(max-width:760px)')?3:6;
function clearPad(){$('pad-rows').replaceChildren(); while($('pad-rows').children.length<padSize()) padRow()}
function sendPad(e){
  e.preventDefault();
  for(const tr of $('pad-rows').children) checkRow(tr);
  const list=padList(), units=[...list.values()].reduce((a,b)=>a+b,0);
  if(list.size){
    for(const [sku,n] of list) cart.set(sku,qty((cart.get(sku)||0)+n));
    saveCart(); refresh();
    announce(`Added ${plural(units,'item')} on ${plural(list.size,'line')} to the quote cart.`);
    for(const tr of [...$('pad-rows').children]) if(tr.dataset.state!=='bad') tr.remove();
    while($('pad-rows').children.length<padSize()) padRow();
  }
  const bad=$('pad-rows').querySelector('[data-state=bad] .pad-sku');
  if(bad) bad.focus();
  else if(!list.size){$('pad-total').innerHTML='<span class="bad">Enter at least one SKU first.</span>'; $('pad-rows').querySelector('.pad-sku').focus()}
}

/* ---------- 9 Volume and pallet calculator ---------- */
let calcSku='';
const readMoney = text => {const s=text.replace(/aud|[$,\s]/gi,''); return s===''?null:/^\d*\.?\d+$/.test(s)&&Number(s)>0?Math.round(Number(s)*100)/100:NaN};
function calcState(){
  const pallets=$('calculator').elements['calc-mode'].value==='pallets', count=clamp($('calc-pallet-count').value,9999);
  return {p:items.get(calcSku), pallets:pallets?count:0, units:qty(pallets?count*clamp($('calc-per-pallet').value,99999):$('calc-qty')?.value), target:readMoney($('calc-target').value)};
}
function paintCalc(){
  const {p,pallets,units,target}=calcState();
  $('calc-units').hidden=!!pallets;
  $('calc-pallets').hidden=!pallets;
  if(!p) return;
  const list=lineTotal(p,units), wanted=target>0?Math.round(target*100)*units/100:0, bad=Number.isNaN(target);
  const row=(a,b,cls='')=>`<div${cls?` class="${cls}"`:''}><dt>${a}</dt><dd>${b}</dd></div>`;
  $('calc-target').setAttribute('aria-invalid',bad);
  $('calc-out').innerHTML=`<dl>${row(`${plural(units,'unit')} at ${money(p.price_num)}`,money(list),wanted?'':'big')}
    ${wanted?row(`At your target of ${money(target)}`,money(wanted),'big')+row('Difference from list',target<p.price_num?`${money(list-wanted)} less, ${((1-target/p.price_num)*100).toFixed(1)}%`:'Your target is not below the list price'):''}</dl>
    ${bad?'<p class="bad">Enter the target as a number, for example 1250.</p>':''}
    ${pallets?`<p>Space guide: ${plural(pallets,'pallet space')}, about ${plural(Math.ceil(pallets/22),'semi-trailer')} at 22 pallets each, or ${plural(Math.ceil(pallets/10),'container')} (20 ft) at 10 Australian standard pallets each, one layer high.</p>`:''}
    <p>${SHIP_NOTE}. No GST added. This uses the list price. We confirm your volume price on the quote.</p>`;
  $('calc-add').textContent=addLabel(units);
}
function pickCalc(sku){
  const p=items.get(sku);
  if(!p) return;
  calcSku=sku;
  $('calc-product').value='';
  $('calc-picked').innerHTML=`${thumb(p)}<p><b>${title(p)}</b><span><code>${esc(p.sku)}</code> ${money(p.price_num)} each</span></p>`;
  paintCalc();
}
function addCalc(e){
  e.preventDefault();
  const {p,units,target}=calcState();
  if(!p||Number.isNaN(target)) return $(p?'calc-target':'calc-product').focus();
  if(target&&target<p.price_num) targets.set(p.sku,target);
  change(p.sku,(cart.get(p.sku)||0)+units);
  announce(`Added ${num(units)} × ${plainName(p)}${target&&target<p.price_num?' with your target price':''}.`);
}

/* ---------- 10 Comparison ---------- */
const MAX_COMPARE=4;
let picked=[];
// Listed details are grouped by topic and shown word for word. Nothing is converted or filled in.
// "33 CFM at 8 bar" belongs under both flow rate and pressure, so a detail goes under every topic it covers.
// Units are matched exactly, capitals included, so R134a gas is not read as 134 amps.
const unit = list => new RegExp(`\\d[\\s-]?(?:${list})(?![\\w/²³]|\\sper\\s(?:hour|min))`);
const TOPICS = [
  ['Warranty',/\bwarranty\b|\bguarantee\b/i],
  ['Power',unit('kW|W|HP|hp')],
  ['Electrical',/\d\s?(?:V|A|Ah|kVA|Hz|[Aa]mps?)\b|\b(?:[Ss]ingle|[Tt]hree|1|3)[- ][Pp]hase/],
  ['Pressure',/\d\s?(?:m?bar|psi|[MkK]Pa)\b/i],
  ['Flow rate',/\bCFM\b|\bLPM\b|\bair\s?flow\b|(?:L|m³)\/(?:min|hr?)\b/i],
  ['Speed and work rate',/\brpm\b|\bmm\/s|\bm\/min\b|\bkm\/h\b|m²\s?(?:\/|per\s)h/i],
  ['Load and weight',unit('kgf?|[Tt]onnes?|t|g')],
  ['Volume',unit('L|m[Ll]|[Ll]itres?|[Gg]allons?')],
  ['Temperature',/°[CF]\b/],
  ['Size and range',unit('mm\\/m|mm|cm|m²|m³|m|[Ii]nch(?:es)?|[µμ]m|[Mm]icrons?')],
  ['Standards',/\b(?:AS|NZS|AS\/NZS|ADR|ISO|EN|IEC)\s?\d(?!\d*\staper)|\bCE\b|\bIP\s?\d\d|\bATEX\b|\bIECEx\b|\b[Cc]ertif/],
  ['Other details',/(?!)/]
];
function topicsOf(p){
  const out={};
  // Commas separate details, except inside brackets and in runs of figures such as "24, 36, 48 and 80 V".
  for(const part of p.specs.flatMap(s=>s.split(/[,;]\s+(?![^(]*\)|\d+(?:,\s|\s(?:and|or)\b))|\s\|\s/)).map(s=>s.trim()).filter(Boolean)){
    const names=TOPICS.filter(([,test])=>test.test(part)).map(([name])=>name);
    if(!names.length) names.push(/\bmotor\b/i.test(part)?'Power':'Other details');
    for(const name of names) (out[name]??=[]).push(part);
  }
  return out;
}
function toggleCompare(sku){
  if(picked.includes(sku)) picked=picked.filter(s=>s!==sku);
  else if(picked.length>=MAX_COMPARE) return announce(`You can compare ${MAX_COMPARE} products at a time. Remove one first.`,{label:'Open comparison',act:openCompare});
  else picked.push(sku);
  paintCompare();
  announce(picked.includes(sku)?`${plainName(items.get(sku))} added to compare. ${picked.length} of ${MAX_COMPARE} chosen.`:`${plainName(items.get(sku))} removed from compare.`,{quiet:true});
}
function paintCompare(){
  store.set(COMPARE_KEY,picked);
  for(const el of document.querySelectorAll('[data-do=compare]')){
    const p=items.get(el.closest('[data-sku]').dataset.sku), on=String(picked.includes(p.sku));
    if(el.getAttribute('aria-pressed')!==on){const had=el===document.activeElement; el.insertAdjacentHTML('afterend',compareButton(p)); const now=el.nextElementSibling; el.remove(); if(had) now.focus({preventScroll:true})}
  }
  $('tray').hidden=!picked.length;
  $('tray').innerHTML=picked.length?`<div class="tray-items">${picked.map(sku=>{const p=items.get(sku); return `<button type="button" data-do="uncompare" data-id="${esc(sku)}" aria-label="Remove ${title(p)} from compare">${thumb(p)}${icon('close')}</button>`}).join('')}</div>
    <button type="button" class="solid" data-do="open-compare">${picked.length>1?`Compare ${picked.length} products`:'Choose one more'}</button><button type="button" class="link" data-do="clear-compare">Clear</button>`:'';
  if($('compare').open) drawCompare();
}
function openCompare(){drawCompare(); openDialog('compare')}
function drawCompare(){
  const list=picked.map(sku=>items.get(sku)), low=Math.min(...list.map(p=>p.price_num)), topics=list.map(topicsOf), onlyDiff=$('compare-diff')?.checked;
  const rows=[
    ['Est. price each',list.map(p=>`<b class="cmp-price">${money(p.price_num)}</b><small>${list.length<2?'':p.price_num===low?'Lowest price here':`${money(p.price_num-low)} more than the lowest`}</small><small class="ship-note">${SHIP_NOTE}</small>`),list.map(p=>p.price_num)],
    ['Division',list.map(p=>esc(p.category)),list.map(p=>p.category)],
    ...TOPICS.map(([name])=>[name,topics.map(t=>t[name]?t[name].map(esc).join('<br>'):'<span class="muted">Not listed</span>'),topics.map(t=>(t[name]||[]).join())]).filter(([,,raw])=>raw.some(Boolean)),
    ['About',list.map(p=>esc(p.blurb)),list.map(p=>p.blurb)]
  ].filter(([,,raw])=>!onlyDiff||new Set(raw).size>1);
  $('compare').innerHTML=`<div class="dlg-head"><h2 id="compare-title">Compare products</h2>${closeButton}</div><p class="sr" role="status" data-live></p>
    <div class="cmp-tools">${list.length<MAX_COMPARE?`<div class="field" data-combo><input id="compare-add" type="text" aria-label="Add a product to compare" placeholder="Add a product by name or SKU"></div>`:`<p>${MAX_COMPARE} products chosen, the most you can compare at once.</p>`}
    ${list.length>1?`<label class="check"><input type="checkbox" id="compare-diff"${onlyDiff?' checked':''}><span>Only show differences</span></label>`:''}</div>
    ${list.length?`<div class="cmp-scroll" tabindex="0" role="region" aria-label="Comparison table"><table class="cmp"><thead><tr><td></td>${list.map(p=>`<th scope="col" data-sku="${esc(p.sku)}">${thumb(p)}<button type="button" class="title" data-do="detail">${title(p)}</button><code>${esc(p.sku)}</code><button type="button" class="link" data-do="uncompare" data-id="${esc(p.sku)}">Remove</button></th>`).join('')}</tr></thead>
      <tbody>${rows.map(([name,cells])=>`<tr><th scope="row">${name}</th>${cells.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}
      <tr><th scope="row">Quantity</th>${list.map(p=>`<td data-sku="${esc(p.sku)}"><div data-buy>${qtyControl(1,{label:`Quantity of ${title(p)}`})}<button type="button" class="solid" data-do="add">Add to quote cart</button></div></td>`).join('')}</tr></tbody></table></div>`
    :'<div class="empty"><h3>Nothing to compare yet</h3><p>Add up to four products above, or choose Compare on any product in the catalogue.</p></div>'}`;
  if($('compare-add')) suggest($('compare-add'),{find:t=>productsFor(t).filter(o=>!picked.includes(o.p.sku)),pick:({p})=>{toggleCompare(p.sku); $('compare-add')?.focus()}});
  if($('compare-diff')) $('compare-diff').onchange=()=>{drawCompare(); $('compare-diff').focus()};
}

/* ---------- 11 Product details and photo viewer ---------- */
let view={p:null,i:0};
const wrap = (i,n) => ((i%n)+n)%n;
function galleryHTML(){
  const {p,i}=view, g=p.gallery;
  if(!g.length) return `<div class="stage">${picture(p)}</div>`;
  return `<div class="stage"><button type="button" data-do="zoom" aria-label="Open this photo full screen">${picture(p,i)}<span class="open-full">${icon('expand')}Full screen</span></button>
    ${p.photocap?`<small class="tag">${esc(p.photocap)}</small>`:''}${g.length>1?arrows():''}</div>
    ${thumbs()}<p class="photo-note">${esc(p.photo_note||'')}</p>`;
}
const arrows = () => `<button type="button" class="slide prev" data-do="turn" data-n="-1" aria-label="Previous photo">${icon('left')}</button><button type="button" class="slide next" data-do="turn" data-n="1" aria-label="Next photo">${icon('right')}</button>`;
const thumbs = () => view.p.gallery.length<2?'':`<div class="thumbs" role="group" aria-label="Photos of this product">${view.p.gallery.map((im,k)=>`<button type="button" data-do="photo" data-n="${k}" aria-pressed="${k===view.i}"><img src="${esc(im.src)}" alt="" width="640" height="480">${esc(im.view)}</button>`).join('')}</div>`;
function openDetail(sku,i=0){
  const p=items.get(sku);
  if(!p) return;
  view={p,i:Math.min(Number(i)||0,Math.max(0,p.gallery.length-1))};
  $('detail').innerHTML=`<div class="dlg-head">${meta(p)}${closeButton}</div><p class="sr" role="status" data-live></p>
    <div class="detail-grid" data-sku="${esc(p.sku)}"><div id="gallery">${galleryHTML()}</div>
    <div class="detail-text">${p.badge?`<small class="tag badge">${esc(p.badge)}</small>`:''}<h2 id="detail-title">${title(p)}</h2><p>${esc(p.blurb)}</p>
    <h3>Listed specifications</h3>${specs(p.specs)}${price(p)}
    <div class="buy" data-buy>${qtyControl()}<button type="button" class="primary" data-do="add">Add to quote cart</button><button type="button" data-do="quick">Quote this quantity</button></div>
    <div class="card-links">${compareButton(p)}<button type="button" class="link" data-do="bulk-price">Work out a bulk order</button></div>
    <p class="detail-links"><a href="/products/${esc(p.sku.toLowerCase())}/">Full product page</a><a href="${storefront(p.division_slug)}" target="_blank" rel="noopener">${esc(p.category)} storefront</a></p></div></div>`;
  openDialog('detail');
}
function turnTo(i,focus){
  view.i=wrap(i,view.p.gallery.length);
  if($('lightbox').open) drawLightbox();
  if($('detail').open) $('gallery').innerHTML=galleryHTML();
  const box=$($('lightbox').open?'lightbox':'detail');
  if(focus) box.querySelector(focus)?.focus({preventScroll:true});
  box.querySelector('.thumbs [aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
  announce(`Photo ${view.i+1} of ${view.p.gallery.length}: ${view.p.gallery[view.i].view}`,{quiet:true});
}
function openLightbox(){drawLightbox(); $('lightbox').showModal(); $('lightbox').querySelector('[data-do=magnify]').focus()}
function drawLightbox(){
  const {p,i}=view, n=p.gallery.length;
  $('lightbox').innerHTML=`<div class="lb-bar"><p><b>${title(p)}</b><span>${esc(p.gallery[i].view)}${n>1?`, photo ${i+1} of ${n}`:''}</span></p><button type="button" data-do="magnify" aria-pressed="false">Zoom in</button>${closeButton}</div><p class="sr" role="status" data-live></p>
    <div class="lb-stage" data-do="magnify"><img src="${esc(p.gallery[i].src)}" alt="${esc(altFor(p,i))}" draggable="false"></div>${n>1?arrows():''}
    <div class="lb-foot">${thumbs()}<p class="photo-note">${esc([p.photocap,p.photo_note].filter(Boolean).join('. '))}</p></div>`;
}
function magnify(e){
  const stage=$('lightbox').querySelector('.lb-stage'), on=!stage.classList.contains('zoomed'), b=$('lightbox').querySelector('button[data-do=magnify]');
  const r=stage.getBoundingClientRect(), fx=e?.clientX?(e.clientX-r.left)/r.width:.5, fy=e?.clientX?(e.clientY-r.top)/r.height:.5;
  stage.classList.toggle('zoomed',on);
  b.setAttribute('aria-pressed',on);
  b.textContent=on?'Zoom out':'Zoom in';
  if(on) panTo(stage,fx,fy);
}
function panTo(stage,fx,fy){stage.scrollLeft=fx*(stage.scrollWidth-stage.clientWidth); stage.scrollTop=fy*(stage.scrollHeight-stage.clientHeight)}

/* ---------- 12 Trade details and forms ---------- */
const DETAIL_FIELDS=['Company name','Your ABN','Contact name','Email','Phone','Delivery city and country','Trade account reference'];
const MISSING={'Company name':'Enter your company name.','Contact name':'Enter a contact name.','Email':'Enter an email address.','Name':'Enter your name.','Company':'Enter your company name.','Message':'Tell us what you need.'};
// Every ABN carries a check digit pair, so typing mistakes can be caught without looking it up.
function validAbn(text){
  const d=text.replace(/\D/g,'');
  return d.length===11&&[10,1,3,5,7,9,11,13,15,17,19].reduce((s,w,i)=>s+w*(Number(d[i])-(i?0:1)),0)%89===0;
}
const tidyAbn = text => text.replace(/\D/g,'').replace(/^(\d\d)(\d{3})(\d{3})(\d{3})$/,'$1 $2 $3 $4');
function fieldError(el,text){
  el.closest('label').querySelector('.err')?.remove();
  text?el.setAttribute('aria-invalid','true'):el.removeAttribute('aria-invalid');
  if(text) el.insertAdjacentHTML('afterend',`<small class="err">${esc(text)}</small>`);
}
function checkField(el){
  const v=el.value.trim();
  const text=el.required&&!v?MISSING[el.name]||'Fill in this field.'
    :el.type==='email'&&v&&!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)?'Enter the full email address, including the part after the @ sign.'
    :el.name==='Your ABN'&&v&&!validAbn(v)?'Check this ABN. It needs 11 digits, and these do not add up to a valid number.':'';
  fieldError(el,text);
  if(!text&&el.name==='Your ABN'&&v) el.value=tidyAbn(v);
  return !text;
}
const checkForm = form => [...form.elements].filter(el=>el.name).map(checkField).every(Boolean);
const clearErrors = form => {for(const el of form.elements) if(el.name) fieldError(el,'')};
function focusError(form){
  const el=form.querySelector('[aria-invalid=true]');
  el?.focus({preventScroll:true});
  el?.closest('label').scrollIntoView({block:'center',behavior:glide()});
}

const savedDetails = () => {const d=store.get(DETAILS_KEY,null); return d&&typeof d==='object'?d:null};
function fillDetails(){
  const d=savedDetails();
  if(d){
    for(const name of DETAIL_FIELDS){const el=$('fields').elements[name]; if(!el.value.trim()&&typeof d[name]==='string') el.value=d[name]}
    for(const [to,from] of [['Name','Contact name'],['Company','Company name'],['Email','Email']]){const el=$('enquiry-form').elements[to]; if(!el.value.trim()&&typeof d[from]==='string') el.value=d[from]}
  }
  $('account-state').textContent=d?.['Company name']||'Save once, reuse on quotes';
  $('account-forget').hidden=!d;
}
function saveDetails(form){
  const d={};
  for(const name of DETAIL_FIELDS) d[name]=form.elements[name].value.trim();
  return store.set(DETAILS_KEY,d);
}
function rememberDetails(){if($('remember').checked&&$('fields').elements['Company name'].value.trim()&&saveDetails($('fields'))) fillDetails()}
function openAccount(){
  const d=savedDetails()||buyer();
  for(const name of DETAIL_FIELDS) $('account-form').elements[name].value=typeof d[name]==='string'?d[name]:'';
  clearErrors($('account-form'));
  $('account-status').textContent='';
  $('account-forget').hidden=!savedDetails();
  openDialog('account');
}
function submitAccount(e){
  e.preventDefault();
  if(!checkForm(e.target)) return focusError(e.target);
  const ok=saveDetails(e.target);
  for(const name of DETAIL_FIELDS) $('fields').elements[name].value=e.target.elements[name].value;
  if(ok) fillDetails();
  $('account-status').className='full '+(ok?'ok':'err');
  $('account-status').textContent=ok?'Saved. Your next quote is already filled in.':'This browser is blocking storage, so these details last only while this page is open.';
}
function forgetAccount(){
  store.drop(DETAILS_KEY);
  $('account-form').reset();
  for(const name of DETAIL_FIELDS) $('fields').elements[name].value='';
  for(const name of ['Name','Company','Email']) $('enquiry-form').elements[name].value='';
  fillDetails();
  $('account-status').className='full ok';
  $('account-status').textContent='Removed from this browser.';
  $('account-form').elements['Company name'].focus();
}

const enquiryText = () => ['Trade enquiry for Factory Business Automation','',...Array.from(new FormData($('enquiry-form')),([k,v])=>`${k}: ${String(v).trim()}`),'','Every Voice Pty Ltd (ABN 37 696 098 218) issues an ABN Invoice. This is not a GST Tax Invoice. No GST is added.'].join('\r\n');
async function sendEnquiry(copyOnly){
  const form=$('enquiry-form'), status=$('enq-status');
  if(!checkForm(form)){status.className='full err'; status.textContent='Check the highlighted fields.'; return focusError(form)}
  const text=enquiryText(), {url,long}=mailto('Trade enquiry: '+form.elements.Company.value.trim(),text), copied=(copyOnly||long)&&await copyText(text);
  status.className='full ok';
  if((copyOnly||long)&&!copied){
    $('enq-manual').hidden=false; $('enq-manual').value=text; $('enq-manual').select();
    status.textContent=`Copy the text below, then email it to ${EMAIL}.`;
  }else status.textContent=copyOnly?`Copied. Paste it into an email to ${EMAIL}.`
    :long?'Your message is copied. Paste it into the email that is opening, then send it.'
    :`Your email app is opening. If nothing happens, use Copy enquiry and email ${EMAIL}.`;
  if(!copyOnly) location.href=url;
}

/* ---------- 13 Menus and page events ---------- */
function buildMenus(){
  const count=id=>divisions.filter(d=>d.department===id).reduce((s,d)=>s+d.count,0);
  $('mega-cols').innerHTML=departments.map(dep=>{
    const list=divisions.filter(d=>d.department===dep.id);
    return `<section class="mega-col"><div class="mega-head"><button type="button" class="mega-dep" data-do="department" data-id="${dep.id}" aria-pressed="false">${esc(dep.name)}<small>${plural(count(dep.id),'product')}</small></button><button type="button" class="mega-more" data-do="unfold" aria-expanded="false" aria-label="Show ${esc(dep.name)} divisions">${icon('down')}</button></div>
      <ul>${list.map(d=>`<li data-row="${esc(d.slug)}"><a class="mega-div" href="/divisions/${esc(d.slug)}/" data-division="${esc(d.slug)}"><span>${esc(d.name)}</span><small>${d.count}<span class="sr"> products</span></small></a><a class="mega-out" href="${esc(storefront(d.slug))}" target="_blank" rel="noopener" title="Open the ${esc(d.name)} storefront" aria-label="Open the ${esc(d.name)} storefront in a new tab">${icon('out')}</a></li>`).join('')}</ul></section>`;
  }).join('');
  buildRibbon();
  $('departments-grid').innerHTML=departments.map(dep=>{
    const p=items.get(dep.photo)||products.find(x=>x.department===dep.id);
    return `<button type="button" class="department" data-do="department" data-id="${dep.id}" aria-pressed="false">${p?thumb(p):''}<span><b>${esc(dep.name)}</b><small>${plural(divisions.filter(d=>d.department===dep.id).length,'division')}, ${plural(count(dep.id),'product')}</small></span></button>`;
  }).join('');
  $('industry-grid').innerHTML=industries.map(x=>`<button type="button" data-do="industry" data-id="${x.id}" aria-pressed="false"><span>${esc(x.name)}</span><small>${plural(divisions.filter(d=>x.slugs.includes(d.slug)).reduce((s,d)=>s+d.count,0),'product')}</small></button>`).join('');
  readout();
}
// The line at the foot of the menu describes whichever division is under the pointer or has focus.
function readout(slug){
  const d=divisions.find(x=>x.slug===slug);
  $('mega-readout').innerHTML=d?`${d.photo?thumb(d.photo):''}<p><b>${esc(d.name)}</b>${plural(d.count,'product')}, est. ${money(d.min)} to ${money(d.max)}</p><a class="mega-visit" href="${esc(storefront(d.slug))}" target="_blank" rel="noopener" tabindex="-1">${esc(storefront(d.slug).replace('https://',''))}${icon('out')}</a>`
    :`<p><b>${plural(products.length,'product')} in ${plural(divisions.length,'division')}</b>Point to a division to see its price range and storefront.</p>`;
}
// The ribbon under the header lists every division in the catalogue data, in department order.
// "Commercial" and "Industrial" are read out but not shown, so more divisions fit on the line.
function buildRibbon(){
  const order=[...departments.map(d=>d.id),'other'];
  $('ribbon-track').innerHTML=order.flatMap(id=>divisions.filter(d=>d.department===id).map((d,i)=>{
    const [,lead='',rest]=d.name.match(/^((?:Commercial|Industrial) )?(.*)$/);
    return `<li${i?'':' class="first"'}><a class="chip" href="/divisions/${esc(d.slug)}/" data-division="${esc(d.slug)}" title="${esc(d.name)}: ${plural(d.count,'product')}">${lead?`<span class="sr">${lead}</span>`:''}${esc(rest)}<small>${d.count}<span class="sr"> products</span></small></a></li>`;
  })).join('');
  ribbonEdges();
}
function ribbonEdges(){
  const t=$('ribbon-track'), [back,on]=$('ribbon').querySelectorAll('.ribbon-arrow');
  back.disabled=t.scrollLeft<2;
  on.disabled=t.scrollLeft>t.scrollWidth-t.clientWidth-2;
  t.classList.toggle('more-left',!back.disabled);
  t.classList.toggle('more-right',!on.disabled);
}
// Lights the chip for the chosen division and brings it into view. Home is lit when no division is chosen.
function paintRibbon(){
  const t=$('ribbon-track');
  for(const home of document.querySelectorAll('[data-home]')){
    if(division) home.removeAttribute('aria-current');
    else home.setAttribute('aria-current','page');
  }
  for(const a of t.querySelectorAll('.chip')){
    if(a.dataset.division!==division){a.removeAttribute('aria-current'); continue}
    a.setAttribute('aria-current','true');
    const box=t.getBoundingClientRect(), r=a.getBoundingClientRect();
    if(r.left<box.left+30||r.right>box.right-30) t.scrollTo({left:t.scrollLeft+r.left-box.left-(box.width-r.width)/2,behavior:glide()});
  }
}
function goHome(){
  menu(false);
  if(ready&&($('search').value||department||industry||division)) setScope({text:''},{scroll:false});
  try{history.replaceState(null,'','/')}catch{}
  scrollTo({top:0,behavior:longList()?'instant':glide()});
}
function menu(open){
  if(open===!$('mega').hidden) return;
  if(open){
    $('menu-button').focus({preventScroll:true});
    $('mega').scrollTop=0;
  }
  $('mega').hidden=!open;
  $('menu-button').setAttribute('aria-expanded',open);
  document.documentElement.classList.toggle('menu-open',open);
}

const near = (el,name) => el.closest(`[data-${name}]`)?.dataset[name];
const amountIn = el => qty(el.closest('[data-buy]')?.querySelector('[data-qty] input')?.value);
const actions = {
  close:b=>b.closest('dialog').close(),
  detail:b=>openDetail(near(b,'sku'),near(b,'idx')),
  slide:b=>{const c=b.closest('.card'); slideCard(c,Number(c.dataset.idx)+Number(b.dataset.n))},
  dot:b=>{const c=b.closest('.card'); slideCard(c,Number(b.dataset.n))},
  turn:b=>turnTo(view.i+Number(b.dataset.n),`.slide.${b.dataset.n<0?'prev':'next'}`),
  photo:b=>turnTo(Number(b.dataset.n),`.thumbs [data-n="${b.dataset.n}"]`),
  zoom:openLightbox,
  magnify:(b,e)=>{if(Date.now()-swipe.at>350) magnify(b.matches('button')?null:e)},
  step:b=>{const i=b.closest('[data-qty]').querySelector('input'); setQty(i,qty(i.value)+Number(b.dataset.n))},
  preset:b=>setQty(b.closest('[data-qty]').querySelector('input'),b.dataset.n),
  add:b=>addToCart(near(b,'sku'),amountIn(b),b),
  quick:b=>request([[near(b,'sku'),amountIn(b)]]),
  cart:openCart,
  request:()=>request(cart),
  print:b=>printSheet(b.closest('#quote')?quoteItems:cart),
  preview:()=>openPreview(cart),
  remove:b=>{const sku=near(b,'sku'); change(sku,0); redrawCart(`${plainName(items.get(sku))} removed.`)},
  untarget:b=>{targets.delete(near(b,'sku')); saveCart(); redrawCart('Target price removed.')},
  clear:()=>{undo={cart:[...cart],targets:[...targets]}; cart.clear(); saveCart(); refresh(); redrawCart('Quote cart cleared.')},
  undo:()=>{for(const [s,n] of undo.cart) cart.set(s,n); for(const [s,n] of undo.targets) targets.set(s,n); undo=null; saveCart(); refresh(); redrawCart('Quote cart restored.')},
  goto:b=>{const to=$(b.dataset.id); document.querySelector('dialog[open]')?.close(); travel(to); to.focus({preventScroll:true})},
  account:openAccount,
  ask:askSales,
  compare:b=>toggleCompare(near(b,'sku')),
  uncompare:b=>{toggleCompare(b.dataset.id); ($('compare').open?$('compare').querySelector('.x'):$('tray').querySelector('button')||$('results')).focus({preventScroll:true})},
  'open-compare':()=>picked.length>1?openCompare():toCatalogue(),
  'clear-compare':()=>{picked=[]; paintCompare(); toResults()},
  'bulk-price':()=>{const {p}=view; $('detail').close(); pickCalc(p.sku); travel($('calculator'),'center'); $('calc-qty').focus({preventScroll:true})},
  'pad-remove':b=>{const tr=b.closest('tr'), next=tr.nextElementSibling||tr.previousElementSibling; tr.remove(); if(!next) padRow(); (next||$('pad-rows').firstElementChild).querySelector('.pad-sku').focus(); padTotal()},
  'pad-fix':b=>{const tr=b.closest('tr'); tr.querySelector('.pad-sku').value=b.dataset.sku; checkRow(tr); tr.querySelector('.pad-qty').focus()},
  rail:b=>{const r=$('featured-grid'); r.scrollBy({left:Number(b.dataset.dir)*Math.max(280,r.clientWidth*.75),behavior:glide()})},
  ribbon:b=>{const t=$('ribbon-track'); t.scrollBy({left:Number(b.dataset.dir)*t.clientWidth*.75,behavior:glide()})},
  everything:b=>{const listed=$('filters').contains(b); setScope({},{scroll:listed&&media('(max-width:980px)')}); if(!listed) toResults()},
  department:b=>{const same=department===b.dataset.id&&!industry&&!division; menu(false); setScope({dep:same?'':b.dataset.id})},
  industry:b=>setScope({ind:industry?.id===b.dataset.id?null:industries.find(x=>x.id===b.dataset.id)}),
  division:b=>{const id=b.dataset.id; filterPanel(false); setScope({dep:department,ind:industry,div:division===id?'':id})},
  unfilter:b=>{unfilter(b.dataset.id); $('results').scrollIntoView({block:'nearest'}); ($('active-filters').querySelector('button')||$('results')).focus({preventScroll:true})},
  unfold:b=>{const col=b.closest('.mega-col'), open=col.classList.toggle('open'); b.setAttribute('aria-expanded',open)},
  retry:b=>{
    const place=$($('hero-sheet').contains(b)?'hero-sheet':'results');
    $('hero-sheet').innerHTML='<div class="mini-wait"></div>';
    $('products').innerHTML='';
    $('results').textContent='Loading catalogue…';
    place.focus({preventScroll:true});
    start();
  }
};
document.addEventListener('click',e=>{
  const link=e.target.closest('a');
  if(link&&!(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button)){
    if('home' in link.dataset){e.preventDefault(); goHome(); return}
    if(link.dataset.division){e.preventDefault(); menu(false); setScope({div:link.dataset.division}); return}
    if(link.closest('#mega')) menu(false);
    // The browser follows section links by itself. Past a long list it needs help to land in the right place.
    const to=link.getAttribute('href')?.startsWith('#')&&longList()&&$(link.hash.slice(1));
    if(to) travel(to);
  }
  const b=e.target.closest('[data-do]');
  if(b) actions[b.dataset.do]?.(b,e);
  if(!e.target.closest('#mega,#menu-button')) menu(false);
});
// A click on the dimmed area closes a dialog, but only if the press started there too.
let pressed=null;
document.addEventListener('pointerdown',e=>{pressed=e.target});
document.addEventListener('click',e=>{
  if(e.target.nodeName!=='DIALOG'||pressed!==e.target) return;
  const r=e.target.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) e.target.close();
});
document.addEventListener('input',e=>{const box=e.target.closest('[data-qty]'); if(box) syncQty(box)});
document.addEventListener('change',e=>{
  const box=e.target.closest('[data-qty]');
  if(!box) return;
  e.target.value=qty(e.target.value);
  syncQty(box);
  const line=box.closest('.line');
  if(!line) return;
  const p=items.get(line.dataset.sku), n=qty(e.target.value);
  change(p.sku,n);
  line.querySelector('.line-total').textContent=money(lineTotal(p,n));
  $('cart-total').textContent=money(total(cart));
});
document.addEventListener('keydown',e=>{
  const typing=e.target.closest?.('input:not([type=checkbox]):not([type=radio]),textarea,select');
  if(e.key==='/'&&!typing&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!document.querySelector('dialog[open]')){e.preventDefault(); $('search').focus(); return}
  if(e.key==='Escape'&&!$('mega').hidden){menu(false); $('menu-button').focus(); return}
  if(typing||!view.p||!($('detail').open||$('lightbox').open)) return;
  const n=view.p.gallery.length, to={ArrowLeft:view.i-1,ArrowRight:view.i+1,Home:0,End:n-1}[e.key];
  if(to!==undefined&&n>1){e.preventDefault(); turnTo(to,$('lightbox').open?'button[data-do=magnify]':'[data-do=zoom]')}
  else if($('lightbox').open&&(e.key==='+'||e.key==='-')){e.preventDefault(); if(e.key==='+'!==$('lightbox').querySelector('.lb-stage').classList.contains('zoomed')) magnify()}
});

// Photo viewer: follow the mouse when zoomed, swipe between photos when not.
const swipe={x:0,y:0,at:0};
$('lightbox').addEventListener('pointermove',e=>{
  const stage=e.target.closest('.lb-stage.zoomed');
  if(!stage||e.pointerType!=='mouse') return;
  const r=stage.getBoundingClientRect();
  panTo(stage,(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);
});
$('lightbox').addEventListener('close',()=>$('detail').querySelector('[data-do=zoom]')?.focus({preventScroll:true}));
$('lightbox').addEventListener('touchstart',e=>{swipe.x=e.changedTouches[0].clientX; swipe.y=e.changedTouches[0].clientY},{passive:true});
$('lightbox').addEventListener('touchend',e=>{
  const dx=e.changedTouches[0].clientX-swipe.x, dy=e.changedTouches[0].clientY-swipe.y;
  if(!e.target.closest('.lb-stage:not(.zoomed)')||view.p.gallery.length<2||Math.abs(dx)<45||Math.abs(dx)<Math.abs(dy)*1.5) return;
  swipe.at=Date.now();
  turnTo(view.i+(dx<0?1:-1));
});

function filterPanel(open){$('filter-panel').classList.toggle('open',open); $('filter-toggle').setAttribute('aria-expanded',open)}
$('filter-toggle').onclick=()=>filterPanel(!$('filter-panel').classList.contains('open'));
$('menu-button').onclick=()=>menu($('mega').hidden);
// A short pause before the readout changes lets the pointer cross other divisions on its way down to the storefront link.
const readoutSoon=later(slug=>{if(slug) readout(slug)},110);
$('mega').addEventListener('pointerover',e=>readoutSoon(e.target.closest('[data-row]')?.dataset.row));
$('mega').addEventListener('focusin',e=>{if(!e.target.closest('#mega-readout')) readout(e.target.closest('[data-row]')?.dataset.row)});
// The glow in the header, menu and ribbon follows the mouse. The styles draw it from these two values.
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
for(const id of ['site-header','ribbon']) $(id).addEventListener('pointermove',e=>{
  if(reducedMotion.matches) return;
  const el=e.pointerType==='mouse'&&e.target.closest('.mainnav a,.head-button,#menu-button,.mega-dep,.mega li,.chip');
  if(!el) return;
  const r=el.getBoundingClientRect();
  el.style.setProperty('--mx',e.clientX-r.left+'px');
  el.style.setProperty('--my',e.clientY-r.top+'px');
},{passive:true});
$('ribbon-track').addEventListener('scroll',ribbonEdges,{passive:true});
new ResizeObserver(ribbonEdges).observe($('ribbon-track'));
// A mouse wheel over the ribbon moves it sideways. At either end, or while the page is already moving, the page scrolls as normal.
let pageMoved=0;
addEventListener('scroll',()=>{pageMoved=Date.now()},{passive:true});
$('ribbon-track').addEventListener('wheel',e=>{
  const t=e.currentTarget, by=e.deltaY*(e.deltaMode?32:1);
  if(e.ctrlKey||e.shiftKey||Math.abs(e.deltaX)>=Math.abs(e.deltaY)||Date.now()-pageMoved<250) return;
  if(by<0?t.scrollLeft<2:t.scrollLeft>t.scrollWidth-t.clientWidth-2) return;
  e.preventDefault();
  t.scrollLeft+=by;
},{passive:false});
$('site-header').addEventListener('focusout',e=>{if(e.relatedTarget&&!e.relatedTarget.closest('#mega,#menu-button')) menu(false)});
$('account-button').onclick=openAccount;
$('basket').onclick=openCart;
$('dock').onclick=openCart;
$('bulk').onclick=()=>request(cart);
$('scope-quote').onclick=()=>{const info=scopeInfo(); if(info) request([],info)};
$('more').onclick=()=>render();
$('all').onclick=()=>render(matches.length);
$('sort').onchange=filter;
$('division-query').oninput=findDivision;
const typed=later(()=>{if($('search').value!==filteredText) filter()},140);
$('search').addEventListener('input',()=>{$('clear-search').hidden=!$('search').value; if(ready) typed()});
$('clear-search').onclick=()=>{$('search').value=''; $('search').focus(); if(ready) filter()};
suggest($('search'),{find:searchFor,pick:o=>o.go(),enter:()=>{if(ready){filter(); toCatalogue()}}});

$('fields').addEventListener('input',e=>{if(e.target.name) fieldError(e.target,''); $('manual').hidden=true; noticeText()});
$('fields').addEventListener('submit',e=>{e.preventDefault(); sendQuote()});
$('copy').onclick=copyQuote;
$('quote-print').onclick=()=>{rememberDetails(); printSheet(quoteItems)};
$('account-form').addEventListener('submit',submitAccount);
$('account-forget').onclick=forgetAccount;
$('enquiry-form').addEventListener('submit',e=>{e.preventDefault(); sendEnquiry(false)});
$('enq-copy').onclick=()=>sendEnquiry(true);
for(const id of ['fields','account-form','enquiry-form']) $(id).addEventListener('focusout',e=>{if(e.target.name&&e.target.value.trim()) checkField(e.target)});
for(const id of ['account-form','enquiry-form']) $(id).addEventListener('input',e=>{if(e.target.name) fieldError(e.target,'')});

$('quick-order').addEventListener('submit',sendPad);
$('pad-rows').addEventListener('input',e=>checkRow(e.target.closest('tr'),!e.target.matches('.pad-sku')));
$('pad-rows').addEventListener('focusout',e=>{if(e.target.matches('.pad-sku')) checkRow(e.target.closest('tr'))});
$('pad-rows').addEventListener('keydown',e=>{
  if(e.key!=='Enter'||!e.target.matches('.pad-qty')) return;
  e.preventDefault();
  (e.target.closest('tr').nextElementSibling||padRow()).querySelector('.pad-sku').focus();
});
$('pad-rows').addEventListener('paste',e=>{
  const text=e.clipboardData?.getData('text')||'';
  if(!/[\n\t]/.test(text.trim())) return;
  e.preventDefault();
  fillPad(parseList(text));
});
$('pad-add').onclick=()=>padRow().querySelector('.pad-sku').focus();
$('pad-clear').onclick=()=>{clearPad(); $('pad-rows').querySelector('.pad-sku').focus()};
$('pad-load').onclick=()=>{
  const rows=parseList($('pad-text').value);
  if(!rows.length) return $('pad-text').focus();
  fillPad(rows);
  $('pad-rows').querySelector('[data-state=bad] .pad-sku,.pad-sku').focus();
};

$('calc-units').innerHTML=qtyControl(10,{id:'calc-qty',label:'Units'});
$('calculator').addEventListener('input',paintCalc);
$('calculator').addEventListener('change',paintCalc);
$('calculator').addEventListener('submit',addCalc);
suggest($('calc-product'),{find:productsFor,pick:({p})=>{pickCalc(p.sku); $('calc-qty').focus()}});

// Keep two open tabs in agreement instead of letting the older one overwrite the newer cart.
addEventListener('storage',e=>{
  if(!ready) return;
  if(e.key===CART_KEY||e.key===TARGET_KEY||e.key===null){loadCart(); refresh(); if($('drawer').open) drawCart()}
  if(e.key===DETAILS_KEY||e.key===null) fillDetails();
});

/* ---------- 14 Start-up ---------- */
let moved=false;
for(const type of ['wheel','touchmove','keydown','pointerdown']) addEventListener(type,()=>{moved=true},{once:true,passive:true});

// These sections have nothing to show without the catalogue, so they step aside if it fails to load.
const CATALOGUE_SECTIONS=['departments','best-sellers','industries'];

async function load(name){
  const r=await fetch(`/data/${name}.json`);
  if(!r.ok) throw Error(`${name}.json returned ${r.status}`);
  return r.json();
}
async function init(){
  const [list,categories]=await Promise.all([load('products'),load('categories')]);
  products=list;
  list.forEach((p,idx)=>{
    p.idx=idx;
    p.department=groupFor(p.division_slug);
    p.gallery=galleryOf(p);
    p.specs=mendSpecs(p);
    p.key=keyOf(p.sku);
    p.lower=plainName(p).toLowerCase();
    p.search=[p.sku,p.name,p.category,p.division_slug,p.department,p.blurb,...p.specs].join(' ').toLowerCase();
    items.set(p.sku,p);
    bySku.set(p.key,p);
  });
  divisions=categories.map(c=>{
    const own=products.filter(p=>p.division_slug===c.slug), prices=own.map(p=>p.price_num);
    return {...c,department:groupFor(c.slug),count:own.length,min:Math.min(...prices),max:Math.max(...prices),photo:own.find(p=>p.featured)||own[0]};
  }).filter(d=>d.count);
  ready=true;
  $('hero-products').textContent=num(products.length);
  $('hero-divisions').textContent=num(divisions.length);
  loadCart();
  const wanted=store.get(COMPARE_KEY,[]);
  picked=Array.isArray(wanted)?wanted.filter(s=>items.has(s)).slice(0,MAX_COMPARE):[];
  buildMenus();
  $('featured-grid').innerHTML=products.filter(p=>p.featured).sort((a,b)=>a.featured_rank-b.featured_rank).map(card).join('');
  for(const id of CATALOGUE_SECTIONS) $(id).hidden=false;
  $('best-sellers').hidden=!$('featured-grid').children.length;
  const filtered=readUrl();
  paintScope();
  refresh();
  filter();
  paintCompare();
  for(const tr of $('pad-rows').children) checkRow(tr);
  pickCalc(items.has('RP-SELECTIVE-BAY')?'RP-SELECTIVE-BAY':products[0].sku);
  // Sections above the target grow while loading, so return to where the link was pointing.
  if(!moved){
    const target=location.hash.length>1&&$(decodeURIComponent(location.hash.slice(1)));
    if(target) target.scrollIntoView({behavior:'instant',block:'start'});
    else if(filtered) $('catalogue').scrollIntoView({behavior:'instant',block:'start'});
  }
}
function start(){
  init().catch(err=>{
    console.error(err);
    ready=false;
    const text=`<h3>The catalogue did not load</h3><p>Check your connection and try again. You can also open the <a href="/products/">full product list</a>, use the division links at the foot of this page, or email <a href="mailto:${EMAIL}">${EMAIL}</a>.</p>`;
    $('results').textContent='The catalogue did not load.';
    const again='<div class="actions"><button type="button" class="solid" data-do="retry">Try again</button></div>';
    $('products').innerHTML=`<div class="empty">${text}${again}</div>`;
    $('mega-cols').innerHTML=`<div>${text}</div>`;
    $('ribbon-track').innerHTML='<li><a class="chip" href="/products/">Open the full product list</a></li>';
    ribbonEdges();
    $('hero-sheet').innerHTML=`<div class="mini-fail">${text}${again}</div>`;
    for(const id of CATALOGUE_SECTIONS) $(id).hidden=true;
  });
}
clearPad();
fillDetails();
start();
