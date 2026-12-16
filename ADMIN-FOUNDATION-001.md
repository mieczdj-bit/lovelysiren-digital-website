# Administration foundation 001

Local-only preview. Use Node 22 and Java 21. From the repository root run `node scripts/admin-emulators.mjs`, then visit http://127.0.0.1:18767/. Sign in with the synthetic administrator button. The script requires the installed root and functions dependencies. Stop with Ctrl+C. Run `node scripts/admin-emulators.mjs --test` for disposable emulator checks. The preview binds to loopback and is never included in public hosting.

## Security and storage

The local server verifies Firebase ID tokens, checks a server-owned adminPermissions/{uid} record and its expiry, and requires authentication within five minutes for publication and other transitions. Customer identity alone grants no administrative rights. All Firestore client access is denied. Admin SDK access is restricted to the backend; production service identity, role provisioning and revocation require separate review. The synthetic login exists only in the emulator-only server.

Collections include adminMail, adminMailRead, adminReleases, releaseKeys, releaseRevisions and adminAudit. Transactions enforce version uniqueness and record actions. Drafts are private. Scheduled messages become eligible at their server-controlled publication time. Recall and expiry produce removal information on synchronization. Offline clients cannot be remotely cleared.

## RTA integration handoff

The reusable delivery module is functions/src/admin-delivery.js. The proposed service contract is retrieve(product, verified customer token or null, cursor) returning messages, cursor, serverTime and hasMore; markRead requires a verified customer token. Cache by account and product, apply removal records and expiration locally, and retain guest read state locally. Never send private messages to guests. The customer identity resolver must verify the permanent LovelySiren ID and product binding. No public endpoint is deployed. Coordinate endpoint authentication, bounded pagination, scheduled activation and read-state reconciliation with the RTA Producer before integration.

## Release history

The product page includes a local empty-state component. The component accepts published entries through its renderVersionHistory adapter. Production read endpoint and pagination wiring remain gated until approved infrastructure exists. Release records have a product/platform/version uniqueness key. Announcing a release creates a draft for review, never sends automatically.

## Activation prerequisites

Review administrative roles and session revocation, restricted runtime IAM, Firestore indexes and retention, authenticated customer resolution, rate limiting and production hosting isolation. Add a separately authenticated production handler and validate integration before activation. No billing, resources or deployment were activated.
