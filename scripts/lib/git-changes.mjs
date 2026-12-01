import {execFileSync} from 'node:child_process';
const git=args=>execFileSync('git',args,{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
export function changesSince(base){
 if(!base)throw Error('Missing comparison base');
 const sha=git(['rev-parse','--verify',base+'^{commit}']);
 if(!/^[a-f0-9]{40}$/.test(sha))throw Error('Invalid comparison commit');
 git(['merge-base','--is-ancestor',sha,'HEAD']);
 if(git(['status','--porcelain']))throw Error('Dirty worktree');
 return git(['diff','--name-only','--no-renames',sha,'HEAD']).split('\n').filter(Boolean);
}
