# RTA commercial integration — Release 016

The production manifest is [LSD-RELEASE-016-PRODUCTION.json](../LSD-RELEASE-016-PRODUCTION.json). The runtime remains authorized for the existing scoped company services. Purchase, reviewer and installed-app launch gates remain closed. The Android package is `com.lovelysirendigital.roadtriparcade`.

| Google Play product | Option | Permanent company entitlement |
| --- | --- | --- |
| `road_trip_arcade_expanded_content` | `buy` | `rta.base-content` |
| `road_trip_arcade_christmas_theme` | `buy` | `rta.theme-holiday` |

Both are non-consumable. The obsolete Play IDs are rejected. The company ledger continues to use the same canonical keys, preserving ownership and refund history. No migration or duplicate entitlement is created.

## Trusted backend contract

Use the existing exact service identity and audience in the production manifest. Send a fresh Google service ID token as Bearer from the RTA backend, never from the game client. A Firebase user token alone cannot authorize service operations. RTA owns Play verification, purchase ownership, package and option checks, refunds and revocations.

After separate activation approval, `POST /purchase.apply.v1` accepts `version: 1`, `lovelySirenId`, opaque `purchaseRef`, `sku`, `purchaseOptionId: "buy"`, monotonic integer `revision`, and `state` (`active`, `revoked` or `refunded`). `sku` may be the verified Play product ID or the existing canonical entitlement; the latter remains compatible with older trusted callers. Repeat the same revision and state for safe retries. Conflicting ownership or stale revisions fail. Never send raw store tokens or receipts.

`POST /purchase.restore.v1` accepts `version: 1`, `lovelySirenId` and `purchaseRef`. A reassignment after deletion also requires `verifiedRestore: true` from the trusted backend following fresh ownership verification. The response returns canonical `sku`, `state` and `revision`. Existing active ownership cannot be transferred by matching an email.

`POST /reviewer.access.v1` returns revocable, expiring reviewer scope for a verified RTA product UID and company identity. Reviewer access is separate from paid ownership. A verified product binding, secure password rotation and separate gate activation are required before distribution. Do not post credentials, tokens or player identifiers in GitHub issues.

## Deployment and rollback

Release 016 changes only the company API source and the disabled purchase catalog control. The operator scripts require the company Firebase CLI login and an external private archive directory. Capture the verified baseline, build the candidate, deploy source, then apply the disabled catalog control. The scripts reject source, runtime or control drift. For rollback, restore the control with `prepare-release-016-purchases.mjs --rollback` before `deploy-release-016.mjs --rollback`, using the same private archive. No public enrollment or purchase activation is performed.

Family enrollment requires four privately approved adult identities and individual policy acceptance. Existing identities must be checked and reused. No tester identities or reviewer binding were supplied in this pass.
