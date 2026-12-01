import test from 'node:test';
import assert from 'node:assert/strict';
import {sitePages} from '../src/data/site.ts';
import {siteMetadata} from '../src/data/metadata.ts';
import {publicStaticRoutes} from '../src/lib/public-routes.ts';
import {preparePage} from '../scripts/lib/prepare-page.ts';
import {catalogueProducts} from '../src/data/catalogue.ts';
import {lookbookPlacements} from '../src/lib/lookbook-placements.ts';
import {createLuxuryLookbookHtml} from '../src/lib/luxury-lookbook.ts';
import {RENTAL_CONDITION_NOTE} from '../src/lib/pricing.ts';
import {createNodeRenderer} from '../scripts/lib/markup.ts';

import {banned,visible} from './helpers/customer-content-audit.mjs';

test('interactive Bridal Edit shows full prices and no obsolete development copy',()=>{
  const html=createNodeRenderer([])({tag:'div',attrs:{'data-lookbook-viewer':'true'},children:[]});
  assert.doesNotMatch(visible(html),banned);
  assert.equal((html.match(/data-book-sale-price=/g)||[]).length,lookbookPlacements(catalogueProducts).length);
  assert.equal((html.match(/data-book-rental-price=/g)||[]).length,lookbookPlacements(catalogueProducts).length);
  assert.equal(html.split(RENTAL_CONDITION_NOTE).length-1,lookbookPlacements(catalogueProducts).length,
    'each canonical client dress should have exactly one rental condition note');
});

test('PDF source contains no development copy, fictional ownership claims or separate WhatsApp text',()=>{
  const images=catalogueProducts.map(p=>({id:p.id,png:Buffer.from([137,80,78,71,13,10,26,10]),width:1200,height:1800}));
  const html=createLuxuryLookbookHtml(catalogueProducts,images,{year:2026,logo:Buffer.from([0x89,0x50,0x4e,0x47])});
  assert.equal((html.match(/<section class="page /g)||[]).length,65);
  assert.equal((html.match(/data-pdf-sale-price=/g)||[]).length,lookbookPlacements(catalogueProducts).length);
  assert.equal((html.match(/data-pdf-rental-price=/g)||[]).length,lookbookPlacements(catalogueProducts).length);
  assert.equal(html.split(RENTAL_CONDITION_NOTE).length-1,lookbookPlacements(catalogueProducts).length,
    'each canonical client dress should have exactly one rental condition note');
  assert.doesNotMatch(visible(html),banned);
  assert.doesNotMatch(visible(html),/Photo on Pexels|client[- ]owned/i);
  assert.match(html,/Your Fitting Journey/);
});

test('all prepared public page text and metadata have no temporary catalogue notices',()=>{
  const routes=['/',...publicStaticRoutes(sitePages,catalogueProducts.map(p=>p.previewRoute))];
  assert.equal(routes.length,65);
  const render=createNodeRenderer(routes);
  for(const route of routes){
    const {document}=preparePage(route);
    assert.doesNotMatch(visible(document.nodes.map(render).join('')),banned,route+' contains temporary public wording');
    assert.doesNotMatch((document.title||siteMetadata.title)+' '+(document.description||siteMetadata.description),banned,route+' has temporary SEO wording');
  }
});
