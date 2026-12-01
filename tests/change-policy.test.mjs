import test from 'node:test';
import assert from 'node:assert/strict';
import {modeForChanges} from '../scripts/lib/change-policy.mjs';
test('development change selection is deliberately conservative',()=>{
 for(const files of [[],null,['package-lock.json'],['src/client/customer-reviews.js'],['src/data/client-reviews.json','src/styles/globals.css'],['src/data/products.json'],['.github/workflows/pages.yml'],['docs/../src/unknown.md']])assert.equal(modeForChanges(files),'full');
 assert.equal(modeForChanges(['src/data/client-reviews.json','docs/reviews.md']),'fast');
 assert.equal(modeForChanges(['docs/implementation-91-ci-cd-performance.md']),'fast');
});
