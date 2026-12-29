export const MAX_GLB=24*1024*1024;
export function inspectGLB(buffer){
  if(!(buffer instanceof ArrayBuffer)||buffer.byteLength<20||buffer.byteLength>MAX_GLB) throw Error('Tamaño GLB no admitido');
  const v=new DataView(buffer);
  if(v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2||v.getUint32(8,true)!==buffer.byteLength)throw Error('Cabecera GLB inválida');
  let offset=12,json=null,bin=false,binLength=0;
  while(offset<buffer.byteLength){
    if(offset+8>buffer.byteLength)throw Error('Chunk incompleto');
    const size=v.getUint32(offset,true),type=v.getUint32(offset+4,true);offset+=8;
    if(size%4||offset+size>buffer.byteLength)throw Error('Longitud de chunk inválida');
    if(type===0x4e4f534a&&json===null&&offset===20){if(size>2*1024*1024)throw Error('JSON demasiado grande');json=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(buffer,offset,size)));}
    else if(type===0x004e4942&&json&&!bin){bin=true;binLength=size;}else throw Error('Chunk no admitido');
    offset+=size;
  }
  if(json?.asset?.version!=='2.0'||!bin||json.extensionsRequired?.length||json.animations?.length||json.skins?.length) throw Error('Perfil GLB no admitido');
  const extensions=new Set(['KHR_materials_unlit','KHR_materials_clearcoat','KHR_materials_ior','KHR_materials_specular','KHR_texture_transform']);
  if((json.extensionsUsed||[]).some(e=>!extensions.has(e)))throw Error('Extensión GLB no admitida');
  const todo=[json];let count=0;
  while(todo.length){const value=todo.pop();if(value&&typeof value==='object'){if(++count>100000||Object.hasOwn(value,'uri'))throw Error('GLB externo o demasiado complejo');for(const child of Object.values(value))if(child&&typeof child==='object')todo.push(child);}}
  if(!Array.isArray(json.nodes)||json.nodes.length>10000||!Array.isArray(json.meshes)||json.meshes.length>5000||!Array.isArray(json.buffers)||json.buffers.length!==1)throw Error('Geometría fuera del perfil');
  const declared=json.buffers[0].byteLength;
  if(!Number.isSafeInteger(declared)||declared<0||declared>binLength||binLength-declared>3)throw Error('Buffer GLB inválido');
  if((json.bufferViews||[]).length>20000||(json.accessors||[]).length>20000)throw Error('Demasiados atributos');
  for(const view of json.bufferViews||[]){
    const start=view.byteOffset??0;
    if(view.buffer!==0||!Number.isSafeInteger(start)||start<0||!Number.isSafeInteger(view.byteLength)||view.byteLength<0||start+view.byteLength>declared)throw Error('Vista de buffer inválida');
  }
  let elements=0;
  for(const accessor of json.accessors||[]){
    if(!Number.isSafeInteger(accessor.count)||accessor.count<1||accessor.count>2e6||(elements+=accessor.count)>12e6)throw Error('Presupuesto de atributos excedido');
  }
  // Reject invalid child references, cycles and deep hierarchies before loading.
  const visiting=new Set(),done=new Set();
  function visit(index,depth){
    if(!Number.isInteger(index)||index<0||index>=json.nodes.length||depth>128||visiting.has(index))throw Error('Jerarquía GLB inválida');
    if(done.has(index))return;visiting.add(index);
    const children=json.nodes[index].children??[];
    if(!Array.isArray(children))throw Error('Jerarquía GLB inválida');
    for(const child of children)visit(child,depth+1);
    visiting.delete(index);done.add(index);
  }
  json.nodes.forEach((_,i)=>visit(i,0));
  return json;
}
export async function fetchGLB(url,signal){
  const res=await fetch(url,{signal,credentials:'same-origin',redirect:'error'});
  if(!res.ok||!res.body)throw Error('No se pudo cargar el modelo');
  if(Number(res.headers.get('content-length'))>MAX_GLB)throw Error('Modelo demasiado grande');
  const reader=res.body.getReader(),chunks=[];let total=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>MAX_GLB)throw Error('Modelo demasiado grande');chunks.push(value);}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
  const data=new Uint8Array(total);let offset=0;for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.length;}
  inspectGLB(data.buffer);return data.buffer;
}
export function mapNodes(root,catalog){
  const byName=new Map();
  root.traverse(n=>{if(n.name){const a=byName.get(n.name)||[];a.push(n);byName.set(n.name,a);}});
  const get=name=>{const a=byName.get(name);if(a?.length!==1)throw Error('Nodo ausente o ambiguo: '+name);return a[0];};
  const floors=new Map(catalog.floors.map(f=>[f.id,get(f.node)])),units=new Map(catalog.units.map(u=>[u.id,get(u.node)]));
  const parent=[...floors.values()][0].parent;
  if(!parent||[...floors.values()].some(n=>n.parent!==parent))throw Error('Las plantas no son hermanas');
  // World axes of the floor parent must be aligned with the catalog's Y-up convention.
  parent.updateWorldMatrix(true,false);
  const m=parent.matrixWorld.elements, eps=1e-5;
  if([m[0]-1,m[5]-1,m[10]-1,m[1],m[2],m[4],m[6],m[8],m[9]].some(x=>Math.abs(x)>eps))throw Error('Transformación de plantas no admitida');
  const unitNodes=new Set(units.values());
  for(const u of catalog.units){const n=units.get(u.id);let p=n.parent;while(p&&p!==floors.get(u.floorId)){if(unitNodes.has(p))throw Error('Unidades anidadas');p=p.parent;}if(!p)throw Error('Unidad fuera de su planta: '+u.id);let mesh=false;n.traverse(x=>{if(x.isMesh)mesh=true;});if(!mesh)throw Error('Unidad sin mallas: '+u.id);}
  return {floors,units};
}
