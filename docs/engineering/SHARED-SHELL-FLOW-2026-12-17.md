# Shared shell and opening story, December 17, 2026

## Before
All 33 routes were opened at 390 and 1280 px in the built application.

- The phone header used about 250 of 844 px and offered no route to Get help, Housing or Resources. The desktop question box was about 120 px wide.
- Privacy and Tour each had three headings at 1.13:1 contrast because a globally loaded Get Help style reused their class name. Council, City, Decision lab, Research and Austin had text below 4.5:1.
- Missing pages and crashes had no recovery page. Navigation gave no feedback.
- Pages called the product Panorama, DIS and Dynamic Intelligence.
- Home was 24,973 px tall on a phone and did not say who we are, what we do or how.

## Changed
- One header and one menu on every page, listing every public destination in plain words.
- Home opens with who, what and how. Each how step opens the page that performs it.
- Recovery pages, an "Opening page" status, 44 px touch targets and keyboard-scrollable tables.
- Contrast corrected at the source; the leaking style is scoped.
- The eight-barriers essay moved behind one disclosure. No content was removed.

## Proof
`tests/site-shell.test.ts` fails if a page is added without a menu decision, a how step loses its page, or the style leak returns. Automated WCAG A/AA checks found no contrast failures on the checked public routes after the change.

## Limits
Automated checks and one reviewer are not user research. Signed-in workspace screens were not reachable in this audit. No first-time user has been observed yet.

## Rollback
Revert the commit. There is no data, migration or variable change.
