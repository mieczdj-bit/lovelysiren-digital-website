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

## 001A administrator login

The dedicated local entry is http://127.0.0.1:18767/admin/. The synthetic login is available only in the loopback emulator server and uses a randomly generated password. It simulates Google and MFA verification for the designated synthetic UID. No real Google sign-in or MFA enrollment was tested.

The Google/TOTP browser adapter and build script are in admin-local/google-auth.js and scripts/build-admin-auth.cjs. The live configuration is disabled. The server-side admin-auth.js requires a verified Google token with a second-factor claim, an enabled server-managed role and an unexpired grant. Sessions use random secrets stored as hashes, expire after at most one hour, and are revoked on logout. Sensitive operations require authentication within five minutes. Permissions are checked on each request and disabled or revoked users are rejected. Session creation, logout and enrollment authorization are audited.

The unexported admin-handler.js defines the HTTPS session exchange and enrollment-permission boundary. A production host must use the Secure, HttpOnly, SameSite=Strict host-only cookie, an exact origin allowlist, CSRF protection and restricted runtime IAM. The local HTTP cookie is an emulator-only exception. The shared company Firebase project must support the Google/TOTP MFA configuration before live activation. Firebase requires Identity Platform for TOTP MFA. The browser adapter supports enrollment for an already authorized administrator and displays the secret only in memory. Do not enable public registration or grant roles from email addresses.

Live prerequisites include explicit authorization for the first administrator UID and role grant, independently reviewed provider and MFA configuration, approved admin hosting and backend routes, session cleanup and recovery procedures, and a real Google/MFA verification exercise. These operations remain disabled.
