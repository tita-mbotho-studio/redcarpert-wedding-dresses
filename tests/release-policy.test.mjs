import test from 'node:test';
import assert from 'node:assert/strict';
import {releaseBaseline,modeForRelease,RELEASE_POLICY_VERSION} from '../scripts/lib/release-policy.mjs';
const sha='a'.repeat(40),config={origin:'https://example.com',base:'/'};
const marker={policyVersion:RELEASE_POLICY_VERSION,sourceSha:sha,...config,mode:'full'};
const run={head_sha:sha,event:'workflow_dispatch',head_branch:'main',conclusion:'success'};
const job={name:'deploy',conclusion:'success'};
test('only matching live identity and successful permanent deployment may qualify as baseline',()=>{
 assert.equal(releaseBaseline(marker,run,job,config),sha);
 for(const invalid of [null,{...marker,policyVersion:0},{...marker,sourceSha:'b'.repeat(40)},{...marker,base:'/other/'},{...marker,mode:'unknown'}])assert.equal(releaseBaseline(invalid,run,job,config),null);
 for(const invalid of [{...run,event:'push'},{...run,head_branch:'feature'},{...run,conclusion:'failure'}])assert.equal(releaseBaseline(marker,invalid,job,config),null);
 assert.equal(releaseBaseline(marker,run,{...job,conclusion:'skipped'},config),null);
});
test('automatic release may use fast only for trusted safe content changes',()=>{
 assert.equal(modeForRelease('auto',sha,['src/data/client-reviews.json']),'fast');
 assert.equal(modeForRelease('full',sha,['src/data/client-reviews.json']),'full');
 assert.equal(modeForRelease('auto',null,['src/data/client-reviews.json']),'full');
 assert.equal(modeForRelease('auto',sha,['src/data/client-reviews.json','src/client/customer-reviews.js']),'full');
 assert.equal(modeForRelease('auto',sha,[]),'full');
});
