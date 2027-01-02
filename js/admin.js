const db=supabase.createClient(CFG.url,CFG.key),$=s=>document.querySelector(s);
let list=[],editing=null,keep=[],fresh=[],queue=[],cropper=null,RATE=0;
const fmt=n=>'$'+Math.round(n).toLocaleString('es-AR');
const should=p=>Math.round(p.price_usd*RATE/100)*100;
async function getRate(){try{const j=await (await fetch('https://dolarapi.com/v1/dolares/blue')).json();if(j.venta)return +j.venta}catch(e){}
  const {data}=await db.from('settings').select('value').eq('key','manual_rate').maybeSingle();return data?+data.value:0}
function banner(){const el=$('#bn');if(!RATE){el.innerHTML='';el.className='';return}
  const w=list.filter(p=>p.price_ars!=null),miss=list.length-w.length,a=w.reduce((s,p)=>s+ +p.price_ars,0),b=w.reduce((s,p)=>s+should(p),0),d=a?b/a-1:0;
  let h=`<p style="margin:0">Dólar blue hoy: <b>${fmt(RATE)}</b></p>`;
  if(Math.abs(d)>=.05)h+=`<p class="msg" style="margin:0">El dólar ${d>0?'subió':'bajó'}: tus precios en pesos quedaron ~${Math.abs(d*100).toFixed(1).replace('.',',')}% ${d>0?'por debajo':'por encima'} de su valor en dólares.</p><button class="btn" data-adj="1">Actualizar todos los precios</button>`;
  if(miss)h+=`<p style="margin:0">${miss} pieza(s) sin precio en pesos: editalas para cargarlo.</p>`;
  el.className='f';el.innerHTML=h}
/* El ajuste por dólar mueve también los precios por tamaño, en la misma proporción */
function adjusted(p){const n=should(p),u={price_ars:n};
  if(p.variants?.length){const f=n/p.price_ars,r=x=>x?Math.round(x*f/100)*100:null;u.variants=p.variants.map(v=>({size:v.size,plain:r(v.plain),painted:r(v.painted)}))}
  return u}
$('#bn').onclick=async e=>{if(!e.target.dataset.adj||!confirm('¿Actualizar el precio en pesos de todas las piezas con el dólar de hoy? Quedan redondeadas a $100.'))return;
  const res=await Promise.all(list.filter(p=>p.price_ars!=null).map(p=>db.from('products').update(adjusted(p)).eq('id',p.id).select()));msg(res.some(r=>r.error||!r.data.length)?'Algunos precios no se pudieron actualizar.':'Precios actualizados.');load()};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const msg=t=>$('#msg').textContent=t;
const cats=()=>$('#ca').value.split(',').map(s=>s.trim()).filter(Boolean);
function show(on){$('#login').hidden=on;$('#panel').hidden=!on;if(on)load()}
db.auth.getSession().then(({data})=>show(!!data.session));
$('#login').onsubmit=async e=>{e.preventDefault();const {error}=await db.auth.signInWithPassword({email:$('#em').value,password:$('#pw').value});if(error)alert('No se pudo entrar. Detalle: '+error.message);else show(true)};
$('#out').onclick=async()=>{await db.auth.signOut();show(false)};
async function load(){
  const {data,error}=await db.from('products').select('*').order('created_at',{ascending:false});
  if(error){$('#list').textContent='No se pudieron cargar las piezas: '+error.message;return}
  list=data||[];RATE=await getRate();banner();
  $('#cb').innerHTML=[...new Set(list.flatMap(p=>p.categories))].map(c=>`<button type="button" data-cat="${esc(c)}">+ ${esc(c)}</button>`).join('');
  $('#list').innerHTML=list.map(p=>`<div class="row"><img class="mini" loading="lazy" src="${esc(p.photos[0])}" alt=""><span class="info"><b>${esc(p.title)}</b><br><small>${esc(p.categories.join(', '))} · ${p.price_ars!=null?fmt(p.price_ars):'sin precio en pesos'} · ${p.photos.length} foto(s)</small></span><span><button class="btn alt" data-e="${p.id}">Editar</button> <button class="btn del" data-d="${p.id}">Borrar</button></span></div>`).join('')||'<p>Todavía no cargaste piezas.</p>';
  const {data:s}=await db.from('settings').select('value').eq('key','manual_rate').maybeSingle();$('#rt').value=s?s.value:''}
