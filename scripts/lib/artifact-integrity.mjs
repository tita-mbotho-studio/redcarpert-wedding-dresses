import {createHash} from 'node:crypto';
import {readdir,readFile} from 'node:fs/promises';
import path from 'node:path';
export async function snapshotArtifact(root){
 const files=[];
 async function walk(directory){
  for(const entry of await readdir(directory,{withFileTypes:true})){
   const full=path.join(directory,entry.name);
   if(entry.isDirectory())await walk(full);
   else if(entry.isFile()){
    const content=await readFile(full);
    files.push({path:path.relative(root,full).split(path.sep).join('/'),bytes:content.length,sha256:createHash('sha256').update(content).digest('hex')});
   }else throw Error('Unexpected non-regular artifact entry: '+full);
  }
 }
 await walk(root);
 files.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
 if(!files.length)throw Error('Empty release artifact');
 return {files,sha256:createHash('sha256').update(JSON.stringify(files)).digest('hex')};
}
