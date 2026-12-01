import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile, copyFile, rm } from "node:fs/promises";
import { setTimeout as pause } from "node:timers/promises";
import path from "node:path";
import { downloadPortableLookbookSeed, portableLookbookSeedDirectory, isHostedBuild } from "./lookbook-cache-seed.ts";
import sharp from "sharp";
import type { CatalogueProduct } from "../../src/data/catalogue.ts";
import type { LuxuryLookbookImage } from "../../src/lib/luxury-lookbook.ts";

const cacheRoot=path.resolve(".cache/redcarpert-lookbook");
const targetPhotoWidthMm=170;
const targetPhotoHeightMm=164; // Actual PDF dress-photo area in luxury-lookbook.ts
// PDF-only profiles. Keep quality and chroma sampling fixed so the benchmark
// isolates the effect of the placed image resolution.
export const LOOKBOOK_PROFILES = {
  compact: {dpi:180,quality:86},
  balanced: {dpi:200,quality:86},
  detailed: {dpi:220,quality:86},
} as const;
export type LookbookProfile = keyof typeof LOOKBOOK_PROFILES;
export const DEFAULT_LOOKBOOK_PROFILE: LookbookProfile = "detailed";
const cacheVersion="pdf-jpeg-baseline-srgb-444-original-v3";
export function lookbookPhotoBounds(profile:LookbookProfile) {
  const settings=LOOKBOOK_PROFILES[profile];
  if(!settings)throw new Error("Unknown PDF image profile "+profile);
  return {width:Math.round(targetPhotoWidthMm/25.4*settings.dpi),
    height:Math.round(targetPhotoHeightMm/25.4*settings.dpi)};
}
export function lookbookProfileFromEnvironment():LookbookProfile {
  const value=process.env.REDCARPERT_PDF_PROFILE??DEFAULT_LOOKBOOK_PROFILE;
  if(!Object.hasOwn(LOOKBOOK_PROFILES,value))throw new Error("Unknown PDF image profile "+value);
  return value as LookbookProfile;
}
export interface ImageAuditEntry {
  readonly id: string;
  readonly sourceUrl: string;
  readonly sourceWidth: number;
  readonly sourceHeight: number;
  readonly sourceByteSize: number;
  readonly profile: LookbookProfile;
  readonly format: "jpeg";
  readonly encoding: "baseline";
  readonly sha256: string;
  // Encoded, auto-oriented dimensions, not the original dimensions.
  readonly width: number;
  readonly height: number;
  readonly effectiveDpi: number;
  readonly printReady: boolean;
  readonly byteSize: number;
}
const approvedClientPhoto = (url: string): void => {
  const prefix="https://ik.imagekit.io/kw8awoqvwi/red-carpet-wedding-dresses/wedding-dresses/";
  if (!url.startsWith(prefix) || !/\.webp(?:\?updatedAt=\d{13})?$/.test(url)) {
    throw new Error("Unapproved client lookbook image URL "+url);
  }
};
/** Client originals are never artificially upscaled for the PDF. */
export function validateLookbookPhotoDimensions(
  dimensions: { readonly width?: number; readonly height?: number },
  id: string,
): void {
  const {width,height}=dimensions;
  if (!width || !height || !Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width<1 || height<1)
    throw new Error("Invalid lookbook image dimensions for "+id);
}

/** Conservative effective DPI for an image contained within the PDF photo area. */
export function estimateLookbookPrintDpi(width:number,height:number):number {
  if (!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1)
    throw new Error("Invalid processed lookbook image dimensions");
  return Math.round(25.4/Math.min(targetPhotoWidthMm/width,targetPhotoHeightMm/height));
}

/** Download the unchanged ImageKit source for local PDF-only processing.
 * Transient ImageKit timeouts, throttling and network failures are retried;
 * invalid responses, missing photos and image corruption remain hard failures. */
class TransientImageRequestError extends Error {}

