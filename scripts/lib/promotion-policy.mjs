import assert from 'node:assert/strict';
import {OWNER_ID} from './release-request.mjs';
export const QUALIFICATION_VERSION=1;
export function assertTrustedRun(run,job,repository,runId){
 assert.equal(String(run?.id),String(runId),'Verification run identity');
 assert.equal(run.path,'.github/workflows/verify.yml','Wrong workflow');
 assert.equal(run.repository?.full_name,repository,'Wrong repository');
 assert.equal(run.head_repository?.full_name,repository,'Wrong source repository');
 assert.equal(run.status,'completed');
 assert.equal(run.conclusion,'success');
 assert(['workflow_dispatch','issue_comment','pull_request'].includes(run.event),'Unapproved verification trigger');
 assert.equal(run.actor?.id,OWNER_ID,'Wrong verification actor');
 assert.equal(run.triggering_actor?.id,OWNER_ID,'Wrong verification rerun actor');
 assert.equal(job?.name,'verify');
 assert.equal(job?.conclusion,'success');
 assert(Number.isSafeInteger(run.run_attempt)&&run.run_attempt>0);
}
export function assertQualification(metadata,expected,manifest,snapshot,marker){
 assert.equal(metadata?.version,QUALIFICATION_VERSION);
 assert.equal(metadata.mode,'full','Only comprehensive verification qualifies for promotion');
 for(const key of ['sourceTree','origin','base','year','node','npm','platform','arch','lockSha256','runId','runAttempt']){
  assert.equal(metadata[key],expected[key],'Qualification mismatch: '+key);
 }
 assert.match(metadata.sourceSha,/^[a-f0-9]{40}$/);
 assert.equal(manifest.commit,metadata.sourceSha);
 assert.equal(manifest.origin,metadata.origin);
 assert.equal(manifest.base,metadata.base);
 assert.equal(metadata.artifactSha256,manifest.sha256);
 assert.equal(snapshot.sha256,manifest.sha256,'Artifact digest differs');
 assert.deepEqual(snapshot.files,manifest.files,'Artifact file inventory differs');
 assert.equal(marker.sourceSha,metadata.sourceSha);
 assert.equal(marker.sourceTree,metadata.sourceTree);
 assert.equal(marker.mode,'full');
 assert.equal(marker.origin,metadata.origin);
 assert.equal(marker.base,metadata.base);
}

/** Accept only a PR's checked-out merge commit or its exact event head.
 * Tree/metadata/manifest checks remain mandatory independently of this test.
 */
export function assertCandidateSource(run,metadata,source){
 if(run.event==='workflow_dispatch')assert.equal(run.head_sha,metadata.sourceSha,'Candidate was not built from dispatched ref');
 if(run.event==='pull_request'){
  const heads=[run.head_sha,...(run.pull_requests??[]).map(pr=>pr.head?.sha)].filter(Boolean);
  assert(heads.some(head=>head===metadata.sourceSha||source.parents?.some(parent=>parent.sha===head)),'Candidate not bound to verified PR source');
 }
}
export function candidateRuns(runs,repository,heads,prNumbers){
 return runs.filter(run=>run.path==='.github/workflows/verify.yml'&&run.event==='pull_request'&&
  run.repository?.full_name===repository&&run.head_repository?.full_name===repository&&
  run.status==='completed'&&run.conclusion==='success'&&run.actor?.id===OWNER_ID&&run.triggering_actor?.id===OWNER_ID&&
  (heads.includes(run.head_sha)||(run.pull_requests??[]).some(pr=>prNumbers.includes(pr.number)&&heads.includes(pr.head?.sha))))
  .sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
}
