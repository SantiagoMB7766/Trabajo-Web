import {validateHousing,housingState,housingURL,renderCatalog,ID} from './housing.mjs';
import {initialState} from './state.mjs';
const $=id=>document.getElementById(id),ns='http://www.w3.org/2000/svg';
let project,state,base,viewer=null,controller=null,serial=0,loading=false;
const item=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;};
function shape(tag,attributes,text){const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attributes))n.setAttribute(k,v);if(text)n.textContent=text;return n;}
function write(push){const url=housingURL({...state,projectId:project.id},location.href);if(url.href!==location.href)history[push?'pushState':'replaceState'](null,'',url);}
function change(update){state={...state,...update};if(!state.level.rooms.some(r=>r.id===state.room?.id))state.room=null;write(true);render();}
function updateViewer(){viewer?.update({...initialState,selected:state.level.id,interior:true,room:state.room?.id??null,view:state.view==='plan'?'plan':'axon'});}
function plan(){
 const host=$('housing-plan');host.replaceChildren();const rooms=state.level.rooms.filter(r=>r.polygon);
 host.classList.toggle('document-plan',!rooms.length);host.parentElement.classList.toggle('is-document',!rooms.length);
 if(!rooms.length){
  host.append(item('h2','Plano y distribución'));
  if(state.level.rooms.length){const list=item('ul');for(const r of state.level.rooms){const row=item('li'),label=item('span',r.label),area=item('span',r.areaText??'');row.append(label,area);list.append(row);}host.append(list);}
  else host.append(item('p','Consulta la documentación de esta tipología.'));
  if(state.level.document){const link=item('a',state.level.document.label||'Abrir plano original');link.href=new URL(state.level.document.url,base).href;link.className='document-link';host.append(link);}
  return;
 }
 const points=rooms.flatMap(r=>r.polygon),xs=points.map(v=>v[0]),zs=points.map(v=>v[1]),minX=Math.min(...xs),minZ=Math.min(...zs),w=Math.max(...xs)-minX,d=Math.max(...zs)-minZ;
 const svg=shape('svg',{viewBox:[minX-.5,minZ-.5,w+1,d+1].join(' '),role:'group','aria-label':'Plano de '+state.unit.label});
 for(const r of rooms){
  const g=shape('g',{role:'button',tabindex:'0','data-room':r.id,'aria-label':r.label,'aria-pressed':String(state.room?.id===r.id)});
  g.append(shape('polygon',{points:r.polygon.map(v=>v.join(',')).join(' '),fill:state.room?.id===r.id?'#92d0ef':'#f3f5f2',stroke:'#607c8b','stroke-width':.065}));
  const x=r.polygon.reduce((s,v)=>s+v[0],0)/r.polygon.length,z=r.polygon.reduce((s,v)=>s+v[1],0)/r.polygon.length;
  g.append(shape('text',{x,y:z,'text-anchor':'middle','font-size':Math.max(w,d)*.025,fill:'#153c55','pointer-events':'none'},r.label));
  const select=()=>change({room:r});g.addEventListener('click',select);g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select();}});svg.append(g);
 }
 for(const o of state.level.openings??[])svg.append(shape('line',{x1:o.a[0],y1:o.a[1],x2:o.b[0],y2:o.b[1],stroke:'#fff','stroke-width':.18,'pointer-events':'none'}));
 host.append(svg);
}
function render(){
 const focus=document.activeElement?.dataset.room;
 $('housing-title').textContent=state.unit.label;$('housing-project').textContent=project.title;
 $('housing-unit').value=state.unit.id;$('housing-level').replaceChildren();
 for(const level of state.unit.levels){const o=item('option',project.floors.find(f=>f.id===level.floorId).label);o.value=level.floorId;$('housing-level').append(o);}
 $('housing-level').value=state.level.floorId;$('housing-level-wrap').hidden=state.unit.levels.length===1;
 $('housing-room').replaceChildren();const all=item('option','Toda la vivienda');all.value='';$('housing-room').append(all);
 for(const r of state.level.rooms){const o=item('option',r.label);o.value=r.id;$('housing-room').append(o);}
 $('housing-room').value=state.room?.id??'';$('housing-room').parentElement.hidden=state.level.rooms.length===0||!project.model&&!state.level.rooms.some(r=>r.polygon);
 $('housing-info').textContent=state.room?[state.room.label,state.room.areaText].filter(Boolean).join(' · '):(state.unit.areaText??'Selecciona una estancia para verla con más detalle.');
 $('housing-note').textContent=project.source==='synthetic'?'Vivienda de ejemplo. Distribución y mobiliario ilustrativos.':(project.note??'');
 $('housing-plan-button').hidden=!project.model&&!state.level.rooms.some(r=>r.polygon);$('housing-3d').hidden=!project.model;$('housing-3d').disabled=loading;
 $('housing-plan-button').setAttribute('aria-pressed',String(state.view==='plan'));$('housing-3d').setAttribute('aria-pressed',String(state.view==='3d'));
 $('housing-plan').hidden=state.view==='3d'&&!!viewer;$('housing-canvas').hidden=state.view!=='3d'||!viewer;
 $('housing-options').hidden=state.view!=='3d'||!viewer;$('housing-cancel').hidden=!loading;
 const doc=state.level.document;$('housing-document').hidden=!doc||!state.level.rooms.some(r=>r.polygon);
 if(doc){$('housing-document').href=new URL(doc.url,base).href;$('housing-document').textContent=doc.label||'Abrir plano original';}
 $('housing-contact').hidden=!project.contactPath;
 if(project.returnPath)$('housing-back').href=project.returnPath;
 if(project.contactPath){const u=new URL(project.contactPath,location.href);u.searchParams.set('proyecto',project.id);u.searchParams.set('asunto','Consulta sobre '+project.title+' - '+state.unit.label);$('housing-contact').href=u.href;}
 plan();if(focus)$('housing-plan').querySelector('[data-room="'+focus+'"]')?.focus({preventScroll:true});
 updateViewer();
}
function closeViewer(){++serial;controller?.abort();controller=null;viewer?.destroy();viewer=null;loading=false;}
function fallback(message){closeViewer();state={...state,view:'plan'};write(false);$('housing-status').textContent=message;render();}
async function open3D(){
 if(viewer){change({view:'3d'});return;}if(loading||!project.model)return;
 loading=true;const ticket=++serial;controller=new AbortController();const local=controller,timer=setTimeout(()=>local.abort(),30000);$('housing-status').textContent='Cargando vivienda…';render();
 try{
  const {mountViewer}=await import('./viewer.mjs');
  if(ticket!==serial||local.signal.aborted)throw Error('Cancelado');
  const mounted=await mountViewer($('housing-canvas'),renderCatalog(project,base),(id,room)=>{if(id===state.level.id){const r=state.level.rooms.find(r=>r.id===room);if(r)change({room:r});}},fallback,local.signal);
  if(ticket!==serial||local.signal.aborted){mounted.destroy();return;}
  viewer=mounted;loading=false;state={...state,view:'3d'};write(true);$('housing-status').textContent='Arrastra para girar o selecciona una estancia.';render();
 }catch{if(ticket===serial)fallback('No se pudo abrir el 3D. Puedes seguir consultando el plano.');}finally{clearTimeout(timer);}
}
async function start(){
 const id=new URLSearchParams(location.search).get('project');if(!id||!ID.test(id))throw Error('Proyecto inválido');
 base=new URL('projects/'+id+'/',location.href);
 const res=await fetch(new URL('project.json',base),{credentials:'same-origin'});if(!res.ok)throw Error('Proyecto no disponible');
 if(Number(res.headers.get('content-length'))>1024*1024)throw Error('Catálogo demasiado grande');
 const raw=await res.text();if(raw.length>1024*1024)throw Error('Catálogo demasiado grande');
 project=validateHousing(JSON.parse(raw));if(project.id!==id)throw Error('Identificador incorrecto');
 if(project.returnPath&&(!/^[a-zA-Z0-9_-]+\.html$/.test(project.returnPath)))throw Error('Ruta incorrecta');
 if(project.contactPath&&(!/^[a-zA-Z0-9_/-]+\.html$/.test(project.contactPath)||project.contactPath.includes('..')))throw Error('Contacto incorrecto');
 state=housingState(project,location.search);write(false);
 $('housing-unit').replaceChildren();for(const u of project.units){const option=item('option',u.label);option.value=u.id;$('housing-unit').append(option);}
 $('housing-unit-wrap').hidden=project.units.length===1;
 $('housing-unit').onchange=()=>{const unit=project.units.find(u=>u.id===$('housing-unit').value);if(unit)change({unit,level:unit.levels[0],room:null});};
 $('housing-level').onchange=()=>{const level=state.unit.levels.find(l=>l.floorId===$('housing-level').value);if(level)change({level,room:null});};
 $('housing-room').onchange=()=>change({room:state.level.rooms.find(r=>r.id===$('housing-room').value)??null});
 $('housing-plan-button').onclick=()=>{if(loading)closeViewer();$('housing-status').textContent='';change({view:'plan'});};$('housing-3d').onclick=open3D;
 $('housing-cancel').onclick=()=>fallback('Carga cancelada. El plano sigue disponible.');
 $('housing-options').addEventListener('click',e=>{const action=e.target.closest('button')?.dataset.camera;if(!viewer)return;
  if(action==='left')viewer.rotate(-Math.PI/8);if(action==='right')viewer.rotate(Math.PI/8);if(action==='in')viewer.zoom(.82);if(action==='out')viewer.zoom(1.22);if(action==='reset')viewer.reset();
 });
 addEventListener('popstate',()=>{if(loading)closeViewer();try{state=housingState(project,location.search);$('housing-workspace').hidden=false;render();if(state.view==='3d'&&!viewer)open3D();}catch{$('housing-workspace').hidden=true;$('housing-status').textContent='Esa vivienda no está disponible en este proyecto.';}});
 addEventListener('pagehide',closeViewer);addEventListener('pageshow',e=>{if(e.persisted){render();if(state.view==='3d')open3D();}});
 $('housing-workspace').hidden=false;$('housing-status').textContent='';render();if(state.view==='3d')open3D();
}
start().catch(()=>{$('housing-status').textContent='No encontramos esa vivienda. Vuelve al proyecto para seleccionar otra.';});
