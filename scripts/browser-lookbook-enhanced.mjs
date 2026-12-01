import {browserRoot} from './lib/browser-url.mjs';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { catalogueProducts } from '../src/data/catalogue.ts';
import { lookbookPlacements } from '../src/lib/lookbook-placements.ts';
const pageCount=lookbookPlacements(catalogueProducts).length+2;
import {selectedWidths} from './lib/browser-suite.mjs';
const exhaustive=!process.argv.includes('--representative');
const accelerated=process.argv.includes('--accelerated');
if(accelerated&&!exhaustive)throw Error('Accelerated traversal requires exhaustive coverage');
const widths=selectedWidths(process.argv.slice(2),[1440,768,390],['--exhaustive','--representative','--accelerated']);

/** Real StPageFlip regression, not the CDN-blocked fallback test.
 * Isolate flipping from the externally hosted Pexels image availability. */
const browser = await chromium.launch({args:['--no-sandbox']});
const root = (browserRoot+"/digital-lookbook/");
try {
  for (const width of widths) {
    const mobile = width === 390;
    const page = await browser.newPage({
      viewport: {width,height:900},
      isMobile:mobile,
      hasTouch:mobile,
      reducedMotion:'no-preference',
    });
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    // Exercise the real pinned vendor, instrumented only in this test context.
    // Observe documented engine state and use the actual turnToPage API to
    // position representative boundary scenarios. No production animation changes.
    await page.route('https://cdn.jsdelivr.net/npm/page-flip@2.0.7/dist/js/page-flip.browser.min.js',async route=>{
      const response=await route.fetch({timeout:15000});
      assert.equal(response.status(),200,'pinned PageFlip vendor must load');
      const body=await response.text();
      await route.fulfill({response,body:body+'\n;(()=>{const Real=window.St.PageFlip;window.St.PageFlip=class extends Real{constructor(...args){super(...args);window.__ciRealPageFlip=this;}};})();'});
    });
    await page.route('https://ik.imagekit.io/**',route=>route.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1600"><rect width="900" height="1600" fill="silver"/></svg>'}));
    await page.route('https://images.pexels.com/**',route=>route.abort());
    await page.goto(root,{waitUntil:'domcontentloaded'});
    const book=page.locator('#redcarpert-flipbook');
    await book.locator('.stf__block').waitFor({timeout:30000});
    assert.equal(await book.getAttribute('data-engine'),'page-flip','must use real enhanced reader');
    assert.equal(await page.locator('[data-book-page]').count(),pageCount);
    assert.equal(await book.locator('.redcarpert-book-endpaper').count(),pageCount%2,'odd-length book needs one unnumbered physical endpaper');
    const normalFlipTime=await page.evaluate(()=>window.__ciRealPageFlip.getSettings().flippingTime);
    assert(Number.isFinite(normalFlipTime)&&normalFlipTime>0,'real configured animation time');
    let acceleratedNow=false;
    async function traversalSpeed(fast){
      if(!accelerated||fast===acceleratedNow)return;
      const expected=fast?Math.min(normalFlipTime,120):normalFlipTime;
      const actual=await page.evaluate(time=>{
        const flip=window.__ciRealPageFlip;
        if(flip.getFlipController().getState()!=='read')throw Error('Cannot change test traversal speed mid-animation');
        flip.getSettings().flippingTime=time;
        return flip.getSettings().flippingTime;
      },expected);
      assert.equal(actual,expected,'test-only engine setting');
      acceleratedNow=fast;
    }
    const current=async()=>Number(await book.getAttribute('data-current-page'));
    const progresses=async(previous,direction)=>{
      await page.waitForFunction(
        ({previous,direction})=>{
          const current=Number(document.querySelector('#redcarpert-flipbook')?.dataset.currentPage);
          return direction>0 ? current>previous : current<previous;
        },{previous,direction},{timeout:12000}
      );
      await page.waitForFunction(()=>window.__ciRealPageFlip?.getFlipController().getState()==='read',null,{timeout:12000});
      const now=await current();
      assert(direction>0?now>previous:now<previous,'page-turn stalled');
      return now;
    };
    const next=page.getByRole('button',{name:'Next page',exact:true});
    const previous=page.getByRole('button',{name:'Previous page',exact:true});
    let position=await current();
    assert.equal(position,1,'starts on cover');
    let count=0;
    while(position<pageCount && count<(exhaustive?pageCount:2)){
      // Keep the first two turns, photo interactions and both book boundaries
      // at production speed; only the middle exhaustive traversal is faster.
      await traversalSpeed(count>=2&&position<pageCount-5);
      assert.equal(await next.isDisabled(),false,'next disabled before back cover');
      await next.click();
      position=await progresses(position,1);
      count++;
      if (count===1) {
        // The first dress uses a deliberately blocked Pexels source in CI.
        // Replace only this test photograph with a deterministic loaded image.
        const image=book.locator('[data-book-page="2"] img[data-book-zoom-photo]:visible').first();
        await image.waitFor({state:'visible'});
        await image.evaluate(photo=>new Promise(resolve=>{
          photo.onload=()=>{
            photo.classList.remove('redcarpert-image-unavailable');
            photo.closest('.redcarpert-book-photo')?.classList.remove('redcarpert-photo-failed');
            resolve();
          };
          const src='data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="900" height="1600"%3E%3Crect width="900" height="1600" fill="silver"/%3E%3C/svg%3E';
          photo.dataset.bookZoomSrc=src;
          photo.dataset.bookZoomOriginal=src;
          photo.src=src;
        }));
        await image.click();
        const modal=page.locator('[data-book-zoom-dialog]');
        await modal.waitFor({state:'visible'});
        assert.equal(await current(),position,'photo click must not flip PageFlip');
        assert.equal(await modal.locator('.redcarpert-wedding-preview-image').count(),1);
        assert.equal(await modal.locator('[data-book-zoom-image]').getAttribute('src'),await image.getAttribute('data-book-zoom-original'),'enlargement must show original');
        assert.equal(await modal.locator('[data-book-zoom-in],[data-book-zoom-out]').count(),0);
        await page.keyboard.press('Escape');
        await modal.waitFor({state:'hidden'});
        assert.equal(await current(),position,'closing photo viewer must keep book page');
        if (mobile) {
          // Swipe from inside the *painted photo*, not its ivory gutters.
          await image.scrollIntoViewIfNeeded();
          const pixels=await image.evaluate(photo=>{
            const r=photo.getBoundingClientRect();
            const scale=Math.min(r.width/photo.naturalWidth,r.height/photo.naturalHeight);
            const w=photo.naturalWidth*scale;
            return {left:r.left+(r.width-w)/2,right:r.left+(r.width+w)/2,y:r.top+r.height/2};
          });
          const x1=pixels.right-(pixels.right-pixels.left)*.12;
          const x2=pixels.left+(pixels.right-pixels.left)*.12;
          assert(x1-x2>35,'the painted photograph must support a native swipe');
          const session=await page.context().newCDPSession(page);
          await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x1,y:pixels.y}]});
          for(let step=1;step<=5;step++) {
            await session.send('Input.dispatchTouchEvent',{
              type:'touchMove',touchPoints:[{x:x1+(x2-x1)*step/5,y:pixels.y}]
            });
          }
          await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
          const afterSwipe=await progresses(position,1);
          assert.equal(await modal.isVisible(),false,'swiping a photo must not open zoom');
          await previous.click();
          position=await progresses(afterSwipe,-1);
          assert.equal(position,2,'previous returns to the photographed leaf');
        }
      }
    }
    if(!exhaustive){
      await page.evaluate(pageIndex=>window.__ciRealPageFlip.turnToPage(pageIndex),pageCount-2);
      position=await current();
      assert(position<pageCount,'position before final numbered cover');
      await next.click();
      position=await progresses(position,1);
    }
    await traversalSpeed(false);
    assert.equal(position,pageCount,exhaustive?'reached back cover across all spreads':'real next reaches back cover');
    assert.equal(await next.isDisabled(),true);
    await previous.click();
    position=await progresses(position,-1);
    await book.focus();
    await page.keyboard.press('ArrowLeft');
    position=await progresses(position,-1);
    await page.keyboard.press('ArrowRight');
    position=await progresses(position,1);
    count=0;
    if(!exhaustive){
      await page.evaluate(()=>window.__ciRealPageFlip.turnToPage(1));
      position=await current();
    }
    while(position>1 && count<pageCount){
      await traversalSpeed(count>=1&&position>6);
      await previous.click();
      position=await progresses(position,-1);
      count++;
    }
    await traversalSpeed(false);
    assert.equal(await page.evaluate(()=>window.__ciRealPageFlip.getSettings().flippingTime),normalFlipTime,'normal animation restored for final swipe');
    assert.equal(position,1,'returned to front cover');
    assert.equal(await previous.isDisabled(),true);
    if (mobile) {
      // Previous/Next controls sit below the book. After navigating with
      // buttons, the book can be outside the viewport: touch coordinates
      // would otherwise land on the page background rather than the book.
      const livePage=book.locator('.stf__block');
      await livePage.scrollIntoViewIfNeeded();
      await livePage.waitFor({state:'visible'});
      const bounds=await livePage.boundingBox();
      assert(bounds,'animated book is visible on mobile');
      const y=Math.max(35,Math.min(865,bounds.y+bounds.height*.5));
      const x1=bounds.x+bounds.width*.82;
      const x2=bounds.x+bounds.width*.14;
      const target=await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.className??'none',{x:x1,y});
      console.log('Mobile enhanced swipe target',JSON.stringify({bounds,x1,x2,y,target}));
      const session=await page.context().newCDPSession(page);
      await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x1,y}]});
      // StPageFlip treats a gesture as a swipe only when it finishes within
      // 250 ms. Six 55-ms pauses were intentionally producing a drag, not a
      // swipe; dispatch continuous motion without artificial slow delays.
      const started=Date.now();
      for(let i=1;i<=5;i++){
        await session.send('Input.dispatchTouchEvent',{
          type:'touchMove',touchPoints:[{x:x1+(x2-x1)*i/5,y}]
        });
      }
      console.log('Mobile swipe gesture dispatch duration',Date.now()-started,'ms');
      await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      position=await progresses(1,1);
    }
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'no horizontal overflow');
    assert.deepEqual(errors,[],'no JavaScript errors');
    console.log('Enhanced lookbook PASS',width,'px, at',position,'last page, real vendor loaded, '+(exhaustive?'exhaustive':'representative'));
    await page.close();
  }
} finally { await browser.close(); }
