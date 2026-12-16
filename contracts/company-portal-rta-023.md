# Company integration handoff for RTA

All interfaces remain gated. No RTA code or infrastructure was changed. The company service uses the permanent LovelySiren ID and the verified Google provider subject; matching email addresses never establish ownership.

| Capability | Local interface and responsibility |
| --- | --- |
| Recognition | identity.resolve.v1 returns an existing identity. identity.basic.v1 requires verified Google, adult eligibility, policy acceptance and a controlled permit. No silent registration on lookup. |
| Linking | product.link.challenge.v1 creates a short-lived challenge for a recently authenticated company user. The trusted RTA backend submits product.link.complete.v1 with its verified product UID and service identity. |
| Membership | membership.prepare.v1 and membership.complete.v1 preserve the ID. Full Membership is optional. Basic accounts retain verified purchase rights. |
| Purchases | purchase.apply.v1 and purchase.restore.v1 accept only trusted product service identity. RTA verifies Google Play ownership, refunds and SKU status. |
| Statistics and achievements | features.ingest.v1 accepts trusted product events with stable event IDs. Retry identical events; conflicting reuse fails. Approved server definitions determine awards. |
| Avatars | features.profile.v1, avatar.standard.v1, avatar.select.v1 and avatar.redeem.v1 enforce server ownership and atomic point debits. No final prices or artwork approved. |
| Mail | Local delivery adapter provides retrieve, markRead and readChanges. Guest broadcasts need no identity. Private messages require verified canonical identity and product binding. Public HTTP routes remain unapproved. |
| Deletion | account.delete.v1 fences company identity and returns a recovery secret for account.delete-resume.v1. RTA-only deletion remains a separate product workflow. Coordinate verified deletion with the company backend. |

Cache by product and canonical account, with a separate guest cache. Queue validated offline events with stable IDs. Synchronize read state and apply recall tombstones and expiration. Clear the active view on account switch. Never block local gameplay on service availability or send credentials in URLs.

These are local contracts. Live endpoints, trusted service credentials, Google Play verification, retention and recovery procedures, and RTA adapter implementation require separate approval and testing. Refer to audit/account-022a-integration.md and contracts/admin-game-mail-001.md for detailed contracts.
