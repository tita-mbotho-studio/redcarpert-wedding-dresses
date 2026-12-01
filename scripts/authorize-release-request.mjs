import {execFileSync} from 'node:child_process';
import {readFileSync,appendFileSync} from 'node:fs';
import {authorizeComment,validateManualRequest,OWNER_ID} from './lib/release-request.mjs';
const kind=process.argv[2],env=process.env;
if(!['verify','deploy'].includes(kind)||(Number(env.GITHUB_ACTOR_ID)!==OWNER_ID||env.GITHUB_TRIGGERING_ACTOR!=='tita-mbotho-studio'))throw Error('Unauthorized release identity');
const gh=endpoint=>JSON.parse(execFileSync('gh',['api',endpoint],{encoding:'utf8',timeout:15000}));
const repo=env.GITHUB_REPOSITORY,main=gh('repos/'+repo+'/git/ref/heads/main').object.sha;
let request;
if(env.GITHUB_EVENT_NAME==='workflow_dispatch'){
 request=validateManualRequest(env.GITHUB_SHA,kind==='deploy'?(env.CANDIDATE_RUN??''):'');
 if(kind==='deploy'&&(env.GITHUB_REF!=='refs/heads/main'||main!==request.source))throw Error('Manual deployment must use current main');
}else if(env.GITHUB_EVENT_NAME==='issue_comment'){
 const event=JSON.parse(readFileSync(env.GITHUB_EVENT_PATH,'utf8'));
 if(!Number.isSafeInteger(event.issue?.number))throw Error('Invalid pull request number');
 const pr=gh('repos/'+repo+'/pulls/'+event.issue.number);
 request=authorizeComment(event,{repository:repo,actorId:env.GITHUB_ACTOR_ID,attempt:env.GITHUB_RUN_ATTEMPT,main},pr,kind);
 if(kind==='deploy'){
  if(env.GITHUB_SHA!==main)throw Error('Release request became stale before execution');
  const prior=gh('repos/'+repo+'/actions/workflows/pages.yml/runs?head_sha='+main+'&status=success&per_page=100').workflow_runs;
  for(const run of prior){
   if(String(run.id)===env.GITHUB_RUN_ID)continue;
   const jobs=gh('repos/'+repo+'/actions/runs/'+run.id+'/jobs?per_page=100').jobs;
   if(jobs.some(job=>job.name==='deploy'&&job.conclusion==='success'))throw Error('This commit already has a successful permanent deployment; use explicit manual dispatch for a repeat');
  }
 }
}else throw Error('Unsupported release event');
appendFileSync(env.GITHUB_OUTPUT,'source='+request.source+'\ncandidate_run='+request.candidateRun+'\n');
console.log('Authorized '+kind+' request for '+request.source);
