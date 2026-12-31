import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {validateHousing} from '../src/housing.mjs';
const python=process.platform==='win32'?'py':'python3';const available=spawnSync(python,['--version']).status===0;
test('SVG plan prepares a draft and builds calibrated geometry only after review',{skip:!available},()=>{
 const dir=mkdtempSync(join(tmpdir(),'plan-test-'));
 try{
  const prepare=spawnSync(python,['tools/prepare_plan.py','fixtures/plan.svg','--out',join(dir,'draft')],{cwd:resolve(import.meta.dirname,'..'),encoding:'utf8'});assert.equal(prepare.status,0,prepare.stderr);
  let result=spawnSync(python,['tools/build_housing.py',join(dir,'draft/draft.json'),'--out',join(dir,'bad')],{cwd:resolve(import.meta.dirname,'..'),encoding:'utf8'});assert.notEqual(result.status,0);
  result=spawnSync(python,['tools/build_housing.py','fixtures/reviewed.json','--out',join(dir,'built')],{cwd:resolve(import.meta.dirname,'..'),encoding:'utf8'});assert.equal(result.status,0,result.stderr);
  const project=validateHousing(JSON.parse(readFileSync(join(dir,'built/project.json'))));assert.equal(project.units[0].levels[0].rooms.length,4);assert.equal(project.units[0].levels[0].openings.length,3);
  const bytes=readFileSync(join(dir,'built/model.glb'));assert.equal(bytes.readUInt32LE(0),0x46546c67);assert.ok(bytes.length<1024*1024);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
