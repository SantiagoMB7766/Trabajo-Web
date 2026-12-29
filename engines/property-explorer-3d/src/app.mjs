import {catalog,validateCatalog} from './catalog.mjs';
import {layoutFor} from './layout.mjs';
import {initialState,matches,transition,filterOptions,readURL,writeURL} from './state.mjs';
validateCatalog(catalog);
const $=id=>document.getElementById(id);
const labels={available:'Disponible',reserved:'Reservada',sold:'Vendida',unknown:'Sin confirmar'};
const euros=n=>n===null?'Sin confirmar':new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(n);
const area=u=>u.area===null?'Superficie sin confirmar':u.area+' m²';
const rooms=u=>u.rooms===null?'Dormitorios sin confirmar':u.rooms+' dorm.';
const el=(tag,text,className)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;};
let state=readURL(catalog,location.search),viewer=null,controller=null,loadToken=0;
function dispatch(action){
  const next=transition(catalog,state,action);if(next===state)return;
  state=next;
  if(['filter','select'].includes(action.type)){const url=writeURL(catalog,state,location.href);if(url.href!==location.href)history.pushState(null,'',url);}
  render();viewer?.update(state);
}
const opts=filterOptions(catalog);
function options(id,values){const select=$(id);for(const [value,label] of values){const option=el('option',label);option.value=value;select.append(option);}select.addEventListener('change',()=>dispatch({type:'filter',key:id,value:select.value}));}
options('floor',[['all','Todas'],...catalog.floors.map(f=>[f.id,f.label])]);options('status',[['all','Todos'],...Object.entries(labels)]);options('rooms',opts.rooms.map(n=>[n,n==='all'?'Todos':n]));
options('budget',opts.budget.map(n=>[n,n==='all'?'Sin límite':euros(Number(n))]));options('area',opts.area.map(n=>[n,n==='all'?'Sin mínimo':n+' m²']));
$('total').textContent=catalog.units.length;
const buttons=new Map();
for(const u of catalog.units){
  const b=el('button',undefined,'unit');b.type='button';b.dataset.unit=u.id;b.setAttribute('aria-pressed','false');
  b.append(el('strong',u.ref),el('span',euros(u.price)),el('small',area(u)+' · '+rooms(u)),el('span',labels[u.status],'state '+u.status));
  b.addEventListener('click',()=>dispatch({type:'select',id:u.id}));$('units').append(b);buttons.set(u.id,b);
}
const empty=el('p','No hay viviendas que coincidan.');empty.hidden=true;$('units').append(empty);
function plan(u){
  const host=$('plan');host.replaceChildren();if(!u)return;
  if(!catalog.demo){host.append(el('p','Plano no incluido en el catálogo.'));return;}
  const layout=layoutFor(u.rooms),ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),scale=30,margin=14;
  svg.setAttribute('viewBox','0 0 '+(layout.w*scale+margin*2)+' '+(layout.d*scale+margin*2));svg.setAttribute('role','img');svg.setAttribute('aria-label','Esquema conceptual de distribución, sin escala contractual');
  const create=(tag,attrs,text)=>{const n=document.createElementNS(ns,tag);for(const [key,value] of Object.entries(attrs))n.setAttribute(key,value);if(text)n.textContent=text;svg.append(n);};
  const px=x=>x*scale+margin,pz=z=>z*scale+margin;
  const colors={bed:'#e0dcd1',bath:'#d4e0df',hall:'#f2eee4',living:'#d2c3a9',kitchen:'#ded1b9'};
  for(const r of layout.spaces){
    create('rect',{x:px(r.x),y:pz(r.z),width:r.w*scale,height:r.d*scale,fill:colors[r.kind],stroke:'none'});
    create('text',{x:px(r.x+r.w/2),y:pz(r.z+r.d/2),fill:'#25352c','font-size':10,'text-anchor':'middle','dominant-baseline':'middle'},r.label);
  }
  create('rect',{x:px(0),y:pz(0),width:layout.w*scale,height:layout.d*scale,fill:'none',stroke:'#34423a','stroke-width':3});
  for(const w of layout.walls)create('line',{x1:px(w.x1),y1:pz(w.z1),x2:px(w.x2),y2:pz(w.z2),stroke:'#34423a','stroke-width':3});
  host.append(svg,el('p','Distribución conceptual generada desde la misma geometría; sin valor contractual.'));
}
function compare(){
  const target=$('comparison');target.replaceChildren();const saved=state.saved.map(id=>catalog.units.find(u=>u.id===id)).filter(Boolean);
  if(!saved.length){target.textContent='No hay viviendas guardadas.';return;}
  const wrap=el('div',undefined,'compare-scroll'),table=el('table'),thead=el('thead'),tr=el('tr');tr.append(el('th','Característica'));for(const u of saved){const th=el('th',u.ref);th.scope='col';tr.append(th);}thead.append(tr);table.append(thead);const body=el('tbody');
  for(const [label,get] of [['Superficie',area],['Dormitorios',rooms],['Precio',u=>euros(u.price)],['Estado',u=>labels[u.status]]]){const r=el('tr'),th=el('th',label);th.scope='row';r.append(th);for(const u of saved)r.append(el('td',get(u)));body.append(r);}
  const row=el('tr');row.append(el('th','Quitar'));for(const u of saved){const td=el('td'),b=el('button','Quitar '+u.ref);b.type='button';b.addEventListener('click',()=>{dispatch({type:'save',id:u.id});($('save').hidden?$('catalog-title'):$('save')).focus();});td.append(b);row.append(td);}body.append(row);table.append(body);wrap.append(table);target.append(wrap);
}
function render(){
  for(const key of Object.keys(opts))$(key).value=state[key];
  const shown=catalog.units.filter(u=>matches(u,state));for(const u of catalog.units){const b=buttons.get(u.id);b.hidden=!matches(u,state);b.setAttribute('aria-pressed',String(state.selected===u.id));}empty.hidden=shown.length>0;$('count').textContent=shown.length+' de '+catalog.units.length;
  const u=catalog.units.find(u=>u.id===state.selected);$('detail-title').textContent=u?'Vivienda '+u.ref:'Selecciona una vivienda';$('detail-info').textContent=u?catalog.floors.find(f=>f.id===u.floorId).label+' · '+area(u)+' · '+rooms(u)+' · '+euros(u.price)+' · '+labels[u.status]:'Consulta las características desde el catálogo.';
  $('save').hidden=!u;$('save').disabled=!!u&&!state.saved.includes(u.id)&&state.saved.length>=4;$('save').textContent=u&&state.saved.includes(u.id)?'Quitar de comparación':state.saved.length>=4?'Comparación completa':'Guardar para comparar';
  $('interior').hidden=!u||!viewer;$('interior').textContent=state.interior?'Volver al edificio':'Distribución 3D';$('interior').setAttribute('aria-pressed',String(state.interior));
  $('share').hidden=!u;$('share-wrap').hidden=true;$('share-status').textContent='';
  plan(u);compare();$('explode').setAttribute('aria-pressed',String(state.exploded));$('night').setAttribute('aria-pressed',String(state.night));$('colors').setAttribute('aria-pressed',String(state.colorMode));$('legend').hidden=!viewer||!state.colorMode;
}
$('save').addEventListener('click',()=>dispatch({type:'save',id:state.selected}));
$('explode').addEventListener('click',()=>dispatch({type:'explode'}));$('night').addEventListener('click',()=>dispatch({type:'night'}));$('colors').addEventListener('click',()=>dispatch({type:'colors'}));
$('interior').addEventListener('click',()=>{dispatch({type:'interior'});$('viewport').scrollIntoView({block:'center',behavior:'instant'});});
$('share').addEventListener('click',async()=>{if(!state.selected)return;const url=writeURL(catalog,state,location.href).href;try{await navigator.clipboard.writeText(url);$('share-status').textContent='Enlace copiado.';}catch{$('share-wrap').hidden=false;$('share-url').value=url;$('share-url').focus();$('share-url').select();$('share-status').textContent='Selecciona y copia el enlace.';}});
$('camera').addEventListener('click',e=>{const action=e.target.closest('button')?.dataset.camera;if(!viewer)return;if(action==='left')viewer.rotate(-Math.PI/8);if(action==='right')viewer.rotate(Math.PI/8);if(action==='in')viewer.zoom(.82);if(action==='out')viewer.zoom(1.22);if(action==='reset')viewer.reset();});
function fallback(message){
  ++loadToken;controller?.abort();controller=null;viewer?.destroy();viewer=null;state={...state,interior:false};
  $('placeholder').hidden=false;$('camera').hidden=true;$('viewer-status').textContent=message;$('activate').disabled=false;$('activate').textContent='Activar 3D';render();
}
$('activate').addEventListener('click',async()=>{
  if(viewer){fallback('Vista 3D desactivada.');return;}
  const token=++loadToken,button=$('activate');button.disabled=true;$('viewer-status').textContent='Cargando modelo…';controller=new AbortController();const local=controller,timeout=setTimeout(()=>local.abort(),30000);
  try{
    const {mountViewer}=await import('./viewer.mjs');if(token!==loadToken||local.signal.aborted)throw Error('Cancelado');
    $('placeholder').hidden=true;const mounted=await mountViewer($('viewport'),catalog,id=>dispatch({type:'select',id}),fallback,local.signal);
    if(token!==loadToken||local.signal.aborted){mounted.destroy();return;}
    viewer=mounted;viewer.update(state);$('camera').hidden=false;button.textContent='Cerrar 3D';button.disabled=false;$('viewer-status').textContent='Arrastra para girar o usa los controles. Selecciona una vivienda.';render();
  }catch{if(token===loadToken)fallback('Vista 3D no disponible. El catálogo sigue operativo.');}finally{clearTimeout(timeout);}
});
window.addEventListener('pagehide',()=>{fallback('Vista 3D desactivada.');});
window.addEventListener('popstate',()=>{state=readURL(catalog,location.search,state);render();viewer?.update(state);});
render();
$('static-catalog').hidden=true;$('filters').hidden=false;$('activate').disabled=false;
