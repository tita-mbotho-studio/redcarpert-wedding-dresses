import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {snapshotArtifact} from '../scripts/lib/artifact-integrity.mjs';
test('artifact fingerprint detects modified, added and removed files',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'redcarpert-release-'));
 try{
  await mkdir(path.join(root,'nested'));
  await writeFile(path.join(root,'nested','z.txt'),'first');
  await writeFile(path.join(root,'index.html'),'site');
  const original=await snapshotArtifact(root);
  assert.deepEqual(original.files.map(x=>x.path),['index.html','nested/z.txt']);
  assert.deepEqual(await snapshotArtifact(root),original);
  await writeFile(path.join(root,'nested','z.txt'),'second');
  assert.notEqual((await snapshotArtifact(root)).sha256,original.sha256);
  await writeFile(path.join(root,'nested','z.txt'),'first');
  await writeFile(path.join(root,'extra'),'extra');
  assert.notEqual((await snapshotArtifact(root)).sha256,original.sha256);
  await rm(path.join(root,'extra'));
  await rm(path.join(root,'index.html'));
  assert.notEqual((await snapshotArtifact(root)).sha256,original.sha256);
 }finally{await rm(root,{recursive:true,force:true});}
});
