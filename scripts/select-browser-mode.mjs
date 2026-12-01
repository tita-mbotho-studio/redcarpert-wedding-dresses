import {execFileSync} from 'node:child_process';
import {modeForChanges} from './lib/change-policy.mjs';
const base=process.argv[2];
let mode='full';
try{
 if(!base)throw Error('Missing comparison base');
 const git=args=>execFileSync('git',args,{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
 const sha=git(['rev-parse','--verify',base+'^{commit}']);
 if(!/^[a-f0-9]{40}$/.test(sha))throw Error('Invalid comparison commit');
 git(['merge-base','--is-ancestor',sha,'HEAD']);
 if(git(['status','--porcelain']))throw Error('Dirty worktree');
 const files=git(['diff','--name-only','--no-renames',sha,'HEAD']).split('\n').filter(Boolean);
 mode=modeForChanges(files);
}catch(error){console.error('Full regression fallback: '+error.message);}
console.log(mode);
