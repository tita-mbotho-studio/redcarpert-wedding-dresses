# Implementation 89 — PDF image optimisation

Only the downloadable A4 Bridal Edit changes. The existing layout, content, links, page count, source media, online lookbook and web presets remain unchanged.

The PDF-only encoder uses Sharp with an oriented 170 × 164 mm placed-size box, aspect-ratio containment, Lanczos3, no enlargement, sRGB, ivory transparency flattening, JPEG quality 86, 4:4:4 chroma and MozJPEG. Profiles: compact 180 DPI, balanced 200 DPI (provisional default), detailed 220 DPI. Print diagnostics report actual encoded DPI; the PDF is a digital edition, not a 300 DPI print master.

A versioned profile-specific cache incorporates the full source URL/revision. Cached metadata, dimensions, encoded byte count and SHA-256 must agree. New profiles always use original client bytes; three workers limit memory and downloads. The old lossless PNG cache is not reused or removed. The image audit records source/encoded dimensions, byte sizes, effective DPI and actual PDF bytes.

## Review
- `npm run setup` if Chromium is absent.
- `npm run check` and `npm run test:dist`.
- `npm run pdf:benchmark` generates all three real catalogue PDFs and a report in `.cache/redcarpert-lookbook/benchmarks/` without publishing.
- Compare lace, beading, skin tones, colour, and silhouette at normal page size and 200% zoom; compare full PDF bytes and pages. Select the smallest acceptable profile. 15 MB for today's PDF is a target, not a guaranteed cap. 
- The default build uses balanced unless `REDCARPERT_PDF_PROFILE` is set to compact or detailed. Final profile selection requires visual approval.
- No application merge or production deployment is authorized by this implementation.

## Measured benchmark — 30 November 2026

Run: https://github.com/tita-mbotho-studio/redcarpert-wedding-dresses/actions/runs/46514398317

| Profile | Full PDF bytes | Encoded image bytes | Projected 300-image payload bytes |
|---|---:|---:|---:|
| compact | 10302035 | 8182294 | 46314872 |
| balanced | 11263995 | 9144280 | 51760075 |
| detailed | 12025676 | 9906006 | 56071732 |

All three PDFs contain 65 pages and 53 JPEG dress-image rows; PDF text/links and existing Chromium layout guards were retained. Poppler rendered comparison samples and inspected the embedded images. Lint, TypeScript and all 16 PDF-specific tests passed. The first benchmark attempt failed on a duplicate report field, corrected before the successful run. Full application suite and human visual approval remain pending. The prior 126 MB size was reported by the owner, not remeasured. The 300-image payload is a linear projection, not a measured full PDF. Balanced remains the provisional default pending review; detailed is also within the current 15 MB goal.
