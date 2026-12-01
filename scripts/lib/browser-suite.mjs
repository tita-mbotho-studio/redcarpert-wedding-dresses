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

/** Split only by existing viewports: no assertions or routes are omitted. */
export const splitWidths=Object.freeze({
 'scripts/browser-lookbook-enhanced.mjs':[1440,768,390],
 'scripts/browser-check.mjs':[1440,768,390],
 'scripts/browser-content-alignment.mjs':[320,390,768,1024,1440],
});
export function taskPlan(mode,split=false,accelerated=false){
 if(accelerated&&mode!=='full')throw Error('Accelerated traversal requires full mode');
 return browserPlan(mode).map(entry=>accelerated&&entry.script.endsWith('/browser-lookbook-enhanced.mjs')?{...entry,args:[...entry.args,'--accelerated']}:entry).flatMap(entry=>split&&splitWidths[entry.script]
  ?splitWidths[entry.script].map(width=>({...entry,args:[...entry.args,'--width='+width]}))
  :[entry]);
}
export function selectedWidths(args,allowed,modeArgs=[]){
 const widths=args.filter(arg=>arg.startsWith('--width='));
 if(widths.length>1||args.some(arg=>!modeArgs.includes(arg)&&!arg.startsWith('--width=')))throw Error('Invalid browser task arguments');
 if(!widths.length)return allowed;
 const value=Number(widths[0].slice(8));
 if(!allowed.includes(value))throw Error('Invalid browser viewport');
 return [value];
}
export function taskName(entry){
 return entry.script.split('/').at(-1).replace('.mjs','')+(entry.args.find(a=>a.startsWith('--width='))?.replace('--width=','-')??'');
}
export function shardPlan(plan,index=1,total=1){
 if(!Number.isInteger(index)||!Number.isInteger(total)||index<1||total<1||index>total||total>plan.length)throw Error('Invalid browser shard');
 return plan.filter((_,i)=>i%total===index-1);
}
