# RTA integration · Release 006

Approved Android package `com.lovelysirendigital.roadtriparcade`. Product registry ID `road-trip-arcade`, service ID `rta`. These IDs are distinct from the Android package. No old package or SKU is assumed. RTA source and Firebase projects are unchanged.

## Company interfaces

No live endpoints exist yet. After authorization the Website Producer supplies the exact deployed function URL, audience, customer host and effective versions. The proposed user endpoint is `https://account.lovelysirendigital.com/api/company/<operation>` after host approval. User calls require a company Firebase ID token, JSON POST and an allowed browser Origin. Native apps must use the approved company user flow; the current HTTP user route requires an Origin, so the Writer must verify an approved native transport design before integration. Do not forge browser origins or embed trusted credentials.

For trusted calls, use the deployed `lovelysirenCompanyIdentityApi` HTTPS URL plus the operation path. Send a short-lived Google service ID token in Authorization Bearer, with the exact configured audience. The company checks issuer, audience, immutable subject, email and freshness against the `rta` allowlist. A user Firebase token is insufficient. No Origin header on trusted server calls. The RTA backend supplies its service identity email and numeric subject and uses keyless identity. Network invocation must be explicitly reviewed for Cloud Run/Functions and Firebase Hosting; application-level authorization still applies. Do not grant company database access to RTA.

| Operation | Authority |
| --- | --- |
| `identity.resolve.v1` | Company user, existing account only |
| `product.link.challenge.v1` | Company user, short-lived challenge |
| `product.link.complete.v1` | Trusted RTA backend, verifies RTA UID ownership |
| `purchase.apply.v1`, `purchase.restore.v1` | Trusted RTA backend, verified Play state |
| `features.ingest.v1` | Trusted validated achievement/stat event |
| `ecosystem.game.v1` | Trusted profile, share, mail and action operations |

Use the [versioned contract](../GAME-ECOSYSTEM-CONTRACT-V1.md) and [026A supplement](../RTA-ECOSYSTEM-026A-SUPPLEMENT.md) for schemas and pagination. Preserve RTA UIDs, guest saves and local play. Never match accounts by email. Bind only after verified challenge and subject ownership. Queue offline events with stable IDs under the original account. Retry identical requests on 429/503 with backoff, investigate 409 and renew consent on 428. Do not move purchases between live owners.

RTA verifies Google Play purchases and refunds server-side with the approved package and actual approved SKUs. Share only opaque purchase references and monotonically increasing revisions. Supply package verification, SKU mapping, Play test-track plan and trusted service identity to the Website Producer. Play Console access and Android Publisher API are separate approvals. Use scoped Play permissions and keyless service accounts. [Play API setup](https://developers.google.com/android-publisher/getting_started).

Controlled acceptance covers identity linking, repeat sign-in, same-ID membership upgrade, cross-device profile, achievements and Pearls deduplication, mailbox pagination, purchase restoration and refunds, unauthorized calls and deletion boundaries. RTA-only deletion preserves the company account. Company deletion and restoration follow the separate lifecycle contract. No Internet multiplayer workers are required by these company interfaces.
