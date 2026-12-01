import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
import {chromium} from 'playwright';
import {provisionBrowser} from './lib/browser-provisioning.mjs';

const started=performance.now();
const cli=(args,timeout)=>execFileSync(process.execPath,['node_modules/playwright/cli.js',...args],{stdio:'inherit',timeout});
async function probe(){
 // Exercise the same launch options as production PDF and browser tests.
 const browser=await chromium.launch({headless:true,args:['--no-sandbox'],timeout:15000});
 try{
  const page=await browser.newPage({viewport:{width:800,height:600}});
  page.setDefaultTimeout(10000);
  await page.setContent('<!doctype html><html><body><h1 style="font-family:Georgia,serif">Red Carpet — Bridal Edit</h1><p style="font-family:Arial,sans-serif">R 12 500 • 2026</p><canvas width="8" height="8"></canvas></body></html>');
  await page.evaluate(async()=>{await document.fonts.ready;const c=document.querySelector('canvas').getContext('2d');c.fillStyle='red';c.fillRect(0,0,8,8);});
  const session=await page.context().newCDPSession(page);
  await session.send('DOM.enable');
  await session.send('CSS.enable');
  const {root}=await session.send('DOM.getDocument');
  for(const selector of ['h1','p']){
   const {nodeId}=await session.send('DOM.querySelector',{nodeId:root.nodeId,selector});
   const {fonts}=await session.send('CSS.getPlatformFontsForNode',{nodeId});
   assert(fonts.some(font=>font.glyphCount>0),'No usable font for '+selector);
   console.log('Rendered '+selector+' using '+fonts.map(f=>f.familyName+':'+f.glyphCount).join(', '));
  }
  const screenshot=await page.screenshot({timeout:10000});
  assert.equal(screenshot.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  const pdf=await page.pdf({format:'A4',printBackground:true,timeout:10000});
  assert(pdf.subarray(0,5).toString()==='%PDF-'&&pdf.length>1000,'PDF rendering failed');
 }finally{await browser.close();}
}
await provisionBrowser({
 installBrowser:()=>cli(['install','--only-shell','chromium'],90000),
 probe,
 // Only invoked after an actual launch/rendering failure. Retain the
 // supported Playwright installer and fail closed if repair is unsuccessful.
 installDependencies:()=>cli(['install-deps','chromium'],240000),
});
console.log('BROWSER_SETUP_SECONDS='+((performance.now()-started)/1000).toFixed(2));
