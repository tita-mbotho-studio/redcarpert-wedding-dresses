import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {pdfCacheKey,loadOrGeneratePdf,validPdfBytes} from '../scripts/lib/lookbook-pdf-cache.ts';
// Tiny synthetic bytes exercise the caching contract only. Production
// renders and validates the real 65-page PDF with Chromium/static tests.
const pdf=Buffer.from('%PDF-1.7\n/Count 65\n/DCTDecode\n%%EOF');
test('PDF cache keys change with render inputs, profile, edition and URL',()=>{
 const base=['catalogue','price','photo-sha','layout','220dpi','2026','https://site/'];
 for(let i=0;i<base.length;i++){
  const altered=[...base];altered[i]+='-changed';
  assert.notEqual(pdfCacheKey(base),pdfCacheKey(altered));
 }
 assert.equal(pdfCacheKey(base),pdfCacheKey([...base]));
});
test('PDF cache reuses valid bytes, rejects corruption, misses on changed input and supports forced render',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'redcarpert-pdf-cache-'));
 try{
  const key=pdfCacheKey(['first']);let renders=0;
  const render=async()=>{renders++;return pdf;};
  assert.equal((await loadOrGeneratePdf(dir,key,65,render)).hit,false);
  assert.equal((await loadOrGeneratePdf(dir,key,65,render)).hit,true);
  assert.equal(renders,1);
  await writeFile(path.join(dir,key+'.pdf'),'corrupt');
  assert.equal((await loadOrGeneratePdf(dir,key,65,render)).hit,false);
  assert.equal(renders,2);
  assert.equal((await loadOrGeneratePdf(dir,pdfCacheKey(['new price']),65,render)).hit,false);
  assert.equal((await loadOrGeneratePdf(dir,key,65,render,true)).hit,false);
  assert.equal(renders,4);
  assert.equal(validPdfBytes(pdf,64),false);
  await assert.rejects(()=>loadOrGeneratePdf(dir,pdfCacheKey(['broken']),65,async()=>Buffer.from('bad')),/integrity/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