function boundedSetting(value:string|undefined,fallback:number,min:number,max:number,label:string):number {
  if(value===undefined)return fallback;
  const n=Number(value);
  if(!/^\d+$/.test(value)||!Number.isSafeInteger(n)||n<min||n>max)throw new Error("Invalid "+label+": "+value);
  return n;
}
/** Keep hosted build time limits unchanged; slower workstations get longer body-download budgets. */
export function lookbookDownloadTimeouts(env:NodeJS.ProcessEnv=process.env):number[] {
  const initial=boundedSetting(env.REDCARPERT_PDF_DOWNLOAD_TIMEOUT_MS,isHostedBuild(env)?20000:120000,1000,300000,"PDF download timeout (ms)");
  return [initial,initial*2,initial*3];
}
export function lookbookDownloadWorkers(env:NodeJS.ProcessEnv=process.env):number {
  return boundedSetting(env.REDCARPERT_PDF_DOWNLOAD_WORKERS,isHostedBuild(env)?3:1,1,6,"PDF download workers");
}

export async function downloadLookbookClientImage(
  url: string,
  id: string,
  fetchImage: typeof fetch = fetch,
  delay: (milliseconds:number) => Promise<void> = milliseconds => pause(milliseconds).then(()=>{}),
): Promise<Buffer> {
  approvedClientPhoto(url);
  const originalUrl=new URL(url);
  originalUrl.searchParams.set("tr","orig-true");
  const timeouts=lookbookDownloadTimeouts();
  for(let attempt=0;attempt<timeouts.length;attempt++) {
    try {
      const response=await fetchImage(originalUrl.toString(),{
        signal:AbortSignal.timeout(timeouts[attempt]),
        headers:{"Accept":"image/webp,image/*"},
      });
      if(!response.ok) {
        const reason="ImageKit HTTP "+response.status+" for "+id;
        if(response.status===408 || response.status===429 || response.status>=500)
          throw new TransientImageRequestError(reason);
        throw new Error(reason);
      }
      const declared=Number(response.headers.get("content-length")||0);
      if(declared>25_000_000)throw new Error("Photo exceeds 25 MB: "+id);
      const buffer=Buffer.from(await response.arrayBuffer());
      if(buffer.length>25_000_000)throw new Error("Photo exceeds 25 MB: "+id);
      if(buffer.length===0)throw new Error("Empty lookbook photograph: "+id);
      return buffer;
    } catch(error) {
      const errorName=error && typeof error==="object" && "name" in error
        ? String(error.name) : "";
      const retryable=error instanceof TransientImageRequestError ||
        error instanceof TypeError || errorName==="TimeoutError" || errorName==="AbortError";
      if(!retryable || attempt===timeouts.length-1)
        throw new Error("Cannot obtain lookbook photograph "+id+
          " after "+(attempt+1)+" attempt(s): "+String(error),{cause:error});
      const backoff=1000*(attempt+1);
      console.warn("[Bridal Edit] "+id+": temporary image download error; retry "+
        (attempt+2)+"/"+timeouts.length+" after "+backoff+" ms ("+String(error)+")");
      await delay(backoff);
    }
  }
  throw new Error("Cannot obtain lookbook photograph "+id);
}

/** Fit the oriented raster inside the exact printed photo box, without cropping
 * or enlarging a smaller original. JPEG is used only for the downloadable PDF.
 * Preserve fine lace/detail with full chroma sampling, and match ivory paper
 * for transparent source pixels. No ImageKit source or web preset is altered. */
