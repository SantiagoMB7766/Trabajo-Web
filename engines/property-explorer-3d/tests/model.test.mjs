import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { exportDemo } from '../../../scripts/demo-model.mjs';
import { catalog } from '../src/catalog.mjs';
import { layoutFor } from '../src/layout.mjs';
import { inspectGLB,mapNodes,MAX_GLB } from '../src/glb.mjs';
test('layout dimensions, room count and nominal area match catalogue',()=>{
  for(const u of catalog.units){const layout=layoutFor(u.rooms);assert.equal(layout.spaces.filter(r=>r.kind==='bed').length,u.rooms);assert.equal(layout.area,u.area);assert.ok(layout.walls.every(w=>w.x1>=0&&w.x2<=layout.w&&w.z1>=0&&w.z2<=layout.d));}
});
test('export, inspect, import and map the original GLB',async()=>{
  const buffer=await exportDemo();assert.ok(buffer.byteLength<MAX_GLB);const json=inspectGLB(buffer);assert.ok(json.meshes.length>16);
  const {scene}=await new GLTFLoader().parseAsync(buffer,'');const map=mapNodes(scene,catalog);assert.equal(map.floors.size,4);assert.equal(map.units.size,16);
  const original=map.units.get('u1');assert.ok(original.children.some(n=>n.userData.role==='shell'));assert.ok(original.children.some(n=>n.userData.role==='inside'));
  const box=new T.Box3().setFromObject(original);assert.ok(box.getSize(new T.Vector3()).x>8);
  scene.traverse(n=>{n.geometry?.dispose();n.material?.dispose?.();});
});
test('mapping rejects ambiguous node names and incorrect unit hierarchy',()=>{
  const floor=new T.Group();floor.name='floor';const unit=new T.Group();unit.name='unit';unit.add(new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial()));const root=new T.Group();root.add(floor);floor.add(unit);
  const c={floors:[{id:'f',node:'floor'}],units:[{id:'u',node:'unit',floorId:'f'}]};
  assert.equal(mapNodes(root,c).units.get('u'),unit);
  const duplicate=new T.Group();duplicate.name='unit';root.add(duplicate);assert.throws(()=>mapNodes(root,c));root.remove(duplicate);root.add(unit);assert.throws(()=>mapNodes(root,c));
});
