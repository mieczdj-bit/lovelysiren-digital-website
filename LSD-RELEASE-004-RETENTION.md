# Release 004 retention operations

Local preparation only. No production TTL policy or cleanup job is activated.
Release 002 and 003 remain the baseline. Authorization always checks expiry on
the request path. Physical deletion can occur later and never extends validity.

## Inventory

| Records | Treatment |
| --- | --- |
| Firestore identityRateLimits, publicReadLimits, adminAuthLimits | Numeric expiresAt controls the window; purgeAt is a Firestore timestamp 24 hours later. |
| adminSessions | Absolute expiry and 30-minute idle checks apply on every request. purgeAt uses absolute expiry plus 24 hours. |
| membershipGrants, productLinkChallenges | Five-minute authorization; timestamp cleanup after 24-hour grace. |
| adminAuthExchanges | Keep the latest auth-time replay fence per administrator. Never TTL it. |
| basicIdentityTestSubjects, adminBootstrapSubjects, adminPermissions, accountControls | Operator-managed authorization. Expiration is enforced on use. Disable/revoke explicitly; review stale permits manually. |
| adminAudit, lifecycle/deletion journals, policy evidence | Preserve for approved retention and recovery. Do not include in generic cleanup. |
| Identities, purchases, achievements, Pearls, avatar inventories, mailbox claims | Permanent or lifecycle-managed records. Excluded from cleanup. |
| Legacy RTDB grants, throttles, invitations | Existing bounded `pruneExpiredCapabilities` helper rechecks expiry in transactions. In-progress provisioning/completion records are skipped for operator reconciliation. Do not run against RTA. |
| Legacy RTDB registration reservations and authAccess | Identity and blocking fences; retain and reconcile through account lifecycle, never generic purge. |
| Contact requests, receipts, quotas | Dedicated contact store prunes expired requests, quotas and confirmed/retryable receipts on activity. Unknown/pending receipts require delivery reconciliation. |

Firestore TTL configuration is in the Release 003 index file used by the
deployment package. Firebase requires a timestamp for TTL, so numeric expiresAt
remains unchanged for authorization and purgeAt is a separate Date serialized
as a Firestore timestamp. TTL is asynchronous. Old numeric-only documents
remain eligible for the bounded fallback after the grace period.

## Operator procedure

Use Node 22. First run the isolated emulator test with
`node scripts/test-retention-004.cjs`. For a separately authorized project,
run a read-only preview with the reviewed project ID and approved operator
credentials outside the repository.

```powershell
node scripts/cleanup-retention-004.mjs --project=PROJECT_ID --limit=100
```

After separate approval, use the same command with `--apply` and
`--approval=APPROVAL_REFERENCE`. The reference records operator intent and is
not an authorization mechanism. Restrict access using IAM. Each invocation
checks at most the requested number per allowlisted collection, with a maximum
of 200. Transactions recheck expiry. Repeat after transient failures or to
drain another page. Counts contain no document IDs. Review skipped records and
monitor costs and errors. Never point this tool at an RTA project.

## January preflight and rollback

Before activation, the CPO must approve the retention grace and TTL policies,
verify the exact company database and IAM permissions, and check all existing
index/TTL definitions before applying the merged index configuration. Verify
timestamp writes and TTL behavior in authorized staging. The emulator does not
run the managed TTL service. Review legacy records and unresolved contact or
provisioning operations separately. No scheduler is enabled by this release.

Disable any separately provisioned cleanup scheduler and remove only the
approved TTL policies if rollback is required. Restore the prior application
revision while retaining numeric expiry enforcement. Already deleted temporary
records cannot be restored by disabling TTL. Never roll back permanent account
or ledger records as part of cleanup.

Reference: https://firebase.google.com/docs/firestore/ttl
