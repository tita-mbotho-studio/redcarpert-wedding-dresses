import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createNodeRenderer} from '../scripts/lib/markup.ts';

test('local check and development avoid PDF generation; full production build remains strict',()=>{
 const {scripts}=JSON.parse(readFileSync('package.json','utf8'));
 assert.equal(scripts.check,'npm run lint && npm run typecheck && npm test');
 assert.match(scripts.dev,/scripts\/generate\.ts --local-review --demo-reviews/);
 assert.match(scripts['dev:clean'],/scripts\/generate\.ts --local-review/);
 assert.equal(scripts.build,'tsx scripts/generate.ts && vite build');
 assert(!Object.hasOwn(scripts,'pdf:generate'));
 assert.equal(scripts.test,'node scripts/run-source-tests.mjs');
 assert.match(scripts['test:dist'],/tests\/static-build\.test\.mjs/);
 const generator=readFileSync('scripts/generate.ts','utf8');
 assert.match(generator,/if \(localReview\) \{[\s\S]*?\} else \{[\s\S]*?await import\('\.\/lib\/lookbook-pdf-cache'\)[\s\S]*?await prepareLookbookImages/);
 for(const path of ['.github/workflows/verify.yml','.github/workflows/pages.yml']){
  const yaml=readFileSync(path,'utf8');
  assert.match(yaml,/npm run build/);
  assert.match(yaml,/npm run test:dist/);
  assert.match(yaml,/pdftotext/);
  assert.doesNotMatch(yaml,/export-lookbook-cache|--local-review/);
 }
});
test('local lookbook remains complete and explicitly disables only the unavailable PDF download',()=>{
 const node={tag:'div',attrs:{'data-lookbook-viewer':'true'},children:[]};
 const local=createNodeRenderer([],{localReview:true})(node);
 const production=createNodeRenderer([])(node);
 assert.equal((local.match(/data-book-entry-id=/g)||[]).length,53);
 assert.equal((local.match(/data-book-available-sizes=/g)||[]).length,53);
 assert.match(local,/<button type="button" class="button redcarpert-icon-cta-button" disabled aria-label="PDF download unavailable in local review"/);
 assert.doesNotMatch(local,/download="Redcarpert-The-Bridal-Edit-/);
 assert.match(production,/download="Redcarpert-The-Bridal-Edit-\d{4}\.pdf"/);
 assert.doesNotMatch(production,/PDF generation is reserved/);
});
