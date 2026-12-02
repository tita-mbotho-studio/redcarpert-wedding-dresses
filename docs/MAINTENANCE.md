# Maintenance guide

Redcarpert Wedding Dresses is a client-approved, static bridal catalogue, in maintenance mode. The public site is https://redcarpertweddingdresses.co.za/. Work from a separate implementation branch; obtain approval before merging. Do not undertake speculative refactors.

## Local setup and review

Use Node.js 24 and the lockfile. On a new workstation or when dependencies change, run `npm ci` and `npm run setup` (Chromium). For ordinary maintenance with dependencies already installed:

```powershell
npm run check
npm run dev
```

`npm run check` runs lint, TypeScript, the full Vite/PDF build and Node tests. Start the development server only after checks pass. Open http://localhost:5173/redcarpert-wedding-dresses/. Restart the development server after changing source data or page adapters. For genuine customer reviews use `npm run dev:clean`; ordinary dev uses four clearly labelled fictional design-preview reviews. Production always uses only approved customer reviews. Preserve the local image and PDF caches; initial generation can require substantial bandwidth. Do not add network-heavy warm-ups to ordinary reviews.

## Catalogue changes

- The five category manifests in `src/data/client-*-dresses.json` and `src/data/client-ball-gowns.json` supply approved original ImageKit media, grouped by stable dress identity.
- Edit the approved names, sale prices, rental ranges and available sizes in `src/data/products.json`. Keep catalogue identities and source manifests consistent. Sizes are informational, not stock reservations.
- Preserve dress IDs and detail routes unless explicitly approved. Repeated client names can refer to distinct gowns. Modern Tradition is an independent collection that may include colourful gowns also represented in other categories.
- Keep original ImageKit URLs, filenames and revision parameters. For a replacement at the same CDN path obtain the updated revision; follow [media delivery](media-delivery-standard.md).
- Check category listings, related dresses, detail galleries, both lookbooks, and the complete WhatsApp enquiry message after any catalogue update. The approved catalogue tiles intentionally omit prices.
- Implementation 95's acceptance manifest, `scripts/client-catalogue-audit-95.json`, records the original delivery. Preserve the historical evidence; when approved catalogue data changes, deliberately update the affected regression expectations and record the new approval. `node scripts/audit-client-media-95.mjs` is an optional original-byte network audit of that baseline, not a routine development step.

## Customer reviews

Use `src/data/client-reviews.json`. Obtain client approval and explicit customer permission to publish the review and display name before adding an entry. Required fields: unique id, customerName, integer rating (1–5), review, ISO date, permissionToPublish: true. Optional dressName. Preserve the customer's wording, never fabricate ratings, and do not commit private submissions or financial information. The dedicated Reviews page calculates its summary from approved reviews only. The consent checkbox is mandatory and never preselected. Submissions open a private WhatsApp draft; customers send it themselves.

## Routine maintenance

Update only the requested content. Verify mobile and desktop rendering, PDF content and intended links. Use [deployment](DEPLOYMENT.md) for the release gates, and [architecture](ARCHITECTURE.md) for source locations. Do not change DNS, GitHub Pages visibility, or hosting settings as part of ordinary content updates. Keep dependencies and security under review; obtain approval for changes requiring a new production deployment.
