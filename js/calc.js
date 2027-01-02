/* Calculadora de costos. Los gastos fijos se guardan en Supabase (settings) y en este navegador. */
const FIJOS=['c_kg','c_kwh','c_w','c_err','c_mul'],PIEZA=['c_h','c_m','c_g','c_ins','c_dis'];
const num=id=>Math.max(0,+$('#'+id).value||0);
const money=n=>'$'+n.toLocaleString('es-AR',{maximumFractionDigits:2});
let total=0,timer,touched=false;
function calc(){
  const material=num('c_g')/1000*num('c_kg'),
    luz=(num('c_h')+num('c_m')/60)*num('c_w')/1000*num('c_kwh'),
    error=(material+luz)*num('c_err')/100,
    ins=num('c_ins'),base=material+luz+error,
    sin=base*num('c_mul')+num('c_dis');
  total=sin+ins;
  $('#cres').innerHTML=[['Material',material],['Luz',luz],['Margen de error',error],['Insumos',ins],['Costo real',base+ins],['Venta sin insumos',sin],['Precio de venta',total]]
    .map(([t,v])=>`<div><dt>${t}</dt><dd>${money(v)}</dd></div>`).join('')
}
const values=()=>Object.fromEntries(FIJOS.map(i=>[i,$('#'+i).value]));
const fill=o=>FIJOS.forEach(i=>{if(o?.[i]!=null)$('#'+i).value=o[i]});
async function saveCalc(){
  const value=JSON.stringify(values());
  try{localStorage.setItem('memi-calc',value)}catch(e){}
  const {error}=await db.from('settings').upsert({key:'calc',value});
  $('#csave').textContent=error?'Guardado solo en este dispositivo.':'Gastos fijos guardados.'
}
async function loadCalc(){
  try{fill(JSON.parse(localStorage.getItem('memi-calc')))}catch(e){}
  const {data}=await db.from('settings').select('value').eq('key','calc').maybeSingle();
  if(data&&!touched){try{fill(JSON.parse(data.value))}catch(e){}}
  calc()
}
$('#calc').oninput=e=>{calc();if(FIJOS.includes(e.target.id)){touched=true;clearTimeout(timer);timer=setTimeout(saveCalc,700)}};
$('#calc').onsubmit=e=>e.preventDefault();
$('#cclr').onclick=()=>{PIEZA.forEach(i=>$('#'+i).value='');calc()};
function tab(id){document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===id));$('#tp').hidden=id!=='tp';$('#tc').hidden=id!=='tc';if(id==='tc'&&!touched)loadCalc()}
document.querySelector('.tabs').onclick=e=>{if(e.target.dataset.tab)tab(e.target.dataset.tab)};
$('#cuse').onclick=()=>{
  if(!total){$('#csave').textContent='Cargá los datos de la pieza primero.';return}
  tab('tp');
  if(document.querySelector('.vrow'))msg('Precio calculado: '+money(Math.ceil(total))+'. Copialo en el tamaño que corresponda.');
  else $('#pa').value=Math.ceil(total);
  $('#form').scrollIntoView()
};
calc();
