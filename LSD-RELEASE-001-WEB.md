# Website release priorities

Baseline 207d28e plus 026A e9f1a52. Local release candidate only. Production publication requires separate approval.

## Checklist

| IDs | Website disposition |
| --- | --- |
| 07, 11, 13, 14, 25 | Local identity, profile moderation, default avatar, membership linking and ecosystem contracts retained. Fresh enrollment after completed deletion and trusted purchase restoration added. Live cross-product verification remains pending. |
| 15, 18, 21, 22 | Product copy corrected for BLE, Music Wheel 5+5 and Holiday launch availability. RTA Privacy v1.2 review candidate prepared. Existing support and deletion routes remain available. Play declarations and ads authorization require Producer confirmation. |
| 12, 13, 14, 18 | January procedure in deployment/company-024/OPERATIONS.md and the release activation supplement. Live staging, SMS and billing remain disabled. |
| 01–06, 08–10, 16–17, 19–20, 23–27 | External or RTA-owned; no completion asserted. Internet multiplayer is excluded from launch. |

## RTA purchase handoff

After a fresh verified Google company enrollment, link the existing product identity using the authenticated challenge. The trusted product backend verifies the current store purchase and ownership for the new account before calling `purchase.restore.v1` with version, lovelySirenId, purchaseRef and verifiedRestore: true. The endpoint accepts only the product service identity, checks the retained purchase and requires the prior company ID to be deleted. It preserves refund/revocation state and records the reassignment. Never send raw store tokens to the company service. A live account, missing evidence or conflicting ownership requires review. No rewards, achievements, mailbox claims or avatar ownership transfer. RTA must reconcile its own ledger and verify refunds before asserting ownership.

Google identity subject mapping can be replaced only after its prior canonical ID is deleted and a new Firebase UID has been verified. Old IDs and old UID tombstones remain fenced. No email-based linking. Registration requires eligibility and current policy acceptance. Password linking continues to require the same verified Google Firebase UID and a short-lived grant.

## Public release boundary

The RTA Privacy candidate is unapproved and has no effective date. Obtain product/privacy review and publication approval before creating a new published version and hash record. Preserve v1.1 and the existing Website Terms and Privacy. Support and deletion use the existing verified email-request process; no automated deletion or delivery is claimed. Do not publish the development branch wholesale.
