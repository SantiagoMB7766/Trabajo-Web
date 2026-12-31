import { cp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { exportDemo } from './demo-model.mjs';
import {layoutFor} from '../engines/property-explorer-3d/src/layout.mjs';
import { catalog } from '../engines/property-explorer-3d/src/catalog.mjs';
const root = resolve(import.meta.dirname, '..');
const out = resolve(root, 'dist');
const pkg = resolve(root, 'node_modules/three');
const src = resolve(root, 'engines/property-explorer-3d/src');
await rm(out, { recursive: true, force: true });
await cp(src, out, { recursive: true });
// Explicit, reviewed dependency graph for r180. Exporter is build-only.
const modules=['build/three.module.js','build/three.core.js','examples/jsm/controls/OrbitControls.js','examples/jsm/loaders/GLTFLoader.js','examples/jsm/utils/BufferGeometryUtils.js','LICENSE'];
for(const file of modules){const target=resolve(out,'vendor/three',file);await mkdir(dirname(target),{recursive:true});await cp(resolve(pkg,file),target);}
await rm(resolve(out,'geometry.mjs'));
await rm(resolve(out,'furniture.mjs'));
await mkdir(resolve(out,'models'),{recursive:true});
const model=await exportDemo();await writeFile(resolve(out,catalog.modelUrl),new Uint8Array(model));
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels={available:'Disponible',reserved:'Reservada',sold:'Vendida',unknown:'Sin confirmar'};
const rows=catalog.units.map(u=>'<li>'+escape(u.ref)+' · '+escape(u.area)+' m² · '+escape(u.rooms)+' dormitorios · '+escape(labels[u.status])+'</li>').join('');
const html=await readFile(resolve(out,'index.html'),'utf8');
if(!html.includes('<!--STATIC_CATALOG-->'))throw Error('Marcador de catálogo ausente');
await writeFile(resolve(out,'index.html'),html.replace('<!--STATIC_CATALOG-->','<ul>'+rows+'</ul>'));
const bytes=await Promise.all(modules.map(f=>stat(resolve(out,'vendor/three',f))));
console.log('Build estático: modelo '+model.byteLength+' bytes; dependencias locales '+bytes.reduce((a,b)=>a+b.size,0)+' bytes.');

const housingFolder=resolve(out,'projects/patio-example');await mkdir(housingFolder,{recursive:true});
await writeFile(resolve(housingFolder,'model.glb'),new Uint8Array(model));
const housing={version:1,id:'patio-example',title:'Patio Norte',source:'synthetic',model:{path:'model.glb',reviewed:true},
 floors:catalog.floors.map(f=>({...f,elevation:f.level*3.2})),
 units:catalog.units.map(u=>({id:u.id,label:'Vivienda '+u.ref,kind:'unit',areaText:u.area+' m² conceptuales',
 levels:[{id:u.id,node:u.node,floorId:u.floorId,rooms:layoutFor(u.rooms).spaces.map(r=>({id:r.id,label:r.label,areaText:r.area+' m² conceptuales',polygon:[[r.x,r.z],[r.x+r.w,r.z],[r.x+r.w,r.z+r.d],[r.x,r.z+r.d]]}))}]}))};
await writeFile(resolve(housingFolder,'project.json'),JSON.stringify(housing,null,2));

const duplex=housing.units.find(u=>u.id==='u1'),upper=housing.units.find(u=>u.id==='u5');
duplex.label='Dúplex de ejemplo';duplex.levels.push(...upper.levels);housing.units=housing.units.filter(u=>u.id!=='u5');
await writeFile(resolve(housingFolder,'project.json'),JSON.stringify(housing,null,2));
