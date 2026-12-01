import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {createWriteStream} from 'node:fs';
import {join} from 'node:path';
import {performance} from 'node:perf_hooks';
import {browserPlan,workerCount} from './lib/browser-suite.mjs';
const options=Object.fromEntries(process.argv.slice(2).map(arg=>{
 const match=/^--(mode|workers)=(.+)$/.exec(arg);
 if(!match)throw Error('Unknown option '+arg);
 return [match[1],match[2]];
}));
const mode=options.mode??'full';
const workers=workerCount(options.workers??process.env.REDCARPERT_BROWSER_WORKERS??'2');
const plan=browserPlan(mode);
// Schedule the historically longest scripts first; individual scripts remain
// isolated processes, and failure in any script makes the whole run fail.
const priority=['scripts/browser-lookbook-enhanced.mjs','scripts/browser-check.mjs','scripts/browser-interactions.mjs','scripts/browser-content-alignment.mjs','scripts/browser-homepage-native.mjs'];
const rank=script=>{const i=priority.indexOf(script);return i<0?priority.length:i;};
plan.sort((a,b)=>rank(a.script)-rank(b.script));
const directory=process.env.REDCARPERT_BROWSER_REPORT_DIR??'.cache/browser-reports/'+mode;
await mkdir(directory,{recursive:true});
const start=performance.now(), results=[];
let cursor=0;
async function execute(entry){
 const name=entry.script.split('/').at(-1).replace('.mjs','');
 const begin=performance.now();
 console.log('[START] '+name+' '+entry.args.join(' '));
 const result=await new Promise(resolve=>{
  const file=createWriteStream(join(directory,name+'.log'));
  const child=spawn(process.execPath,[entry.script,...entry.args],{stdio:['ignore','pipe','pipe'],env:process.env});
  let expired=false, spawnError;
  const timeout=setTimeout(()=>{expired=true;child.kill('SIGKILL');},8*60*1000);
  for(const stream of [child.stdout,child.stderr])stream.on('data',chunk=>{
   file.write(chunk);process.stdout.write('['+name+'] '+chunk.toString());
  });
  child.on('error',error=>{spawnError=error.message;});
  child.on('close',(code,signal)=>{
   clearTimeout(timeout);
   file.end(()=>resolve({script:entry.script,args:entry.args,seconds:Number(((performance.now()-begin)/1000).toFixed(2)),code,signal,expired,...(spawnError?{error:spawnError}:{})}));
  });
 });
 results.push(result);
 console.log('[END] '+name+' '+result.seconds+'s '+(result.code===0&&!result.expired?'PASS':'FAIL'));
}
async function worker(){while(cursor<plan.length){const entry=plan[cursor++];await execute(entry);}}
await Promise.all(Array.from({length:Math.min(workers,plan.length)},worker));
const summary={mode,workers,wallSeconds:Number(((performance.now()-start)/1000).toFixed(2)),results:results.sort((a,b)=>b.seconds-a.seconds)};
await writeFile(join(directory,'summary.json'),JSON.stringify(summary,null,2)+'\n');
console.log(JSON.stringify(summary,null,2));
if(results.length!==plan.length||results.some(r=>r.code!==0||r.expired||r.error))process.exitCode=1;
