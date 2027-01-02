const db=supabase.createClient(CFG.url,CFG.key),$=s=>document.querySelector(s);
let items=[],cat=null,q='',rate=0,cart={},memo='';
try{const s=JSON.parse(localStorage.getItem('memi-cart')||'{}');cart=s.cart||{};memo=s.memo||''}catch(e){}
$('#wa').href='https://wa.me/'+CFG.whatsapp+'?text='+encodeURIComponent('Hola! Tengo una consulta.');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fm=n=>'$'+Math.round(n).toLocaleString('es-AR');
const ARS=p=>p.price_ars!=null?+p.price_ars:Math.round(p.price_usd*rate/100)*100;
const hasV=p=>!!p.variants?.length;
const pr=p=>`<span class="ars">${hasV(p)?'Desde ':''}${fm(ARS(p))}</span>`;
/* Clave del carrito: "id" o "id|tamaño|0 sin pintar / 1 pintada" */
function line(k){
  const [id,size,c]=k.split('|'),p=items.find(x=>x.id===id);if(!p)return null;
  if(size===undefined)return hasV(p)?null:{title:p.title,price:ARS(p)};
  const v=p.variants?.find(x=>x.size===size),price=v&&(c==='1'?v.painted:v.plain);
  return price?{title:`${p.title} (${size}, ${c==='1'?'pintada':'sin pintar'})`,price:+price}:null
}
function sizes(p){
  const cell=(v,c)=>{const n=c?v.painted:v.plain;return n?`<button type="button" class="btn alt" data-add="${esc(p.id+'|'+v.size+'|'+c)}" aria-label="Agregar ${esc(v.size)} ${c?'pintada':'sin pintar'}, ${fm(n)}">${fm(n)} +</button>`:'<span>—</span>'};
  return `<details class="sizes"><summary>Ver precios por tamaño</summary><p>Tocá un precio para agregarlo al pedido.</p><div class="sgrid"><b>Tamaño</b><b>Sin pintar</b><b>Pintada</b>${p.variants.map(v=>`<span>${esc(v.size)}</span>${cell(v,0)}${cell(v,1)}`).join('')}</div></details>`
}
function save(){try{localStorage.setItem('memi-cart',JSON.stringify({cart,memo}))}catch(e){}}

/* Búsqueda: ignora mayúsculas y acentos; busca en nombre y categorías (no en la descripción) */
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function matches(p){
  const words=norm(q).split(/\s+/).filter(Boolean);
  if(!words.length)return true;
  const hay=norm(p.title+' '+p.categories.join(' '));
  return words.every(w=>hay.includes(w))
}
const visible=()=>items.filter(p=>(!cat||p.categories.includes(cat))&&matches(p));

async function getRate(){
  try{const j=await (await fetch('https://dolarapi.com/v1/dolares/blue')).json();if(j.venta)return +j.venta}catch(e){}
  const {data}=await db.from('settings').select('value').eq('key','manual_rate').maybeSingle();
  return data?+data.value:0}

/* Mostrar el agradecimiento al llegar al final de la página */
const noteObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if(entry.isIntersecting){
      $('#note').classList.add('is-visible');
    }
  });
},{threshold:0.1});

async function init(){
  const {data,error}=await db.from('products').select('*').order('created_at',{ascending:false});
  items=data||[];
  /* La cotización solo se consulta si alguna pieza no tiene precio en pesos */
  if(items.some(p=>p.price_ars==null))rate=await getRate();
  /* Une categorías que solo difieren en mayúsculas, acentos o punto final */
  const names=new Map();
  for(const p of items)p.categories=[...new Set((p.categories||[]).map(c=>{c=c.trim().replace(/\.+$/,'');const k=norm(c);if(!names.has(k))names.set(k,c);return names.get(k)}))];
  if(error){$('#grid').innerHTML='<p>No se pudieron cargar las piezas. Detalle: '+esc(error.message)+'</p>';return}
  for(const k of Object.keys(cart))if(!line(k))delete cart[k];

  $('#note').innerHTML='Gracias por tu visita, esperamos tu pedido. Cualquier consulta, mandanos por <a href="https://wa.me/'+CFG.whatsapp+'" target="_blank" rel="noopener">WhatsApp</a> 🫶';
  buildStories();
  render();
  noteObserver.observe($('#note'));

  /* Link directo a un producto: ?p=<id>. Si el id no existe, se ignora y se limpia la URL */
  const pid=new URL(location.href).searchParams.get('p');
  if(pid){
    if(items.some(x=>x.id===pid))detail(pid,false);
    else{try{history.replaceState(null,'',urlWith(null))}catch(e){}}
  }
}

