# Deployment

Production: https://redcarpertweddingdresses.co.za/  
Approved client release: [`f96bd8a`](https://github.com/tita-mbotho-studio/redcarpert-wedding-dresses/commit/f96bd8ab7c2b036120f5eed25a8f60b406af320b)  
Successful deployment: [run 46763465703](https://github.com/tita-mbotho-studio/redcarpert-wedding-dresses/actions/runs/46763465703).

## Release process

1. Work on an implementation branch. Use `npm run check` and the appropriate local dev command. Review the requested change and get the owner's approval.
2. Opening or updating a pull request does not run hosted verification. The separate `verify.yml` workflow is owner-requested only, with read-only permissions and no publishing rights.
3. An approved merge to `main` (or authorized direct main push) automatically invokes `pages.yml`. Do not dispatch another verification just before the merge.
4. Monitor the release through completion. Security audit, build, lint/type checks, source/static tests, PDF content acceptance, browser regressions, domain and artifact checks remain required. Failed checks block publication.
5. Verify the live release marker, key routes and PDF SHA-256. Do not treat a merged commit as deployed until the production job succeeds.

Documentation-only closeout changes may explicitly use `[skip ci]` in the merge commit, but only after inspecting the exact diff and verifying no runtime, configuration, dependency or test files have changed. Never use this exception to skip verification for functional changes.

## Local production preview

```powershell
npm run check
npm run test:dist
npm run preview -- --port 4173
```

With the preview running in another shell, `npm run test:browser` runs the full Chromium regression suite. The local base is http://localhost:4173/redcarpert-wedding-dresses/. Production uses the configured Pages origin/base.

## Release safeguards

The release workflow serializes publication and rejects stale main commits. Auto mode uses reduced coverage only for approved safe documentation/review paths with a trusted live baseline; it still runs the browser scripts. Otherwise use full verification. Full CI uses three workers, split viewport tasks, and test-only accelerated middle-page traversal. Normal interactions remain covered. Chromium provisioning first probes its actual runtime, repairing system dependencies only when needed.

An exact fully qualified trusted candidate can be promoted, with the same source tree, origin/base, year, toolchain, lockfile and complete SHA-256 artifact inventory. Missing or rejected candidates fall back to a fresh build. Manual full release mode rebuilds; an explicit candidate run ID is optional. Qualification artifacts expire after 14 days. Preserve the existing safeguards, pinned workflows, caches and lockfile.

If a release fails, inspect the logs, correct the issue on a separate branch, obtain approval as needed, and release the fix. To recover the accepted version, inspect the baseline commit and revert the relevant changes on a new branch; do not rewrite main history or force-push a rollback. Keep the repository active for maintenance. Do not make visibility or DNS changes without checking hosting implications.
