import test from 'node:test';
import assert from 'node:assert/strict';
import {releaseBaseline,modeForRelease,RELEASE_POLICY_VERSION} from '../scripts/lib/release-policy.mjs';
import {OWNER_ID} from '../scripts/lib/release-request.mjs';
const sha='a'.repeat(40),tree='c'.repeat(40),config={origin:'https://example.com',base:'/',runTree:tree,publishedTree:tree};
const marker={policyVersion:RELEASE_POLICY_VERSION,sourceSha:sha,sourceTree:tree,origin:config.origin,base:config.base,mode:'full'};
const run={head_sha:sha,event:'workflow_dispatch',head_branch:'main',conclusion:'success',actor:{id:OWNER_ID}};
const job={name:'deploy',conclusion:'success'};
test('only matching live source tree and successful permanent deployment may qualify as baseline',()=>{
 assert.equal(releaseBaseline(marker,run,job,config),sha);
 assert.equal(releaseBaseline(marker,{...run,event:'push',actor:{id:1}},job,config),sha);
 for(const invalid of [null,{...marker,policyVersion:1},{...marker,sourceSha:'bad'},{...marker,sourceTree:'b'.repeat(40)},{...marker,base:'/other/'},{...marker,mode:'unknown'}])assert.equal(releaseBaseline(invalid,run,job,config),null);
 for(const invalid of [{...run,event:'pull_request'},{...run,head_branch:'feature'},{...run,conclusion:'failure'},{...run,actor:{id:1}}])assert.equal(releaseBaseline(marker,invalid,job,config),null);
 assert.equal(releaseBaseline(marker,run,{...job,conclusion:'skipped'},config),null);
 assert.equal(releaseBaseline(marker,run,job,{...config,publishedTree:'d'.repeat(40)}),null);
 assert.equal(releaseBaseline(marker,{...run,head_sha:'b'.repeat(40),event:'issue_comment'},job,config),'b'.repeat(40),'promoted source tree is identical to approved merge');
});
test('automatic release may use fast only for trusted safe content changes',()=>{
 assert.equal(modeForRelease('auto',sha,['src/data/client-reviews.json']),'fast');
 assert.equal(modeForRelease('full',sha,['src/data/client-reviews.json']),'full');
 assert.equal(modeForRelease('auto',null,['src/data/client-reviews.json']),'full');
 assert.equal(modeForRelease('auto',sha,['src/data/client-reviews.json','src/client/customer-reviews.js']),'full');
 assert.equal(modeForRelease('auto',sha,[]),'full');
});
