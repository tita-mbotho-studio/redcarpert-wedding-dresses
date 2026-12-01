import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {lookbookDownloadTimeouts,lookbookDownloadWorkers,lookbookCachePaths,importLookbookCachePhoto,readValidatedLookbookCache,estimateLookbookPrintDpi,prepareOptimizedLookbookPhoto} from '../scripts/lib/lookbook-assets.ts';
import {trustedSeedRuns,isHostedBuild} from '../scripts/lib/lookbook-cache-seed.ts';
test('slower local connections get bounded timeouts and serial downloads; CI defaults unchanged',()=>{
 assert.deepEqual(lookbookDownloadTimeouts({}),[120000,240000,360000]);
 assert.deepEqual(lookbookDownloadTimeouts({CI:'true'}),[20000,40000,60000]);
 assert.equal(lookbookDownloadWorkers({}),1);
 assert.equal(lookbookDownloadWorkers({GITHUB_ACTIONS:'true'}),3);
 assert.deepEqual(lookbookDownloadTimeouts({REDCARPERT_PDF_DOWNLOAD_TIMEOUT_MS:'180000'}),[180000,360000,540000]);
 assert.equal(lookbookDownloadWorkers({REDCARPERT_PDF_DOWNLOAD_WORKERS:'2'}),2);
 assert.throws(()=>lookbookDownloadWorkers({REDCARPERT_PDF_DOWNLOAD_WORKERS:'0'}));
 assert.throws(()=>lookbookDownloadTimeouts({REDCARPERT_PDF_DOWNLOAD_TIMEOUT_MS:'Infinity'}));
 assert.equal(isHostedBuild({GITHUB_ACTIONS:'true'}),true);
});
test('only successful owner verification runs from this repository are eligible, exact head preferred',()=>{
 const good={id:1,run_attempt:1,head_sha:'same',head_branch:'branch',path:'.github/workflows/verify.yml',conclusion:'success',event:'pull_request',actor:{id:218141638},triggering_actor:{id:218141638},head_repository:{full_name:'tita-mbotho-studio/redcarpert-wedding-dresses'}};
 const runs=[{...good,id:6,head_sha:'other',head_branch:'other'},{...good,id:2,conclusion:'failure'},{...good,id:3,actor:{id:0}},{...good,id:4,head_repository:{full_name:'fork/repo'}},{...good,id:5,path:'.github/workflows/pages.yml'},good];
 assert.deepEqual(trustedSeedRuns(runs,'same','branch').map(r=>r.id),[1,6]);
});
test('portable JPEG cache imports exact identity, rejects stale or corrupt bytes and never overwrites a valid cache',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'redcarpert-seed-'));
 const source=path.join(root,'seed'),dest=path.join(root,'local');
 const product={id:'test-dress',image:'https://ik.imagekit.io/kw8awoqvwi/red-carpet-wedding-dresses/wedding-dresses/test.webp?updatedAt=1796144429765'};
 try{
  const original=await sharp({create:{width:520,height:900,channels:3,background:'#fff'}}).webp().toBuffer();
  const jpeg=await prepareOptimizedLookbookPhoto(original,product.id,'detailed');
  const sha256=createHash('sha256').update(jpeg).digest('hex');
  const p=lookbookCachePaths(product,'detailed',source);
  const audit={id:product.id,sourceUrl:product.image,sourceWidth:520,sourceHeight:900,sourceByteSize:original.length,profile:'detailed',format:'jpeg',encoding:'baseline',width:520,height:900,effectiveDpi:estimateLookbookPrintDpi(520,900),printReady:estimateLookbookPrintDpi(520,900)>=300,byteSize:jpeg.length,sha256};
  await mkdir(p.directory,{recursive:true});await writeFile(p.file,jpeg);await writeFile(p.record,JSON.stringify(audit));
  assert.deepEqual((await importLookbookCachePhoto(product,'detailed',source,dest)).audit,audit);
  await writeFile(p.file,'bad');
  assert.deepEqual((await importLookbookCachePhoto(product,'detailed',source,dest)).audit,audit);
  assert.deepEqual(await readFile(lookbookCachePaths(product,'detailed',dest).file),jpeg);
  await assert.rejects(()=>importLookbookCachePhoto(product,'detailed',source,path.join(root,'other')));
  await assert.rejects(()=>importLookbookCachePhoto({...product,image:product.image.replace('1796144429765','1796144429766')},'detailed',source,dest));
  await assert.rejects(()=>readValidatedLookbookCache(product,'balanced',dest));
 }finally{await rm(root,{recursive:true,force:true});}
});
