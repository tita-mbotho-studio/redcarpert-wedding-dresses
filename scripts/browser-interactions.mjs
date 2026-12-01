import {browserRoot,browserPrefix} from './lib/browser-url.mjs';
import {chromium} from 'playwright';import assert from 'node:assert/strict';import fs from 'node:fs';
import products from '../src/data/products.json' with { type: 'json' };
import { catalogueProducts } from '../src/data/catalogue.ts';
import { displaySalePriceForDress, displayRentalPriceForDress } from '../src/lib/pricing.ts';
(async()=>{const b=await chromium.launch({args:['--no-sandbox']});let results=[];
for(const width of [1440,768,390]){
const p=await b.newPage({viewport:{width,height:900}});let errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.goto((browserRoot+"/"),{waitUntil:'domcontentloaded'});await p.waitForTimeout(2600);
if(width===1440){
  await p.keyboard.press('ArrowDown');
  await p.waitForFunction(()=>scrollY>0);
  assert(await p.evaluate(()=>scrollY>0),'native keyboard scrolling');
  await p.mouse.wheel(0,320);
  await p.waitForFunction(()=>scrollY>100);
  assert(await p.evaluate(()=>scrollY>100),'native wheel scrolling');
  await p.evaluate(()=>scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
  await p.waitForTimeout(100);
  assert(await p.evaluate(()=>document.querySelector('footer[data-homepage-footer]').getBoundingClientRect().top<innerHeight),'footer follows photos in natural flow');
  // The approved header tucks away on downward scroll; reveal it with
  // an upward wheel gesture before testing the logo's Home reset.
  await p.mouse.move(width/2,450);
  await p.mouse.wheel(0,-340);
  await p.waitForFunction(()=>!document.body.classList.contains('redcarpert-header-tucked'));
  assert(await p.evaluate(()=>!document.body.classList.contains('redcarpert-header-tucked')),'header returns on upward scroll');
  await p.locator('#header #logo-container > a').click();
  await p.waitForFunction(()=>scrollY<5,{},{timeout:5000});
}
else{await p.locator('#header .mobile-nav').click();await p.locator('#header .mob-nav-menu').waitFor({state:'visible'});assert(await p.locator('#header .mob-nav-menu').isVisible());await p.locator('#header .mob-nav-arrow').click();await p.locator('#header .mob-nav-menu .sub-menu').waitFor({state:'visible'});assert(await p.locator('#header .mob-nav-menu .sub-menu').isVisible());await p.locator('#header .mob-nav-menu a').filter({hasText:/^Mermaid$/}).click();await p.waitForURL(url=>url.pathname.includes(browserPrefix+'/product-category/mermaid'));assert(p.url().includes(browserPrefix+'/product-category/mermaid'));}
await p.goto((browserRoot+"/product/"),{waitUntil:'domcontentloaded'});await p.waitForTimeout(1500);
const filterButtons=await p.locator('.redcarpert-catalogue-filter').evaluate(group=>
  [...group.querySelectorAll('button[data-filter-category]')].map(button=>{
    const r=button.getBoundingClientRect();
    return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right};
  }));
assert.equal(filterButtons.length,6,'all six catalogue filter choices must remain');
const filterRows=[];
for(const button of filterButtons){
  const row=filterRows.find(items=>Math.abs(items[0].y-button.y)<2);
  if(row)row.push(button);else filterRows.push([button]);
  assert(button.height>=43.5,width+'px filter needs a touch-friendly height');
  assert(button.width<=210.5,width+'px filter button must stay compact');
  assert(button.x>=-1&&button.right<=width+1,width+'px filter button must not overflow');
}
assert.deepEqual(filterRows.map(row=>row.length),width<=640?[2,2,2]:width<=1000?[3,3]:[4,2],
  width+'px category filters should use compact responsive rows');
assert.equal(await p.locator('[data-catalogue-id]').count(),products.dresses.length);
const expectedByCategory=Object.fromEntries(['mermaid','ball_gown','ruffled','modern_tradition','two_in_one'].map(category=>[
 category,catalogueProducts.filter(dress=>dress.collections.includes(category)).length]));
for(const [category,expected] of Object.entries(expectedByCategory)){
  await p.locator('[data-filter-category="'+category+'"]').click();
  assert.equal(await p.locator('[data-catalogue-id]:visible').count(),expected);
  assert.equal(await p.locator('[data-filter-status]').textContent(),'Showing '+expected+' of '+products.dresses.length+' wedding dresses');
}await p.locator('[data-filter-category="all"]').click();await p.locator('[data-catalogue-id="mermaid-lefa-dress"] a').click();await p.waitForURL(url=>url.pathname.includes('/product/preview/mermaid-lefa-dress'));assert(p.url().includes('/product/preview/mermaid-lefa-dress'));const price=products.dresses.find(d=>d.id==='mermaid-lefa-dress')?.priceZar;assert(price!==undefined);assert.equal(await p.locator('[data-sale-price]').textContent(),displaySalePriceForDress('mermaid-lefa-dress'));assert.equal(await p.locator('[data-rental-price]').textContent(),displayRentalPriceForDress('mermaid-lefa-dress'));assert.equal(await p.locator('[data-related-dress]').count(),1);assert.equal(await p.locator('.redcarpert-detail-collection').count(),0);const fitting=p.locator('[data-detail-preview] .redcarpert-detail-actions a.redcarpert-detail-fitting-button');assert.equal(await fitting.getAttribute('aria-label'),'Book a Fitting via WhatsApp');assert.equal(await fitting.textContent(),'');const liveLink=new URL(await fitting.getAttribute('href'));assert.equal(liveLink.hostname,'wa.me');assert.equal(liveLink.pathname,'/27680458811');assert.match(liveLink.searchParams.get('text'),/\*Dress:\* Lefa Dress/);assert.match(liveLink.searchParams.get('text'),/\*Collection:\* Mermaid/);assert.match(liveLink.searchParams.get('text'),/\*Sale Price:\* R /);assert.match(liveLink.searchParams.get('text'),/\*Rental Price Range:\* R /);assert.equal(await fitting.getAttribute('target'),'_blank');assert.equal(await p.locator('#enquiry-preview').count(),0);await p.context().route('https://wa.me/**',req=>req.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>Intercepted WhatsApp link</title>'}));const [fittingPopup]=await Promise.all([p.context().waitForEvent('page'),fitting.click()]);await fittingPopup.waitForLoadState('domcontentloaded');assert.equal(fittingPopup.url(),liveLink.toString());await fittingPopup.close();const beforePhoto=await p.locator('[data-detail-gallery]').getAttribute('data-active-photo');await p.locator('[data-gallery-active-image]').click();const dressDialog=p.locator('[data-dress-photo-dialog]');await dressDialog.waitFor({state:'visible'});assert.equal(await dressDialog.locator('.redcarpert-wedding-preview-image').count(),1);assert.equal(await dressDialog.locator('.redcarpert-wedding-preview-close').count(),1);await p.keyboard.press('Escape');await dressDialog.waitFor({state:'hidden'});assert.equal(await p.locator('[data-detail-gallery]').getAttribute('data-active-photo'),beforePhoto);assert.equal(await p.locator('.wpgis-popup,.fancybox-container').count(),0);await p.evaluate(()=>scrollTo(0,document.body.scrollHeight));await p.waitForTimeout(400);const topControl = p.locator('footer > .scroll-to-top');if(await topControl.isVisible()) await topControl.click();else await topControl.evaluate(control=>control.click());await p.waitForFunction(()=>Math.round(scrollY)===0);assert.equal(await p.evaluate(()=>Math.round(scrollY)),0);
await p.goto((browserRoot+"/digital-lookbook/"),{waitUntil:'domcontentloaded'});await p.waitForTimeout(1400);const [download]=await Promise.all([p.waitForEvent('download'),p.getByRole('link',{name:'Download The Bridal Edit (PDF)'}).click()]);const file=await download.path();assert.match(fs.readFileSync(file).subarray(0,8).toString(),/^%PDF-1\.[4-9]/);assert.equal(download.suggestedFilename(),'Redcarpert-The-Bridal-Edit-'+new Date().getFullYear()+'.pdf');assert.deepEqual(errors,[]);results.push({width,homepageScroll:true,navigation:true,catalogue:true,sample:true,enquiry:true,photoModal:true,scrollToTop:true,pdf:true});await p.close();}
fs.writeFileSync('/tmp/10-interactions.json',JSON.stringify(results,null,2));await b.close();console.log(results)})();
