import {changesSince} from './lib/git-changes.mjs';
import {modeForChanges} from './lib/change-policy.mjs';
let mode='full';
try{mode=modeForChanges(changesSince(process.argv[2]));}
catch(error){console.error('Full regression fallback: '+error.message);}
console.log(mode);
