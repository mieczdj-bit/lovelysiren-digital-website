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


## 001B mandatory SMS administrator MFA

The dedicated local entry is http://127.0.0.1:18767/admin/. The emulator-only synthetic login simulates both factors for one synthetic UID. It does not send SMS or establish a real Google identity. The live configuration remains disabled and the session handler is not exported.

The browser adapter uses Firebase Authentication with Identity Platform native phone MFA, a reCAPTCHA verifier and the Firebase phone assertion. Google is the first factor. The backend verifies the ID token with revocation checking, requires the Google provider and a phone second-factor claim, matches the enrolled factor UID and the operator-approved phone fingerprint in the server-owned administrator grant, and checks role and grant expiry. Email verification cannot satisfy MFA. Each new portal session requires a fresh authentication. Session requests recheck the grant, user, revocation and approved factor. Sessions expire after 30 minutes of inactivity and at most one hour after creation. Sensitive actions require authentication within five minutes.

The approved phone fingerprint is SHA-256 of `admin-phone:` followed by the E.164 phone number. Store only the fingerprint in the server-controlled grant. A trusted operator must independently verify and approve the number before enrollment; the enrollment permission endpoint checks the submitted number against that fingerprint. Phone numbers and SMS codes are never written to application audit records. The UI shows only the last four digits after sign-in. Native Firebase manages SMS delivery and verification.

The browser limits codes to five minutes, five attempts and three sends with a 60-second resend interval. These are usability controls and can be bypassed. Firebase reCAPTCHA, provider throttling and configured SMS region restrictions are required server-side protections. Backend session and enrollment requests have shared Firestore rate limits. Before activation, configure and validate Identity Platform SMS region policy, quotas, abuse protection and an edge rate limiter. Native SDK SMS requests go directly to Firebase; the application cannot enforce its own per-send limit on that endpoint. Review Firebase's actual code expiry and throttling behavior in an authorized isolated live test. No live SMS, billing or enrollment has been enabled.

Successful sessions, logout, enrollment authorization and rejected session exchanges are audited. The local UI also reports failed code verification without sending codes or phone numbers to the audit endpoint. Anonymous failure writes are bounded. Provider-side failures that never reach the backend require Identity Platform monitoring. Configure retention and Firestore TTL for adminAuthLimits before activation.

### Phone replacement and recovery

No self-service factor replacement or email fallback is authorized. An independently authorized operator must verify the administrator through an approved out-of-band process, disable the administrator grant, revoke Firebase refresh tokens and invalidate existing sessions, remove the old enrolled factor using trusted administration, and approve the new E.164 fingerprint. Re-enable the grant only after review. The administrator then signs in with Google and enrolls the approved number through the native Firebase flow. Verify the new factor with a fresh session and record the operator action in the restricted audit trail. If identity cannot be verified, keep access disabled. This procedure requires a separately authorized live operator and must be tested before activation.

Authenticator-app recovery is reserved for future Executive Producer approval. The adapter exports a disabled recovery flag and no recovery path accepts an authenticator or email. Ordinary customer authentication is unchanged.

### Activation boundary

Obtain separate billing and live activation authorization. Configure Identity Platform Google and SMS MFA, approved SMS regions and authorized domains, a dedicated admin host, restricted backend IAM and the unexported session handler. Provision the verified administrator UID, role, grant expiry and phone fingerprint through trusted tooling. Validate direct client factor changes, revoked tokens, repeated sends, failed codes, idle timeout, recovery and customer sign-in compatibility in an isolated environment. Keep public registration and existing customer authentication settings unchanged. No live resources were changed in this pass.

## 001C consolidation

The local Product Registry supplies stable product IDs, platforms, status, website, icon and store links. The Mail Center supports drafts, previews, audience selection, scheduling, recall and archive. Publication records indexed delivery targets; private reads require a verified customer resolver. Version History supports platform-specific uniqueness, corrections with revision records, withdrawal and optional announcement drafts.

The public component supports bounded scrolling, expandable entries and incremental loading through a supplied trusted adapter. The Road Trip Arcade page retains its empty state until a public endpoint is authorized. See contracts/admin-game-mail-001.md for the game handoff.

Local verification uses Node 22, Java 21, `node --test tests/admin-sms.test.mjs` and `node scripts/admin-emulators.mjs --test`. The emulator tests use synthetic identities and simulated Google/SMS claims. Browser checks use `node scripts/capture-admin-001.cjs` while the local preview is running. Screenshots are in artifacts/admin-001. The native SMS provider and production IAM remain unverified until a separately authorized live test.
