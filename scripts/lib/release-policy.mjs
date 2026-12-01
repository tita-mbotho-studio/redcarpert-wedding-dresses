import {modeForChanges} from './change-policy.mjs';
export const RELEASE_POLICY_VERSION=1;
export function releaseBaseline(marker,run,deployJob,configuration){
 if(!marker||!run||!deployJob||!configuration)return null;
 if(marker.policyVersion!==RELEASE_POLICY_VERSION||
    marker.origin!==configuration.origin||marker.base!==configuration.base||
    !['fast','full'].includes(marker.mode)||
    typeof marker.sourceSha!=='string'||!/^[a-f0-9]{40}$/.test(marker.sourceSha)||
    marker.sourceSha!==run.head_sha||run.event!=='workflow_dispatch'||
    run.head_branch!=='main'||run.conclusion!=='success'||
    deployJob.name!=='deploy'||deployJob.conclusion!=='success')return null;
 return marker.sourceSha;
}
export function modeForRelease(requested,baseline,changes){
 if(requested!=='auto'||!baseline)return 'full';
 return modeForChanges(changes);
}
