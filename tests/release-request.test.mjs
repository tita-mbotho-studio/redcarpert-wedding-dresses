import test from 'node:test';
import assert from 'node:assert/strict';
import {OWNER_ID,authorizeComment,parseReleaseRequest,validateManualRequest} from '../scripts/lib/release-request.mjs';
const source='a'.repeat(40),repo='tita-mbotho-studio/redcarpert-wedding-dresses';
const event={action:'created',comment:{user:{id:OWNER_ID},body:'/deploy-redcarpert '+source+' 12345'},issue:{number:22,pull_request:{}},repository:{full_name:repo}};
const context={actorId:String(OWNER_ID),attempt:'1',repository:repo,main:source};
const pr={number:22,state:'closed',merged:true,merge_commit_sha:source,base:{ref:'main',repo:{full_name:repo}},head:{sha:source,repo:{full_name:repo}}};
test('only the repository owner can request the exact current merged source',()=>{
 assert.deepEqual(authorizeComment(event,context,pr,'deploy'),{source,candidateRun:'12345'});
 for(const bad of [{...context,actorId:'1'},{...context,attempt:'2'},{...context,main:'b'.repeat(40)}])assert.throws(()=>authorizeComment(event,bad,pr,'deploy'));
 for(const bad of [{...pr,merged:false},{...pr,merge_commit_sha:'b'.repeat(40)},{...pr,head:{repo:{full_name:'fork/repo'}}}])assert.throws(()=>authorizeComment(event,context,bad,'deploy'));
 assert.throws(()=>authorizeComment({...event,comment:{...event.comment,user:{id:1}}},context,pr,'deploy'));
 assert.throws(()=>authorizeComment({...event,action:'edited'},context,pr,'deploy'));
 assert.throws(()=>authorizeComment({...event,issue:{number:22}},context,pr,'deploy'));
});
test('verification must name the current open same-repository PR head',()=>{
 const request={...event,comment:{...event.comment,body:'/verify-redcarpert '+source}};
 assert.equal(authorizeComment(request,context,{...pr,state:'open'},'verify').source,source);
 assert.throws(()=>authorizeComment(request,context,pr,'verify'));
 assert.throws(()=>authorizeComment(request,context,{...pr,state:'open',head:{...pr.head,sha:'b'.repeat(40)}},'verify'));
 for(const body of ['/deploy-redcarpert main','/deploy-redcarpert '+source+' 0','/deploy-redcarpert '+source+'\nother','/deploy-redcarpert '+source+' 1; echo foo'])assert.throws(()=>parseReleaseRequest(body,'deploy'));
 assert.throws(()=>validateManualRequest(source,'bad'));
});
