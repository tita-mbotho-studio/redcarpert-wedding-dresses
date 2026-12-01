import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import {browserPlan,browserScripts,workerCount,taskPlan,taskName,shardPlan,splitWidths,selectedWidths} from '../scripts/lib/browser-suite.mjs';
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

test('split tasks preserve every script, viewport and coverage mode with unique reports',()=>{
 for(const mode of ['full','fast']){
  const plan=taskPlan(mode,true);
  assert.equal(plan.length,25);
  assert.equal(new Set(plan.map(taskName)).size,plan.length);
  for(const entry of browserPlan(mode)){
   const actual=plan.filter(task=>task.script===entry.script);
   const expected=splitWidths[entry.script]?.map(w=>[...entry.args,'--width='+w])??[entry.args];
   assert.deepEqual(actual.map(task=>task.args),expected);
  }
  assert.deepEqual([1,2,3].flatMap(i=>shardPlan(plan,i,3)).map(taskName).sort(),plan.map(taskName).sort());
 }
 assert.deepEqual(selectedWidths(['--exhaustive','--width=390'],[1440,768,390],['--exhaustive']),[390]);
 assert.throws(()=>selectedWidths(['--width=999'],[390]));
 assert.throws(()=>selectedWidths(['--width=390','--width=390'],[390]));
 assert.throws(()=>shardPlan(taskPlan('full'),4,3));
});

test('acceleration is opt-in, full-only and confined to the enhanced lookbook traversal',()=>{
 const plan=taskPlan('full',true,true);
 assert.equal(plan.length,25);
 assert.equal(plan.filter(e=>e.args.includes('--accelerated')).length,3);
 assert(plan.filter(e=>e.args.includes('--accelerated')).every(e=>e.script.endsWith('/browser-lookbook-enhanced.mjs')));
 assert.throws(()=>taskPlan('fast',true,true));
 assert(taskPlan('full',true).every(e=>!e.args.includes('--accelerated')));
});
