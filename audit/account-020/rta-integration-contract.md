# Pass 020 RTA integration contract (proposal)

## Current behavior and incompatibility

Company `identity.resolve.v1` verifies an end-user Firebase ID token against the company Firebase project. After project separation, an RTA ID token has a different issuer/audience and must be rejected by that endpoint. RTA Firebase UIDs remain RTA-owned and may not be passed as company UIDs. Email equality is never an identity link.

## Proposed protocol

### Challenge creation

Company client calls a future authenticated `POST /identity/link-challenge.v1` with `{ "product": "rta" }` and a company Firebase ID token. The company server verifies signature, issuer/audience, expiry/revocation, email verification, adult eligibility, policy versions, and active lifecycle; it derives the company UID and canonical `lsid_`. Response: `{ "version": 1, "challenge": "<opaque-random-value>", "expiresAt": "<ISO-8601>", "product": "rta" }`. Store only a cryptographic hash of the opaque challenge with company UID/product/expiry/unused state.

### RTA completion

The RTA app transfers the challenge to RTA backend over its authenticated product flow. RTA backend verifies its own Firebase ID token with the RTA project, derives `rtaUid`, validates token revocation and account-disabled state, and calls a future private company `POST /identity/link-complete.v1` endpoint with the challenge and `rtaUid`. Authenticate the service call with a short-lived Google OIDC identity token for the exact endpoint audience. Company allowlist checks service-account subject, verified email, product, issuer, audience, issue time, and expiry. Company checks and consumes the challenge atomically and enforces reciprocal one-to-one mapping.

Response success: `{ "version": 1, "status": "linked", "product": "rta", "lovelySirenId": "lsid_...", "linkId": "<opaque-reference>" }`. Stable errors: `invalid-challenge`, `challenge-expired`, `challenge-used`, `account-unavailable`, `mapping-conflict`, `service-not-authorized`, `temporarily-unavailable`. Repeating completion for the same verified `(RTA project, RTA UID, lsid_)` pair returns the same logical linked result; any different pair fails closed.

### Resolution

Future private `POST /identity/product.resolve.v1` receives the RTA UID only from the authenticated RTA backend, plus product `rta`. Company validates the service identity and returns `{ "version": 1, "status": "linked", "lovelySirenId": "lsid_...", "accountState": "active" }` or `{ "version": 1, "status": "missing-company-account" }`. It never creates an account during resolution. Inactive/deleted company accounts return explicit non-authorized lifecycle states without exposing profile data.

## Security and ownership

- Company verifies and owns all `lsid_` allocation and cross-product mappings.
- RTA verifies RTA user tokens and owns RTA records, game access, purchase verification, entitlements, and multiplayer.
- No client-supplied UID, Firebase UID reuse, email-only association, automatic transfer/merge, or local `lsid_` generation.
- No service key in a game client; no company Admin permission in the RTA project; no RTA Admin permission in the company project.
- RTA's Firebase UID and the company Firebase UID are distinct values with distinct issuers/audiences.
- Link challenge is random, short-lived, product-scoped, single-use, hashed at rest, and safe to retry for exactly the same pair.
- Audit metadata uses operation references and IDs; never log credentials, challenge values, or raw personal data.

## Work split

The Company Account team must implement challenge creation, completion, persistent reciprocal mapping, product resolution, IAM principal allowlist, retry/conflict semantics, and emulator/integration tests. The RTA Producer must implement token validation in the RTA project, challenge transport, server-to-server call, and RTA-side status handling. Both teams must test mismatched issuer/audience, invalid/revoked/disabled users, missing company account, replay, concurrent conflicting links, lifecycle closing, and RTA data/purchase preservation. No RTA source change is part of Pass 020.
