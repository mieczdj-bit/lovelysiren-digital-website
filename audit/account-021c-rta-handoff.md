# RTA Producer handoff — company identity v1

These interfaces are local proposals until separately authorized and deployed. Company project lovelysirendigital-4efeb. RTA retains its own Auth UID, Play verification, ledger, entitlement decisions and game data. Never equate UIDs or link by email.

## Identity and membership

Use the company Google sign-in flow in its own Firebase app. POST identity.basic.v1 with the company ID token and birthDate, accepted, termsVersion, privacyVersion after explicit adult eligibility and current policy acceptance. The controlled tester needs a preapproved unexpired subject permit. Response contains version, lovelySirenId and membership. Returning users call identity.resolve.v1. It never creates. Handle missing-company-account, consent-required, not-authorized and unavailable without creating a local ID. Guest play remains independent.

For optional membership call membership.prepare.v1 with accepted, termsVersion and privacyVersion after recent Google sign-in. Link the password credential to the same Firebase user, verify email and reauthenticate with password. Submit the short-lived grant to membership.complete.v1. Preserve the returned ID and purchases. If credentials belong to another user, stop and use support.

## Purchases

RTA verifies Play purchases and refunds on its trusted backend. Establish verified company identity and RTA ownership through an independently authenticated linking flow before applying purchases. A client-provided ID or receipt alone is insufficient. Call purchase.apply.v1 and purchase.restore.v1 using a short-lived service OIDC token for the exact configured audience. Company allowlists service subject, email and product. Never put service credentials in the app. Use stable opaque product-scoped purchase references, approved SKUs, monotonic revisions and active/refunded/revoked states. Retry identical revisions. Reconcile conflicts. No Play verification or RTA adapter is deployed.

## Future extensions

Profile records use canonical ID, selectedAvatarId and separately owned avatar IDs. Validate ownership before selection. Statistics carry productId, gameId, schemaVersion and stable eventId with a bounded payload. Achievements use permanent company/product IDs, versioned definitions, progress and completion records. Hidden definitions stay server-side. Queue offline events locally with stable IDs, isolate by account, and retry on reconnect. Deduplicate by product and event ID. Local completion is provisional until server validation.

An immutable reward ledger records transactionId, source achievement or redemption reference, delta and timestamp. Maintain available and lifetime-earned balances transactionally. Validate ownership, nonnegative balances and idempotency before redemption. Premium avatar ownership follows successful redemption. Catalogs, point values, retention and validation rules require Producer approval. These are proposed contracts, with no active rewards economy.

RTA must implement the verified ownership/link challenge, server adapter, offline queue, account-switch isolation and conflict UI. Test reinstall, second-device restoration, refunds, duplicate events, revoked sessions and closing before release. No RTA source or project was changed.
