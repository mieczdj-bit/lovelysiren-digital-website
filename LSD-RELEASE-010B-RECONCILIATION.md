# Release 010B — RTA handoff reconciliation

Reviewed [RTA commit 6882c8e](https://github.com/mieczdj-bit/RoadTripArcade/commit/6882c8e7241edd32cbcfa191e2814d53fa7793ae), its full handoff and mapping manifest, and [issue 1](https://github.com/mieczdj-bit/RoadTripArcade/issues/1#issuecomment-7891268814) and [issue 2](https://github.com/mieczdj-bit/RoadTripArcade/issues/2#issuecomment-7891273160). No production configuration, accounts, or gates changed.

## OAuth and package evidence

The company Google provider is enabled with primary Web client `338166736333-lb46jpiq60nlhdajchd6fisrpq32f1d3.apps.googleusercontent.com`. The requested external Web client is `64562967612-1ureijf0dmja316gh8hml4k19qtp29c7.apps.googleusercontent.com`. Read-only provider API evidence confirms the primary client and RTA project inventory confirms the Web client. The API response does not expose the existing external safelist, so its contents still require secure console inspection before editing.

| Evidence | Finding |
| --- | --- |
| RTA source | Capacitor and Gradle application ID both use `com.lovelysirendigital.roadtriparcade`. Gradle requires that package in the selected Google Services file. |
| Firebase inventory | Digital app `1:64562967612:android:1c464ace439f25de997f39` has Android client `64562967612-soiki4duothdvcfe6eg78dqd1u5uejkv.apps.googleusercontent.com` and SHA-1 `CC:FA:FF:6B:AC:1C:39:E9:AE:0C:F4:40:D0:7A:85:5A:BE:AB:1B:F1`. |
| Legacy registration | `com.lovelysirenstudios.roadtriparcade` remains registered as `1:64562967612:android:ff69a278366177ac997f39` with the reported local debug SHA-1 `C3:40:32:45:11:0B:4C:35:D5:98:19:B1:39:BA:FF:54:1A:E6:F0:B7` and a separate Android client. Both apps list the same Web client. |
| Handoff discrepancy | The handoff combines the digital app ID and Android client with the legacy package and debug signing evidence. Source indicates digital is intended. The actual Play-signed artifact and release-generated audience remain unverified. |

The native adapter uses `skipNativeAuth` and exchanges the Google credential into RTA Auth. A named company Auth instance can separately exchange the same credential. RTA Writer was asked in issue 1 to establish the selected release registration, generated audience and Play signing evidence. The previously authorized Web-only safelist change remains conditional on that reconciliation and recording the current console settings. Preserve all existing clients, registrations, entries and the company secret. No Android client is to be added. If an additional client or permission is required, stop for review.

## Compatible contracts and corrections

The service audience is `https://us-central1-lovelysirendigital-4efeb.cloudfunctions.net/lovelysirenCompanyIdentityApi`. The existing Cloud Run invocation policy includes public invocation. Company application authorization independently requires a Google-signed token with exact audience, issuer, verified email, numeric subject, product and freshness checks. The runtime must obtain keyless metadata tokens. Actual attached RTA identity and token issuance evidence remain unverified. In particular, verify metadata token caching against the company 300-second issuance-age limit.

The RTA internal UUID is acceptable as the permanent `productUid` when server-owned, immutable and scoped to the production identity database. Link with a recent company-user challenge and trusted RTA completion. Company enforces one-to-one ownership. Keep guest saves, RTA identities and purchases intact.

RTA's current canonical resolver verifies one Firebase token against RTA and expects a legacy service response containing Firebase project, UID and lifecycle revision. The company user endpoint `identity.resolve.v1` accepts a company Firebase bearer token and returns version, company ID and membership. These contracts cannot be connected directly. RTA Writer must separate RTA-session verification from company-token resolution, bind the authenticated session using the challenge/complete flow and reject conflicts. Never link by email. Any need for a richer signed lifecycle contract requires a separate versioned company design.

## Mapping review

[Proposed mapping](contracts/rta-mapping-review-010b.json) records all 18 RTA IDs, targets, metrics, game IDs, versions and Pearl amounts, two SKU aliases, and all 26 avatar IDs. `node scripts/validate-rta-mapping-010b.mjs` checks structural compatibility and rejects collisions and invalid scopes. The source values match the pinned RTA catalog. These are review proposals. No live catalog was installed.

- Base Content maps `road_trip_arcade_base_content` to `rta.base-content`. Holiday maps `road_trip_arcade_theme_holiday` to `rta.theme-holiday`. RTA retains Play verification and purchase ownership. Raw purchase tokens stay with the product backend.
- The company accepts lowercase achievement and stat keys. RTA metric names require the explicit aliases in the mapping. One-time achievement awards use stable company IDs and approved Pearl amounts. The company currently adds stat deltas. Plate maxima, distinct patterns, games and days need authoritative deduplicated events or a separately reviewed aggregate contract. Thresholds and per-game evidence must be enforced by the trusted RTA backend.
- `portrait-1` through `portrait-16` map to `cartoon-1` through `cartoon-16`. `badge-1` through `badge-10` map to `road-1` through `road-10` in matching label order. Badges require trusted installed-app launch attestation after linking. RTA must supply replay-resistant attestation evidence.
- Reviewer scope is restricted to paired `base-content` / `rta.base-content` and `theme-holiday` / `rta.theme-holiday`. Local company validation now rejects other or mismatched scopes. The RTA adapter rechecks online at use, enforces expiry and clears state on logout or switch. Revocation is effective on the next online check. Offline reviewer access is denied. No purchase record or paid proof is created.
- Paid offline proof reconciliation and fresh Play ownership verification remain RTA responsibilities. Company restoration accepts a verified assertion and blocks reassignment while the prior identity remains active. Review refund, revocation and ownership-conflict cases before activation.

## Execution and approvals

Read-only inventory found public signup disabled, administrator and identity enabled, feature/link/purchase/reviewer gates disabled and zero trusted callers. Company feature, product-link and purchase control documents are absent. There is no approved live catalog or caller configuration to activate.

The Web-only safelist is the sole previously conditionally authorized change. Once RTA supplies release package/audience evidence and the current provider safelist is recorded, add only the Web client above, verify preserved settings, and record the result. If verification fails, remove only the newly added entry under the existing rollback scope. This pass made no provider change.

New Executive Producer approval is required for the scoped trusted caller and invocation configuration, catalog and artwork publication, reviewer grant and expiry, feature/link/purchase gates, and controlled Play-signed acceptance. Obtain runtime email and numeric subject, keyless token evidence, Play certificate/audience, launch attestation and verified purchase/restoration evidence first. Preserve all three existing accounts and keep public enrollment disabled.

Independent Release 011 work remains documented in its readiness checklist. No live website deployment is included in this checkpoint.