function render(){
  const term=q.trim(),list=visible();

  /* Barra de filtros: "Todo" resetea; cada filtro activo es un botón con su "×" */
  $('#chips').hidden=!cat&&!term;
  $('#chips').innerHTML=
    `<button class="chip" aria-pressed="${!cat&&!term}" data-reset="1">Todo</button>`+
    (cat?`<button class="chip act" data-rmcat="1" aria-label="Quitar categoría ${esc(cat)}">${esc(cat)} <span class="x" aria-hidden="true">×</span></button>`:'')+
    (term?`<button class="chip act" data-rmq="1" aria-label="Quitar búsqueda ${esc(term)}">‘${esc(term)}’ <span class="x" aria-hidden="true">×</span></button>`:'');

  /* Categorías dentro del panel */
  const cats=[...new Set(items.flatMap(p=>p.categories))];
  $('#pc').innerHTML=[`<button class="cat" aria-pressed="${!cat}" data-cat="">Todo</button>`,...cats.map(c=>`<button class="cat" aria-pressed="${c===cat}" data-cat="${esc(c)}">${esc(c)}</button>`)].join('');
  $('#sc').textContent=list.length+(list.length===1?' pieza':' piezas');

  /* Grilla */
  if(list.length){
    $('#grid').innerHTML=list.map((p,i)=>`<article class="card" tabindex="0" data-id="${p.id}"><img ${i<4?'':'loading="lazy"'} src="${esc(p.photos[0])}" alt="${esc(p.title)}"><div class="b"><h3>${esc(p.title)}</h3><span class="tag">${esc(p.categories.join(' · '))}</span><p class="pr">${pr(p)}</p>${hasV(p)?'<button class="btn">Ver precios</button>':`<button class="btn" data-add="${p.id}">Agregar</button>`}</div></article>`).join('')
  }else if(term){
    $('#grid').innerHTML=`<div class="empty"><p>No encontramos nada con ‘${esc(term)}’${cat?' en '+esc(cat):''}</p><button class="btn" data-rmq="1">Limpiar búsqueda</button></div>`
  }else{
    $('#grid').innerHTML='<p>Todavía no hay piezas en esta categoría.</p>'
  }
  syncStories();
  count()
}

/* ---------- Círculos de categorías ----------
   storyList es la base para las "historias" de verdad: cada categoría trae la portada y todos
   sus productos (más nuevo primero) con sus fotos. Para convertirlo en visor a pantalla completa
   alcanza con cambiar onStoryTap() para que llame a openStory(cat) usando estos datos. */
let storyList=[],storyCat;
function buildStories(){
  const by=new Map();
  for(const p of items)for(const c of (p.categories||[])){if(!by.has(c))by.set(c,[]);by.get(c).push(p)}
  storyList=[...by].map(([cat,ps])=>({
    cat,
    cover:(ps[0].photos&&ps[0].photos[0])||'',                 /* foto del producto más reciente de la categoría */
    items:ps.map(p=>({id:p.id,title:p.title,photos:p.photos||[]}))
  }));
  const circle=(c,label,img,extra)=>`<li><button type="button" class="story${extra}" data-story="${esc(c)}" aria-pressed="false" title="${esc(label)}"><span class="ring"><span class="ph">${img?`<img src="${esc(img)}" width="72" height="72" alt="" ${extra?'':'loading="lazy"'}>`:''}</span></span><span class="lbl">${esc(label)}</span></button></li>`;
  $('#stories').innerHTML=circle('','Todo','img/logo.webp',' all')+storyList.map(s=>circle(s.cat,s.cat,s.cover,'')).join('')
}
function onStoryTap(c){            /* hoy filtra la grilla; mañana puede abrir el visor de historias */
  cat=(c===null||c===cat)?null:c;
  render()
}
function syncStories(){
  let act=null;
  document.querySelectorAll('.story').forEach(b=>{
    const on=(b.dataset.story||null)===cat;
    b.setAttribute('aria-pressed',on);
    if(on)act=b
  });
  if(storyCat!==cat){                 /* centrar el círculo activo solo cuando cambia la categoría */
    storyCat=cat;
    const tr=$('#stories');
    if(act&&tr&&tr.scrollWidth>tr.clientWidth)
      tr.scrollTo({left:act.parentElement.offsetLeft-(tr.clientWidth-act.offsetWidth)/2,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})
  }
}

