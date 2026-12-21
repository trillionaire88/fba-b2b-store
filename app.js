'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll('>','&gt;');
const money = n => 'AUD ' + n.toLocaleString('en-AU',{minimumFractionDigits:2, maximumFractionDigits:2});
const title = p => esc(p.name.replace(/^Factory Business Automation — /,''));
const photo = p => `<img loading="lazy" src="${esc(p.img)}" alt="${title(p)}">${p.photocap?'<small>Indicative visual</small>':''}`;
const specs = list => '<ul>'+list.map(s=>`<li>${esc(s)}</li>`).join('')+'</ul>';
const meta = p => `<div class="meta"><code>${esc(p.sku)}</code><span>${esc(p.category)}</span></div>`;
const price = p => `<div class="price">Est. ${money(p.price_num)}<small>Trade price · No GST added</small></div>`;
const closeButton = '<button data-close aria-label="Close">×</button>';
const key = 'fba-quote-v1';
const items = new Map(), cart = new Map();
let products=[], matches=[], division='', shown=0, saved=true, quoteItems;
const qty = n => Math.min(999999,Math.max(1,Math.floor(Number(n))||1));
const total = list => [...list].reduce((sum,[sku,n])=>sum+Math.round(items.get(sku).price_num*100)*n,0)/100;

function card(p){
  return `<article data-sku="${esc(p.sku)}">
    <button class="photo" data-detail>${photo(p)}</button>
    <div class="body">${meta(p)}<h3><button class="title" data-detail>${title(p)}</button></h3>
    <p>${esc(p.blurb)}</p>${specs(p.specs.slice(0,3))}${price(p)}
    <button class="primary" data-add>+ Add to Quote Cart</button><button data-quick>Quick Quote</button></div></article>`;
}
function render(limit=24){
  const next=Math.min(matches.length,shown+limit);
  $('products').insertAdjacentHTML('beforeend',matches.slice(shown,next).map(card).join(''));
  shown=next;
  $('results').textContent=shown?`Showing ${shown} of ${matches.length} products`:'No matches. Try another search or division.';
  $('pages').hidden=shown===matches.length;
}
function filter(){
  const words=$('search').value.toLowerCase().trim().split(/\s+/);
  matches=products.filter(p=>(!division||division===p.division_slug)&&words.every(w=>p.search.includes(w)));
  const compare=[null,(a,b)=>a.price_num-b.price_num,(a,b)=>b.price_num-a.price_num,(a,b)=>a.name.localeCompare(b.name)][$('sort').selectedIndex];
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
function details(p){
  $('detail').innerHTML=`<div class="row">${meta(p)}${closeButton}</div><h2>${title(p)}</h2>
    ${photo(p)}<p>${esc(p.blurb)}</p>${specs(p.specs)}${price(p)}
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
        ${[5,10,25].map(x=>`<button data-set="${x}">${x}x</button>`).join('')}</div>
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
function request(list){
  quoteItems=new Map(list);
  $('summary').innerHTML=quoteItems.size?`<div class="table"><table><thead><tr><th>SKU</th><th>Qty</th><th>Est. each</th><th>Est. total</th></tr></thead><tbody>
    ${[...quoteItems].map(([sku,n])=>`<tr><td>${esc(sku)}</td><td>${n}</td><td>${money(items.get(sku).price_num)}</td><td>${money(items.get(sku).price_num*n)}</td></tr>`).join('')}
    </tbody></table></div><p>Estimated subtotal · ${money(total(quoteItems))} · No GST added</p>`:'<p>Include product names or SKUs and quantities in Notes.</p>';
  $('manual').hidden=true;
  $('copy').textContent='Copy Quote Summary';
  openDialog('quote');
  preview();
}
const prefix='mailto:jeremy@everyvoicegroup.com?subject='+encodeURIComponent('Factory Business Automation — Trade quote request')+'&body=';
function summary(){
  return ['Please provide a formal trade quote for the following request.','',
    ...Array.from(new FormData($('fields')),([k,v])=>k+' — '+v.trim()),'',
    ...Array.from(quoteItems,([sku,n])=>`${sku} | ${items.get(sku).name} | ${n} × ${money(items.get(sku).price_num)} = ${money(n*items.get(sku).price_num)}`),
    quoteItems.size?'Estimated subtotal '+money(total(quoteItems))+' · No GST added':''].join('\r\n');
}
function preview(){
  const body=encodeURIComponent(summary());
  const large=prefix.length+body.length>1800;
  $('notice').textContent=large?'Large request. Copy the full summary and paste it into the email draft before sending.':'Opens your email app for review. You can also copy the summary and send it to jeremy@everyvoicegroup.com.';
  return prefix+(large?encodeURIComponent('Please provide a formal trade quote.\r\n\r\n[Paste the full quote summary here]'):body);
}
$('fields').oninput=()=>{$('manual').hidden=true;preview()};
$('email').onclick=()=>{location.href=preview()};
$('copy').onclick=async()=>{
  const value=summary();
  try{await navigator.clipboard.writeText(value)}
  catch{
    $('manual').hidden=false;
    $('manual').value=value;
    $('manual').select();
    if(!document.execCommand('copy')){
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
  if('detail' in d)details(items.get(sku));
  if('add' in d)change(sku,(cart.get(sku)||0)+(button.closest('dialog')?Number($('quantity').value):1));
  if('quick' in d)request([[sku,1]]);
  if('request' in d)request(cart);
  if('remove' in d)change(sku,0);
  if('clear' in d)change();
  if(d.delta)change(sku,cart.get(sku)+Number(d.delta));
  if(d.set)change(sku,d.set);
});
$('bulk').onclick=()=>request(cart);
$('basket').onclick=drawCart;
$('more').onclick=()=>render();
$('all').onclick=()=>render(matches.length);
$('sort').onchange=filter;
$('search').oninput=()=>{filter();$('catalogue').scrollIntoView()};
$('expand').onclick=()=>{
  const open=$('filters').classList.toggle('open');
  $('expand').setAttribute('aria-expanded',open);
  $('expand').textContent=open?'Collapse divisions':'View all divisions';
  if(!open)$('filters').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
};
$('filters').onclick=e=>{
  if(!e.target.matches('button'))return;
  division=e.target.dataset.slug;
  for(const b of $('filters').children)b.setAttribute('aria-pressed',b===e.target);
  filter();
};
async function init(){
  const [data,categories]=await Promise.all(['products','categories'].map(async name=>{
    const r=await fetch('data/'+name+'.json');
    if(!r.ok)throw Error(name);
    return r.json();
  }));
  products=data;
  for(const p of data){
    items.set(p.sku,p);
    p.search=[p.sku,p.name,p.category,p.blurb,...p.specs].join(' ').toLowerCase();
  }
  try{
    for(const [sku,n] of JSON.parse(localStorage.getItem(key)||'[]'))if(items.has(sku))cart.set(sku,qty(n));
  }catch{saved=false}
  $('filters').innerHTML=[{slug:'',name:'All '+categories.length+' Divisions',count:data.length},...categories]
    .map(c=>`<button data-slug="${esc(c.slug)}" aria-pressed="${!c.slug}">${esc(c.name)} (${c.count})</button>`).join('');
  refresh();
  filter();
}
init().catch(()=>{$('results').innerHTML='Catalogue unavailable. <a href="./">Reload to retry</a>'});
