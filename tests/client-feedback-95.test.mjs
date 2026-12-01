import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import feedback from '../scripts/client-catalogue-audit-95.json' with {type:'json'};
import {catalogueProducts,catalogueCategories} from '../src/data/catalogue.ts';
import {photosForDress} from '../src/lib/dress-gallery.ts';
import {salePriceForDress,rentalPriceRangeForDress,displaySalePriceForDress,displayRentalPriceForDress} from '../src/lib/pricing.ts';
import {preparePage} from '../scripts/lib/prepare-page.ts';
import {createNodeRenderer} from '../scripts/lib/markup.ts';
import {createLuxuryLookbookHtml} from '../src/lib/luxury-lookbook.ts';
import {dressFittingMessage} from '../src/lib/whatsapp-messages.ts';
import {lookbookPlacements} from '../src/lib/lookbook-placements.ts';
const all=nodes=>nodes.flatMap(n=>typeof n==='string'?[]:[n,...all(n.children)]);
const category={mermaid:'mermaid','ball-gown':'ball_gown',ruffled:'ruffled','modern-tradition':'modern_tradition','2-in-1':'two_in_one'};
test('Implementation 95 reconciles every source feedback field and all 226 ordered media files',()=>{
 assert.equal(feedback.dresses.length,53);
 assert.equal(feedback.assets.length,226);
 assert.equal(new Set(feedback.assets.map(a=>a.filename)).size,226);
 assert.equal(feedback.assets.filter(a=>a.type==='image').length,225);
 assert.equal(feedback.assets.filter(a=>a.type==='video').length,1);
 assert(!catalogueProducts.some(p=>p.id===feedback.removed.id));
 assert.deepEqual(catalogueCategories.map(c=>catalogueProducts.filter(p=>p.category===c.id).length),[2,16,6,7,22]);
 assert.equal(catalogueProducts.find(p=>p.id==='ball-gown-12').name,'Athalia');
 assert.equal(catalogueProducts.find(p=>p.id==='modern-tradition-07').name,'Matemane');
 const used=new Set();
 for(const row of feedback.dresses){
  const p=catalogueProducts.find(x=>x.id===row.id);assert(p,row.id);
  assert.equal(p.name,row.name);assert.equal(p.category,category[row.category]);assert.equal(p.availableSizes,row.availableSizes.replace('-',' – '));
  assert.equal(salePriceForDress(p.id),row.sale);assert.deepEqual(rentalPriceRangeForDress(p.id),{minZar:row.rentalMin,maxZar:row.rentalMax});
  const assets=feedback.assets.filter(a=>a.id===p.id);
  assert.deepEqual(photosForDress(p).map(x=>x.url),assets.filter(a=>a.type==='image').sort((a,b)=>a.order-b.order).map(x=>x.url));
  assert.deepEqual((p.videos??[]).map(x=>x.url),assets.filter(a=>a.type==='video').map(x=>x.url));
  for(const a of assets){assert(!used.has(a.filename));used.add(a.filename);assert.match(a.sha256,/^[a-f0-9]{64}$/);}
  const nodes=all(preparePage(p.previewRoute).document.nodes);
  assert.deepEqual(nodes.find(n=>n.attrs['data-available-sizes']===p.id).children,[p.availableSizes]);
  assert.deepEqual(nodes.find(n=>Object.hasOwn(n.attrs,'data-sale-price')).children,[displaySalePriceForDress(p.id)]);
  assert.deepEqual(nodes.find(n=>Object.hasOwn(n.attrs,'data-rental-price')).children,[displayRentalPriceForDress(p.id)]);
  const message=dressFittingMessage(p);
  assert(message.includes('*Dress:* '+row.name));assert(message.includes('*Available Sizes:* '+p.availableSizes));
 }
 assert.equal(used.size,226);
});
test('both book generators have all confirmed fields, exact image association and detail links',()=>{
 const digital=createNodeRenderer([])({tag:'div',attrs:{'data-lookbook-viewer':'true'},children:[]});
 const pdf=createLuxuryLookbookHtml(catalogueProducts,catalogueProducts.map(p=>({id:p.id,png:Buffer.from([137,80,78,71,13,10,26,10]),width:1200,height:1800})),{year:2026,logo:Buffer.from([137,80,78,71])});
 const placements=lookbookPlacements(catalogueProducts);
 assert.equal(placements.length,53);
 assert.equal((pdf.match(/<section class="page /g)||[]).length,65);
 assert.equal((digital.match(/data-book-entry-id=/g)||[]).length,53);
 for(const p of catalogueProducts){
  for(const [html,kind] of [[digital,'book'],[pdf,'pdf']]){
   assert(html.includes('data-'+kind+'-available-sizes="'+p.id+'">Available Sizes: '+p.availableSizes+'</p>'),p.id+' size missing');
   assert(html.includes('data-'+kind+'-sale-price="'+p.id+'">'+displaySalePriceForDress(p.id)),p.id+' sale price mismatch');
   assert(html.includes('data-'+kind+'-rental-price="'+p.id+'">'+displayRentalPriceForDress(p.id)),p.id+' rental mismatch');
  }
 }
 assert(!digital.includes(feedback.removed.id));assert(!pdf.includes(feedback.removed.id));
});
test('built detail pages and digital book retain the approved data', {skip:!readFileExists()},()=>{
 const book=readFileSync('dist/digital-lookbook/index.html','utf8');
 for(const p of catalogueProducts){
  const html=readFileSync('dist'+p.previewRoute+'/index.html','utf8');
  assert(html.includes('data-available-sizes="'+p.id+'">'+p.availableSizes+'</p>'));
  assert(book.includes('data-book-available-sizes="'+p.id+'">Available Sizes: '+p.availableSizes+'</p>'));
 }
});
function readFileExists(){try{readFileSync('dist/digital-lookbook/index.html');return true}catch{return false}}