function openSide(){$('#sd').showModal();$('#q').focus()}
function resetAll(){cat=null;q='';$('#q').value='';render()}

function count(){const n=Object.values(cart).reduce((a,b)=>a+Math.max(b,0),0);$('#cc').textContent=n;$('#cc').hidden=!n;save()}
function add(id){cart[id]=(cart[id]||0)+1;count();const b=$('#cartbtn');b.classList.remove('bump');void b.offsetWidth;b.classList.add('bump')}

/* ---------- Detalle de producto con link propio (?p=<id>) ---------- */
let detailPushed=false,cpTimer;
const urlWith=id=>{const u=new URL(location.href);if(id)u.searchParams.set('p',id);else u.searchParams.delete('p');return u};

function detail(id,push=true){const p=items.find(x=>x.id===id);if(!p)return;
  $('#dd').innerHTML=`<button class="cerrar" data-close="1" aria-label="Cerrar">×</button><img id="big" src="${esc(p.photos[0])}" alt="${esc(p.title)}">${p.photos.length>1?'<div class="th">'+p.photos.map(u=>`<img src="${esc(u)}" data-big="${esc(u)}" alt="Foto de ${esc(p.title)}">`).join('')+'</div>':''}<h2>${esc(p.title)}</h2><span class="tag">${esc(p.categories.join(' · '))}</span><p style="white-space:pre-line">${esc(p.description)}</p><p class="pr">${pr(p)}</p>${hasV(p)?sizes(p):''}<div class="dact">${hasV(p)?'':`<button class="btn" data-add="${p.id}">Agregar al pedido</button>`}<button class="btn alt" data-copy="${p.id}">Copiar link</button><button class="btn alt" data-close="1">Cerrar</button></div><p class="copied" id="cpmsg" role="status" aria-live="polite"></p>`;
  if(!$('#dd').open)$('#dd').showModal();
  if(push){try{history.pushState({p:id},'',urlWith(id));detailPushed=true}catch(e){}}
}

/* Al cerrar el detalle (×, Cerrar o Esc) se vuelve a la URL base */
$('#dd').addEventListener('close',()=>{
  if(detailPushed){detailPushed=false;try{history.back()}catch(e){}}
  else if(new URL(location.href).searchParams.has('p')){try{history.replaceState(null,'',urlWith(null))}catch(e){}}
});
/* Botón "atrás" / "adelante" del navegador */
window.addEventListener('popstate',()=>{
  const id=new URL(location.href).searchParams.get('p'),dd=$('#dd');
  if(id&&items.some(x=>x.id===id)){detail(id,false);detailPushed=!!(history.state&&history.state.p)}
  else if(dd.open){detailPushed=false;dd.close()}
});

function legacyCopy(text){
  const prev=document.activeElement,ta=document.createElement('textarea');
  ta.value=text;ta.setAttribute('readonly','');ta.style.cssText='position:fixed;top:0;left:0;opacity:0;font-size:16px';
  ($('#dd').open?$('#dd'):document.body).appendChild(ta);   /* dentro del modal, si no queda bloqueado */
  ta.focus();ta.select();ta.setSelectionRange(0,text.length);
  let ok=false;try{ok=document.execCommand('copy')}catch(e){}
  ta.remove();if(prev&&prev.focus)prev.focus();return ok
}
async function copyLink(id){
  const u=new URL(location.href);u.search='';u.hash='';u.searchParams.set('p',id);
  const link=u.toString();let ok=false;
  try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(link);ok=true}}catch(e){}
  if(!ok)ok=legacyCopy(link);
  const m=$('#cpmsg');if(!m)return;
  m.textContent=ok?'Link copiado':'No se pudo copiar. Copialo desde la barra del navegador.';
  clearTimeout(cpTimer);cpTimer=setTimeout(()=>{m.textContent=''},2500)
}

