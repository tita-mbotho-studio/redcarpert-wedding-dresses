import {modeForChanges} from './change-policy.mjs';
import {OWNER_ID} from './release-request.mjs';
export const RELEASE_POLICY_VERSION=2;
const sha=/^[a-f0-9]{40}$/;
export function releaseBaseline(marker,run,deployJob,configuration){
 if(!marker||!run||!deployJob||!configuration)return null;
 if(marker.policyVersion!==RELEASE_POLICY_VERSION||
    marker.origin!==configuration.origin||marker.base!==configuration.base||
    !['fast','full'].includes(marker.mode)||
    !sha.test(marker.sourceSha??'')||!sha.test(marker.sourceTree??'')||!sha.test(run.head_sha??'')||
    marker.sourceTree!==configuration.runTree||marker.sourceTree!==configuration.publishedTree||
    !['workflow_dispatch','issue_comment','push'].includes(run.event)||
    (run.event!=='push'&&run.actor?.id!==OWNER_ID)||run.head_branch!=='main'||run.conclusion!=='success'||
    deployJob.name!=='deploy'||deployJob.conclusion!=='success')return null;
 return run.head_sha;
}
export function modeForRelease(requested,baseline,changes){
 if(requested!=='auto'||!baseline)return 'full';
 return modeForChanges(changes);
}
