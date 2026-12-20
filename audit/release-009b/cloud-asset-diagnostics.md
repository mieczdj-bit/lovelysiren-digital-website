# Release 009B Cloud Asset diagnostic authorization

On 2026-12-20 UTC, the approved consumer `lovelysirendigital-4efeb` was verified and `cloudasset.googleapis.com` was enabled. The operator already held Service Usage get, enable and use permissions. No other API was enabled and no IAM grants or roles were changed. The API remains enabled.

## Results

The [redacted evidence](cloud-asset-diagnostics.json) records 30 passing checks. Twelve principal/project analyses completed with no reported noncritical errors. The four company identities each matched their approved custom role and permission set. No allow bindings were returned for those identities in RTA production or staging. The three project policy inventories contained no group or principal-set bindings. The company inventory included four public bindings, corresponding to the existing Cloud Run invocation policies. No RTA public bindings appeared in the inventory.

Project-level deny-policy and principal-access-boundary binding lists were empty in all three projects. Project metadata previously showed no parent. Cloud Asset data freshness is best effort. These results cover the policies and resources visible to the authorized operator, with no service-account impersonation or token issuance.

Cloud Asset Inventory use is free according to Google’s pricing documentation. No export storage was created. Policy Analyzer has separate query quotas. The diagnostic used targeted reads and no long-running exports.

## Execution checkpoint

The administrator-only configuration and isolated build were prepared from the committed release source. Public enrollment, player, reviewer and RTA gates remain disabled. Secure phone entry and fresh Google authentication are required for the approved bootstrap. Record provisioning, deployment and MFA acceptance separately when completed.

## References

- [Policy Analyzer documentation](https://docs.cloud.google.com/policy-intelligence/docs/policy-analyzer-overview)
- [Cloud Asset Inventory pricing](https://cloud.google.com/asset-inventory/pricing)
