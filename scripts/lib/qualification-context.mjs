import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {REPOSITORY_BASE,PUBLIC_SITE_ORIGIN} from '../../src/config/site.ts';
const exec=(file,args)=>execFileSync(file,args,{encoding:'utf8',timeout:15000}).trim();
export function qualificationContext(runId,runAttempt){
 return {
  sourceTree:exec('git',['rev-parse','HEAD^{tree}']),
  origin:PUBLIC_SITE_ORIGIN,base:REPOSITORY_BASE,
  year:String(new Date().getUTCFullYear()),node:process.version,npm:exec('npm',['--version']),
  platform:process.platform,arch:process.arch,
  lockSha256:createHash('sha256').update(readFileSync('package-lock.json')).digest('hex'),
  runId:String(runId),runAttempt:String(runAttempt),
 };
}
