import {routeAuditPlan} from './lib/route-audit-plan.mjs';
import {browserOrigin,browserPrefix} from './lib/browser-url.mjs';
import {chromium} from 'playwright';
import {writeFile,mkdir} from 'node:fs/promises';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {catalogueProducts} from '../src/data/catalogue.ts';
import {lookbookPlacements} from '../src/lib/lookbook-placements.ts';

const origin=browserOrigin;
const base=browserPrefix;
const routes=JSON.parse(readFileSync('.generated/routes.json','utf8'));
const bookPages=lookbookPlacements(catalogueProducts).length+2;
const results=[];
const exhaustive=!process.argv.includes('--representative');
import {selectedWidths} from './lib/browser-suite.mjs';
const widths=selectedWidths(process.argv.slice(2),[1440,768,390],['--exhaustive','--representative']);
const plan=routeAuditPlan(routes,catalogueProducts,exhaustive).filter(entry=>widths.includes(entry.width));
const reportDir=process.env.REDCARPERT_BROWSER_REPORT_DIR??'.cache/browser-reports/general';
await mkdir(reportDir,{recursive:true});
const browser=await chromium.launch({args:['--no-sandbox']});
// The route audit verifies local assets and application behavior. Third-party
// availability and real media/animation have their own dedicated checks.
// Deterministic external image responses preserve a real image load event.
const image='<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1600"><rect width="900" height="1600" fill="#e9ded2"/></svg>';
async function ready(page){
 await page.waitForLoadState('load',{timeout:15000});
 await page.evaluate(async()=>{
  await document.fonts.ready;
  const visibleLocal=[...document.images].filter(img=>{
   const r=img.getBoundingClientRect();
   return img.currentSrc.startsWith(location.origin)&&r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight;
  });
  await Promise.all(visibleLocal.map(img=>img.decode().catch(()=>undefined)));
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 });
}
async function inspect(page,route,width,errors,failed){
 const m=await page.evaluate(()=>({
  title:document.title,
  html:document.documentElement.outerHTML.length,
  transfer:performance.getEntriesByType('resource').reduce((sum,r)=>sum+r.transferSize,0),
  load:performance.getEntriesByType('navigation')[0].loadEventEnd,
  header:document.querySelector('#header')?.getBoundingClientRect().toJSON(),
  bodyWidth:document.body.scrollWidth,
  broken:[...document.images].filter(img=>img.getClientRects().length&&img.complete&&!img.naturalWidth&&img.src.startsWith(location.origin)).map(img=>img.src),
 }));
 assert(m.title.trim(),route+' page title');
 assert(m.header,route+' shared header');
 assert.deepEqual(errors,[],route+' JavaScript errors');
 assert.deepEqual(failed,[],route+' failed local resources');
 assert.deepEqual(m.broken,[],route+' broken local images');
 assert(m.bodyWidth<=width+1,route+' horizontal overflow '+width);
 const fitting=page.locator('#footer .redcarpert-footer-book');
 assert.equal(await fitting.evaluate(el=>el.tagName),'A',route+' fitting CTA must be native link');
 assert.equal(await fitting.getAttribute('target'),'_blank');
 assert.equal(await fitting.getAttribute('rel'),'noopener noreferrer');
 assert.equal(await page.locator('#enquiry-preview').count(),0);
 const link=new URL(await fitting.getAttribute('href'));
 assert.equal(link.origin,'https://wa.me');
 assert.equal(link.pathname,'/27680458811');
 assert(link.searchParams.get('text')?.includes('Redcarpert'));
 return m;
}
try{
 for(const {width,cases} of plan){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
  await context.route('**/*',route=>{
   const request=route.request(),url=new URL(request.url());
   if(url.origin===origin||['data:','blob:'].includes(url.protocol))return route.continue();
   if(request.resourceType()==='image')return route.fulfill({status:200,contentType:'image/svg+xml',body:image});
   return route.abort();
  });
  try{
   for(const {route,reload:shouldReload} of cases){
    const page=await context.newPage(),errors=[],failed=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(origin+'/'))failed.push(r.status()+' '+r.url());});
    page.on('requestfailed',r=>{if(r.url().startsWith(origin+'/'))failed.push(r.url()+': '+r.failure()?.errorText);});
    const label=width+'px '+route;
    try{
     const url=origin+base+(route==='/'?'/':route+'/');
     const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:15000});
     assert.equal(response.status(),200,label);
     await ready(page);
     const metrics=await inspect(page,route,width,errors,failed);
     if(route==='/digital-lookbook'){
      const book=page.locator('#redcarpert-flipbook[data-engine="fallback"]');
      await book.waitFor();
      assert.equal(await page.locator('[data-book-page]').count(),bookPages);
      await page.getByRole('button',{name:'Next page',exact:true}).click();
      await page.waitForFunction(count=>document.querySelector('[data-book-status]')?.textContent==='Page 2 of '+count,bookPages);
      await page.getByRole('button',{name:'Previous page',exact:true}).click();
      await page.waitForFunction(count=>document.querySelector('[data-book-status]')?.textContent==='Page 1 of '+count,bookPages);
     }
     if(shouldReload){
      const reload=await page.reload({waitUntil:'domcontentloaded',timeout:15000});
      assert.equal(reload.status(),200,label+' reload');
      await ready(page);
      await inspect(page,route,width,errors,failed);
     }
     results.push({width,route,reloaded:shouldReload,...metrics});
    }catch(error){
     await page.screenshot({path:reportDir+'/failed-route-'+width+'-'+(route.replaceAll('/','-')||'home')+'.png'}).catch(()=>{});
     throw new Error(label+': '+error.message,{cause:error});
    }finally{await page.close();}
   }
  }finally{await context.close();}
  console.log('Route audit PASS '+width+'px: '+cases.length+' routes, '+cases.filter(item=>item.reload).length+' reloads');
 }
 if(widths.includes(1440)){
 const page=await browser.newPage();
 const response=await page.goto(origin+base+'/not-a-page/');
 assert.equal(response.status(),404);
 assert.match(await page.locator('h1').textContent(),/Page not found/i);
 results.push({route:'404',status:response.status()});
 await page.close();
 }
 console.log('Completed '+results.length+' cases');
}finally{
 await writeFile(reportDir+'/route-audit.json',JSON.stringify(results,null,2));
 await browser.close();
}
