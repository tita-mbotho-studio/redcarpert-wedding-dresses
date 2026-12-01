import test from 'node:test';
import assert from 'node:assert/strict';
import {OWNER_ID,authorizeMainRelease,validateManualRequest} from '../scripts/lib/release-request.mjs';
const source='a'.repeat(40),context={source,main:source,checkout:source,ref:'refs/heads/main',event:'push'};
test('normal main merges and pushes may automatically deploy, including repeat runs',()=>{
 assert.deepEqual(authorizeMainRelease(context),{source,candidateRun:''});
 assert.deepEqual(authorizeMainRelease({...context,attempt:2}),{source,candidateRun:''});
});
test('feature refs, stale source, mismatched checkout and other events cannot publish',()=>{
 for(const bad of [{ref:'refs/heads/feature'},{main:'b'.repeat(40)},{checkout:'b'.repeat(40)},{event:'pull_request'},{event:'issue_comment'}])
  assert.throws(()=>authorizeMainRelease({...context,...bad}));
});
test('owner manual dispatch supports a repeat and optional candidate',()=>{
 const manual={...context,event:'workflow_dispatch',actorId:String(OWNER_ID),triggeringActor:'tita-mbotho-studio',candidateRun:'12345'};
 assert.deepEqual(authorizeMainRelease(manual),{source,candidateRun:'12345'});
 assert.throws(()=>authorizeMainRelease({...manual,actorId:'1'}));
 assert.throws(()=>authorizeMainRelease({...manual,triggeringActor:'other'}));
 assert.throws(()=>validateManualRequest(source,'bad'));
});
