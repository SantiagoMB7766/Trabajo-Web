import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,validateCatalog} from '../src/catalog.mjs';
import {initialState,matches,transition,readURL,writeURL} from '../src/state.mjs';
import {inspectGLB} from '../src/glb.mjs';
const clone=()=>structuredClone(catalog);
test('valid synthetic fixture',()=>{assert.equal(validateCatalog(catalog).units.length,16);});
test('reject duplicate node',()=>{const c=clone();c.units[1].node=c.units[0].node;assert.throws(()=>validateCatalog(c));});
test('reject missing floor',()=>{const c=clone();c.units[0].floorId='missing';assert.throws(()=>validateCatalog(c));});
test('reject invalid price, status and area',()=>{for(const [key,value] of [['price',-1],['status','free'],['area',NaN]]){const c=clone();c.units[0][key]=value;assert.throws(()=>validateCatalog(c));}});
test('reject remote or traversal model URLs',()=>{for(const url of ['https://example.com/a.glb','models/../a.glb','//example.com/a.glb']){const c=clone();c.modelUrl=url;assert.throws(()=>validateCatalog(c));}});
test('reject synthetic data in commercial project',()=>{const c=clone();c.demo=false;assert.throws(()=>validateCatalog(c));});
test('filter clears incompatible selection',()=>{let s=transition(catalog,initialState,{type:'select',id:'u1'});s=transition(catalog,s,{type:'filter',key:'floor',value:'f2'});assert.equal(s.selected,null);assert.equal(catalog.units.filter(u=>matches(u,s)).length,4);});
test('selection cannot bypass active filter',()=>{const s=transition(catalog,initialState,{type:'filter',key:'floor',value:'f2'});assert.equal(transition(catalog,s,{type:'select',id:'u1'}),s);});
test('ignore malformed actions',()=>{assert.equal(transition(catalog,initialState,{type:'filter',key:'__proto__',value:'all'}),initialState);assert.equal(transition(catalog,initialState,{type:'select',id:'missing'}),initialState);});
test('comparison capped and toggles',()=>{let s=initialState;for(let i=1;i<=5;i++)s=transition(catalog,s,{type:'save',id:'u'+i});assert.deepEqual(s.saved,['u1','u2','u3','u4']);s=transition(catalog,s,{type:'save',id:'u1'});assert.equal(s.saved.length,3);assert.equal(initialState.saved.length,0);});
function glb(json){const b=Buffer.from(JSON.stringify(json)),pad=(4-b.length%4)%4,len=b.length+pad,buf=Buffer.alloc(12+8+len+8+4);buf.writeUInt32LE(0x46546c67,0);buf.writeUInt32LE(2,4);buf.writeUInt32LE(buf.length,8);buf.writeUInt32LE(len,12);buf.writeUInt32LE(0x4e4f534a,16);b.copy(buf,20);buf.fill(32,20+b.length,20+len);buf.writeUInt32LE(4,20+len);buf.writeUInt32LE(0x004e4942,24+len);return Uint8Array.from(buf).buffer;}
const minimal={asset:{version:'2.0'},nodes:[],meshes:[],buffers:[{byteLength:4}]};
test('GLB container profile',()=>{assert.equal(inspectGLB(glb(minimal)).asset.version,'2.0');});
test('GLB rejects external resource',()=>{assert.throws(()=>inspectGLB(glb({...minimal,images:[{uri:'https://example.com/image.png'}]})));});
test('GLB rejects extensions and corrupt headers',()=>{assert.throws(()=>inspectGLB(glb({...minimal,extensionsRequired:['KHR_draco_mesh_compression']})));assert.throws(()=>inspectGLB(new ArrayBuffer(24)));});

test('budget and area filters',()=>{let s=transition(catalog,initialState,{type:'filter',key:'budget',value:String(catalog.units[0].price)});assert.ok(catalog.units.filter(u=>matches(u,s)).every(u=>u.price<=catalog.units[0].price));s=transition(catalog,s,{type:'filter',key:'area',value:'74'});assert.equal(catalog.units.filter(u=>matches(u,s)).length,0);});
test('URL filters and selection round trip',()=>{const s=readURL(catalog,'?floor=f1&unit=u5');assert.equal(s.selected,'u5');assert.equal(writeURL(catalog,s,'https://example.test/').search,'?floor=f1&unit=u5');assert.equal(readURL(catalog,'?floor=f1&unit=u1').selected,null);});
test('selection opens apartment, building toggle preserves reference',()=>{assert.equal(transition(catalog,initialState,{type:'interior'}),initialState);let s=transition(catalog,initialState,{type:'select',id:'u1'});assert.equal(s.interior,true);s=transition(catalog,s,{type:'room',id:'bed1'});assert.equal(s.room,'bed1');s=transition(catalog,s,{type:'select',id:'u2'});assert.equal(s.interior,true);assert.equal(s.room,null);s=transition(catalog,s,{type:'interior'});assert.equal(s.interior,false);assert.equal(s.selected,'u2');s=transition(catalog,s,{type:'select',id:'u2'});assert.equal(s.interior,true);});
test('GLB rejects cyclic node hierarchy and invalid buffer range',()=>{assert.throws(()=>inspectGLB(glb({...minimal,nodes:[{children:[0]}]})));assert.throws(()=>inspectGLB(glb({...minimal,bufferViews:[{buffer:0,byteOffset:4,byteLength:4}]})));});

test('room and view links survive history and reject invalid room',()=>{
  let s=readURL(catalog,'?unit=u2&room=bed3&view=plan');assert.equal(s.room,'bed3');assert.equal(s.view,'plan');assert.equal(s.interior,true);
  assert.equal(writeURL(catalog,s,'https://example.test/').search,'?unit=u2&room=bed3&view=plan');
  assert.equal(readURL(catalog,'?unit=u1&room=bed3').room,null);
  s=transition(catalog,s,{type:'filter',key:'floor',value:'f2'});assert.equal(s.room,null);assert.equal(s.interior,false);assert.equal(s.view,'axon');
});
test('building URL with selected apartment does not silently reopen interior',()=>{
  const s=readURL(catalog,'?unit=u2&mode=building&room=bed3&view=plan');assert.equal(s.interior,false);assert.equal(s.room,null);assert.equal(s.view,'axon');
  assert.equal(writeURL(catalog,s,'https://example.test/').search,'?unit=u2&mode=building');
});
