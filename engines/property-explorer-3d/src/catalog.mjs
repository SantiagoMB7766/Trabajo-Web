export const catalog = {
  version: 1, title: 'Patio Norte', demo: true, modelUrl: null,
  floors: Array.from({length:4},(_,i)=>({id:'f'+i,label:i===0?'Baja':'Planta '+i,node:'floor_'+i,level:i})),
  units: Array.from({length:16},(_,i)=>{
    const floor=Math.floor(i/4), side=i%4;
    return {id:'u'+(i+1),ref:(floor===0?'B':floor)+'-'+String(side+1).padStart(2,'0'),floorId:'f'+floor,node:'unit_'+(i+1),rooms:side%2?3:2,area:side%2?94:76,price:245000+floor*17000+(side%2)*48000,status:['available','available','reserved','sold','available'][i%5],source:'synthetic'};
  })
};
const id=/^[a-zA-Z0-9_-]{1,64}$/;
export function validateCatalog(c) {
  if(c?.version!==1||typeof c.title!=='string'||!Array.isArray(c.floors)||!Array.isArray(c.units)||!c.floors.length||!c.units.length||c.floors.length>100||c.units.length>2000) throw Error('Catálogo inválido');
  const ids=new Set(), nodes=new Set(), levels=new Set();
  const unique=(v,set)=>{if(typeof v!=='string'||!id.test(v)||set.has(v)) throw Error('ID o nodo inválido/duplicado');set.add(v);};
  for(const f of c.floors){unique(f.id,ids);unique(f.node,nodes);if(!Number.isInteger(f.level)||levels.has(f.level)||typeof f.label!=='string') throw Error('Nivel inválido');levels.add(f.level);}
  const floors=new Set(c.floors.map(f=>f.id));
  for(const u of c.units){unique(u.id,ids);unique(u.node,nodes);if(!floors.has(u.floorId)||!['available','reserved','sold','unknown'].includes(u.status)||typeof u.ref!=='string'||!Number.isInteger(u.rooms)||u.rooms<0||!(Number.isFinite(u.area)&&u.area>0)||!(u.price===null||Number.isSafeInteger(u.price)&&u.price>=0)||typeof u.source!=='string'||!u.source.trim()) throw Error('Vivienda inválida');}
  if(c.modelUrl!==null&&(typeof c.modelUrl!=='string'||!/^models\/[a-zA-Z0-9_-]+\.glb$/.test(c.modelUrl))) throw Error('Ruta GLB inválida');
  if(!c.demo&&c.units.some(u=>u.source==='synthetic')) throw Error('Datos sintéticos fuera de demo');
  return c;
}
