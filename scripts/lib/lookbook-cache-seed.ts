import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { promisify } from "node:util";
import path from "node:path";

const exec=promisify(execFile);
const repository="tita-mbotho-studio/redcarpert-wedding-dresses";
export const portableLookbookSeedDirectory=()=>path.resolve(".cache/redcarpert-lookbook-seed");
export function isHostedBuild(env:NodeJS.ProcessEnv=process.env):boolean {
  return env.CI==="true"||env.GITHUB_ACTIONS==="true";
}
interface SeedRun {
  id:number;
  run_attempt:number;
  head_sha:string;
  head_branch:string;
  path:string;
  conclusion:string;
  event:string;
  actor?:{id:number};
  triggering_actor?:{id:number};
  head_repository?:{full_name:string};
}
/** Local cache artifacts must come from the owner's successful, same-repository
 * permanent verification workflow. Never fetch a fork or failed build. */
export function trustedSeedRuns(runs:SeedRun[],head:string,branch:string):SeedRun[]{
  const rank=(run:SeedRun)=>run.head_sha===head?0:run.head_branch===branch?1:2;
  return runs.filter(run=>run.path===".github/workflows/verify.yml"&&run.conclusion==="success"&&
    ["pull_request","workflow_dispatch"].includes(run.event)&&run.actor?.id===218141638&&
    run.triggering_actor?.id===218141638&&run.head_repository?.full_name===repository&&
    Number.isSafeInteger(run.id)&&run.id>0&&Number.isSafeInteger(run.run_attempt)&&run.run_attempt>0)
    .sort((a,b)=>rank(a)-rank(b)||b.id-a.id);
}
export async function downloadPortableLookbookSeed():Promise<string|undefined>{
  if(isHostedBuild()||process.env.REDCARPERT_PDF_CACHE_SEED==="0")return;
  const gh=(args:string[],timeout=15000)=>exec("gh",args,{timeout,maxBuffer:2*1024*1024,
    env:{...process.env,GH_PROMPT_DISABLED:"1",GH_HOST:"github.com"}});
  let staging:string|undefined;
  try{
    await gh(["auth","status","--hostname","github.com"]);
    const [head,branch,response]=await Promise.all([
      exec("git",["rev-parse","HEAD"],{timeout:5000}),
      exec("git",["rev-parse","--abbrev-ref","HEAD"],{timeout:5000}),
      gh(["api","repos/"+repository+"/actions/workflows/verify.yml/runs?status=success&per_page=20"])
    ]);
    const runs=trustedSeedRuns(JSON.parse(response.stdout).workflow_runs,head.stdout.trim(),branch.stdout.trim());
    for(const run of runs.slice(0,5)){
      const name="lookbook-image-cache-"+run.run_attempt;
      const result=await gh(["api","repos/"+repository+"/actions/runs/"+run.id+"/artifacts?per_page=100"]);
      if(!JSON.parse(result.stdout).artifacts.some((a:{name:string;expired:boolean})=>a.name===name&&!a.expired))continue;
      await mkdir(".cache",{recursive:true});
      staging=await mkdtemp(path.resolve(".cache/lookbook-seed-download-"));
      console.log("[Bridal Edit] Downloading verified image cache from GitHub run "+run.id+" (one-time download).");
      await gh(["run","download",String(run.id),"--repo",repository,"--name",name,"--dir",staging],600000);
      return staging;
    }
    console.log("[Bridal Edit] No retained verified image cache artifact was found; downloading missing originals.");
  }catch{
    if(staging)await rm(staging,{recursive:true,force:true});
    console.log("[Bridal Edit] GitHub cache unavailable. Sign in to GitHub CLI or extract the verified cache ZIP into .cache/redcarpert-lookbook-seed. Missing originals use the local retry settings.");
  }
  return undefined;
}
