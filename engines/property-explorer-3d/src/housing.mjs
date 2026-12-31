// Commercial homes and physical levels are separate. Coordinates use metres, X/Z.
export const ID=/^[a-zA-Z0-9_-]{1,64}$/;
const text=(v,max=200)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
const finite=v=>Number.isFinite(v)&&Math.abs(v)<=10000;
export function asset(path,extension){return typeof path==='string'&&new RegExp('^(?:[a-zA-Z0-9_-]+/)*[a-zA-Z0-9_.-]+\\.'+'('+extension+')$').test(path)&&!path.includes('..');}
export function documentURL(value){
 if(typeof value!=='string')return false;
 if(asset(value,'pdf|png|webp|svg|jpg'))return true;
 try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}
}
function unique(items,key='id'){
 if(!Array.isArray(items)||!items.length||items.length>300)throw Error('Colección inválida');
 const ids=items.map(x=>x?.[key]);if(ids.some(id=>typeof id!=='string'||!ID.test(id))||new Set(ids).size!==ids.length)throw Error('ID duplicado o inválido');return new Set(ids);
}
export function validateHousing(p){
 if(p?.version!==1||(typeof p.id!=='string'||!ID.test(p.id))||!text(p.title)||!['documentary','reconstruction','synthetic'].includes(p.source))throw Error('Proyecto inválido');
 const floors=unique(p.floors);unique(p.units);
 const renderIds=new Set(),nodes=new Set(p.floors.map(f=>f.node));
 if(p.floors.some(f=>!text(f.label)||(typeof f.node!=='string'||!ID.test(f.node))||!(finite(f.elevation)||f.elevation===null&&!p.model))||nodes.size!==p.floors.length)throw Error('Planta inválida');
 if(p.model&&(!asset(p.model.path,'glb')||p.model.reviewed!==true))throw Error('Modelo sin revisar');
 for(const unit of p.units){
  if(!text(unit.label)||!['unit','typology'].includes(unit.kind??'unit'))throw Error('Vivienda inválida');
  unique(unit.levels,'floorId');
  for(const level of unit.levels){
   if(!floors.has(level.floorId)||(typeof level.id!=='string'||!ID.test(level.id))||renderIds.has(level.id)||(typeof level.node!=='string'||!ID.test(level.node))||nodes.has(level.node))throw Error('Nivel inválido');
   renderIds.add(level.id);nodes.add(level.node);if(!Array.isArray(level.rooms))throw Error('Estancias inválidas');if(level.rooms.length)unique(level.rooms);
   if(level.document&&!documentURL(level.document.url))throw Error('Documento inválido');
   if(level.openings!==undefined){
    if(!Array.isArray(level.openings)||level.openings.length>300)throw Error('Huecos inválidos');
    for(const o of level.openings)if(!['door','window'].includes(o.kind)||![o.a,o.b].every(v=>Array.isArray(v)&&v.length===2&&v.every(finite))||!finite(o.bottom)||!finite(o.top)||o.bottom<0||o.top<=o.bottom||o.top>8)throw Error('Hueco inválido');
   }
   for(const room of level.rooms){
    if(!text(room.label)||room.areaText!==undefined&&!text(room.areaText,100))throw Error('Estancia inválida');
    if(room.polygon){
     if(!Array.isArray(room.polygon)||room.polygon.length<3||room.polygon.length>128||room.polygon.some(v=>!Array.isArray(v)||v.length!==2||!v.every(finite)))throw Error('Contorno inválido');
     const twice=room.polygon.reduce((s,a,i)=>{const b=room.polygon[(i+1)%room.polygon.length];return s+a[0]*b[1]-b[0]*a[1]},0);if(Math.abs(twice)<.01)throw Error('Contorno vacío');
    }
   }
  }
 }
 return p;
}
export function housingState(p,search){
 const q=new URLSearchParams(search),unit=p.units.find(u=>u.id===q.get('unit'))??p.units[0];
 if(q.has('unit')&&!p.units.some(u=>u.id===q.get('unit')))throw Error('Vivienda inexistente');
 const level=unit.levels.find(l=>l.floorId===q.get('level'))??unit.levels[0];
 if(q.has('level')&&!unit.levels.some(l=>l.floorId===q.get('level')))throw Error('Planta inexistente');
 const room=level.rooms.find(r=>r.id===q.get('room'))??null;
 return {unit,level,room,view:q.get('view')==='3d'&&p.model?'3d':'plan'};
}
export function housingURL(state,url){
 const next=new URL(url);for(const key of ['project','unit','level','room','view'])next.searchParams.delete(key);
 next.searchParams.set('project',state.projectId);next.searchParams.set('unit',state.unit.id);next.searchParams.set('level',state.level.floorId);
 if(state.room)next.searchParams.set('room',state.room.id);if(state.view==='3d')next.searchParams.set('view','3d');return next;
}
export function renderCatalog(p,base){
 return {version:1,demo:p.source==='synthetic',modelUrl:new URL(p.model.path,base).href,
 floors:p.floors.map((f,i)=>({id:f.id,node:f.node,label:f.label,level:i})),
 units:p.units.flatMap(u=>u.levels.map(l=>({id:l.id,node:l.node,floorId:l.floorId,ref:u.label,source:p.source,status:'unknown',rooms:null,price:null,area:null})))};
}
