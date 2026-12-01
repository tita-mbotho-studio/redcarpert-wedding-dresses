import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
// Keep source tests independent of stale dist/ output on developer machines.
// All generated-site tests remain in npm run test:dist, after a full build.
const files=readdirSync('tests').filter(name=>name.endsWith('.test.mjs')&&name!=='static-build.test.mjs').sort().map(name=>'tests/'+name);
if(!files.length)throw new Error('No source tests found');
const result=spawnSync(process.execPath,['--experimental-strip-types','--test',...files],{stdio:'inherit'});
if(result.error)throw result.error;
process.exitCode=result.status??1;