function cartView(){
  const ids=Object.keys(cart).filter(i=>cart[i]>0),tot=ids.reduce((a,i)=>a+cart[i]*line(i).price,0);
  $('#cd').innerHTML=`<h2>Mi pedido</h2>`+(ids.length?ids.map(i=>{const p=line(i);return `<div class="row"><span>${esc(p.title)}<br><small>${fm(p.price)} c/u</small></span><span class="q"><button data-m="${esc(i)}" aria-label="Quitar uno">-</button> ${cart[i]} <button data-p="${esc(i)}" aria-label="Agregar uno">+</button></span></div>`}).join('')+`<label>Detalles de tu pedido (opcional)<textarea id="nt" rows="3" placeholder="Ej: nombre para el cuadro, colores, tamaño...">${esc(memo)}</textarea></label><p class="pr">Total: ${fm(tot)}</p><p class="note" style="margin:0 0 .6rem">El precio final se confirma por WhatsApp.</p><button class="btn" data-send="1">Enviar pedido por WhatsApp</button> <button class="btn alt" data-empty="1">Vaciar</button> `:'<p>Todavía no agregaste nada. Tocá "Agregar" en las piezas que te gusten.</p>')+`<button class="btn alt" data-close="1">Cerrar</button>`;
  if(!$('#cd').open)$('#cd').showModal()
}

function send(){
  const ids=Object.keys(cart).filter(i=>cart[i]>0);let tot=0;
  const lines=ids.map(i=>{const p=line(i);tot+=cart[i]*p.price;return `- ${cart[i]} x ${p.title} (${fm(p.price)})`});
  const msg=`Hola! Quiero hacer este pedido:\n${lines.join('\n')}\nTotal: ${fm(tot)}${memo.trim()?`\nDetalles: ${memo.trim()}`:''}\nGracias!`;
  window.open(`https://wa.me/${CFG.whatsapp}?text=${encodeURIComponent(msg)}`,'_blank')
}

document.addEventListener('click',e=>{
  const t=e.target;
  if(t.tagName==='DIALOG'){const r=t.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)t.close()}
  else if(t.dataset.empty){cart={};memo='';count();cartView()}                               /* toque afuera del panel (sobre lo oscurecido) */
  else if(t.closest('.story'))onStoryTap(t.closest('.story').dataset.story||null);   /* círculos de categorías */
  else if(t.dataset.big)$('#big').src=t.dataset.big;
  else if(t.dataset.reset){resetAll()}
  else if(t.dataset.rmcat){cat=null;render()}
  else if(t.dataset.rmq){q='';$('#q').value='';render()}
  else if(t.dataset.cat!==undefined){const c=t.dataset.cat||null;cat=(c===cat)?null:c;render()}
  else if(t.dataset.add){add(t.dataset.add);const tx=t.dataset.tx||(t.dataset.tx=t.textContent);t.textContent='Agregado ✓';setTimeout(()=>t.textContent=tx,1200);if($('#cd').open)cartView()}
  else if(t.dataset.p){add(t.dataset.p);cartView()}
  else if(t.dataset.m){cart[t.dataset.m]--;count();cartView()}
  else if(t.dataset.send)send();
  else if(t.dataset.copy)copyLink(t.dataset.copy);
  else if(t.dataset.close)t.closest('dialog').close();
  else if(t.closest('#menubtn'))openSide();
  else if(t.closest('#cartbtn'))cartView();
  else if(t.closest('.card'))detail(t.closest('.card').dataset.id)
});

document.addEventListener('input',e=>{
  if(e.target.id==='nt'){memo=e.target.value;save()}
  else if(e.target.id==='q'){q=e.target.value;render()}   /* resultados en vivo */
});
document.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&e.target.classList.contains('card'))detail(e.target.dataset.id);
  else if(e.key==='Enter'&&e.target.id==='q'){e.preventDefault();$('#sd').close()}  /* Enter cierra el panel y deja ver la grilla */
});

/* ---------- Header que se achica con el scroll ----------
   Solo se escribe la variable --p (0 a 1) en el header; el CSS hace el resto (logo y banda).
   Un único rAF por frame y listener passive. El header es fixed, así que no mueve el contenido. */
(function(){
  const hd=$('#hd'),band=$('#hdband p'),root=document.documentElement,RANGE=140;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let ticking=false,last=-1;
  function apply(){
    ticking=false;
    const y=Math.max(0,window.scrollY||0);
    let p=Math.min(1,y/RANGE);
    if(reduce.matches)p=y>40?1:0;                 /* sin animación: cambio directo */
    p=Math.round(p*1000)/1000;
    if(p!==last){last=p;hd.style.setProperty('--p',p)}
  }
  function measure(){root.style.setProperty('--bh',band.offsetHeight+'px')}
  window.addEventListener('scroll',()=>{if(!ticking){ticking=true;requestAnimationFrame(apply)}},{passive:true});
  if(reduce.addEventListener)reduce.addEventListener('change',apply);
  if('ResizeObserver' in window)new ResizeObserver(measure).observe(band);else window.addEventListener('resize',measure);
  measure();apply()
})();

init();
