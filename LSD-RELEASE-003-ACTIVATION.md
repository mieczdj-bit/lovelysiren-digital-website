# January activation · Release 003

Release 002 remains at `799b66fa9e6bdf4ffd40b46ea761076c0e3778f3`. This branch prepares local artifacts only. No cloud resources, billing, deployments, live enrollment or RTA changes were made.

## Before any cloud action

The CPO must authorize the company project, billing, region, budget recipients, provisioning, IAM grants and deployment separately. Confirm the actual project and existing resources in the console. The proposed project is `lovelysirendigital-4efeb`. Do not modify either RTA project. The proposed $10 monthly alert is not a spending cap. Review quotas and monitoring separately.

Obtain the registered public Firebase web configuration, exact customer/admin/public origins, service audience and verified product service identity. Keep private operator evidence outside Git. Copy `deployment/release-003/config.example.json` to a private file and fill it from verified sources. Populate policies from the published legal registry and confirm the actual published content hashes. The example deliberately fails validation.

## Automated local preparation

Use Node 22 and installed locked dependencies. These commands write only ignored local build artifacts. Replace the path with the reviewed private configuration.

```powershell
$config = Join-Path $env:USERPROFILE 'private\lovelysiren-release-003.json'
node scripts/preflight-release-003.mjs $config
node scripts/build-company-024.mjs
node scripts/build-release-003-web.mjs $config
node scripts/prepare-release-003.mjs $config
node scripts/verify-release-003-iam.mjs $config (Join-Path $env:USERPROFILE 'private\iam-review.json')
node --test tests/release-003-config.test.js
```

Stop on any nonzero exit. The IAM review file requires `projectId`, `completeInheritedReview`, `evidenceReference` and `identities` with api, authGuard, admin and publicRead entries. Each entry needs email, effectiveCompanyPermissions, effectiveRoles and rtaEffectivePermissions. The checker validates the supplied evidence shape only. An authorized operator must independently verify effective grants including inherited organization and project permissions, service account impersonation and denial against both RTA projects. Firestore IAM cannot isolate collections. Broad admin or editor grants are unacceptable. Review the custom role proposals in `deployment/company-024` and the additional permissions used by each handler. The public-read handler writes rate counters, so it is not purely read-only.

The generated Hosting configuration is a review template. Bind its targets to approved company-only Hosting sites, merge it with the isolated functions/Firestore template, and verify the resulting routes in staging. The customer site serves its root; the admin site serves /admin/. Hosting forwards only the specially named `__session` cookie to functions. Use same-origin rewrites, secure HTTPS, and no-store for authenticated responses. The public website remains a separate release.

## Operator actions after authorization

1. Verify company ownership, billing and budget, region, runtime support and service quotas. Provision only approved Firestore, Hosting, Identity Platform and function resources. Apply deny-all client rules and reviewed indexes to the company database. Rate-limit expiresAt values currently use milliseconds; Firestore TTL requires timestamp fields. Approve and validate a cleanup mechanism before enabling sustained traffic.
2. Create four distinct restricted runtime identities. Verify the effective permissions and deployment operator act-as rights. Test denial to both RTA projects. Do not use downloaded service-account keys.
3. Configure Google and approved password linking, authorized domains, recovery templates and native SMS MFA with approved regions and abuse controls. Register the blocking function before permitting any new company sign-in. Bootstrap the administrator with an independently verified, expiring `adminBootstrapSubjects/{sha256(google.com:subject)}` permit and a separate `adminPermissions/{uid}` role/phone fingerprint. The bootstrap permit grants no role. Require Google plus SMS before admin access.
4. Review the isolated package, environment and Hosting targets. Install its locked dependencies with npm ci. Use only the approved explicit company project and isolated source. Initial deployment must retain every gate false and disabled control documents. No production deployment command is executed by the preparation scripts.
5. For a separately authorized controlled test, supply a time-limited `activationAuthorization` with reference, expiresAt and exact gates in the server-only COMPANY_RELEASE_CONFIG JSON. Match runtime identities, origins and callers. Set only the authorized gates. For controlled enrollment use expiring subject permits. For production service controls, require enabled, mode production-approved and a current productionApproval with approved, reference and expiresAt. Public enrollment additionally requires its independent gate and approved age/privacy policy controls. Never enable it implicitly.
6. Verify real Google sign-in, verification and recovery, same-UID upgrade, admin SMS and revocation, lifecycle and deletion recovery, product ownership and Play restoration/refunds in authorized staging. Validate actual Hosting rewrites, indexes, IAM denials and logging. Obtain separate CPO approval for public activation.

The runtime authorization object uses epoch milliseconds for expiresAt. The server-only release JSON contains the reviewed configuration plus this authorization. It must match the separately supplied environment values exactly. Store it in the approved server configuration mechanism and never in browser assets. When authorization expires, requests fail closed. Renew authorization through the CPO before resuming affected deletion operations.

The disabled control document output is a review artifact. An operator must explicitly create the approved documents after provisioning. Product links require an approved products array of service IDs; purchase links require a products map from service ID to approved SKU arrays. Feature controls require reviewed product, statistic, achievement and avatar definitions as applicable. Controlled-test basic identity requires expiring subject permits. No product IDs, SKU values, policy approvals or service identities are inferred by the scripts.

## Rollback

Disable affected server gates and control documents first. Revoke admin sessions and grants if relevant. Restore the prior approved function and Hosting revisions and verify disabled responses. Preserve deletion operation secrets with the authorized recovery holder, audit and purchase evidence; reconcile incomplete operations before reopening. Do not roll back identity mappings or erase ledger records. Record the revision and operator evidence.

## Remaining blockers

No live IAM, billing, registered web configuration, approved domains, service caller identity, SMS enrollment, policy approval evidence or live Play verification was established in this pass. Real provider behavior, deployed indexes, cross-project denial and Hosting rewrites require authorized staging verification. See [RTA handoff](contracts/rta-production-handoff-003.md).
