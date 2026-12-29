import {catalog,validateCatalog} from './catalog.mjs';
import {initialState,matches,transition} from './state.mjs';
validateCatalog(catalog);
const $=id=>document.getElementById(id);
const labels={available:'Disponible',reserved:'Reservada',sold:'Vendida',unknown:'Sin confirmar'};
const euros=n=>n===null?'Sin confirmar':new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(n);
const el=(tag,text,className)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;};
let state={...initialState},viewer=null,controller=null;
function dispatch(action){state=transition(catalog,state,action);render();viewer?.update(state);}
function options(id,values){const select=$(id);for(const [value,label] of values){const option=el('option',label);option.value=value;select.append(option);}select.addEventListener('change',()=>dispatch({type:'filter',key:id,value:select.value}));}
options('floor',[['all','Todas'],...catalog.floors.map(f=>[f.id,f.label])]);options('status',[['all','Todos'],...Object.entries(labels)]);options('rooms',[['all','Todos'],...Array.from(new Set(catalog.units.map(u=>u.rooms))).sort().map(n=>[String(n),String(n)])]);
$('total').textContent=catalog.units.length;
const buttons=new Map();
for(const u of catalog.units){const b=el('button',undefined,'unit');b.type='button';b.dataset.unit=u.id;b.setAttribute('aria-pressed','false');const a=el('strong',u.ref),price=el('span',euros(u.price)),info=el('small',u.area+' m² · '+u.rooms+' dorm.'),status=el('span',labels[u.status],'state '+u.status);b.append(a,price,info,status);b.addEventListener('click',()=>dispatch({type:'select',id:u.id}));$('units').append(b);buttons.set(u.id,b);}
const empty=el('p','No hay viviendas que coincidan.');empty.hidden=true;$('units').append(empty);
function plan(u){const host=$('plan');host.replaceChildren();if(!u)return;
  // Only for the original synthetic fixture; real projects require an authorized plan.
  if(!catalog.demo){host.append(el('p','Plano no incluido en el catálogo.'));return;}
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 320 210');svg.setAttribute('role','img');svg.setAttribute('aria-label','Esquema conceptual de distribución, sin escala');
  const rect=(x,y,w,h,fill)=>{const r=document.createElementNS(ns,'rect');for(const [k,v] of Object.entries({x,y,width:w,height:h,fill,stroke:'#34423a','stroke-width':2}))r.setAttribute(k,v);svg.append(r);};
  const text=(x,y,value)=>{const t=document.createElementNS(ns,'text');t.setAttribute('x',x);t.setAttribute('y',y);t.setAttribute('font-size','12');t.setAttribute('fill','#25352c');t.textContent=value;svg.append(t);};
  rect(15,15,290,180,'#f8f6ef');rect(15,15,125,105,'#d7c7ad');text(30,68,'Salón');rect(140,15,165,65,'#e1e4d8');text(153,52,'Dormitorio');rect(140,80,80,60,'#e1e4d8');text(150,115,'Baño');rect(220,80,85,115,'#d6d9cd');text(229,140,'Dorm. 2');rect(15,120,125,75,'#e4d5ba');text(29,160,'Cocina');if(u.rooms===3){rect(140,140,80,55,'#d6d9cd');text(146,172,'Dorm. 3');}
  host.append(svg,el('p','Esquema ilustrativo sin escala ni valor contractual.'));
}
function compare(){const target=$('comparison');target.replaceChildren();const saved=state.saved.map(id=>catalog.units.find(u=>u.id===id)).filter(Boolean);if(!saved.length){target.textContent='No hay viviendas guardadas.';return;}
  const wrap=el('div',undefined,'compare-scroll'),table=el('table'),thead=el('thead'),tr=el('tr');tr.append(el('th','Característica'));for(const u of saved){const th=el('th',u.ref);th.scope='col';tr.append(th);}thead.append(tr);table.append(thead);const body=el('tbody');
  for(const [label,get] of [['Superficie',u=>u.area+' m²'],['Dormitorios',u=>String(u.rooms)],['Precio',u=>euros(u.price)],['Estado',u=>labels[u.status]]]){const r=el('tr'),th=el('th',label);th.scope='row';r.append(th);for(const u of saved)r.append(el('td',get(u)));body.append(r);}
  const row=el('tr');row.append(el('th','Quitar'));for(const u of saved){const td=el('td'),b=el('button','Quitar '+u.ref);b.type='button';b.addEventListener('click',()=>{dispatch({type:'save',id:u.id});$('save').hidden?$('catalog-title').scrollIntoView():$('save').focus();});td.append(b);row.append(td);}body.append(row);table.append(body);wrap.append(table);target.append(wrap);
}
function render(){const shown=catalog.units.filter(u=>matches(u,state));for(const u of catalog.units){const b=buttons.get(u.id);b.hidden=!matches(u,state);b.setAttribute('aria-pressed',String(state.selected===u.id));}empty.hidden=shown.length>0;$('count').textContent=shown.length+' de '+catalog.units.length;
  const u=catalog.units.find(u=>u.id===state.selected);$('detail-title').textContent=u?'Vivienda '+u.ref:'Selecciona una vivienda';$('detail-info').textContent=u?catalog.floors.find(f=>f.id===u.floorId).label+' · '+u.area+' m² · '+u.rooms+' dormitorios · '+euros(u.price)+' · '+labels[u.status]:'Consulta las características desde el catálogo.';
  $('save').hidden=!u;$('save').disabled=!!u&&!state.saved.includes(u.id)&&state.saved.length>=4;$('save').textContent=u&&state.saved.includes(u.id)?'Quitar de comparación':state.saved.length>=4?'Comparación completa':'Guardar para comparar';plan(u);compare();$('explode').setAttribute('aria-pressed',String(state.exploded));$('night').setAttribute('aria-pressed',String(state.night));
}
$('save').addEventListener('click',()=>dispatch({type:'save',id:state.selected}));
$('explode').addEventListener('click',()=>dispatch({type:'explode'}));$('night').addEventListener('click',()=>dispatch({type:'night'}));
$('camera').addEventListener('click',e=>{const action=e.target.closest('button')?.dataset.camera;if(!viewer)return;if(action==='left')viewer.rotate(-Math.PI/8);if(action==='right')viewer.rotate(Math.PI/8);if(action==='in')viewer.zoom(.82);if(action==='out')viewer.zoom(1.22);if(action==='reset')viewer.reset();});
function fallback(message){viewer?.destroy();viewer=null;$('placeholder').hidden=false;$('camera').hidden=true;$('viewer-status').textContent=message;$('activate').disabled=false;$('activate').textContent='Activar 3D';}
$('activate').addEventListener('click',async()=>{if(viewer){fallback('Vista 3D desactivada.');return;}const button=$('activate');button.disabled=true;$('viewer-status').textContent='Cargando visualizador…';controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),30000);
  try{const {mountViewer}=await import('./viewer.mjs');$('placeholder').hidden=true;viewer=await mountViewer($('viewport'),catalog,id=>dispatch({type:'select',id}),fallback,controller.signal);viewer.update(state);$('camera').hidden=false;button.textContent='Cerrar 3D';button.disabled=false;$('viewer-status').textContent='Arrastra para girar o usa los controles. Selecciona una vivienda.';}catch{fallback('Vista 3D no disponible. El catálogo sigue operativo.');}finally{clearTimeout(timeout);}
});
window.addEventListener('pagehide',()=>{controller?.abort();fallback('Vista 3D desactivada.');});
const url=new URL(location.href),id=url.searchParams.get('unit');if(id)state=transition(catalog,state,{type:'select',id});
render();
