import test from 'node:test';
import assert from 'node:assert/strict';
import {forecastState, observationRange} from '../src/observations.js';

test('cached or expired predictions never become current on their own',()=>{
 const p={point:0,lower:0,upper:1,validUntil:121};
 assert.equal(forecastState(p,true,120),'cached');
 assert.equal(forecastState(p,false,120),'current');
 assert.equal(forecastState(p,false,121),'expired');
 assert.equal(forecastState({...p,lower:null},false,120),'missing');
});
test('the latest tied peak wins, including zero and midnight',()=>{
 assert.equal(observationRange([]),null);
 const range=observationRange([{count:0,minute:'2026-01-01T23:58'},{count:4,minute:'2026-01-01T23:59'},{count:4,minute:'2026-01-02T00:00'}]);
 assert.equal(range.first,'2026-01-01 23:58 · 0 条');
 assert.equal(range.peak,'2026-01-02 00:00 · 4 条');
});
