import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createTour} from '../src/tour.mjs';
test('tour iterates rooms, wraps, stops pending work and handles an empty floor',()=>{
 let next,active=[],list=[{id:'one'},{id:'two'}],cancelled=0;
 const tour=createTour({rooms:()=>list,select:id=>active.push(id),schedule:fn=>(next=fn,1),cancel:()=>cancelled++});
 tour.start();next();next();assert.deepEqual(active,['one','two','one']);
 tour.stop();assert.equal(cancelled,1);assert.equal(tour.running,false);
 list=[];tour.start();assert.equal(tour.running,false);
});
test('selection may stop a tour without scheduling another callback',()=>{
 let scheduled=0,tour;
 tour=createTour({rooms:()=>[{id:'one'}],select:()=>tour.stop(),schedule:()=>scheduled++});
 tour.start();assert.equal(scheduled,0);
});
