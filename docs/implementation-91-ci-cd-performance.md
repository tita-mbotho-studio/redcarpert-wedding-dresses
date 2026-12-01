# Implementation 91 — CI/CD performance optimization

Phase 91.1–91.3, first candidate. No deployment approval or application design change. The existing production gate remains full regression. Latest approved release baseline: run 46539802465, 1487 s wall time, 1341 s browser suite, 795 s general route audit, 333 s enhanced reader (script timings estimated from log boundaries). Earlier full browser runs: 1345 s (80), 1314 s (81–88).

Changes:
- All 17 browser scripts retained; timed runner records per-script logs, outcomes and wall time, fails closed and has explicit bounded worker count (default 2).
- General browser audit keeps 195 route/viewport combinations plus 404, including reload for each. Replaces 741 s of unconditional sleeps with actual document/local resource/font readiness. External requests are intercepted only in the structural audit; dedicated real and failure-path coverage remains. Capture screenshots on failure.
- Enhanced lookbook full mode keeps exhaustive traversal in both directions at all three widths; observes real PageFlip state instead of fixed post-flip sleep. Fast mode uses the real vendor and public turnToPage API to set up boundary scenarios, plus actual animated transitions and touch/photo/keyboard interactions. Production runtime is unchanged.
- No Playwright dependency changes or paid runners. Current runner is an incremental bridge to Playwright Test if benchmark evidence justifies migration.

Benchmark: run full and fast using the same commit and runner image. Compare with historical baseline; do not claim release speed from a benchmark alone. Record coverage, wall time and individual timings. Keep both modes available and do not loosen the release gate before evidence. Follow-on: consolidate remaining waits/duplicate assertions, root-artifact-only validation, conservative change-aware selection, PDF cache and authorized permanent workflow dispatch. Existing manual deployment safeguards preserved.

## Phase 91.4 — single production build
All browser URLs and relevant static assertions now derive from the configured base. The release workflow builds the actual Pages configuration once, validates static root files, materializes byte-identical legacy aliases, records the artifact's SHA-256 file manifest, runs the full browser suite against that same output, verifies the manifest is unchanged and uploads it. Manual dispatch and main-only deployment remain mandatory. No release selection shortcuts until benchmarks demonstrate safety.

## Measured first candidate (legacy-path artifact, two workers)
GitHub Actions 46633582368: both jobs passed, 235 application tests and 12 static tests each. Full browser wall time 235.56 seconds (82.4% lower than baseline), fast 194.35 seconds (85.5% lower). Full route audit 102.93 seconds, full enhanced lookbook 133.24 seconds. Fast job total 296 seconds; full job duration to be read separately. These are verification runs, not actual deployment measurements. Root-artifact candidate initially failed lint because of the generated PDF-link regular expression; corrected before rerunning.

## Phase 91.5 — development test selection
Fast audit loads every route at desktop, reloads all public non-detail pages and a detail per collection at each of three widths, and keeps the five-width all-route alignment suite. Full still visits/reloads all 195 cases and exhaustively traverses the real PageFlip engine. Manual verify supports auto/fast/full; auto compares a clean descendant against origin/main and selects fast only for review JSON and documentation, falling back to full for unknown/empty/code/catalogue/shared changes. Production remains full. This is not yet a trusted last-deployment comparison, so the development selector cannot loosen a release gate.
