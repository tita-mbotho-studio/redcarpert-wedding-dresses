import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { CatalogueProduct } from "../../src/data/catalogue.ts";
import { catalogueCategories } from "../../src/data/catalogue.ts";
import { createLuxuryLookbookHtml, createLuxuryLookbookPdf, type LuxuryLookbookImage, type LuxuryLookbookOptions } from "../../src/lib/luxury-lookbook.ts";
import { lookbookPlacements } from "../../src/lib/lookbook-placements.ts";
import type { ImageAuditEntry, LookbookProfile } from "./lookbook-assets.ts";

const hash = (value: string | Buffer) => createHash("sha256").update(value).digest("hex");
export function pdfCacheKey(inputs: readonly unknown[]): string {
  return hash(JSON.stringify(inputs));
}
export function validPdfBytes(pdf: Buffer, pageCount: number): boolean {
  return /^%PDF-1\.[4-9]/.test(pdf.subarray(0,8).toString()) &&
    new RegExp("/Count " + pageCount + "\\b").test(pdf.toString("latin1")) &&
    pdf.includes(Buffer.from("/DCTDecode"));
}

/** Only reuse a previously generated PDF if its input fingerprint, exact
 * bytes and expected page structure still match. Any bad cache is a miss. */
export async function loadOrGeneratePdf(
  directory: string, key: string, pageCount: number, generate: () => Promise<Buffer>,
  force = false,
): Promise<{pdf: Buffer; hit: boolean}> {
  if (!/^[a-f0-9]{64}$/.test(key) || !Number.isSafeInteger(pageCount) || pageCount < 1)
    throw new Error("Invalid PDF cache identity");
  const file=path.join(directory,key+".pdf");
  const record=path.join(directory,key+".json");
  if (!force) {
    try {
      const [pdf, json]=await Promise.all([readFile(file),readFile(record,"utf8")]);
      const saved=JSON.parse(json);
      if(saved.key!==key||saved.pages!==pageCount||saved.bytes!==pdf.length||
        saved.sha256!==hash(pdf)||!validPdfBytes(pdf,pageCount)) throw new Error("Invalid cached PDF");
      return {pdf,hit:true};
    } catch { /* Re-render from validated source, never publish a stale file. */ }
  }
  const pdf=await generate();
  if(!validPdfBytes(pdf,pageCount))throw new Error("Rendered PDF failed cache integrity check");
  const suffix="."+randomUUID()+".tmp";
  try {
    await mkdir(directory,{recursive:true});
    await writeFile(file+suffix,pdf);
    await writeFile(record+suffix,JSON.stringify({key,pages:pageCount,bytes:pdf.length,sha256:hash(pdf)})+"\n");
    await rename(file+suffix,file);
    await rename(record+suffix,record);
  } catch(error) {
    // Cache persistence is an optimization, never a requirement for a valid PDF.
    console.warn("[Bridal Edit] Could not save PDF cache:",error);
  } finally {
    await Promise.all([rm(file+suffix,{force:true}),rm(record+suffix,{force:true})]);
  }
  return {pdf,hit:false};
}

export async function cachedLuxuryLookbookPdf(
  products:readonly CatalogueProduct[], images:readonly LuxuryLookbookImage[],
  audit:readonly ImageAuditEntry[], options:LuxuryLookbookOptions, profile:LookbookProfile,
):Promise<Buffer>{
  const records=new Map(audit.map(photo=>[photo.id,photo]));
  if(images.length!==products.length||records.size!==products.length)throw new Error("Incomplete PDF cache inputs");
  // Render a canonical input document. File names include the validated
  // encoded JPEG hash, not an absolute runner/workstation cache directory.
  // The actual PDF renderer still uses the original validated file paths.
  const canonicalImages=images.map(image=>{
    const photo=records.get(image.id);
    if(!photo||photo.width!==image.width||photo.height!==image.height||!/^[a-f0-9]{64}$/.test(photo.sha256))
      throw new Error("Invalid PDF cache photo identity: "+image.id);
    return {id:image.id,width:image.width,height:image.height,
      filePath:path.join(path.parse(process.cwd()).root,"redcarpert-pdf-inputs",image.id+"-"+photo.sha256+".jpg")};
  });
  const html=createLuxuryLookbookHtml(products,canonicalImages,options);
  const [renderer,lock]=await Promise.all([readFile("src/lib/luxury-lookbook.ts"),readFile("package-lock.json")]);
  const key=pdfCacheKey(["redcarpert-pdf-cache-v1",html,audit,profile,hash(renderer),hash(lock),process.platform,process.arch,process.versions.node]);
  const pageCount=lookbookPlacements(products).length+catalogueCategories.length+7;
  const force=process.env.REDCARPERT_PDF_REBUILD==="1"||process.env.REDCARPERT_BOOK_PREVIEW==="1";
  const result=await loadOrGeneratePdf(path.resolve(".cache/redcarpert-lookbook-pdf"),key,pageCount,
    ()=>createLuxuryLookbookPdf(products,images,options),force);
  console.log("[Bridal Edit] PDF cache "+(result.hit?"HIT":"MISS")+" "+key.slice(0,12));
  return result.pdf;
}
