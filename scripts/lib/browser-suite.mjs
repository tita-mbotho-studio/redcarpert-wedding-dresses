/** Every original browser script is retained. Only enhanced traversal depth
 * differs between fast and full; the full release gate never uses fast. */
export const browserScripts=Object.freeze([
  "scripts/browser-lookbook.mjs",
  "scripts/browser-catalogue-cards.mjs",
  "scripts/browser-media-delivery.mjs",
  "scripts/browser-wedding-moments.mjs",
  "scripts/browser-customer-reviews.mjs",
  "scripts/browser-footer-parity.mjs",
  "scripts/browser-modern-icons.mjs",
  "scripts/browser-editorial-layout.mjs",
  "scripts/browser-homepage-native.mjs",
  "scripts/browser-global-loader.mjs",
  "scripts/browser-whatsapp.mjs",
  "scripts/browser-dress-gallery.mjs",
  "scripts/browser-check.mjs",
  "scripts/browser-interactions.mjs",
  "scripts/browser-touch.mjs",
  "scripts/browser-lookbook-enhanced.mjs",
  "scripts/browser-content-alignment.mjs"
]);
export function browserPlan(mode='full') {
 if(!['fast','full'].includes(mode))throw new Error('Unknown browser suite mode: '+mode);
 return browserScripts.map(script=>({script,args:(/\/browser-(lookbook-enhanced|check)\.mjs$/.test(script))?[mode==='full'?'--exhaustive':'--representative']:[]}));
}
export function workerCount(value) {
 const workers=Number(value);
 if(!Number.isSafeInteger(workers)||workers<1||workers>4)throw new Error('Browser workers must be an integer from 1 to 4');
 return workers;
}
