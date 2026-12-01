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
