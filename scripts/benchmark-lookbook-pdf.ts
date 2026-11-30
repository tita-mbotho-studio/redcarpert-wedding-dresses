import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { catalogueProducts } from "../src/data/catalogue.ts";
import { createLuxuryLookbookPdf } from "../src/lib/luxury-lookbook.ts";
import { LOOKBOOK_PROFILES, prepareLookbookProfiles, type LookbookProfile } from "./lib/lookbook-assets.ts";

const profiles=Object.keys(LOOKBOOK_PROFILES) as LookbookProfile[];
const directory=path.resolve(".cache/redcarpert-lookbook/benchmarks");
await mkdir(directory,{recursive:true});
const prepared=await prepareLookbookProfiles(catalogueProducts,profiles);
const logo=await readFile("public/redcarpert/brand/redcarpert-logo.png");
const year=new Date().getFullYear();
const report=[];
for(const profile of profiles){
  const {images,audit}=prepared.get(profile)!;
  const pdf=await createLuxuryLookbookPdf(catalogueProducts,images,{year,logo});
  const file=path.join(directory,"The-Bridal-Edit-"+profile+".pdf");
  await writeFile(file,pdf);
  const imageBytes=audit.reduce((sum,photo)=>sum+photo.byteSize,0);
  const row={profile,...LOOKBOOK_PROFILES[profile],photos:images.length,pdfByteSize:pdf.length,imageBytes,
    meanImageBytes:Math.round(imageBytes/images.length),maxImageBytes:Math.max(...audit.map(p=>p.byteSize)),
    minEffectiveDpi:Math.min(...audit.map(p=>p.effectiveDpi)),
    maxEffectiveDpi:Math.max(...audit.map(p=>p.effectiveDpi)),
    projected300PhotoImageBytes:Math.round(imageBytes/images.length*300)};
  report.push(row);
  await writeFile(path.join(directory,profile+"-audit.json"),JSON.stringify({...row,photoCount:row.photos,photos:audit},null,2));
  console.log("[PDF benchmark] "+JSON.stringify(row));
}
await writeFile(path.join(directory,"report.json"),JSON.stringify(report,null,2)+"\n");
console.table(report);
console.log("Review generated PDFs in "+directory+" at normal size and 200% before selecting the production profile.");
