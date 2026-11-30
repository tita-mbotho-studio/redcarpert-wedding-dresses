# Implementation 90 — Customer Reviews

Approved dedicated /reviews/ page only; no homepage testimonials. Shared header and footer link. Static approved text-only reviews, required 1–5 rating, display name, text, date and explicit publication permission. Optional dress name. No public publishing, backend, accounts, new dependencies or local storage. Native dialog prepares a WhatsApp message to the existing client number; the customer sends it themselves. Unchecked permission permits private feedback only.

To publish: obtain client's approval and customer's permission, add an entry in src/data/client-reviews.json with unique id, customerName, rating, review, ISO date and permissionToPublish: true. Optional dressName. Never fabricate ratings or retain private submissions in the repository. The published average is calculated only from approved entries; empty page shows no fake average. Nine reviews per batch, newest first, three/two/one columns. Test-only fixtures are not published.

Separate implementation branch, approval required before merge or deployment.

Local `npm run dev` displays exactly four explicitly fictional preview testimonials from demo-reviews.json. `npm run dev:clean` displays the actual customer data. `npm run build` always regenerates from approved customer data and never enables the demo flag. The normal static build must exclude all demo content. The separate preview test builds only in the verification runner, never in deployment.

## Visual refinement (Refactoring UI)
The review page and dialog inherit the existing 81–86 design tokens and editorial width. Refactoring UI: hierarchy (pp. 32–35, 39), constrained spacing (pp. 60–64), clearly grouped labels and fields (pp. 83–86), reduced border reliance (pp. 206–209). All visible copy remains centered per implementation 77. Cards have quiet edges, subtle existing card elevation, clear author hierarchy, and a centered unmatched last card. Modal has safe viewport gutters, scrollable field area, fixed header/action region, clear focus and actual 25px warm-tone stars. Autofocus the heading, not the input, to avoid triggering the mobile keyboard on open. No shared chrome or other pages changed. The test run collects screenshots for inspection.
