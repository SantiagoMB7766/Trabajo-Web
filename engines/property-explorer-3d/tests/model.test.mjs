import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { exportDemo } from '../../../scripts/demo-model.mjs';
import { catalog } from '../src/catalog.mjs';
import { layoutFor } from '../src/layout.mjs';
import { frameOrthographic } from '../src/camera-fit.mjs';
import { inspectGLB,mapNodes,MAX_GLB } from '../src/glb.mjs';
test('layout dimensions, room count and nominal area match catalogue',()=>{
  for(const u of catalog.units){const layout=layoutFor(u.rooms);assert.equal(layout.spaces.filter(r=>r.kind==='bed').length,u.rooms);assert.equal(layout.area,u.area);assert.ok(layout.walls.every(w=>w.x1>=0&&w.x2<=layout.w&&w.z1>=0&&w.z2<=layout.d));}
});
test('export, inspect, import and map the original GLB',async()=>{
  const buffer=await exportDemo();assert.ok(buffer.byteLength<MAX_GLB);const json=inspectGLB(buffer);assert.ok(json.meshes.length>16);
  const {scene}=await new GLTFLoader().parseAsync(buffer,'');const map=mapNodes(scene,catalog);assert.equal(map.floors.size,4);assert.equal(map.units.size,16);
  const original=map.units.get('u1');assert.ok(original.children.some(n=>n.userData.role==='shell'));assert.ok(original.children.some(n=>n.userData.role==='inside'));
  for(const unit of catalog.units){
    const rooms=new Map();map.units.get(unit.id).traverse(n=>{if(n.userData.role==='room')rooms.set(n.userData.roomId,n);});
    assert.equal(rooms.size,layoutFor(unit.rooms).spaces.length);
    for(const room of layoutFor(unit.rooms).spaces){
      const node=rooms.get(room.id);assert.ok(node,unit.id+'/'+room.id);
      const box=new T.Box3().setFromObject(node);assert.ok(box.getSize(new T.Vector3()).length()>1);
    }
  }
  const box=new T.Box3().setFromObject(original);assert.ok(box.getSize(new T.Vector3()).x>8);
  scene.traverse(n=>{n.geometry?.dispose();n.material?.dispose?.();});
});
test('mapping rejects ambiguous node names and incorrect unit hierarchy',()=>{
  const floor=new T.Group();floor.name='floor';const unit=new T.Group();unit.name='unit';unit.add(new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial()));const root=new T.Group();root.add(floor);floor.add(unit);
  const c={floors:[{id:'f',node:'floor'}],units:[{id:'u',node:'unit',floorId:'f'}]};
  assert.equal(mapNodes(root,c).units.get('u'),unit);
  const duplicate=new T.Group();duplicate.name='unit';root.add(duplicate);assert.throws(()=>mapNodes(root,c));root.remove(duplicate);root.add(unit);assert.throws(()=>mapNodes(root,c));
});

test('every apartment has kitchen, terrace and non-overlapping rooms',()=>{
  for(const count of [2,3]){
    const l=layoutFor(count);
    assert.ok(l.spaces.some(r=>r.kind==='kitchen'));
    assert.ok(l.spaces.some(r=>r.external&&r.kind==='terrace'));
    const indoor=l.spaces.filter(r=>!r.external);
    assert.ok(Math.abs(indoor.reduce((n,r)=>n+r.w*r.d,0)-l.w*l.d)<1e-8);
    for(let i=0;i<indoor.length;i++)for(let j=i+1;j<indoor.length;j++){
      const a=indoor[i],b=indoor[j],overlapX=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x),overlapZ=Math.min(a.z+a.d,b.z+b.d)-Math.max(a.z,b.z);
      assert.ok(overlapX<=1e-8||overlapZ<=1e-8,a.id+'/'+b.id);
    }
    for(const r of l.spaces)for(const f of r.furniture){
      assert.ok(f.w>0&&f.d>0&&f.x>=r.x-1e-8&&f.z>=r.z-1e-8&&f.x+f.w<=r.x+r.w+1e-8&&f.z+f.d<=r.z+r.d+1e-8,r.id+'/'+f.kind);
    }
  }
});

test('orthographic camera frames every box corner at mobile and desktop aspect ratios',()=>{
  const b=new T.Box3(new T.Vector3(-4,.2,-3),new T.Vector3(6,3,5)),camera=new T.OrthographicCamera();
  for(const aspect of [.4,.75,1,1.8,2.4]){
    frameOrthographic(camera,b,aspect,new T.Vector3(1,1.7,1));
    for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){
      const p=new T.Vector3(x,y,z).project(camera);
      assert.ok(Math.abs(p.x)<=1/1.14+1e-6&&Math.abs(p.y)<=1/1.14+1e-6&&p.z>=-1&&p.z<=1);
    }
  }
});
