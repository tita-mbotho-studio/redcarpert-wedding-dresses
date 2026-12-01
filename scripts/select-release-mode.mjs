import {execFileSync} from 'node:child_process';
import {PUBLIC_SITE_URL,PUBLIC_SITE_ORIGIN,REPOSITORY_BASE} from '../src/config/site.ts';
import {changesSince} from './lib/git-changes.mjs';
import {releaseBaseline,modeForRelease} from './lib/release-policy.mjs';
let mode='full';
try{
 if(process.env.REQUESTED_MODE!=='auto')throw Error('Explicit full release requested');
 const repo=process.env.GITHUB_REPOSITORY;
 if(!repo||!process.env.GH_TOKEN)throw Error('No trusted GitHub release context');
 const gh=endpoint=>JSON.parse(execFileSync('gh',['api',endpoint],{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:15000}));
 const previous=gh('repos/'+repo+'/actions/workflows/pages.yml/runs?branch=main&event=workflow_dispatch&status=success&per_page=1').workflow_runs[0];
 if(!previous)throw Error('No prior successful permanent release workflow');
 const deploy=gh('repos/'+repo+'/actions/runs/'+previous.id+'/jobs?per_page=100').jobs.find(job=>job.name==='deploy');
 const markerUrl=new URL('release-info.json',PUBLIC_SITE_URL);
 markerUrl.searchParams.set('verify',process.env.GITHUB_RUN_ID??String(Date.now()));
 const response=await fetch(markerUrl,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw Error('No live release marker');
 const marker=await response.json();
 const baseline=releaseBaseline(marker,previous,deploy,{origin:PUBLIC_SITE_ORIGIN,base:REPOSITORY_BASE});
 if(!baseline)throw Error('Live release identity does not match a successful deployment');
 const changes=changesSince(baseline);
 mode=modeForRelease('auto',baseline,changes);
 console.error('Release baseline '+baseline+'; '+changes.length+' changed paths; selected '+mode);
}catch(error){console.error('Full release fallback: '+error.message);}
console.log(mode);
