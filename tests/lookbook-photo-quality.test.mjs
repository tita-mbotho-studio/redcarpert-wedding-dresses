import sharp from 'sharp';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateLookbookPhotoDimensions,
  estimateLookbookPrintDpi,
  shouldReportLookbookPrintWarning,
  downloadLookbookClientImage,
  prepareOptimizedLookbookPhoto, lookbookPhotoBounds, assertOptimizedDimensions, LOOKBOOK_PROFILES, DEFAULT_LOOKBOOK_PROFILE,
} from '../scripts/lib/lookbook-assets.ts';

test('small client-supplied Ball Gown photos do not prevent PDF/site generation', () => {
  assert.doesNotThrow(() => validateLookbookPhotoDimensions({width:520,height:900},'ball-gown-06'));
  assert.doesNotThrow(() => validateLookbookPhotoDimensions({width:400,height:400},'ball-gown-06'));
  assert.doesNotThrow(() => validateLookbookPhotoDimensions({width:1200,height:1800},'ball-gown-03'));
});

test('native client dress photographs remain valid even at lower print resolution',()=>{
 assert.doesNotThrow(()=>validateLookbookPhotoDimensions({width:1200,height:1800},'ball-gown-01'));
 assert.doesNotThrow(()=>validateLookbookPhotoDimensions({width:520,height:900},'ball-gown-06'));
});

test('invalid or unreadable source images are still rejected', () => {
  for (const d of [{width:0,height:800},{width:250},{width:NaN,height:800},{width:-10,height:200}]) {
    assert.throws(() => validateLookbookPhotoDimensions(d,'ball-gown-06'),
      /Invalid lookbook image dimensions/);
  }
});

test('print readiness is estimated from actual encoded PDF image dimensions', () => {
  const small=estimateLookbookPrintDpi(520,900);
  assert(small>0 && small<300,'smaller client photos should be marked below print quality');
  assert(estimateLookbookPrintDpi(2000,2500)>=300);
  assert.throws(() => estimateLookbookPrintDpi(0,1200),/Invalid processed lookbook image dimensions/);
});

test('routine client print-resolution warnings are opt-in without changing DPI audit or error handling', () => {
  // The default is quiet unless REDCARPERT_PDF_PRINT_WARNINGS=1 is set.
  assert.equal(shouldReportLookbookPrintWarning(false,false),false);
  assert.equal(shouldReportLookbookPrintWarning(true,false),false);
  assert.equal(shouldReportLookbookPrintWarning(false,true),true);
  assert.equal(shouldReportLookbookPrintWarning(true,true),false);
});

const lookbookPhotoUrl='https://ik.imagekit.io/kw8awoqvwi/red-carpet-wedding-dresses/wedding-dresses/ruffled-dresses/ruffled-dress-11-01.webp';
const fakeResponse=(status=200,bytes=128,declared=bytes)=>({
  ok:status===200,
  status,
  headers:{get:name=>name==='content-length'?String(declared):null},
  arrayBuffer:async()=>new ArrayBuffer(bytes),
});

test('PDF image download retries temporary timeout, then keeps actual photograph bytes',async()=>{
  const calls=[],delays=[];
  const timeout=Object.assign(new Error('The operation timed out'),{name:'TimeoutError'});
  const fetchImage=async (url,options)=>{
    calls.push({url,signal:options.signal});
    if(calls.length===1)throw timeout;
    return fakeResponse();
  };
  const data=await downloadLookbookClientImage(lookbookPhotoUrl,'ruffled-dress-11',
    fetchImage,async ms=>{delays.push(ms);});
  assert(Buffer.isBuffer(data));
  assert.equal(data.length,128);
  assert.deepEqual(delays,[1000]);
  assert.equal(calls.length,2);
  assert(calls.every(call=>call.url===lookbookPhotoUrl+"?tr=orig-true"));
  assert(calls.every(call=>call.signal));
});

test('PDF image download retries ImageKit throttling and server errors with bounded attempts',async()=>{
  const delays=[];
  let calls=0;
  const data=await downloadLookbookClientImage(lookbookPhotoUrl,'ruffled-dress-11',
    async()=>{
      calls++;
      return calls===1?fakeResponse(429):calls===2?fakeResponse(503):fakeResponse();
    },async ms=>{delays.push(ms);});
  assert.equal(data.length,128);
  assert.equal(calls,3);
  assert.deepEqual(delays,[1000,2000]);
});