export async function prepareOptimizedLookbookPhoto(original:Buffer,id:string,profile:LookbookProfile=DEFAULT_LOOKBOOK_PROFILE):Promise<Buffer> {
  const meta=await sharp(original).metadata();
  validateLookbookPhotoDimensions(meta,id);
  const bounds=lookbookPhotoBounds(profile);
  const result=await sharp(original).rotate().resize({
    ...bounds,fit:"inside",withoutEnlargement:true,kernel:"lanczos3",
  }).toColourspace("srgb").flatten({background:"#FDFBF8"})
    // Avoid progressive scan decoding in PDF readers. Retain the other
    // MozJPEG quality optimisations without enabling the progressive preset.
    .jpeg({quality:LOOKBOOK_PROFILES[profile].quality,chromaSubsampling:"4:4:4",
      progressive:false,optimiseScans:false,optimiseCoding:true,
      trellisQuantisation:true,overshootDeringing:true,quantisationTable:3})
    .toBuffer({resolveWithObject:true});
  const oriented=meta.orientation!==undefined&&meta.orientation>=5&&meta.orientation<=8;
  const sourceWidth=oriented?meta.height!:meta.width!;
  const sourceHeight=oriented?meta.width!:meta.height!;
  assertOptimizedDimensions(sourceWidth,sourceHeight,result.info.width,result.info.height,profile,id);
  assertBaselineLookbookJpeg(await sharp(result.data).metadata(),id);
  return result.data;
}

/** Reject progressive or non-RGB cache files rather than reintroducing
 * the previous progressive JPEG rendering path into the distributed PDF. */
export function assertBaselineLookbookJpeg(meta:{format?:string;isProgressive?:boolean;space?:string;chromaSubsampling?:string;hasAlpha?:boolean},id:string):void {
  if(meta.format!=="jpeg"||meta.isProgressive!==false||meta.space!=="srgb"||
      meta.chromaSubsampling!=="4:4:4"||meta.hasAlpha)
    throw new Error("Expected baseline sRGB 4:4:4 PDF JPEG: "+id);
}

export function assertOptimizedDimensions(sourceWidth:number,sourceHeight:number,width:number,height:number,profile:LookbookProfile,id:string):void {
  validateLookbookPhotoDimensions({width:sourceWidth,height:sourceHeight},id);
  validateLookbookPhotoDimensions({width,height},id);
  const bounds=lookbookPhotoBounds(profile);
  const scale=Math.min(1,bounds.width/sourceWidth,bounds.height/sourceHeight);
  if(width>sourceWidth||height>sourceHeight||width>bounds.width||height>bounds.height||
      Math.abs(width-Math.max(1,Math.round(sourceWidth*scale)))>1||
      Math.abs(height-Math.max(1,Math.round(sourceHeight*scale)))>1||
      (scale===1&&(width!==sourceWidth||height!==sourceHeight)))
    throw new Error("Unexpected optimized PDF image dimensions: "+id);
}

const sha256=(buffer:Buffer|string)=>createHash("sha256").update(buffer).digest("hex");
type PreparedPhoto={image:LuxuryLookbookImage;audit:ImageAuditEntry};

/** Cache identity is independent of OS and renderer paths; source URL revisions and
 * the encoding profile are part of every entry's identity. */
