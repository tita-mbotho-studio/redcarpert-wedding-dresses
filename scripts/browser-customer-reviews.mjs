import {browserRoot} from './lib/browser-url.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
const published=JSON.parse(await readFile(new URL('../src/data/client-reviews.json',import.meta.url),'utf8'));
const demonstration=process.argv.includes('--demo-reviews');
const capture=process.env.REVIEWS_SCREENSHOTS;
if(capture)await mkdir(capture,{recursive:true});
const browser=await chromium.launch({args:['--no-sandbox']});
try{
 for(const width of [1440,1200,1024,1000,768,640,390,375,320]){
  const page=await browser.newPage({viewport:{width,height:width===320?568:width===375?667:width<=640?844:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  let handoff;
  await page.route('https://wa.me/**',route=>{handoff=route.request().url();return route.fulfill({status:200,contentType:'text/plain',body:'Test handoff only'});});
  await page.goto((browserRoot+"/reviews/"),{waitUntil:'domcontentloaded'});
  const open=page.locator('[data-review-open]');
  await open.waitFor({state:'visible'});
  assert.equal(await page.title(),'Customer Reviews | Redcarpert Wedding Dresses');
  assert.equal(await page.locator('#header a[aria-current="page"][href$="/reviews/"]').count()>=1,true);
  assert.equal(await page.locator('#footer a[href$="/reviews/"]').count(),1);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page overflow at '+width);
  if(demonstration){
   const cards=page.locator('[data-review-id^="demo-"]');
   assert.equal(await cards.count(),4);
   assert.equal(await page.locator('[data-review-demo]').count(),1);
   const layout=await page.locator('[data-review-grid]').evaluate(grid=>({columns:getComputedStyle(grid).gridTemplateColumns.split(' ').length,boxes:[...grid.children].map(el=>{const b=el.getBoundingClientRect();return {left:b.left,right:b.right,width:b.width,height:b.height,scroll:el.scrollWidth,client:el.clientWidth};})}));
   assert.equal(layout.columns,width>1000?3:width>640?2:1);
   assert(layout.boxes.every(b=>b.width>0&&b.height>0&&b.left>=-1&&b.right<=width+1&&b.scroll<=b.client+1),'card overflow '+width+JSON.stringify(layout));
  }else {
   assert.equal(await page.locator('[data-review-id^="demo-"]').count(),0);
   assert.equal(await page.locator('[data-review-demo]').count(),0);
   assert.equal(await page.locator('[data-review-id]').count(),published.length);
   if(published.length){
    const average=published.reduce((sum,r)=>sum+r.rating,0)/published.length;
    assert.equal(await page.locator('.redcarpert-review-average').textContent(),average.toFixed(1)+' out of 5');
   }
   for(const review of published){
    const card=page.locator('[data-review-id="'+review.id+'"]');
    assert.equal(await card.locator('h3').textContent(),review.customerName);
    assert.equal(await card.locator('blockquote p').textContent(),review.review);
    assert.equal(await card.locator('time').getAttribute('datetime'),review.date);
    assert.equal(await card.locator('.redcarpert-review-stars').getAttribute('aria-label'),review.rating+' out of 5 stars');
    const geometry=await card.evaluate(el=>({left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right,scroll:el.scrollWidth,client:el.clientWidth}));
    assert(geometry.left>=-1&&geometry.right<=width+1&&geometry.scroll<=geometry.client+1,'Published review overflow at '+width);
   }
  }
  await page.locator('#redcarpert-page-loader').waitFor({state:'hidden',timeout:30000});
  if(capture&&demonstration&&[1440,768,390,320].includes(width))await page.screenshot({path:capture+'/reviews-'+width+'.png',fullPage:true});
  await open.click();
  const dialog=page.locator('[data-review-dialog]');
  assert(await dialog.evaluate(el=>el.open));
  const box=await dialog.boundingBox();
  assert(box.x>=15&&box.y>=15&&box.x+box.width<=width-15&&box.y+box.height<=page.viewportSize().height-15,'dialog must keep safe gutters '+width+JSON.stringify(box));
  const geometry=await dialog.evaluate(el=>{
   const rect=n=>n.getBoundingClientRect();
   const field=el.querySelector('#review-name'), label=el.querySelector('label[for=review-name]');
   const body=el.querySelector('.redcarpert-review-form-body'), submit=el.querySelector('button[type=submit]');
   const star=el.querySelector('.redcarpert-review-rating-option i');
   return {labelGap:rect(field).top-rect(label).bottom,bodyGap:parseFloat(getComputedStyle(body).gap),
    inputBg:getComputedStyle(field).backgroundColor,starColor:getComputedStyle(star).color,
    starSize:parseFloat(getComputedStyle(star).fontSize),buttonBottom:rect(submit).bottom,dialogBottom:rect(el).bottom,
    buttonBg:getComputedStyle(submit).backgroundColor,bodyOverflow:getComputedStyle(body).overflowY,
    titleWeight:parseInt(getComputedStyle(el.querySelector('h2')).fontWeight),active:document.activeElement?.id};
  });
  assert(geometry.labelGap>=4&&geometry.labelGap<=10&&geometry.bodyGap>=20,JSON.stringify(geometry));
  assert.equal(geometry.inputBg,'rgb(252, 250, 247)');
  assert.equal(geometry.starColor,'rgb(141, 104, 69)');
  assert(geometry.starSize>=24&&geometry.titleWeight>=600);
  assert.equal(geometry.buttonBg,'rgb(37, 211, 102)');
  assert.equal(geometry.bodyOverflow,'auto');
  assert(geometry.buttonBottom<=geometry.dialogBottom-4,JSON.stringify(geometry));
  assert.equal(geometry.active,'review-dialog-title');
  if(capture&&demonstration&&[1440,768,390,320].includes(width))await page.screenshot({path:capture+'/modal-'+width+'.png'});
  await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
  assert(await open.evaluate(el=>el===document.activeElement));
  await open.click();
  await dialog.locator('button[type=submit]').click();
  assert.equal(handoff,undefined);
  await dialog.locator('#review-name').fill('Test & Bride');
  await dialog.locator('input[name=rating][value="4"]').check();
  await dialog.locator('#review-text').fill('Beautiful dress!\nThank you.');
  assert.equal(await dialog.locator('[data-review-rating-label]').textContent(),'Satisfied');
  assert.equal(await dialog.locator('.is-selected').count(),4);
  const consent=dialog.locator('input[name=permissionToPublish]');
  assert(await consent.evaluate(el=>el.required&&!el.checked&&el.validity.valueMissing));
  await dialog.locator('button[type=submit]').click();
  assert.equal(handoff,undefined,'unchecked permission must block WhatsApp handoff');
  assert(await dialog.evaluate(el=>el.open));
  assert(await consent.evaluate(el=>!el.validity.valid));
  await consent.check();
  assert(await consent.evaluate(el=>el.validity.valid));
  await consent.uncheck();
  await dialog.locator('button[type=submit]').click();
  assert.equal(handoff,undefined,'revoked permission must block WhatsApp handoff');
  await consent.check();
  await Promise.all([page.waitForURL('https://wa.me/**'),dialog.locator('button[type=submit]').click()]);
  const url=new URL(handoff);
  assert.equal(url.pathname,'/27680458811');
  assert(url.searchParams.get('text').includes('*Name:* Test & Bride\n*Rating:* 4/5'));
  assert(url.searchParams.get('text').includes('Beautiful dress!\nThank you.'));
  assert(url.searchParams.get('text').includes('*Permission to publish:* Yes'));
  assert.deepEqual(errors,[]);
  console.log('Reviews '+width+'px: layout, modal, keyboard, validation and WhatsApp handoff passed');
  await page.close();
 }
}finally{await browser.close();}