test('permanent missing and empty images remain blocking errors, never silently skipped',async()=>{
  let calls=0,delays=0;
  await assert.rejects(
    downloadLookbookClientImage(lookbookPhotoUrl,'ruffled-dress-11',
      async()=>{calls++;return fakeResponse(404);},
      async()=>{delays++;}),
    /Cannot obtain lookbook photograph ruffled-dress-11 after 1 attempt/
  );
  assert.equal(calls,1);
  assert.equal(delays,0);
  await assert.rejects(
    downloadLookbookClientImage(lookbookPhotoUrl,'ruffled-dress-11',
      async()=>fakeResponse(200,0),async()=>{}),
    /Empty lookbook photograph/
  );
  await assert.rejects(
    downloadLookbookClientImage(lookbookPhotoUrl,'ruffled-dress-11',
      async()=>fakeResponse(200,128,25_000_001),async()=>{}),
    /Photo exceeds 25 MB/
  );
});

test('repeated network timeout eventually fails the PDF build after three attempts',async()=>{
  let calls=0;
  const delays=[];
  const timeout=Object.assign(new Error('network stalled'),{name:'TimeoutError'});
  await assert.rejects(
    downloadLookbookClientImage(lookbookPhotoUrl,'ruffled-dress-11',
      async()=>{calls++;throw timeout;},
      async ms=>{delays.push(ms);}),
    /Cannot obtain lookbook photograph ruffled-dress-11 after 3 attempt/
  );
  assert.equal(calls,3);
  assert.deepEqual(delays,[1000,2000]);
});

test('PDF profiles cap the actual printed photo area at 180, 200 or 220 DPI',()=>{
 assert.equal(DEFAULT_LOOKBOOK_PROFILE,'detailed');
 assert.deepEqual(lookbookPhotoBounds('compact'),{width:1205,height:1162});
 assert.deepEqual(lookbookPhotoBounds('balanced'),{width:1339,height:1291});
 assert.deepEqual(lookbookPhotoBounds('detailed'),{width:1472,height:1420});
 assert(Object.values(LOOKBOOK_PROFILES).every(p=>p.quality===86));
});

test('oversized photographs become bounded high-quality JPEGs without cropping or stretching',async()=>{
 const width=2101,height=2501;
 const original=await sharp({create:{width,height,channels:3,background:'#ede6dd'}}).webp({lossless:true}).toBuffer();
 for(const profile of Object.keys(LOOKBOOK_PROFILES)){
  const jpeg=await prepareOptimizedLookbookPhoto(original,'large-photo',profile);
  const meta=await sharp(jpeg).metadata();
  assert.equal(meta.format,'jpeg');
  assert.equal(meta.space,'srgb');
  assert.equal(meta.isProgressive,false);
  assert.equal(meta.chromaSubsampling,'4:4:4');
  assert.equal(meta.height,lookbookPhotoBounds(profile).height);
  assertOptimizedDimensions(width,height,meta.width,meta.height,profile,'large-photo');
  assert(Math.abs(meta.width/meta.height-width/height)<.002);
  assert(estimateLookbookPrintDpi(meta.width,meta.height)<=LOOKBOOK_PROFILES[profile].dpi+1);
 }
});

