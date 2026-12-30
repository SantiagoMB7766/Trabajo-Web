import {test} from 'node:test';
import assert from 'node:assert/strict';
import {residenceIndex} from '../src/residence.mjs';

function fixture() {
  const floors = ['base','top'].map(id => ({id, node:'floor_'+id}));
  const levels = floors.map(({id}) => ({
    id, floorId:id, node:'level_'+id, rooms:[{id:'landing'}]
  }));
  return {version:2, id:'demo', building:'block', source:'synthetic',
    floors, modelUrl:'models/demo.glb', units:[{id:'home', levels}]};
}
test('one residence spans two physical floors', () => {
  const {locate} = residenceIndex(fixture());
  assert.equal(locate('home','base').unitId, locate('home','top').unitId);
  assert.equal(locate('home','top','landing').room.id,'landing');
  assert.equal(locate('home','top','unknown').room,null);
  assert.equal(locate('other','base'),null);
});
test('single-level units can share a floor', () => {
  const data = fixture();
  const part = data.units[0].levels.pop();
  data.units.push({id:'flat',levels:[{...part,floorId:'base'}]});
  assert.equal(residenceIndex(data).locate('flat','base').level.node,'level_top');
});
test('reject ambiguous nodes, missing references and remote models', () => {
  for (const change of [
    p => p.units[0].levels[1].node = 'floor_top',
    p => p.units[0].levels[1].floorId = 'void',
    p => p.units[0].levels[1].rooms.push({id:'landing'}),
    p => p.units[0].levels = [],
    p => p.modelUrl = 'https://example.org/a.glb',
    p => p.modelUrl = '../a.glb'
  ]) {
    const data = fixture();
    change(data);
    assert.throws(() => residenceIndex(data));
  }
});
