import test from 'node:test';
import assert from 'node:assert/strict';
import {provisionBrowser} from '../scripts/lib/browser-provisioning.mjs';
function fixture({failures=0,downloadError=false,repairError=false}={}){
 const calls=[];
 const options={
  installBrowser:async()=>{calls.push('browser');if(downloadError)throw Error('download failed');},
  probe:async()=>{calls.push('probe');if(failures-->0)throw Error('missing runtime');},
  installDependencies:async()=>{calls.push('repair');if(repairError)throw Error('repair failed');},
  log:()=>{},
 };
 return {calls,options};
}
test('usable runtime never calls OS package installer',async()=>{
 const {calls,options}=fixture();
 assert.equal(await provisionBrowser(options),'existing-runtime');
 assert.deepEqual(calls,['browser','probe']);
});
test('missing runtime triggers one repair and mandatory second probe',async()=>{
 const {calls,options}=fixture({failures:1});
 assert.equal(await provisionBrowser(options),'repaired-runtime');
 assert.deepEqual(calls,['browser','probe','repair','probe']);
});
test('failed browser download is not misdiagnosed as missing OS packages',async()=>{
 const {calls,options}=fixture({downloadError:true});
 await assert.rejects(provisionBrowser(options),/download failed/);
 assert.deepEqual(calls,['browser']);
});
test('persistent runtime failure stops the release',async()=>{
 const {calls,options}=fixture({failures:2});
 await assert.rejects(provisionBrowser(options),/missing runtime/);
 assert.deepEqual(calls,['browser','probe','repair','probe']);
});
test('failed dependency repair stops the release',async()=>{
 const {calls,options}=fixture({failures:1,repairError:true});
 await assert.rejects(provisionBrowser(options),/repair failed/);
 assert.deepEqual(calls,['browser','probe','repair']);
});
