# Architecture

A Vite / TypeScript static multi-page site with client-side JavaScript, CSS, and a Chromium-generated A4 PDF. There is no backend, database, customer account or checkout. The conversion path is catalogue browsing followed by WhatsApp fitting enquiries.

| Location | Responsibility |
| --- | --- |
| `src/data/` | Approved source page shells, catalogue records, original ImageKit URLs, public reviews, demo-only fixtures |
| `src/lib/` | Catalogue validation, document adapters, pricing, media policies, lookbook placement and PDF HTML, WhatsApp messages |
| `src/config/` | Public site URL, approved WhatsApp destination, social links |
| `src/client/` | Browser navigation, galleries, media fallback, interactive lookbook, reviews |
| `src/components/`, `src/styles/` | Existing responsive component and shared styles |
| `public/` | Required local artwork, captured supporting assets and SEO files |
| `scripts/generate.ts` | Approved route generation, static asset preparation and PDF output |
| `scripts/lib/` | Page preparation, markup, PDF/media cache and release helpers |
| `tests/`, `scripts/browser-*.mjs` | Source, generated-site and browser regression coverage |
| `.github/workflows/` | Main-only release and manually requested verification |

The generator prepares the approved routes, adapts existing document trees, renders HTML, tracks required local assets and writes generated files in `.generated/`. Vite builds `dist/`. Both directories, local caches and dependencies are ignored by Git. Do not edit generated output as a source of truth.

At the accepted release: 53 dress entries, 65 public pages plus a custom 404, five collections, 55-page interactive book and 65-page PDF. The ImageKit media manifests and catalogue records supply shared identities, names and commercial details. The online and PDF books use the same placements; keep their content aligned.

Preserve the guarded source shells (including the non-public detail donor). Do not delete captured local assets merely because their filenames are opaque. The approved generator and existing tests determine reachable assets.

See [media delivery](media-delivery-standard.md), [asset credits](asset-credits.md), and [deployment](DEPLOYMENT.md).
