# RTA · Controlled deployment 007 handoff

Company project `lovelysirendigital-4efeb`, region `us-central1`. Android
package `com.lovelysirendigital.roadtriparcade`. Registry product
`road-trip-arcade`, service identifier `rta`. The registry currently has no
store links or approved live SKU mapping. No RTA project was modified.

The deployed company user endpoint is
`https://lovelysiren-account.web.app/api/company/<operation>`. The proposed
custom host is `https://account.lovelysirendigital.com` pending DNS and
certificate validation. User operations require a company Firebase ID token
and an allowed browser Origin. The current handler rejects native requests
without Origin. Do not forge Origin; agree a supported native transport
before integrating the Android client.

Trusted function base:
`https://us-central1-lovelysirendigital-4efeb.cloudfunctions.net/lovelysirenCompanyIdentityApi`.
POST JSON to the base plus `/<operation>`. Trusted operations require a
short-lived Google service ID token with an exact reviewed audience and
numeric subject/email mapped to `rta`. No caller or audience has been activated.
RTA Producer must supply its backend service account email, numeric unique ID,
and reviewed audience; use keyless service identity. Never embed service
credentials in the app or grant RTA database access.

| Versioned operation | Authority |
| --- | --- |
| identity.resolve.v1 | Company user; never creates an account |
| product.link.challenge.v1 | Company user; short-lived challenge |
| product.link.complete.v1 | Trusted RTA backend; verifies RTA UID ownership |
| purchase.apply.v1, purchase.restore.v1 | Trusted RTA backend; Play verification required |
| features.ingest.v1 | Trusted validated stat/achievement event |
| ecosystem.game.v1 | Trusted profile, share, mail and actions |

Resolve and bind only after verified ownership. Preserve guest saves and
existing RTA UIDs. Never link by email or display name. RTA owns Play
verification and refunds, using opaque purchase references and increasing
revisions. Map actual approved SKUs before enabling purchase routes.

Use [the versioned contract](../GAME-ECOSYSTEM-CONTRACT-V1.md) and
[026A supplement](../RTA-ECOSYSTEM-026A-SUPPLEMENT.md) for payloads. Queue
events with stable IDs under the original account; retry identical requests
on 429/503 with backoff, investigate 409, renew consent on 428. Follow mailbox
cursors to completion and preserve unclaimed rewards. RTA-only deletion leaves
the company account intact. Live integration and purchase restoration require
coordinated staging tests. No Internet multiplayer infrastructure is required.
