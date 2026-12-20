# Release 009B preflight resolution

Read-only investigation, 2026-12-20 UTC. Administrator activation remains blocked. No production IAM, API enablement, OAuth, account or deployment changes were made.

| Requirement | Result | Evidence and action |
| --- | --- | --- |
| Company project bindings | PASS | Four distinct runtime identities each have one unconditional custom role. Role definitions match the reviewed company permission sets. This establishes direct allow bindings only. |
| Effective runtime permissions | BLOCKED | Operator lacks `iam.serviceAccounts.getAccessToken` on each runtime account. This prevents impersonation diagnostics and does not show a missing runtime permission. Policy Troubleshooter returned `SERVICE_DISABLED`. No token access was granted. |
| RTA isolation | BLOCKED | Production and staging project policies contain no direct bindings for the four identities and no group, domain or principal-set bindings were observed. Project metadata reports no parent. Cloud Asset analysis returned `SERVICE_DISABLED`; resource-level function and secret inventory was unavailable. Bucket/topic lists were empty and service-account policies showed no matching bindings. Full resource-level isolation remains unproven. |
| Admin Hosting | PASS | The existing site belongs to the company project. The operator's project permission test granted `firebasehosting.sites.get`, `.list` and `.update`. Firebase uses project-level Hosting permissions; restrict the deployment target to `lovelysiren-admin`. The saved version is finalized. |
| OAuth origin | PASS | The company Web client’s console lists `http://localhost:5000` among its authorized JavaScript origins. No OAuth changes were made. |
| Rollback artifacts | PASS | All four recorded Cloud Run revisions returned HTTP 200 and `CONDITION_SUCCEEDED`. Source ZIP hashes matched, package files were present, and runtime/build environments and Run IAM policies were saved in an ACL-protected directory outside Git. The admin Hosting version is finalized. Restoration has not been executed. |

## Diagnostic path

The operator already has `cloudasset.assets.analyzeIamPolicy`, `cloudasset.assets.searchAllResources`, `cloudasset.assets.searchAllIamPolicies` and `iam.roles.get` on both RTA projects. The Cloud Asset API is disabled on the current quota project. The company project also has Policy Troubleshooter disabled. Obtain separate approval for any API enablement, or have an existing authorized operator use an approved diagnostic project. No new runtime permission is justified by these failures.

For an operator lacking analysis access, the project-scoped predefined roles are `roles/cloudasset.viewer` and `roles/iam.roleViewer`, with `roles/serviceusage.serviceUsageConsumer` on the approved quota project. A narrower custom role can contain the four permissions listed above where supported. Policy Troubleshooter also needs visibility into applicable allow, deny and principal access boundary policies. Google documents `roles/iam.securityReviewer`, `roles/iam.denyReviewer` and `roles/iam.principalAccessBoundaryViewer` at the applicable organization scope when needed. Use an already authorized reviewer where possible. Do not grant Owner, Editor or Service Account Token Creator.

Have the authorized reviewer analyze each of the four principals across the company, RTA production and RTA staging projects, expand resource and role bindings, and resolve any conditional or unknown results. Separately assess deny and boundary policies. Confirm the company permissions match the approved roles and no unintended RTA access exists. Resume only after the results are complete and the live baseline is unchanged.

## Rollback

The private rollback directory contains the source archives, function configuration, application and build environment files, revision descriptions, Run IAM policies, Hosting version metadata and `restore-procedure.md`. The procedure specifies the exact revision traffic targets and Hosting rollback version. Source redeployment is the fallback if a revision has disappeared. Preserve the private directory outside Git.

## References

- [Google Cloud IAM troubleshooting](https://docs.cloud.google.com/policy-intelligence/docs/troubleshoot-access)
- [Cloud Asset analysis permissions](https://docs.cloud.google.com/policy-intelligence/docs/analyze-iam-policies)
- [Firebase Hosting permissions](https://firebase.google.com/docs/projects/iam/permissions/)
- [Cloud Run revision rollback](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration)
