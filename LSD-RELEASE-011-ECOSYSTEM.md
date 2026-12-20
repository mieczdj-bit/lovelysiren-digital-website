# Release 011 customer ecosystem dashboard

The isolated account site provides a My Ecosystem link from Account Management.
The dashboard requests the company portal API with the signed-in company Firebase
ID token. It displays the shared Pearl balance, earned achievements, game statistics
and owned/selected avatars. It clears displayed data on authentication changes and
does not persist dashboard records in browser storage. All awards remain server-side.

The dashboard handles unavailable services and empty results. It does not enable
registration, feature controls, product linking, trusted RTA calls, or purchases.
The existing mailbox and settings flows are unchanged.

## Backend dependency

The local `portal-display.js` projection adds registry-derived product and game
metadata to paginated earned achievements and statistics. It does not create records.
It requires a separately approved company backend deployment. Without that update,
older responses may show only origin labels or lack game grouping. The existing
backend authorization and feature controls must be approved and enabled before
real records can be displayed. Restricted records remain unavailable until then.

## Verification

Run `npm test` and `node tests/browser-ecosystem-011.cjs` with Chrome installed.
The browser test uses synthetic data and covers pagination, unsafe artwork,
account switching, unavailable services and a narrow viewport.

Build with `node scripts/build-ecosystem-011.mjs <private-approved-config.json>`.
The configuration stays outside Git. The deployment script clones the pinned
isolated account Hosting version, updates only the dashboard files and account
navigation, checks the preserved Hosting configuration and releases only with
`--apply`. It refuses a changed live baseline. No functions are deployed.

## Live acceptance

After separate backend and RTA authorization, verify an earned RTA achievement
arrives in the company record, awards Pearls once, and appears on the dashboard.
Repeat synchronization and verify no duplicate award. Check the shared balance
in linked products and persistence across devices. Check approved statistics,
avatar ownership and account switching. Use isolated test identities for synthetic
events and preserve all permanent accounts. RTA evidence remains outstanding.

Rollback by creating a Hosting release pointing to the original finalized version
recorded in the deployment receipt. The company backend and account records remain
unchanged by this website deployment.

## Deployment record

- Dashboard: https://lovelysiren-account.web.app/account/ecosystem.html
- Final Hosting version: `8c7559e54a50b94f`
- Final Hosting release: `1797789577126000`
- Immediate rollback version: `e168685e4961caf2`
- Pre-dashboard version: `8dccae666a7d130c`
- All 33 deployed overlay files matched their local SHA-256 hashes after download.
  Account navigation and the preserved Hosting rewrite configuration were verified.
- Unauthenticated portal request returned HTTP 403. Authenticated production
  records and the full RTA synchronization path were not tested.
- Local suite passed 159 tests and the synthetic browser test passed. The
  registry metadata projection is prepared locally and remains undeployed.
- RTA acceptance coordination is recorded in
  https://github.com/mieczdj-bit/RoadTripArcade/issues/2#issuecomment-7891666523 .
