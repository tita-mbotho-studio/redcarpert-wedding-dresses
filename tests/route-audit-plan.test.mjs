import test from 'node:test';
import assert from 'node:assert/strict';
import {routeAuditPlan} from '../scripts/lib/route-audit-plan.mjs';
import {catalogueProducts} from '../src/data/catalogue.ts';
import {publicStaticRoutes} from '../src/lib/public-routes.ts';
import {sitePages} from '../src/data/site.ts';
const routes=['/',...publicStaticRoutes(sitePages,catalogueProducts.map(p=>p.previewRoute))];
test('full audit retains all route and reload combinations',()=>{
 const full=routeAuditPlan(routes,catalogueProducts,true);
 assert.deepEqual(full.map(x=>x.width),[1440,768,390]);
 for(const {cases} of full){
  assert.deepEqual(cases.map(c=>c.route),routes);
  assert(cases.every(c=>c.reload));
 }
});
test('fast audit covers every route at desktop and each page family at all widths',()=>{
 const fast=routeAuditPlan(routes,catalogueProducts,false);
 assert.deepEqual(fast[0].cases.map(c=>c.route),routes);
 const categories=new Set(catalogueProducts.map(p=>p.category));
 for(const {cases} of fast.slice(1)){
  assert(routes.filter(r=>!r.startsWith('/product/preview/')).every(r=>cases.some(c=>c.route===r&&c.reload)));
  assert.deepEqual(new Set(cases.filter(c=>c.route.startsWith('/product/preview/')).map(c=>catalogueProducts.find(p=>p.previewRoute===c.route).category)),categories);
  assert(cases.every(c=>c.reload));
 }
 assert.throws(()=>routeAuditPlan([...routes,'/product/preview/unmapped'],catalogueProducts,false));
});
