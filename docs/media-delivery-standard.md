# Media delivery standard

Use the original approved ImageKit URL in each manifest and maintain its revision parameter. `src/lib/media-delivery.ts` is the single source of truth for web image delivery. The generator applies presets centrally through `scripts/lib/markup.ts`; avoid separate page-specific transformation logic. Existing ImageKit transformations, unknown hosts, local assets, SVG and actual video files are not transformed.

| Context | Default web delivery |
| --- | --- |
| Homepage hero | Original URL |
| Catalogue / related card | 740px width fallback, quality 90 |
| Wedding Moments / video poster | 640px square fallback, quality 90 |
| Dress detail | Max 1280 × 1800, quality 92 |
| Digital lookbook | Max 1200 × 1600, quality 92 |
| Team / editorial | Max 900 × 1200, quality 90 |
| Enlarged photograph | Original URL |

Responsive card and tile widths: 320, 480, 640, 960, 1280. Square thumbnails retain the approved center crop; catalogue card widths preserve existing CSS focus. Detail and editorial derivatives are contained, not stretched. Browser selection uses srcset/sizes; delegated media fallback retains the corresponding original. Homepage and deliberate enlargement retain the original upload URL.

Wedding Moments initially displays 16 cards, then loads more in batches of 16. Native video loads on interaction; retain sound, native controls, and approved poster sources. Do not pre-download full MP4 files for thumbnails. CDN warm-up is optional and network-intensive: `npm run media:audit` inventories variants without fetching; `npm run media:prepare` validates/warms them when requested. `npm run media:benchmark` is an optional measured CDN comparison.

## Downloadable PDF

The PDF pipeline is separate from browser presets. `scripts/lib/lookbook-assets.ts` retrieves approved original bytes using `tr=orig-true`, with bounded concurrency and retries for transient failures. Missing, invalid or corrupt media must fail the build. Sharp auto-orients images and contains them within the actual 170 × 164 mm photo area without upscaling. The approved detailed profile caps resolution at 220 DPI; optional compact and balanced profiles use 180 and 200 DPI. JPEG quality 86, 4:4:4 chroma, sRGB, ivory flattening and baseline encoding preserve the selected publication design. This is not a 300 DPI print master.

`src/lib/luxury-lookbook.ts` renders the editorial layout through Chromium using file-backed images. The versioned optimized-image cache validates source revision, metadata, bytes and SHA-256; the PDF cache separately binds its exact render inputs, profile, edition and toolchain. Cache directories are local and ignored. Never substitute a stale PDF or modify the approved image policy merely to accelerate a local build.

Use `npm run check` and `npm run test:dist` for generation and verification. Review the actual PDF images, page numbering, dress names, prices, sizes and links. The hosted workflow includes PDF text acceptance using Poppler. Optional `npm run pdf:benchmark` compares the three profiles; it does not publish. The accepted 65-page production PDF was 12,432,373 bytes. Future catalogue sizes and file sizes may vary.