function thumbs(){$('#th').innerHTML=keep.map((u,i)=>`<span class="x"><img src="${esc(u)}" alt="Foto guardada"><button type="button" data-k="${i}" aria-label="Quitar foto">x</button></span>`).join('')+fresh.map((f,i)=>`<span class="x"><img src="${f.prev}" alt="Foto nueva"><button type="button" data-f="${i}" aria-label="Quitar foto">x</button></span>`).join('')}
$('#th').onclick=e=>{const d=e.target.dataset;if(d.k)keep.splice(+d.k,1);if(d.f)fresh.splice(+d.f,1);thumbs()};
$('#cb').onclick=e=>{const c=e.target.dataset.cat;if(c&&!cats().some(x=>x.toLowerCase()===c.toLowerCase()))$('#ca').value=[...cats(),c].join(', ')};
$('#fo').onchange=e=>{queue=[...e.target.files];e.target.value='';next()};
/* Muestra la foto completa y deja el recuadro abarcándola entera */
function whole(){const c=cropper.getContainerData();cropper.clear();
  let d=cropper.getCanvasData();const s=Math.min(c.width/d.width,c.height/d.height);
  cropper.setCanvasData({width:d.width*s,height:d.height*s});d=cropper.getCanvasData();
  cropper.setCanvasData({left:(c.width-d.width)/2,top:(c.height-d.height)/2});
  cropper.crop();cropper.setCropBoxData(cropper.getCanvasData())}
function next(){const f=queue.shift();if(!f){$('#cr').close();return}
  const img=$('#ci');if(cropper){cropper.destroy();cropper=null}
  img.onload=()=>{cropper=new Cropper(img,{viewMode:1,autoCropArea:1,background:false,toggleDragModeOnDblclick:false,ready:whole})};
  img.src=URL.createObjectURL(f);if(!$('#cr').open)$('#cr').showModal()}
$('#cr').onclose=()=>{queue=[]};
$('#cr').onclick=e=>{const d=e.target.dataset;if(!cropper)return;
  if(d.rot){cropper.clear();cropper.rotate(+d.rot);whole()}
  if(d.ratio!==undefined){cropper.setAspectRatio(d.ratio==='free'?NaN:+d.ratio);if(d.ratio==='free')whole()}
  if(d.use)cropper.getCroppedCanvas({maxWidth:1400,maxHeight:1400,fillColor:'#fff'}).toBlob(b=>{fresh.push({blob:b,prev:URL.createObjectURL(b)});thumbs();next()},'image/jpeg',.82);
  if(d.skip)next();
  if(d.cancel){queue=[];$('#cr').close()}};
/* ---------- Precios por tamaño ---------- */
const vrow=(v={})=>{const d=document.createElement('div');d.className='vrow';
  d.innerHTML=`<label>Tamaño<input class="vs" placeholder="Ej: 10 cm" value="${esc(v.size)}"></label><label>Sin pintar ($)<input class="vp" type="number" min="1" step="1" value="${v.plain??''}"></label><label>Pintada ($)<input class="vc" type="number" min="1" step="1" value="${v.painted??''}"></label><button type="button" class="btn del">Quitar</button>`;
  $('#vr').append(d)};