test('small photos keep native pixel dimensions and transparent areas use ivory paper',async()=>{
 const original=await sharp({create:{width:520,height:900,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).webp({lossless:true}).toBuffer();
 const jpeg=await prepareOptimizedLookbookPhoto(original,'small-photo');
 const meta=await sharp(jpeg).metadata();
 assert.equal(meta.width,520);
 assert.equal(meta.height,900);
 assert.equal(meta.hasAlpha,false);
 const raw=await sharp(jpeg).raw().toBuffer();
 assert(Math.abs(raw[0]-253)<=3&&Math.abs(raw[1]-251)<=3&&Math.abs(raw[2]-248)<=3);
});

test('EXIF rotation is respected before calculating PDF dimensions',async()=>{
 const original=await sharp({create:{width:1800,height:1000,channels:3,background:'#d4c7bd'}})
  .jpeg().withMetadata({orientation:6}).toBuffer();
 const jpeg=await prepareOptimizedLookbookPhoto(original,'rotated');
 const meta=await sharp(jpeg).metadata();
 assert.equal(meta.height,1420);
 assertOptimizedDimensions(1000,1800,meta.width,meta.height,'detailed','rotated');
});

test('dimension policy rejects upscaling, crop, excess DPI and invalid images',async()=>{
 assert.throws(()=>assertOptimizedDimensions(520,900,600,1000,'balanced','small'));
 assert.throws(()=>assertOptimizedDimensions(2400,3000,1291,1291,'balanced','cropped'));
 assert.throws(()=>assertOptimizedDimensions(2400,3000,2400,3000,'balanced','too-big'));
 await assert.rejects(prepareOptimizedLookbookPhoto(Buffer.from('broken'),'invalid'));
});

test('production file-backed JPEGs remain file-backed and preserve every editorial page',async()=>{
 const {mkdtemp,readFile,rm,writeFile}=await import('node:fs/promises');
 const {tmpdir}=await import('node:os');
 const {join}=await import('node:path');
 const {pathToFileURL}=await import('node:url');
 const {catalogueProducts}=await import('../src/data/catalogue.ts');
 const {writeLuxuryLookbookDocument}=await import('../src/lib/luxury-lookbook.ts');
 const folder=await mkdtemp(join(tmpdir(),'redcarpert jpeg test '));
 try{
  const jpeg=await sharp({create:{width:520,height:900,channels:3,background:'#ede6dd'}}).jpeg().toBuffer();
  const logo=await sharp({create:{width:2,height:2,channels:3,background:'#fff'}}).png().toBuffer();
  const filePath=join(folder,'test photograph.jpg');
  await writeFile(filePath,jpeg);
  const images=catalogueProducts.map(p=>({id:p.id,filePath,width:520,height:900}));
  const htmlPath=await writeLuxuryLookbookDocument(folder,catalogueProducts,images,{year:2026,logo});
  const html=await readFile(htmlPath,'utf8');
  const srcs=[...html.matchAll(/class="portrait"><img src="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(srcs.length,catalogueProducts.length);
  assert(srcs.every(src=>src===pathToFileURL(filePath).href));
  assert.equal((html.match(/<section class="page /g)||[]).length,catalogueProducts.length+12);
  assert.deepEqual(await readFile(filePath),jpeg);
 }finally{await rm(folder,{recursive:true,force:true});}
});

// Regression for Chromium closing while transferring the full base64 book.
test('legacy PNG buffer callers still stage photos as local files, not inline data URLs',async()=>{
 const {mkdtemp,readFile,rm}=await import('node:fs/promises');
 const {tmpdir}=await import('node:os');
 const {join}=await import('node:path');
 const {pathToFileURL}=await import('node:url');
 const {catalogueProducts}=await import('../src/data/catalogue.ts');
 const {writeLuxuryLookbookDocument}=await import('../src/lib/luxury-lookbook.ts');
 const folder=await mkdtemp(join(tmpdir(),'redcarpert test '));
 try{
  const png=await sharp({create:{width:2101,height:2501,channels:3,background:'#ede6dd'}}).png().toBuffer();
  const images=catalogueProducts.map(p=>({id:p.id,png,width:2101,height:2501}));
  const htmlPath=await writeLuxuryLookbookDocument(folder,catalogueProducts,images,{year:2026,logo:png.subarray(0,8)});
  const html=await readFile(htmlPath,'utf8');
  const srcs=[...html.matchAll(/class="portrait"><img src="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(srcs.length,catalogueProducts.length);
  assert(srcs.every(src=>src.startsWith('file:')&&!src.includes('base64')));
  assert.deepEqual(new Set(srcs),new Set(images.map((_,index)=>pathToFileURL(join(folder,'photo-'+index+'.png')).href)));
  assert.deepEqual(await readFile(join(folder,'photo-0.png')),png);
  assert.deepEqual(await readFile(join(folder,'photo-'+(images.length-1)+'.png')),png);
  assert(html.length<200000,'HTML should stay small regardless of image payload size');
 }finally{await rm(folder,{recursive:true,force:true});}
});


test('default PDF profile encodes baseline JPEG and never reuses a progressive encoding',async()=>{
 const {assertBaselineLookbookJpeg}=await import('../scripts/lib/lookbook-assets.ts');
 const original=await sharp({create:{width:1800,height:2400,channels:3,background:'#ede6dd'}}).jpeg({progressive:true,chromaSubsampling:'4:4:4'}).toBuffer();
 const meta=await sharp(original).metadata();
 assert.throws(()=>assertBaselineLookbookJpeg(meta,'progressive'),/Expected baseline/);
 const encoded=await prepareOptimizedLookbookPhoto(original,'default-profile');
 const final=await sharp(encoded).metadata();
 assert.equal(final.height,1420);
 assert.doesNotThrow(()=>assertBaselineLookbookJpeg(final,'default-profile'));
});
