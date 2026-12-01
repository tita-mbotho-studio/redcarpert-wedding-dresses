import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {snapshotArtifact} from './lib/artifact-integrity.mjs';
import {REPOSITORY_BASE,PUBLIC_SITE_ORIGIN} from '../src/config/site.ts';
const mode=process.argv[2];
if(!['record','check'].includes(mode))throw Error('Expected record or check');
const identity={commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),base:REPOSITORY_BASE,origin:PUBLIC_SITE_ORIGIN};
const manifest={...identity,...await snapshotArtifact('dist')};
const file='.cache/release-manifest.json';
if(mode==='record'){
 await mkdir('.cache',{recursive:true});
 await writeFile(file,JSON.stringify(manifest,null,2)+'\n');
}else{
 assert.deepEqual(manifest,JSON.parse(await readFile(file,'utf8')),'Release artifact or build identity changed after recording');
}
console.log('Artifact '+mode+': '+manifest.files.length+' files, SHA-256 '+manifest.sha256);