export function lookbookCachePaths(product:Pick<CatalogueProduct,"id"|"image">,profile:LookbookProfile,root=cacheRoot) {
  approvedClientPhoto(product.image);
  if(!/^[a-z0-9][a-z0-9-]*$/i.test(product.id))throw new Error("Invalid PDF cache ID "+product.id);
  const settings=LOOKBOOK_PROFILES[profile];
  const directory=path.join(root,cacheVersion+"-"+profile+"-"+settings.dpi+"dpi-q"+settings.quality);
  const name=product.id+"-"+sha256(product.image).slice(0,20);
  return {directory,file:path.join(directory,name+".jpg"),record:path.join(directory,name+".json")};
}
export async function readValidatedLookbookCache(product:Pick<CatalogueProduct,"id"|"image">,profile:LookbookProfile,root=cacheRoot):Promise<PreparedPhoto> {
  const {file,record}=lookbookCachePaths(product,profile,root);
  const audit=JSON.parse(await readFile(record,"utf8")) as ImageAuditEntry;
  const encoded=await readFile(file);
  const meta=await sharp(encoded).metadata();
  assertBaselineLookbookJpeg(meta,product.id);
  if(audit.id!==product.id||audit.sourceUrl!==product.image||audit.profile!==profile||
     audit.format!=="jpeg"||audit.encoding!=="baseline"||meta.format!=="jpeg"||meta.width!==audit.width||meta.height!==audit.height||
     audit.byteSize!==encoded.length||audit.sha256!==sha256(encoded)||
     !Number.isSafeInteger(audit.sourceByteSize)||audit.sourceByteSize<1)
    throw new Error("Stale PDF image cache "+product.id);
  assertOptimizedDimensions(audit.sourceWidth,audit.sourceHeight,audit.width,audit.height,profile,product.id);
  if(audit.effectiveDpi!==estimateLookbookPrintDpi(audit.width,audit.height)||
    audit.printReady!==(audit.effectiveDpi>=300))throw new Error("Stale PDF image audit "+product.id);
  return {image:{id:product.id,filePath:file,width:audit.width,height:audit.height},audit};
}
/** Only import validated JPEG/JSON pairs for the exact requested product.
 * Never overwrite an already valid destination or copy unrelated archive files. */
export async function importLookbookCachePhoto(product:Pick<CatalogueProduct,"id"|"image">,profile:LookbookProfile,sourceRoot:string,destinationRoot=cacheRoot):Promise<PreparedPhoto> {
  try{return await readValidatedLookbookCache(product,profile,destinationRoot);}catch{/* missing/corrupt */}
  await readValidatedLookbookCache(product,profile,sourceRoot);
  const source=lookbookCachePaths(product,profile,sourceRoot);
  const dest=lookbookCachePaths(product,profile,destinationRoot);
  await mkdir(dest.directory,{recursive:true});
  await copyFile(source.file,dest.file);
  await copyFile(source.record,dest.record);
  return readValidatedLookbookCache(product,profile,destinationRoot);
}
async function cachedOptimizedPhoto(product:CatalogueProduct,profile:LookbookProfile,loadOriginal:()=>Promise<Buffer>,seedRoots:readonly string[]):Promise<PreparedPhoto> {
  const {directory,file,record}=lookbookCachePaths(product,profile);
  let audit:ImageAuditEntry;
  try {
    try{return await readValidatedLookbookCache(product,profile);}catch{/* try portable seed */}
    for(const seed of seedRoots){
      try{
        const result=await importLookbookCachePhoto(product,profile,seed);
        console.log("[Bridal Edit] Reused verified image cache: "+product.id);
        return result;
      }catch{/* mismatched/missing seed is never trusted */}
    }
    throw new Error("Image cache miss");
  } catch {
    // Never derive a new quality profile from an already lossy cached JPEG.
    const original=await loadOriginal();
    const source=await sharp(original).metadata();
    validateLookbookPhotoDimensions(source,product.id);
    const swaps=source.orientation!==undefined&&source.orientation>=5&&source.orientation<=8;
    const sourceWidth=swaps?source.height!:source.width!;
    const sourceHeight=swaps?source.width!:source.height!;
    const encoded=await prepareOptimizedLookbookPhoto(original,product.id,profile);
    const output=await sharp(encoded).metadata();
    if(output.format!=="jpeg"||!output.width||!output.height)throw new Error("Invalid optimized PDF JPEG "+product.id);
    const effectiveDpi=estimateLookbookPrintDpi(output.width,output.height);
    audit={id:product.id,sourceUrl:product.image,sourceWidth,sourceHeight,sourceByteSize:original.length,
      profile,format:"jpeg",encoding:"baseline",width:output.width,height:output.height,effectiveDpi,
      printReady:effectiveDpi>=300,byteSize:encoded.length,sha256:sha256(encoded)};
    await mkdir(directory,{recursive:true});
    await writeFile(file,encoded);
    await writeFile(record,JSON.stringify(audit,null,2)+"\n");
  }
  if(shouldReportLookbookPrintWarning(audit.printReady)) {
    console.warn("[Bridal Edit] "+product.id+": original "+audit.sourceWidth+"x"+audit.sourceHeight+
      " px; encoded "+audit.width+"x"+audit.height+" px at approximately "+audit.effectiveDpi+
      " DPI. Digital edition; not a 300 DPI print master.");
  }
  return {image:{id:product.id,filePath:file,width:audit.width,height:audit.height},audit};
}

