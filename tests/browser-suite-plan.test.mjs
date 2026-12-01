import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import {browserPlan,browserScripts,workerCount} from '../scripts/lib/browser-suite.mjs';
test('all existing browser scripts run exactly once in both modes',()=>{
 const expected=readdirSync('scripts').filter(name=>/^browser-.*\.mjs$/.test(name)).map(name=>'scripts/'+name).sort();
 assert.deepEqual([...browserScripts].sort(),expected);
 for(const mode of ['fast','full'])assert.deepEqual(browserPlan(mode).map(entry=>entry.script).sort(),expected);
});
test('full mode preserves exhaustive PageFlip traversal; fast mode is explicit',()=>{
 for(const [mode,arg] of [['full','--exhaustive'],['fast','--representative']]){
  const plan=browserPlan(mode);
  assert.deepEqual(plan.find(e=>e.script.endsWith('/browser-lookbook-enhanced.mjs')).args,[arg]);
  assert.deepEqual(plan.find(e=>e.script.endsWith('/browser-check.mjs')).args,[arg]);
  assert(plan.filter(e=>!/\/browser-(lookbook-enhanced|check)\.mjs$/.test(e.script)).every(e=>e.args.length===0));
 }
 assert.throws(()=>browserPlan('unknown'));
 for(const n of [0,5,1.5,'bad'])assert.throws(()=>workerCount(n));
 assert.equal(workerCount('2'),2);
});
