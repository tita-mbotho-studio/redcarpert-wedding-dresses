import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCustomerReviews, reviewSummary, renderCustomerReviews, customerReviews, demonstrationReviews } from '../src/lib/customer-reviews.ts';
import { preparePage } from '../scripts/lib/prepare-page.ts';
import { createNodeRenderer } from '../scripts/lib/markup.ts';
const valid={id:'review-test',customerName:'Test customer',rating:4,review:'Private test only <script>alert(1)</script>',date:'2026-11-30',permissionToPublish:true};
const nodes=items=>items.flatMap(n=>typeof n==='string'?[]:[n,...nodes(n.children)]);
test('customer reviews validate consent, dates, unique ids, ratings and content',()=>{
 assert.equal(parseCustomerReviews([valid])[0].rating,4);
 for(const override of [{rating:0},{rating:6},{rating:4.5},{rating:'5'},{permissionToPublish:false},{date:'2026-02-30'},{customerName:' '},{review:''},{id:'bad id'}])
   assert.throws(()=>parseCustomerReviews([{...valid,...override}]));
 assert.throws(()=>parseCustomerReviews([valid,valid]));
 assert.deepEqual(reviewSummary([]),{count:0,average:null});
 const items=parseCustomerReviews([valid,{...valid,id:'newer',rating:5,date:'2026-12-01'}]);
 assert.equal(items[0].id,'newer');assert.deepEqual(reviewSummary(items),{count:2,average:4.5});
});
test('static reviews render safely and only show a rating summary when reviews exist',()=>{
 const render=createNodeRenderer(['/reviews']);
 const empty=renderCustomerReviews([]).map(render).join('');
 assert(!empty.includes('redcarpert-review-average'));assert(empty.includes('once they are approved'));
 const populated=renderCustomerReviews(parseCustomerReviews([valid])).map(render).join('');
 assert(populated.includes('4.0 out of 5'));assert(populated.includes('Based on 1 published review'));
 assert(populated.includes('&lt;script&gt;'));assert(!populated.includes('<script>'));
 assert(populated.includes('method="dialog"'));
 assert.equal(customerReviews.every(r=>r.permissionToPublish),true);
});
test('only dedicated reviews page contains review content; shared links reach all pages',()=>{
 for(const route of ['/','/reviews','/about-us','/product']){
  const list=nodes(preparePage(route).document.nodes);
  assert.equal(list.filter(n=>Object.hasOwn(n.attrs,'data-review-dialog')).length,route==='/reviews'?1:0);
  assert.equal(list.filter(n=>n.tag==='a'&&n.attrs.href==='/reviews/').length,2);
  if(route==='/reviews')assert.equal(list.filter(n=>n.attrs.href==='/reviews/'&&n.attrs['aria-current']==='page').length,1);
 }
});

 test('four clearly marked fictional reviews are opt-in and excluded from production',()=>{
 const render=createNodeRenderer(['/reviews']);
 assert.equal(demonstrationReviews.length,4);
 assert.deepEqual(reviewSummary(demonstrationReviews),{count:4,average:4.25});
 assert.throws(()=>renderCustomerReviews(demonstrationReviews),/explicit preview/);
 const preview=preparePage('/reviews',true).document.nodes.map(render).join('');
 const normal=preparePage('/reviews').document.nodes.map(render).join('');
 assert(preview.includes('fictional reviews'));assert(preview.includes('Based on 4 demonstration reviews'));
 assert.equal((preview.match(/data-review-id="demo-/g)||[]).length,4);
 assert(!normal.includes('data-review-demo'));assert(!normal.includes('Sample Bride'));
 assert(!preparePage('/',true).document.nodes.map(render).join('').includes('Sample Bride'));
 });

test('publication permission is explicitly required and never preselected',()=>{
 const list=nodes(renderCustomerReviews([]));
 const consent=list.find(n=>n.tag==='input'&&n.attrs.name==='permissionToPublish');
 assert.equal(consent.attrs.required,'');
 assert(!Object.hasOwn(consent.attrs,'checked'));
 const helper=list.find(n=>n.attrs.id===consent.attrs['aria-describedby']);
 assert.deepEqual(helper.children,['Required to submit your review.']);
 assert(!JSON.stringify(list).includes('Optional. You can share private feedback'));
});

 test('approved customer reviews appear in the real review page, with the actual rating and consent',()=>{
 const render=createNodeRenderer(['/reviews']);
 const html=preparePage('/reviews').document.nodes.map(render).join('');
 const summary=reviewSummary(customerReviews);
 assert(customerReviews.length>0);
 assert(customerReviews.every(r=>r.permissionToPublish===true));
 assert(html.includes(summary.average.toFixed(1)+' out of 5'));
 assert(html.includes('Based on '+summary.count+' published '+(summary.count===1?'review':'reviews')));
 for(const review of customerReviews){
  assert(html.includes('data-review-id="'+review.id+'"'));
  assert(html.includes('datetime="'+review.date+'"'));
  assert(html.includes(render(review.customerName)));
  assert(html.includes(render(review.review)));
  if(review.dressName)assert(html.includes(render(review.dressName)));
 }
 assert(!html.includes('data-review-id="demo-'));
 assert(!html.includes('data-review-demo'));
 });