const variants=()=>[...document.querySelectorAll('.vrow')].map(r=>{const q=c=>r.querySelector(c).value;return {size:q('.vs').replace(/\|/g,'/').trim(),plain:q('.vp')?+q('.vp'):null,painted:q('.vc')?+q('.vc'):null}}).filter(v=>v.size||v.plain||v.painted);
const minV=v=>Math.min(...v.flatMap(x=>[x.plain,x.painted]).filter(Boolean));
/* Con tamaños cargados, el precio principal es el más barato ("desde") */
function syncPrice(){const v=variants(),m=minV(v),on=isFinite(m);$('#pa').readOnly=on;if(on)$('#pa').value=m}
$('#addv').onclick=()=>vrow();
$('#vr').oninput=syncPrice;
$('#vr').onclick=e=>{if(e.target.matches('.del')){e.target.closest('.vrow').remove();syncPrice()}};
function reset(){editing=null;keep=[];fresh=[];$('#vr').innerHTML='';$('#pa').readOnly=false;$('#form').reset();thumbs();$('#ft').textContent='Nueva pieza';$('#cancel').hidden=true}
$('#cancel').onclick=reset;
$('#form').onsubmit=async e=>{e.preventDefault();
  if(!cats().length){msg('Poné al menos una categoría.');return}
  if(!keep.length&&!fresh.length){msg('Agregá al menos una foto.');return}
  const vs=variants();
  if(vs.some(v=>!v.size||!(v.plain||v.painted))){msg('Cada tamaño necesita un nombre y al menos un precio.');return}
  if(new Set(vs.map(v=>v.size.toLowerCase())).size<vs.length){msg('Hay tamaños repetidos.');return}
  syncPrice();
  const ars=+$('#pa').value,old=editing&&list.find(x=>x.id===editing),same=old&&+old.price_ars===ars;
  if(!RATE&&!same){msg('No pude obtener el dólar blue. Cargá la cotización manual y probá de nuevo.');return}
  const usd=same?old.price_usd:+(ars/RATE).toFixed(4);
  $('#save').disabled=true;msg('Guardando...');
  const urls=[...keep];
  for(const f of fresh){const path=Date.now()+'-'+Math.random().toString(36).slice(2)+'.jpg',{error:ue}=await db.storage.from('fotos').upload(path,f.blob,{contentType:'image/jpeg',cacheControl:'31536000'});
    if(ue){msg('No se pudo subir una foto: '+ue.message);$('#save').disabled=false;return}
    urls.push(db.storage.from('fotos').getPublicUrl(path).data.publicUrl)}
  const row={title:$('#ti').value.trim(),description:$('#de').value.trim(),categories:unir(cats()),price_ars:ars,price_usd:usd,photos:urls};
  if(vs.length||old?.variants?.length)row.variants=vs;
  const {error}=editing?await db.from('products').update(row).eq('id',editing):await db.from('products').insert(row);
  $('#save').disabled=false;
  if(error){msg('No se pudo guardar: '+error.message);return}
  if(old)await borrarFotos(old.photos.filter(u=>!urls.includes(u)));
  msg('Pieza guardada.');reset();load()};
$('#rf').onsubmit=async e=>{e.preventDefault();const {error}=await db.from('settings').upsert({key:'manual_rate',value:String($('#rt').value)});msg(error?'No se pudo guardar la cotización.':'Cotización guardada.')};
$('#list').onclick=async e=>{const t=e.target;
  if(t.dataset.e){const p=list.find(x=>x.id===t.dataset.e);editing=p.id;keep=[...p.photos];fresh=[];thumbs();$('#ti').value=p.title;$('#de').value=p.description||'';$('#ca').value=p.categories.join(', ');$('#pa').value=p.price_ars??'';$('#vr').innerHTML='';(p.variants||[]).forEach(vrow);syncPrice();$('#ft').textContent='Editando: '+p.title;$('#cancel').hidden=false;scrollTo(0,0)}
  if(t.dataset.d&&confirm('¿Borrar esta pieza?')){const p=list.find(x=>x.id===t.dataset.d);
    const {data,error}=await db.from('products').delete().eq('id',p.id).select();
    if(error||!data.length){msg('No se pudo borrar la pieza.');return}
    await borrarFotos(p.photos);msg('Pieza borrada.');load()}};

/* Borra del almacenamiento las fotos que ya no usa ninguna pieza */
async function borrarFotos(urls){
  const {data,error}=await db.from('products').select('photos');if(error)return;
  const usadas=new Set(data.flatMap(p=>p.photos));
  const paths=urls.filter(u=>!usadas.has(u)).map(u=>u.split('/fotos/')[1]).filter(Boolean);
  if(paths.length)await db.storage.from('fotos').remove(paths)}
/* Si la categoría ya existe con otra mayúscula o acento, usa la existente */
function unir(nuevas){const n=s=>s.normalize('NFD').replace(/[\u0300-\u036f.]/g,'').trim().toLowerCase(),ya=list.flatMap(p=>p.categories);
  return [...new Set(nuevas.map(c=>ya.find(x=>n(x)===n(c))||c))]}
$('#bus').oninput=e=>{const q=e.target.value.toLowerCase();document.querySelectorAll('#list .row').forEach(r=>r.hidden=!r.textContent.toLowerCase().includes(q))};
