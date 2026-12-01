import { mkdir, rm, readFile, copyFile } from "node:fs/promises";
import path from "node:path";
import { catalogueProducts } from "../src/data/catalogue.ts";
import { lookbookCachePaths, readValidatedLookbookCache, type LookbookProfile } from "./lib/lookbook-assets.ts";

const root=path.resolve(".cache/exported-lookbook-image-cache");
const audit=JSON.parse(await readFile(".generated/lookbook-image-audit.json","utf8"));
const profile=audit.profile as LookbookProfile;
if(audit.photoCount!==catalogueProducts.length||audit.photos.length!==catalogueProducts.length)
  throw new Error("Incomplete image audit for portable cache");
await rm(root,{recursive:true,force:true});
for(const product of catalogueProducts){
  const source=await readValidatedLookbookCache(product,profile);
  const expected=audit.photos.find((p:{id:string})=>p.id===product.id);
  if(JSON.stringify(expected)!==JSON.stringify(source.audit))throw new Error("Generated image audit mismatch "+product.id);
  const original=lookbookCachePaths(product,profile);
  const target=lookbookCachePaths(product,profile,root);
  await mkdir(target.directory,{recursive:true});
  await copyFile(original.file,target.file);
  await copyFile(original.record,target.record);
  await readValidatedLookbookCache(product,profile,root);
}
console.log("Portable image cache: "+catalogueProducts.length+" validated JPEG/JSON pairs, "+audit.imageBytes+" JPEG bytes.");
