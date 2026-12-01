import {readFile,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {REPOSITORY_BASE,PUBLIC_SITE_ORIGIN} from '../src/config/site.ts';
import {RELEASE_POLICY_VERSION} from './lib/release-policy.mjs';
const mode=process.env.REDCARPERT_RELEASE_MODE??'full';
if(!['fast','full'].includes(mode))throw Error('Invalid release mode');
const pdfPath='digital-lookbook/Redcarpert-The-Bridal-Edit-'+new Date().getFullYear()+'.pdf';
const pdf=await readFile('dist/'+pdfPath);
const routes=JSON.parse(await readFile('.generated/routes.json','utf8'));
const marker={
 policyVersion:RELEASE_POLICY_VERSION,
 sourceSha:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),
 sourceTree:execFileSync('git',['rev-parse','HEAD^{tree}'],{encoding:'utf8'}).trim(),
 origin:PUBLIC_SITE_ORIGIN,base:REPOSITORY_BASE,mode,routeCount:routes.length,
 pdf:{path:pdfPath,bytes:pdf.length,sha256:createHash('sha256').update(pdf).digest('hex')},
};
await writeFile('dist/release-info.json',JSON.stringify(marker,null,2)+'\n');
console.log('Release identity '+marker.sourceSha+' ('+mode+')');
