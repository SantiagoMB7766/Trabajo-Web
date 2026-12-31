import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateHousing,housingState,housingURL,renderCatalog,asset,documentURL} from '../src/housing.mjs';
const fixture=()=>({version:1,id:'project',title:'Example',source:'synthetic',model:{path:'model.glb',reviewed:true},floors:[{id:'lower',node:'floor_lower',label:'Baja',elevation:0},{id:'upper',node:'floor_upper',label:'Alta',elevation:3}],units:[{id:'home',label:'Casa',levels:['lower','upper'].map(f=>({id:'home-'+f,node:'part_'+f,floorId:f,rooms:[{id:'room',label:'Room',polygon:[[0,0],[4,0],[4,3],[0,3]]}]}))}]});
test('one home keeps identity through levels, URL and render parts',()=>{
 const p=validateHousing(fixture()),s=housingState(p,'?unit=home&level=upper&room=room&view=3d');
 assert.equal(s.unit.id,'home');assert.equal(s.level.id,'home-upper');assert.equal(s.view,'3d');
 const url=housingURL({...s,projectId:p.id},'https://example.org/housing.html');assert.equal(url.searchParams.get('level'),'upper');
 assert.equal(housingState(p,url.search).room.id,'room');assert.equal(renderCatalog(p,'https://example.org/projects/project/').units.length,2);
});
test('document-only projects keep 2D and do not invent a model',()=>{
 const p=fixture();p.model=null;p.source='documentary';p.floors.forEach(f=>f.elevation=null);p.units[0].levels[0].rooms=[];validateHousing(p);
 assert.equal(housingState(p,'?view=3d').view,'plan');
 assert.throws(()=>housingState(p,'?unit=absent'));assert.throws(()=>housingState(p,'?level=absent'));
});
test('reject ambiguous nodes, missing fields, remote assets and invalid coordinates',()=>{
 for(const change of [p=>p.id=undefined,p=>p.model.path='https://example.org/a.glb',p=>p.model.reviewed=false,p=>p.units[0].levels[1].node='floor_lower',p=>p.units[0].levels[1].floorId='absent',p=>p.units[0].levels[0].rooms[0].polygon=[[0,0],[0,0],[0,0]],p=>p.units[0].levels[0].rooms[0].id=undefined]){const p=fixture();change(p);assert.throws(()=>validateHousing(p));}
 assert.equal(asset('../x.glb','glb'),false);assert.equal(asset('x.svg.exe','svg|pdf'),false);
 assert.equal(documentURL('javascript:alert(1)'),false);assert.equal(documentURL('https://user:pass@example.org/a.pdf'),false);
});
