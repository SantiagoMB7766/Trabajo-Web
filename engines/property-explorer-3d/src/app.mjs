import {createTour} from './tour.mjs';
import {catalog,validateCatalog} from './catalog.mjs';
import {layoutFor,roomFor} from './layout.mjs';
import {makePlan} from './floorplan.mjs';
import {initialState,matches,transition,filterOptions,readURL,writeURL} from './state.mjs';
validateCatalog(catalog);
const $=id=>document.getElementById(id);
const labels={available:'Disponible',reserved:'Reservada',sold:'Vendida',unknown:'Sin confirmar'};
const euros=n=>n===null?'Sin confirmar':new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(n);
const area=u=>u.area===null?'Superficie sin confirmar':u.area+' m²';
const rooms=u=>u.rooms===null?'Dormitorios sin confirmar':u.rooms+' dorm.';
const el=(tag,text,className)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;};
let state=readURL(catalog,location.search),viewer=null,controller=null,loadToken=0,loading=false,viewerMessage='Vista 3D desactivada.';
let lastPlanKey='',lastRoomsKey='';
function dispatch(action){
  if(action.type!=='room')tour?.stop();
  const next=transition(catalog,state,action);if(next===state)return;
  state=next;
  if(['filter','select','interior','explode','room','view'].includes(action.type)){const url=writeURL(catalog,state,location.href);if(url.href!==location.href)history.pushState(null,'',url);}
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
  b.addEventListener('click',()=>openUnit(u.id));$('units').append(b);buttons.set(u.id,b);
}
const empty=el('p','No hay viviendas que coincidan.');empty.hidden=true;$('units').append(empty);
function openUnit(id){
  dispatch({type:'select',id});
  if(state.selected===id&&state.interior){
    $('visual-title').setAttribute('tabindex','-1');
    $('visual-title').focus({preventScroll:true});
    $('workspace').scrollIntoView({block:'start',behavior:'instant'});
  }
}
function plan(u){
  const mini=$('plan'),stage=$('plan-stage');
  const large=!!u&&state.interior&&(!viewer||state.view==='plan')&&catalog.demo;
  const key=[u?.id,state.room,state.interior,large].join('/');
  stage.hidden=!large;
  const canvas=$('viewport').querySelector('canvas');if(canvas)canvas.hidden=large;
  $('placeholder').hidden=large||!!viewer||loading;
  if(lastPlanKey===key)return;lastPlanKey=key;
  const active=document.activeElement?.dataset.planRoom;
  mini.replaceChildren();stage.replaceChildren();
  if(!u||!state.interior)return;
  if(!catalog.demo){mini.append(el('p','Plano autorizado no incluido.'));return;}
  const host=large?stage:mini;
  host.append(makePlan(u,state.room,id=>{tour.stop();dispatch({type:'room',id})}));
  host.append(el('p','Plano conceptual · Superficies orientativas, sin valor contractual.','plan-note'));
  if(active)host.querySelector('[data-plan-room="'+active+'"]')?.focus({preventScroll:true});
}
function renderRooms(u){
  const enabled=!!u&&state.interior&&catalog.demo;
  $('room-controls').hidden=!enabled;
  if(!enabled){lastRoomsKey='';$('room-list').replaceChildren();return;}
  const room=roomFor(u,state.room);
  $('room-info').textContent=room?room.label+' · '+room.area.toLocaleString('es-ES')+' m²'+(room.external?' exteriores':''):'Selecciona una estancia en el plano o en el modelo.';
  $('room-reset').disabled=!room;
  const key=u.id+'/'+state.room;
  if(key===lastRoomsKey)return;lastRoomsKey=key;
  const active=document.activeElement?.dataset.room;
  const list=$('room-list');list.replaceChildren();
  for(const r of layoutFor(u.rooms).spaces){
    const button=el('button',undefined,'room-choice');
    button.type='button';button.dataset.room=r.id;button.setAttribute('aria-pressed',String(r.id===state.room));
    button.append(el('span',r.label),el('small',r.area.toLocaleString('es-ES')+' m²'));
    button.addEventListener('click',()=>{tour.stop();dispatch({type:'room',id:r.id})});list.append(button);
  }
  if(active)list.querySelector('[data-room="'+active+'"]')?.focus({preventScroll:true});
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
  $('cancel-load').hidden=!loading;
  $('viewport').classList.toggle('is-loading',loading);
  const shown=catalog.units.filter(u=>matches(u,state));
  for(const u of catalog.units){const b=buttons.get(u.id);b.hidden=!matches(u,state);b.setAttribute('aria-pressed',String(state.selected===u.id));}
  empty.hidden=shown.length>0;$('count').textContent=shown.length+' de '+catalog.units.length;
  const u=catalog.units.find(u=>u.id===state.selected),inside=!!u&&state.interior,planActive=inside&&(!viewer||state.view==='plan');
  const workspace=$('workspace'),details=$('details'),catalogPanel=$('catalog');
  workspace.classList.toggle('is-unit',inside);
  // Keep the DOM navigation order aligned with the visual layout.
  const active=document.activeElement;
  if(inside&&details.nextElementSibling!==catalogPanel){workspace.insertBefore(details,catalogPanel);if(active&&details.contains(active))active.focus({preventScroll:true});}
  else if(!inside&&catalogPanel.nextElementSibling!==details){workspace.append(details);if(active&&details.contains(active))active.focus({preventScroll:true});}
  $('visual-kicker').textContent=inside?catalog.floors.find(f=>f.id===u.floorId).label+' · Distribución':state.floor==='all'?'Maqueta arquitectónica':catalog.floors.find(f=>f.id===state.floor).label;
  $('visual-title').textContent=inside?'Vivienda '+u.ref:'El edificio';
  $('view-switch').hidden=!inside;
  $('view-top').hidden=!viewer;
  $('view-top').setAttribute('aria-pressed',String(!!viewer&&state.view==='top'));
  $('view-axon').setAttribute('aria-pressed',String(!planActive&&state.view!=='top'));$('view-plan').setAttribute('aria-pressed',String(!!planActive));$('view-axon').disabled=loading; $('tour').disabled=!viewer||!inside;
  $('camera').hidden=!viewer||planActive;
  $('explode').hidden=inside;$('colors').hidden=inside;
  $('legend').hidden=!viewer||inside||!state.colorMode;
  $('viewer-status').textContent=loading?'Cargando modelo…':planActive?(viewer?'Plano interactivo. Selecciona una estancia.':/no disponible|cancelada/.test(viewerMessage)?viewerMessage+' Puedes explorar el plano.':'Plano interactivo. Activa 3D para ver la vivienda.'):(viewer?(inside?'Gira la maqueta o selecciona una estancia.':'Selecciona una vivienda sobre el edificio.'):viewerMessage);
  $('detail-title').textContent=u?'Vivienda '+u.ref:'Selecciona una vivienda';
  $('detail-info').textContent=u?catalog.floors.find(f=>f.id===u.floorId).label+' · '+area(u)+' · '+rooms(u)+' · '+euros(u.price)+' · '+labels[u.status]:'Consulta las características desde el catálogo.';
  $('unit-navigation').hidden=!inside;
  const idx=shown.findIndex(x=>x.id===u?.id);
  $('prev-unit').disabled=idx<=0;$('next-unit').disabled=idx<0||idx>=shown.length-1;
  $('unit-position').textContent=idx>=0?(idx+1)+' / '+shown.length:'';
  $('save').hidden=!u;$('save').disabled=!!u&&!state.saved.includes(u.id)&&state.saved.length>=4;$('save').textContent=u&&state.saved.includes(u.id)?'Quitar de comparación':state.saved.length>=4?'Comparación completa':'Guardar para comparar';
  $('interior').hidden=!u;$('interior').textContent=inside?'Volver al edificio':'Distribución 3D';$('interior').setAttribute('aria-pressed',String(inside));
  $('share').hidden=!u;$('share-wrap').hidden=true;$('share-status').textContent='';
  plan(u);renderRooms(u);compare();
  $('explode').setAttribute('aria-pressed',String(state.exploded));$('night').setAttribute('aria-pressed',String(state.night));$('colors').setAttribute('aria-pressed',String(state.colorMode));
}
function moveUnit(offset){
  $('cancel-load').hidden=!loading;
  $('viewport').classList.toggle('is-loading',loading);
  const shown=catalog.units.filter(u=>matches(u,state)),i=shown.findIndex(u=>u.id===state.selected),next=shown[i+offset];
  if(next)openUnit(next.id);
}
$('prev-unit').addEventListener('click',()=>moveUnit(-1));$('next-unit').addEventListener('click',()=>moveUnit(1));
$('room-reset').addEventListener('click',()=>{tour.stop();dispatch({type:'room',id:null})});
function backToBuilding(){if(state.interior)dispatch({type:'interior'});$('visual-title').setAttribute('tabindex','-1');$('visual-title').focus({preventScroll:true});$('workspace').scrollIntoView({block:'start',behavior:'instant'});}
$('back-building').addEventListener('click',backToBuilding);
$('view-plan').addEventListener('click',()=>dispatch({type:'view',value:'plan'}));
$('view-axon').addEventListener('click',()=>{if(viewer)dispatch({type:'view',value:'axon'});else if(!loading)$('activate').click();});
$('save').addEventListener('click',()=>dispatch({type:'save',id:state.selected}));
$('explode').addEventListener('click',()=>dispatch({type:'explode'}));$('night').addEventListener('click',()=>dispatch({type:'night'}));$('colors').addEventListener('click',()=>dispatch({type:'colors'}));
$('interior').addEventListener('click',()=>{if(state.interior)backToBuilding();else{dispatch({type:'interior'});$('workspace').scrollIntoView({block:'start',behavior:'instant'});}});
$('share').addEventListener('click',async()=>{if(!state.selected)return;const url=writeURL(catalog,state,location.href).href;try{await navigator.clipboard.writeText(url);$('share-status').textContent='Enlace copiado.';}catch{$('share-wrap').hidden=false;$('share-url').value=url;$('share-url').focus();$('share-url').select();$('share-status').textContent='Selecciona y copia el enlace.';}});
$('camera').addEventListener('click',e=>{tour.stop();const action=e.target.closest('button')?.dataset.camera;if(!viewer)return;if(action==='left')viewer.rotate(-Math.PI/8);if(action==='right')viewer.rotate(Math.PI/8);if(action==='in')viewer.zoom(.82);if(action==='out')viewer.zoom(1.22);if(action==='reset')viewer.reset();});
function fallback(message){
  tour.stop();
  ++loadToken;controller?.abort();controller=null;viewer?.destroy();viewer=null;loading=false;viewerMessage=message;
  $('activate').disabled=false;$('activate').textContent='Activar 3D';render();
}
$('activate').addEventListener('click',async()=>{
  if(viewer){fallback('Vista 3D desactivada.');return;}
  if(loading)return;
  const token=++loadToken,button=$('activate');button.disabled=true;loading=true;controller=new AbortController();const local=controller,timeout=setTimeout(()=>local.abort(),30000);
  render();
  try{
    const {mountViewer}=await import('./viewer.mjs');if(token!==loadToken||local.signal.aborted)throw Error('Cancelado');
    const mounted=await mountViewer($('viewport'),catalog,(id,room)=>{if(room&&state.interior&&id===state.selected){tour.stop();dispatch({type:'room',id:room});}else openUnit(id);},fallback,local.signal);
    if(token!==loadToken||local.signal.aborted){mounted.destroy();return;}
    viewer=mounted;loading=false;button.textContent='Cerrar 3D';button.disabled=false;
    if(state.view==='plan')dispatch({type:'view',value:'axon'});else{render();viewer.update(state);}
  }catch{if(token===loadToken)fallback('Vista 3D no disponible. El catálogo sigue operativo.');}finally{clearTimeout(timeout);}
});
window.addEventListener('pagehide',()=>{fallback('Vista 3D desactivada.');});
window.addEventListener('popstate',()=>{tour.stop();state=readURL(catalog,location.search,state);render();viewer?.update(state);});
const tour=createTour({rooms:()=>{const u=catalog.units.find(u=>u.id===state.selected);return u&&state.interior?layoutFor(u.rooms).spaces:[]},select:id=>dispatch({type:'room',id}),onChange:running=>{$('tour').setAttribute('aria-pressed',String(running));$('tour').textContent=running?'Detener visita':'Iniciar visita guiada';}});
$('tour').onclick=()=>tour.running?tour.stop():tour.start();
document.addEventListener('visibilitychange',()=>{if(document.hidden)tour.stop()});
window.addEventListener('pagehide',()=>tour.stop());
$('cancel-load').onclick=()=>fallback('Carga cancelada. El plano sigue disponible.');
render();
$('static-catalog').hidden=true;$('filters').hidden=false;$('activate').disabled=false;

$('view-top').onclick=()=>dispatch({type:'view',value:'top'});
for(const [id,d] of [['previous',-1],['next',1]])$(id).onclick=()=>{tour.stop();
 const unit=catalog.units.find(u=>u.id===state.selected);
 if(!unit||!state.interior)return;
 const list=layoutFor(unit.rooms).spaces,i=list.findIndex(r=>r.id===state.room);
 const pos=i<0?(d===1?0:list.length-1):(i+d+list.length)%list.length;
 dispatch({type:'room',id:list[pos].id});
};
if(state.interior&&state.view==='top')$('activate').click();
