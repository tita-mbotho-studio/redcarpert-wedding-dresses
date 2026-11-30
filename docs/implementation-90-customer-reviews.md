# Implementation 90 — Customer Reviews

Approved dedicated /reviews/ page only; no homepage testimonials. Shared header and footer link. Static approved text-only reviews, required 1–5 rating, display name, text, date and explicit publication permission. Optional dress name. No public publishing, backend, accounts, new dependencies or local storage. Native dialog prepares a WhatsApp message to the existing client number; the customer sends it themselves. Unchecked permission permits private feedback only.

To publish: obtain client's approval and customer's permission, add an entry in src/data/client-reviews.json with unique id, customerName, rating, review, ISO date and permissionToPublish: true. Optional dressName. Never fabricate ratings or retain private submissions in the repository. The published average is calculated only from approved entries; empty page shows no fake average. Nine reviews per batch, newest first, three/two/one columns. Test-only fixtures are not published.

Separate implementation branch, approval required before merge or deployment.
