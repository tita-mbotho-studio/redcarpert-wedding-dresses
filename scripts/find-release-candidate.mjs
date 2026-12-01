import {execFileSync} from 'node:child_process';
import {appendFileSync} from 'node:fs';
import {candidateRuns} from './lib/promotion-policy.mjs';
const env=process.env;
let id='';
try{
 if(env.REQUESTED_MODE==='full'){
  console.log('Explicit full rebuild: automatic promotion disabled');
 }else if(env.EXPLICIT_CANDIDATE){
  if(!/^[1-9]\d{0,19}$/.test(env.EXPLICIT_CANDIDATE))throw Error('Invalid explicit candidate');
  id=env.EXPLICIT_CANDIDATE;
 }else if(env.GITHUB_EVENT_NAME==='push'){
  const repo=env.GITHUB_REPOSITORY;
  const gh=endpoint=>JSON.parse(execFileSync('gh',['api','repos/'+repo+'/'+endpoint],{encoding:'utf8',timeout:10000}));
  const heads=execFileSync('git',['rev-list','--parents','-n','1','HEAD'],{encoding:'utf8',timeout:10000}).trim().split(/\s+/);
  const prs=gh('commits/'+heads[0]+'/pulls').filter(pr=>pr.merged_at&&pr.merge_commit_sha===heads[0]&&pr.base?.ref==='main'&&pr.head?.repo?.full_name===repo);
  for(const pr of prs)if(pr.head?.sha)heads.push(pr.head.sha);
  const runs=gh('actions/workflows/verify.yml/runs?event=pull_request&status=success&per_page=30').workflow_runs;
  for(const run of candidateRuns(runs,repo,heads,prs.map(pr=>pr.number)).slice(0,5)){
   const artifacts=gh('actions/runs/'+run.id+'/artifacts?per_page=100').artifacts.filter(a=>!a.expired&&a.name==='release-candidate-'+run.run_attempt);
   if(artifacts.length===1){id=String(run.id);break;}
  }
 }
}catch(error){console.warn('Candidate discovery unavailable; using fresh verification:',error.message);}
console.log(id?'Selected candidate run '+id+' (subject to exact qualification validation)':'No candidate selected; build from current main');
appendFileSync(env.GITHUB_OUTPUT,'run_id='+id+'\n');
