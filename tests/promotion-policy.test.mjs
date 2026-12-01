import test from 'node:test';
import assert from 'node:assert/strict';
import {OWNER_ID} from '../scripts/lib/release-request.mjs';
import {assertTrustedRun,assertQualification,assertCandidateSource,candidateRuns,QUALIFICATION_VERSION} from '../scripts/lib/promotion-policy.mjs';
const repo='owner/repo',owner={id:OWNER_ID},sourceSha='a'.repeat(40),sourceTree='b'.repeat(40);
const run={id:1,path:'.github/workflows/verify.yml',repository:{full_name:repo},head_repository:{full_name:repo},status:'completed',conclusion:'success',event:'issue_comment',actor:owner,triggering_actor:owner,run_attempt:1};
const job={name:'verify',conclusion:'success'};
test('promotion trusts only the owner-authorized successful verification workflow',()=>{
 assert.doesNotThrow(()=>assertTrustedRun(run,job,repo,1));
 for(const bad of [{...run,path:'.github/workflows/benchmark.yml'},{...run,conclusion:'failure'},{...run,actor:{id:1}},{...run,triggering_actor:{id:1}},{...run,head_repository:{full_name:'fork/repo'}},{...run,event:'push'}])assert.throws(()=>assertTrustedRun(bad,job,repo,1));
 assert.throws(()=>assertTrustedRun(run,{...job,conclusion:'skipped'},repo,1));
});
test('promotion requires exact qualified source tree, environment, full coverage and artifact inventory',()=>{
 const expected={sourceTree,origin:'https://example.com',base:'/',year:'2026',node:'v24.1.0',npm:'11.1.0',platform:'linux',arch:'x64',lockSha256:'lock',runId:'1',runAttempt:'1'};
 const snapshot={sha256:'digest',files:[{path:'index.html',bytes:10,sha256:'file'}]};
 const manifest={...snapshot,commit:sourceSha,origin:expected.origin,base:expected.base};
 const metadata={...expected,version:QUALIFICATION_VERSION,sourceSha,mode:'full',artifactSha256:snapshot.sha256};
 const marker={sourceSha,sourceTree,mode:'full',origin:expected.origin,base:expected.base};
 assert.doesNotThrow(()=>assertQualification(metadata,expected,manifest,snapshot,marker));
 for(const bad of [{...metadata,mode:'fast'},{...metadata,sourceTree:'c'.repeat(40)},{...metadata,year:'2027'},{...metadata,node:'v25'},{...metadata,artifactSha256:'wrong'},{...metadata,runAttempt:'2'}])assert.throws(()=>assertQualification(bad,expected,manifest,snapshot,marker));
 assert.throws(()=>assertQualification(metadata,expected,manifest,{...snapshot,sha256:'wrong'},marker));
 assert.throws(()=>assertQualification(metadata,expected,manifest,snapshot,{...marker,sourceTree:'c'.repeat(40)}));
});

test('automatic candidate selection requires a successful same-repository owner PR run bound to the merged head',()=>{
 const pr={...run,event:'pull_request',head_sha:sourceSha,created_at:'2026-12-01T12:00:00Z',pull_requests:[{number:24,head:{sha:sourceSha}}]};
 assert.doesNotThrow(()=>assertTrustedRun(pr,job,repo,1));
 assert.deepEqual(candidateRuns([pr,{...pr,id:2,actor:{id:1}},{...pr,id:3,head_repository:{full_name:'fork/repo'}},{...pr,id:4,conclusion:'failure'}],repo,[sourceSha],[24]),[pr]);
 assert.deepEqual(candidateRuns([pr],repo,['c'.repeat(40)],[24]),[]);
 const metadata={sourceSha:'d'.repeat(40)};
 assert.doesNotThrow(()=>assertCandidateSource(pr,metadata,{parents:[{sha:sourceSha}]}));
 assert.throws(()=>assertCandidateSource(pr,metadata,{parents:[{sha:'e'.repeat(40)}]}));
 assert.throws(()=>assertCandidateSource({...pr,event:'workflow_dispatch'},metadata,{parents:[{sha:sourceSha}]}));
});
