import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const {assets,dresses}=JSON.parse(readFileSync('scripts/client-catalogue-audit-95.json','utf8'));
assert.equal(dresses.length,53);assert.equal(assets.length,226);
assert.equal(new Set(assets.map(a=>a.filename)).size,226);
const results=[];let cursor=0;
async function worker(){
 while(cursor<assets.length){
  const item=assets[cursor++];let failure;
  for(let attempt=1;attempt<=3;attempt++){
   try{
    const original=new URL(item.url); original.searchParams.set('tr','orig-true');
    const response=await fetch(original,{signal:AbortSignal.timeout(45000),redirect:'error',headers:{'Accept':'*/*'}});
    assert.equal(response.status,200);
    const mime=response.headers.get('content-type')?.split(';')[0];
    assert.equal(mime,item.type==='video'?'video/mp4':'image/webp');
    const bytes=Buffer.from(await response.arrayBuffer());
    if(item.type==='video')assert.equal(bytes.toString('ascii',4,8),'ftyp');
    else{assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');}
    const digest=createHash('sha256').update(bytes).digest('hex');
    assert.equal(digest,item.sha256,'Original bytes differ');
    results.push({filename:item.filename,status:'pass',bytes:bytes.length,sha256:digest});
    console.log('PASS '+item.filename+' '+bytes.length+' '+digest);
    failure=undefined;break;
   }catch(error){failure=String(error);if(attempt<3)await new Promise(resolve=>setTimeout(resolve,1000*attempt));}
  }
  if(failure){console.error('FAIL '+item.filename+' '+failure);results.push({filename:item.filename,status:'fail',error:failure});}
 }
}
await Promise.all(Array.from({length:12},worker));
writeFileSync('client-media-audit-results.json',JSON.stringify(results,null,2)+'\n');
console.log('Media audit: '+results.filter(x=>x.status==='pass').length+'/'+assets.length+' exact source SHA-256 matches');
assert.equal(results.filter(x=>x.status==='fail').length,0,'Media discrepancies must be resolved before implementation');
