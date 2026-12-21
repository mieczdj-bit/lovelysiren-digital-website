# Release 010 — RTA integration review

## Release 011 coordination update

RTA Writer responded in [OAuth issue 1](https://github.com/mieczdj-bit/RoadTripArcade/issues/1#issuecomment-7891268814) and [integration issue 2](https://github.com/mieczdj-bit/RoadTripArcade/issues/2#issuecomment-7891273160), referencing RTA commit `6882c8e7241edd32cbcfa191e2814d53fa7793ae`. The [RTA handoff](https://github.com/mieczdj-bit/RoadTripArcade/blob/6882c8e7241edd32cbcfa191e2814d53fa7793ae/RTA_RELEASE_010_INTEGRATION_HANDOFF.md) confirms the native adapter and debug Web audience. The Play-signed audience and certificates remain unverified. The Web-only safelist is the proposed change, with both existing registrations preserved. Confirm the controlled acceptance scope before changing the provider.

The Writer supplied premium enforcement locations, proposed SKU mappings and 18 achievement/stat mappings. The proposed aliases are `rta.base-content` and `rta.theme-holiday`. The attached runtime email and numeric subject remain unverified, as do production keyless token evidence and launch attestation. Company catalog and reviewer scopes require approval. Reviewer access is online, expires and fails closed, with no purchase records. No integration settings or gates changed during Release 011.

The sections below preserve the earlier preparation evidence and acceptance plan.

Original preparation checkpoint, 20 December 2026. Release 009C remains operational.
The Executive Producer confirmed second-device login for both customer accounts.
Both results are recorded as PASS in the [009C acceptance record](LSD-RELEASE-009C-ACTIVATION-RESULTS.md).
No repeat login is needed.

## Evidence and decision

| Item | Status | Evidence |
| --- | --- | --- |
| Company identity function | PASS, read only | Active revision `lovelysirencompanyidentityapi-00003-vaw`; admin and identity gates on |
| Public enrollment | CLOSED | Identity Platform `disabledUserSignup=true`; public enrollment gate false |
| Trusted integration | BLOCKED | Feature, link, purchase and reviewer gates false; service caller count zero |
| Invocation boundary | PASS, inventory | Cloud Run service has `allUsers` invoker; application verifies trusted Google service tokens independently |
| OAuth inventory | PASS, inventory | Company Google provider enabled with company Web client; RTA Web and Android clients and both RTA Android registrations present |
| OAuth confirmation | PARTIAL | Writer confirmed debug audience and adapter in issue 1; Play-signed audience remains unverified |
| Reviewer and runtime identity | PARTIAL | Writer supplied proposed enforcement and mappings in issue 2; attached runtime identity remains unverified |
| Native authentication, Play verification and live integration | NOT TESTED | Require separately approved controlled deployment and device/store evidence |

The existing issues were updated with the precise evidence requests. Connected Gmail
search found no matching response. The RTA source at `f49456d8280afca7b77e8f51fb405f728b1866f8`
contains a native Google credential adapter, Play verification and an achievement
catalog. Source inspection does not establish the generated Play build audience,
runtime identity, or live behavior. No RTA project was changed.

## OAuth change after confirmation

RTA Writer must confirm the Play-signed build's generated Web audience, native
credential behavior and dependencies on existing RTA Auth. The approved RTA Web
client is `64562967612-1ureijf0dmja316gh8hml4k19qtp29c7.apps.googleusercontent.com`.
The company Web client is `338166736333-lb46jpiq60nlhdajchd6fisrpq32f1d3.apps.googleusercontent.com`.
The read-only provider API establishes the primary client and enabled state;
it does not expose the external safelist. Inspect the company Firebase Console
Google provider before editing and record the existing entries securely.

After confirmation, add only the RTA Web client to the company provider's
external-client safelist, preserving the company client and secret and all
existing entries. Verify the saved settings and unchanged registrations. If an
Android client entry or additional permission is required, stop for separate
authorization. The documented provider REST resource has no safelist field, so
use the supported console workflow. If verification fails, remove only the
new Web entry and verify the prior state. The change was not made in this pass.

RTA should retain its default Firebase app, exchange the native Google ID token
on a separate named company Auth instance, and send the resulting company
Firebase ID token to company user endpoints. Use same-user credential linking
after recent authentication for provider linking. Confirm the generated
`default_web_client_id` on the actual build. No account matching by email.

## Company transport and ownership

Base URL and proposed service token audience
`https://us-central1-lovelysirendigital-4efeb.cloudfunctions.net/lovelysirenCompanyIdentityApi`.
POST JSON to the base plus the operation. Native user requests omit Origin and
cookies and carry a fresh company Firebase ID token in Bearer authorization.
Browser calls require an explicitly allowed origin. Trusted backend requests
carry a Google-signed service ID token, without Origin. Never ship service
credentials to the app or log tokens.

The runtime must supply its exact service-account email and numeric subject,
attached runtime environment, keyless token acquisition and rotation evidence.
The application checks Google signature, issuer, audience, verified email,
subject, product `rta`, expiry and issuance within 300 seconds. The existing
public invocation binding permits transport to the shared user endpoint.
Application authorization remains mandatory. Review any platform policy changes
separately and avoid company database access for the RTA principal.

| Operation | Caller and required behavior |
| --- | --- |
| `identity.resolve.v1`, `profile.read.v1`, `profile.update.v1` | User token; resolve existing company ID and immutable username, update display name only |
| `membership.prepare.v1`, `membership.complete.v1` | User token, current policy acceptance and recent authentication; preserve same Firebase UID |
| `product.link.challenge.v1` | Recent user token, `product: rta`; short-lived challenge |
| `product.link.complete.v1` | Trusted backend, challenge and verified `productUid`; enforce one-to-one ownership |
| `features.profile.v1`, `avatar.select.v1`, `avatar.standard.v1` | User token; read/select only permitted avatars |
| `features.ingest.v1` | Trusted backend, company ID, stable event ID, game ID, kind and stat/value or achievement ID; deduplicate and reject conflicts |
| `product.launch.v1` | Trusted backend, company ID, product UID and platform; attest an actual installed-app open after linking |
| `ecosystem.game.v1` | Trusted backend, linked company ID and operation `profile`, `mail`, `action`, `bulk`, `bulk-page` or `share`; preserve cursor and claim semantics |
| `reviewer.access.v1` | Trusted backend, version 1, company ID and verified product UID; returns scoped features, SKUs and expiry only for an eligible linked reviewer |
| `purchase.apply.v1` | Trusted backend, version 1, company ID, opaque purchase reference, approved SKU, monotonic revision and state |
| `purchase.restore.v1` | Trusted backend, version 1, company ID and opaque reference; `verifiedRestore: true` only after fresh store ownership verification |

The product registry ID is `road-trip-arcade`; the service product is `rta`.
RTA owns its local player ID, guest saves, game data, Play verification and
purchase ownership. Preserve existing foreign keys. Keep queues and caches
partitioned by account and suspend pending work on logout or switch. Guest
reconciliation needs a separately approved ownership flow.

## Catalog, reviewer and purchases

RTA's 18 `RTA-ACH-001` through `RTA-ACH-018` definitions need an explicit
mapping to lowercase company event IDs, stable game IDs, versions and the
approved Pearl amounts. The company ingester expects `accountControls/features`
with `products`, per-product/per-game `stats`, and `achievements` keyed by
`rta.<achievementId>`. Confirm catalog artwork and event authority before
writing controls. Retry identical events with stable IDs; conflicts need review.
Each achievement awards Pearls once. Client claims cannot mint awards.

The 16 cartoon avatars are standard. The 10 RTA badges require a verified
installed-app launch recorded by the trusted backend after a valid product link.
A download click or client flag is insufficient. RTA must establish its launch
attestation mechanism before enabling this path.

Reviewer access uses a separate expiring grant in `reviewerAccessGrants`,
bound to the verified password-only Full account and its RTA product link.
The company checks the durable controlled-account authorization, absence of
admin privileges, and current grant on each request. Coordinate the complete
feature/SKU enforcement inventory with RTA. Deny expired or revoked grants and
ordinary users. Do not create purchase records or signed paid proofs for the
reviewer. If offline reviewer access is required, its expiry and revocation
design needs explicit review; never reuse permanent purchase proofs.

RTA source lists Play IDs `road_trip_arcade_base_content` and
`road_trip_arcade_theme_holiday`. The company purchase endpoint accepts
lowercase alphanumeric, dot and hyphen SKU aliases, so map these IDs explicitly
to approved company aliases. Keep raw Play tokens at the trusted product
backend. Verify package, product, purchase state and account ownership through
the Play Developer API before applying a grant. Acknowledge or consume according
to the approved product type after delivery. Reconcile refunds and revocations
through verified store state and monotonic revisions. Restore only with fresh
store verification; a live different owner cannot be replaced. Offline proofs
must be signed and account-bound, and reconcile on reconnect. Production signing
key provisioning and trust registration remain RTA dependencies.

References [Google Play Developer API](https://developers.google.com/android-publisher/api-ref/rest),
[Play billing backend guidance](https://codelabs.developers.google.com/maximise-your-play-billing-integration),
and [Identity Platform provider resource](https://docs.cloud.google.com/identity-platform/docs/reference/rest/v2/projects.defaultSupportedIdpConfigs).

## Controlled configuration review

Complete the nonsecret [review manifest](contracts/rta-integration-review-010.json)
from Writer evidence. Run `node scripts/review-rta-integration-010.mjs contracts/rta-integration-review-010.json`.
The checked-in template intentionally fails until evidence is supplied. A pass
checks local completeness only and grants no authority. Do not put tokens,
passwords, invitation codes or service keys in the manifest.

The proposed company deployment preserves the current permanent administrator
authorization, session expiry and revocation, existing player identities and
public enrollment closure. Review `COMPANY_FEATURES_ENABLED` and
`COMPANY_LINKS_ENABLED` for linking, events and launch, `PURCHASE_LINKS_ENABLED`
for verified purchase synchronization, and `COMPANY_REVIEWER_ACCESS_ENABLED`
for reviewer access. Enable `COMPANY_PORTAL_ENABLED` only if the customer
portal is in the approved scope. Supply the exact audience and one reviewed
`rta` caller in `IDENTITY_SERVICE_CALLERS`. Retain the current administrator,
identity and lifecycle configuration. The runtime validator requires scoped,
unexpired activation authorization for additional gates. Review separate
`accountControls/features`, `accountControls/productLinks` and
`accountControls/purchaseLinks` production-approved controls with bounded
authorization, approved catalogs and SKU lists. Keep all changes disabled
until their separate execution approval. No production writes were made here.

Before deployment, capture current function revisions, configuration and
Hosting versions in a private rollback snapshot, review IAM and budget alerts,
and verify the actual runtime identity and invocation path. Rollback disables
the new controls and gates, revokes the scoped reviewer grant if issued,
restores the captured company revision/configuration and checks administrator
login and public signup denial. Preserve legitimate identities, ledger records,
audit history and RTA records. Reconcile any already accepted events and
verified purchases; never erase them to roll back code.

## Live acceptance after explicit approval

1. On an approved controlled build, confirm Google sign-in, company token
   issuer, existing company ID and username, and safe password sign-in/linking.
   Check rejected wrong-project tokens and unauthorized callers.
2. Link an approved identity through challenge and trusted completion. Confirm
   repeat calls are idempotent and conflicting ownership is denied. Preserve
   guest saves and existing RTA IDs.
3. Verify profile changes, standard avatars, RTA launch-gated badges, approved
   statistics and achievements, one-time Pearl awards, duplicate replay and
   conflicting events. Verify mail delivery, read state and reward claims once.
4. Verify reviewer-only premium access and ordinary-player denial, expiry and
   revocation with controlled fixtures. Confirm no artificial purchase records.
5. On separately approved disposable/license-test identities, verify purchase,
   pending state, acknowledgement, restoration, duplicate replay, refund and
   ownership conflict. Never run purchase or destructive tests against the
   administrator, permanent player or reviewer.
6. Verify account switching, offline recovery and bounded retries. Test
   non-admin denial and public signup denial. Record redacted evidence and
   compare the preserved account history before closing the window.

## Required decisions

Following the responses in issues 1 and 2, obtain Play-signed audience evidence,
runtime principal and token evidence, company approval for catalog and SKU
mappings, launch attestation, and controlled Play verification/restoration.
Executive Producer approval is required for the scoped deployment, gate
window, control records, reviewer grant and disposable/license-test identities.
No RTA deployment, distribution, signing, billing or public enrollment change
is included in this checkpoint.
