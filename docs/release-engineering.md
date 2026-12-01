# Implementation 92 release engineering

Only the repository owner (GitHub account ID 218141638) can request a verification or production release. Ordinary pushes and merges do not initiate either workflow. Unrelated comments may produce skipped Actions records; no runner is allocated.

## Verification

On an open same-repository PR, post exactly:

`/verify-redcarpert <40-character PR head SHA>`

The default-branch workflow validates owner identity, PR state, repository and head SHA, then checks out that exact commit. It builds the configured production site and performs lint, type checking, unit tests, static tests, full browser coverage and artifact integrity verification. Manual workflow dispatch remains available; only full coverage qualifies for promotion. Candidate artifacts expire after 14 days.

## Release

After explicit owner approval and merge, post on that merged PR:

`/deploy-redcarpert <40-character merge SHA> [verification run ID]`

The request must target the PR's merge commit and current main. The owner can also manually dispatch pages.yml on current main with an optional candidate run ID. Comment requests reject reruns and previously successful releases of the same commit. Explicit manual dispatch may repeat a release. The deploy job checks current main again before publication.

Promotion requires an owner-authorized successful verify.yml run and its successful verify job, one unexpired artifact from that run attempt, a matching Git source tree, site origin/base, edition year, Node/npm versions, runner platform/architecture, dependency lock digest, full coverage and exact SHA-256 file inventory. No qualified artifact is changed after testing. A rejected candidate falls back to fresh verification; the production deployment job remains gated on successful build or promotion. The live marker records the candidate commit and its tree; promotion is allowed only if the verified tree equals the merged tree. Successful permanent deployment plus matching live source tree is required for auto fast mode. Unknown changes require full coverage.

## Recovery

Inspect the verification/production run and diagnostics. Fix failures on an implementation branch, never bypass the verification gate. Use the manual full release mode for a new approved current-main deployment if the trusted baseline or candidate is unavailable. The release workflow verifies the live identity, key routes and PDF checksum after publishing. No automatic deployment is enabled.

The initial Implementation 92 benchmark uses a disposable branch and no Pages write permissions. Do not merge benchmark workflows or treat their artifacts as qualified production candidates.

The dependency install prefers the npm cache and performs one explicit critical-severity audit. The production audit also runs for promoted artifacts, using the exact approved lockfile. An unavailable audit or critical finding stops release; noncritical findings remain visible for review. Unrelated PR comments have unique skipped-run concurrency groups and cannot cancel approved work.

GitHub Actions references are pinned to reviewed release commit SHAs. The Node 24-compatible checkout, setup-node, configure-pages, cache, artifact upload and deploy actions avoid relying on forced Node 20 migration; the official Pages artifact packaging composite is retained. Its nested artifact upload may still emit a runtime warning. Playwright containers are an alternative but must match the locked Playwright version (1.61.1); container pulls add startup overhead and are not adopted without benchmark evidence.

## Benchmark decision (2026-12-01)

The full CI browser configuration uses viewport splitting, three workers and test-only accelerated middle-page traversal. Representative fast verification uses three workers and normal-speed animations. All 17 original scripts are retained, producing 25 independently schedulable tasks. Normal-speed first/last turns, swipes, zoom and keyboard checks remain. Local commands retain their existing defaults.

The corrected concurrency run 46652850822 passed all seven jobs: unsplit two workers 245.73 s; split two 222.97 s; split three 212.84 s; split four 194.83 s; distributed three runners 100.50 s browser critical path, but Chromium setup varied up to 238 s. Distributed jobs are not selected because end-to-end overhead is unpredictable. In run 46653301701, full accelerated two workers passed in 193.81 s and three workers in 163.92 s; representative fast three workers passed in 111.84 s. These are browser-only durations, not production deployment measurements. Three workers balances concurrency and runner resource headroom.

Security benchmark 46652223739 reduced eight dependency findings to zero with compatible lockfile updates. Pinned-action and cache benchmark 46654063727 passed: 237 unit/application tests, 12 static checks, lint, typecheck, exact 388-file artifact integrity, warm/cold PDF build 4.478/9.085 s with identical PDF bytes, and untrusted benchmark artifact promotion rejection. The permanent release trigger and real qualified promotion remain unverified until explicitly authorized after merge; no production deployment is performed by these benchmarks.

## Implementation 93: adaptive browser provisioning

Implementation 92's first production release succeeded but took 560 seconds because the unconditional OS dependency install spent 351 seconds in browser setup; 19.3 MB of OS packages took 318 seconds to download. The Playwright browser itself downloaded in about 3.5 seconds. The build and verification jobs use the explicitly selected Ubuntu 24.04 LTS runner family rather than the moving latest label. The setup script installs only the lockfile-selected headless Chromium shell (Playwright reuses an installed revision). It then launches the actual browser, checks rendered serif/sans-serif text via CDP, and verifies screenshot and PDF output. If this works, no apt operation occurs. Only a failed runtime probe calls the supported Playwright OS dependency installer, bounded by a timeout, and the probe must pass again before build or tests can proceed. Browser download errors stop the workflow rather than triggering an irrelevant apt repair. No global host package cache, alternate browser version, or relaxed test gate is introduced. Artifact promotion continues to bypass setup entirely.
