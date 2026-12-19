# Release 008 · Road Trip Arcade integration handoff

## Status

Company project `lovelysirendigital-4efeb`, number 338166736333, region
`us-central1`. Android package `com.lovelysirendigital.roadtriparcade`.
Registry product `road-trip-arcade`, trusted service product `rta`.

The URLs below are deployed addresses. The native user transport in this
branch requires an approved company deployment. Player and trusted-service
gates are currently closed. No RTA project or application was changed.
Live identity, linking, purchase and deletion acceptance remains pending.

## Endpoints and authentication

Customer Hosting: `https://account.lovelysirendigital.com` and
`https://lovelysiren-account.web.app`. Browser POSTs use
`/api/company/<operation>`, JSON, a company Firebase ID token in
`Authorization: Bearer <token>`, and the exact allowed browser Origin.

Direct function base:
`https://us-central1-lovelysirendigital-4efeb.cloudfunctions.net/lovelysirenCompanyIdentityApi`.
POST JSON to `/<operation>`. After Release 008 deployment, native clients may
omit Origin for the explicit user-operation allowlist in
`functions/src/user-transport.js`. Send the company Firebase ID token,
no cookies, and no fabricated Origin. The handler verifies token issuer,
audience, revocation, provider and account binding. Native transport grants
no trusted-service authority. Existing browser origin checks remain in force.

| User operation | JSON and behavior |
| --- | --- |
| `identity.basic.v1` | `birthDate` (YYYY-MM-DD), `accepted`, `termsVersion`, `privacyVersion`. Recent Google sign-in, adult eligibility and approved policy consent. Returns permanent ID and membership. |
| `identity.resolve.v1` | Empty object. Resolves an existing company identity and never creates one. |
| `membership.prepare.v1` | `accepted`, `termsVersion`, `privacyVersion`. Recent Google sign-in returns short-lived grant. |
| `membership.complete.v1` | `grant`. Link the Firebase email/password credential to the same Google user, reauthenticate with password, then submit the password-provider ID token. The verified Google link and UID must remain unchanged. |
| `product.link.challenge.v1` | `product: "rta"`. Recent sign-in returns short-lived challenge for the trusted backend. |
| `profile.read.v1` | Empty object. Returns ID, membership, permanent username, display name and selected avatar. |
| `profile.update.v1` | `displayName`. Username is immutable. |
| `features.profile.v1`, `avatar.select.v1`, `avatar.standard.v1` | Read profile and owned avatars with empty object; select or claim standard avatar using `avatarId`. |
| `account.delete.v1` | `confirm: true`, recent login. Returns operation ID and recovery secret. |
| `account.delete-resume.v1` | `operationId`, `secret`. Repeat bounded steps until completed. Protect the secret locally until completion. |

The resume operation uses its recovery secret and its own gated route. Never
log tokens, passwords, challenges or recovery secrets.

## Trusted backend

RTA backend POSTs to the direct function base above with a Google-signed
service-account ID token in `Authorization: Bearer`. The proposed audience is
the exact direct function base, subject to company approval and verification
of the platform invocation configuration. The deployed company allowlist is
empty. The company must configure the exact audience and verified numeric
subject and email with product `rta`. Use the attached service identity and
keyless token acquisition. The Android app must never receive service tokens.
No Origin header on trusted requests. Review platform invocation IAM
separately; application authorization remains mandatory.

| Operation | Trusted payload |
| --- | --- |
| `product.link.complete.v1` | `challenge`, `productUid`. RTA verifies ownership of its UID before submitting. |
| `features.ingest.v1` | `lovelySirenId`, stable `eventId`, `gameId`, `kind` of `stat` or `achievement`; `stat` and nonnegative increment `value`, or `achievementId`. Server-approved definitions govern awards and Pearls. |
| `ecosystem.game.v1` | `lovelySirenId`, `operation` of `profile`, `mail`, `action`, `bulk`, `bulk-page` or `share`. Action uses `messageId` and `kind`; bulk uses `ids` and `kind`; paged operations use `after`. Share uses `achievementKey`. |
| `purchase.apply.v1` | `version: 1`, `lovelySirenId`, opaque `purchaseRef`, approved `sku`, increasing `revision`, `state` of `active`, `revoked` or `refunded`. RTA verifies Play state first. |
| `purchase.restore.v1` | `version: 1`, `lovelySirenId`, `purchaseRef`, `verifiedRestore: true` only after fresh Play ownership verification. A live different owner cannot be replaced. |

Follow mailbox cursors to completion. Preserve unclaimed rewards on deletion,
surface partial failures, and mark claimed messages read. Queue events under
the original account with stable IDs. Retry identical requests on 429/503 with
backoff and jitter, investigate 409, and renew consent on 428. Never move an
event to a different account. Guest play and existing RTA IDs remain intact.
RTA-only deletion preserves the company identity.

## RTA Writer configuration

1. Coordinate registration of the Android package and signing certificate
   fingerprints with the company project. Obtain the matching public Firebase
   Android configuration through the approved channel. Use Google Credential
   Manager with the company web OAuth client ID and Firebase Auth. The
   company Firebase project currently lists only a web app in the checked
   inventory. Android registration is still required.
2. Supply the backend service-account email and immutable numeric unique ID,
   runtime environment and proposed audience. Confirm keyless ID-token
   acquisition and invocation access. Do not grant RTA database access.
3. Supply actual approved SKU mapping, Play verification and refund handling,
   game/stat/achievement definitions, and test-track plan. Never trust
   client-reported purchases or awards.
4. Implement the user-token transport and trusted backend adapter. Preserve
   guest saves, account-bound queues and immutable product ownership.
   Coordinate approved test identities and live acceptance with the CPO.

See [the v1 contract](../GAME-ECOSYSTEM-CONTRACT-V1.md) and
[026A supplement](../RTA-ECOSYSTEM-026A-SUPPLEMENT.md) for compatibility.
Google guidance covers [Android sign-in](https://firebase.google.com/docs/auth/android/google-signin)
and [service identity](https://docs.cloud.google.com/run/docs/authenticating/service-to-service).
