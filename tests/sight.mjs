import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const profile=vm.runInNewContext(readFileSync('src/sight.js','utf8').split(';(()=>')[0]+'\nsightProfile');
const test=(sample,areas=[])=>profile([0,0],[100,0],2,2,sample,areas);
assert.equal(test(()=>0).first,null);
assert.equal(test(([x])=>x===50?4:0).first.block,'Terrain');
assert.equal(test(()=>0,[[50,0,5,10]]).first.block,'Marked trees');
assert.equal(test(()=>0,[[50,0,5,10]]).first.t,0.45);
assert.equal(test(()=>0,[[50,8,5,10]]).first,null);
assert.equal(test(()=>0,[[50,0,5,1]]).first,null);
assert.equal(test(([x])=>x===50?NaN:0),null);
assert.equal(profile([0,0],[0,0],2,2,()=>0,[]),null);
console.log('Visibility profile, terrain, missing data, marked tree height and lateral clearance passed')