/** Print-readiness diagnostics are opt-in; every image is still audited and
 * true download/metadata/corruption errors remain hard failures. */
export function shouldReportLookbookPrintWarning(
  printReady: boolean,
  diagnosticsEnabled = process.env.REDCARPERT_PDF_PRINT_WARNINGS === "1",
): boolean {
  return diagnosticsEnabled && !printReady;
}

export interface PreparedLookbook {
  images:LuxuryLookbookImage[];
  audit:ImageAuditEntry[];
}

/** Bounded workers, each with at most one original in memory. When benchmarking
 * several profiles, reuse the same downloaded source across them. */
export async function prepareLookbookProfiles(products:readonly CatalogueProduct[],profiles:readonly LookbookProfile[],usePortableSeed=false):Promise<Map<LookbookProfile,PreparedLookbook>> {
  if(!profiles.length||new Set(profiles).size!==profiles.length||profiles.some(profile=>!Object.hasOwn(LOOKBOOK_PROFILES,profile)))
    throw new Error("Invalid PDF quality profiles");
  const results=new Map<LookbookProfile,PreparedLookbook>(profiles.map(profile=>[profile,{
    images:new Array<LuxuryLookbookImage>(products.length),
    audit:new Array<ImageAuditEntry>(products.length),
  }]));
  const seedRoots:string[]=[];
  let downloadedSeed:string|undefined;
  if(usePortableSeed&&!isHostedBuild()&&process.env.REDCARPERT_PDF_CACHE_SEED!=="0"){
    const manual=portableLookbookSeedDirectory();
    seedRoots.push(manual);
    // Local caches and manually extracted seeds are checked before any network request.
    let missing=false;
    for(const product of products)for(const profile of profiles){
      try{await readValidatedLookbookCache(product,profile);}catch{
        try{await readValidatedLookbookCache(product,profile,manual);}catch{missing=true;}
      }
    }
    if(missing){
      downloadedSeed=await downloadPortableLookbookSeed();
      if(downloadedSeed)seedRoots.push(downloadedSeed);
    }
  }
  let next=0;
  async function worker():Promise<void> {
    while(next<products.length) {
      const i=next++;
      const product=products[i];
      let original:Promise<Buffer>|undefined;
      const load=()=>original??=downloadLookbookClientImage(product.image,product.id);
      for(const profile of profiles){
        const result=await cachedOptimizedPhoto(product,profile,load,seedRoots);
        const target=results.get(profile)!;
        target.images[i]=result.image;
        target.audit[i]=result.audit;
      }
    }
  }
  try {
    await Promise.all(Array.from({length:Math.min(lookbookDownloadWorkers(),products.length)},()=>worker()));
  } finally {
    if(downloadedSeed)await rm(downloadedSeed,{recursive:true,force:true});
  }
  for(const {images,audit} of results.values()){
    if(Array.from(images).some(item=>!item)||Array.from(audit).some(item=>!item))
      throw new Error("Incomplete lookbook images");
  }
  return results;
}

export async function prepareLookbookImages(products:readonly CatalogueProduct[],profile:LookbookProfile=lookbookProfileFromEnvironment()):Promise<PreparedLookbook> {
  return (await prepareLookbookProfiles(products,[profile],true)).get(profile)!;
}
