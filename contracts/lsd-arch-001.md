# Platform players and optional LovelySiren membership

## Ownership boundaries

RTA resolves a permanent product player from verified platform issuer and subject. Keep existing RTA player IDs and ownership records. Company membership remains a separately enrolled canonical LovelySiren ID. Keep existing Basic Identity and Full Membership records as company identities with their existing eligibility and policy controls. Google game sign-in alone creates or resolves the RTA player and never creates company membership. Apple is a future provider.

The RTA purchase authority at 0d970d3 requires company identity resolution and an active LovelySiren lease before Google verification. Remove these prerequisites in the RTA adapter. Keep verified platform authentication, device protections scoped to the product player, transaction binding, store verification, acknowledgment, reconciliation and replay protection. Google sign-in and Google Play purchase identity can differ.

## Integration contract

| Operation | Authority and expected behavior |
| --- | --- |
| Platform sign-in and player resolution | Game verifies provider credentials and resolves its own immutable player. An absent or unavailable membership does not block this flow. |
| Membership resolution | The trusted game backend supplies a verified product player binding. Company resolves an existing link or reports absent or unavailable. The game never links based on matching email or display name. |
| Link | Retain the company customer-authorized challenge and trusted product completion. Check both principals and uniqueness transactionally. Do not merge accounts or transfer ownership. |
| Purchase and restoration | Game verifies storefront claims and persists ownership on its product player ledger. These operations do not depend on a company ID or company API. |
| Ownership recognition | Once membership is linked, game queues a projection of eligible verified ownership with stable opaque purchase reference, canonical SKU and monotonic revision. Company stores the optional projection. Exclude license-test purchases from commercial ownership. |
| Refund and revocation | Game reconciles from the storefront and applies revocation locally first. Queue the revision for company convergence. Reject stale revisions and conflicting owner or SKU. |
| Profile | Website maintains preferred name and avatar on the company ID. Linked games can refresh them with authorized resolution. Game has its own fallback when no eligible membership is available. |
| Activity | Trusted game evidence supports idempotent participation and achievement reporting. Defer sync if company is unavailable. |
| Unlink or company deletion | Remove or suppress the company association and projection according to approved retention rules. Preserve independently verified game ownership. Game data deletion remains a separate product workflow. |

Existing versioned challenge/completion, profile, achievements and purchase projection interfaces are retained where applicable. The platform-only game ledger and linked resolution adapter require RTA ownership. Company API remains closed to unsupported callers. Preserve admin separation, existing privacy controls, and purchase audit. No customer migration or gate activation is included in this checkpoint.

## Deployment and acceptance

First verify RTA platform-only play, commerce and restoration with the company unavailable. Check an unlinked purchaser can link later and see existing eligible ownership without repurchase. Then test cross-account conflicts, deletion, refunds, and retry behavior. Review live ledger keys and deletion exceptions before any migration. Keep existing records and make any eventual backfill idempotent and reversible. Secure membership linking and profile projection acceptance can run separately from game commerce.

The display-name incident remains unresolved. Production logged successful profile reads but no update POST. Reproduce the save to identify the browser-side failure before changing eligibility or consent enforcement. Confirm persistence after reload and linked game refresh. The generic error currently conceals the failure category.

## Guest purchases and cross-device recognition

A guest can buy or restore through the Play account on the device without game Google sign-in. The RTA backend verifies the Play receipt and associates it with a product-scoped guest principal and a durable unique purchase reference. Reinstall recovery uses the storefront's purchase query and trusted verification. It does not depend on recovering the original installation identifier. On later platform sign-in, require fresh storefront ownership proof and authenticated control of the destination player before associating that same ledger entry. Process it transactionally, reject conflicting existing player ownership, and audit the association. Never infer ownership from an email match, app-supplied SKU or installation ID. Keep refund and revocation tracking on the same purchase reference.

The development endpoint `purchase.recognize.v1` takes `{version:1,productUid}` from the authorized RTA backend. RTA must derive the UID from verified platform authentication. The company checks both link directions, account lifecycle and restrictions before returning scoped active SKUs. The result includes no store token or customer identifier. An absent link returns `unlinked`. A disabled or unavailable service is an error, not an empty ownership result. Company recognition is a projection. Before granting access on another device, RTA must corroborate against the authoritative ledger and apply current storefront rules and revocation status. Company outages must not interrupt independent Play purchases, restore or previously established platform ownership.

This contract supersedes older requirements that placed company membership, a company lease, or a company purchase-link approval before core game operations. Existing security and optional synchronization contracts still apply where consistent with LSD-ARCH-001.
