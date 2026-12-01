# Redcarpert Wedding Dresses

The client-facing bridal catalogue for **Redcarpert Wedding Dresses**, developed by Tita & Mbotho Digital Studio.

The website is a static Vite / TypeScript site with 53 distinct bridal catalogue entries across five collections: Mermaid (2), Ball Gown (16), Ruffled (6), Modern Tradition (7), and 2 in 1 (22). ImageKit hosts the approved photographs and wedding videos. Visitors can browse galleries, explore the 55-page Digital Lookbook, download the 65-page editorial PDF Lookbook, and request fittings through pre-filled WhatsApp Business links. There is no online checkout.

## Local setup

Node.js 24 recommended. Routine local review needs no PDF generation or Chromium setup:

```powershell
npm ci
npm run check
npm run dev
```

Visit `http://localhost:5173/redcarpert-wedding-dresses/`. Changes to catalogue data or page adapters require restarting `npm run dev` to regenerate the HTML. The PDF download retains the production design in local development, but the PDF itself is only available after the full production build.

## Data and media

- Dress photographs: `src/data/client-*-dresses.json` (including `client-modern-tradition-dresses.json`)
- Sale and rental prices: `src/data/products.json`
- Homepage, team and Wedding Moments media: `src/data/image-links.json`
- All source URLs continue to use ImageKit. Updating a photograph at the same path may require a fresh `updatedAt` query parameter to avoid stale CDN content.
- `npm run media:audit` reports referenced sources and responsive ImageKit variants; `npm run media:prepare` performs a network-backed ImageKit validation/warm-up.

## Full production build and validation (normally GitHub Actions)

```powershell
npm run setup
npm run check
npm run build
npm run test:dist
npm run preview -- --port 4173
```

The production preview is at `http://localhost:4173/redcarpert-wedding-dresses/`. With the preview running, `npm run test:browser` executes Chromium regression checks for the catalogue, galleries, navigation, WhatsApp messages, responsive layouts and interactive lookbook.

## GitHub Pages

The independent repository's public Pages address (after a successful approved deployment) is:

**https://tita-mbotho-studio.github.io/redcarpert-wedding-dresses/**

The GitHub Pages base is defined in `src/config/site.ts` and reused by Vite and the generator. The production workflow at `.github/workflows/pages.yml` automatically deploys approved changes merged to main, using a qualified PR artifact when available. Pull requests verify without deployment.

