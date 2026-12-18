# Release 005 · Live infrastructure authorization

## Decision required

**STOP before cloud changes.** No billing, APIs, resources, IAM, deployments or enrollment were changed in this pass. Approve the scope, region, domains, budget contacts, operator identities and controlled testers before proceeding. Public enrollment remains disabled even during controlled testing.

## Verified baseline

Release 004 is at `c23e55d` with administrator direct-entry protection, and retention commit `4604742`. Release 003 and 002 remain ancestors. This branch preserves those checkpoints. The separate SEO/publication branch is not merged here. Review the current public release separately before any public-site change.

Read-only Firebase and Google Cloud inspection on 2026-12-18 found project `lovelysirendigital-4efeb`, number `338166736333`, display name LovelySirenDigital. Billing is disabled and no billing account is linked. No Firebase apps are registered. The default Hosting site exists, with no custom domains or versions returned by the read-only queries. Firestore and Cloud Functions API queries returned API-disabled errors. Identity Platform configuration returned CONFIGURATION_NOT_FOUND. This does not prove every individual Auth provider setting. No dedicated runtime identities were listed. Budget inspection could not establish a budget because the billing API request was denied. No budget is claimed to exist.

The accessible RTA projects are `road-trip-arcade` and `road-trip-arcade-staging`. Neither was changed. Inspect organization and folder inheritance separately before granting access.

## Proposed actions and permissions

1. CPO approves linking a billing account to this company project only, US location (`us-central1` proposed), resource scope, and alert recipients. Billing operators need Project Billing Manager plus project visibility/service usage access and Billing Account User plus billing-account visibility. A $10 monthly budget alert is a notification, never a cap. Confirm delivery and set additional service quotas where supported.
2. Enable only required APIs after approval: Firestore, Cloud Functions, Cloud Run, Cloud Build, Artifact Registry, Identity Toolkit/Identity Platform, Firebase Hosting and required deployment dependencies. Enable Cloud Scheduler only if a cleanup schedule is separately approved. Review service-agent creation and service usage permissions. Select the Firestore location with care because it cannot be changed in place.
3. Provision the company default Firestore database, deny-all client rules and reviewed indexes/TTL from Release 003/004. TTL is asynchronous and billable. Review existing definitions before applying. Use the allowlisted bounded cleanup as a separately authorized operator task; protect permanent and audit records.
4. Create four keyless runtime service accounts for API, auth guard, admin and public read. Grant only reviewed custom permissions in `deployment/company-024` and `scripts/verify-release-003-iam.mjs`. Public reads also write rate counters. API includes Auth user deletion for approved lifecycle operations. Firestore IAM does not isolate collections. Review effective inherited permissions and prove denial to both RTA projects using disposable company data and permission checks. Do not grant Owner, Editor or broad Firebase Admin. Deployment operator needs permission to deploy the selected resources and act as the chosen runtime identities. Review build/service-agent permissions separately; use keyless impersonation.
5. Register the company web app, capture public SDK configuration, configure approved HTTPS origins and Google/password linking, native Identity Platform SMS MFA and approved SMS regions. Register the before-create guard before opening any sign-in. Validate actual Google provider subject, direct password signup rejection, provider linking and password recovery in staging. Admin bootstrap requires separate expiring Google-subject permit and role/phone fingerprint, then native SMS on every new admin session. No email or TOTP fallback. Verify revocation and 30-minute idle expiry. Do not enable public registration.
6. Create dedicated customer and admin Hosting sites only after approving exact hostnames. Bind targets `company-customer` and `company-admin` to those sites. HTTPS and custom-domain ownership/DNS validation require operator access. The admin site serves `/admin/` with noindex and no public navigation. The public domain currently uses GitHub Pages. Serving `https://lovelysirendigital.com/admin/` on that same domain requires an explicitly approved routing/hosting change; a separate admin host alone does not satisfy that URL. Do not move the public domain or publish redirects without separate approval.
7. Configure the RTA trusted backend identity, exact audience, product and approved SKUs after RTA Producer verification. The RTA owner manages Play verification and its scoped Play Console access. The approved Android package is `com.lovelysirendigital.roadtriparcade`. No old package is assumed. Use server-side Google Play Developer API verification and purchase state revisions. Play service accounts need appropriate Play Console permissions and API enablement in the approved project. Review access to orders and subscriptions before granting. See [RTA handoff](contracts/rta-production-handoff-005.md).

## Cost estimate

No charges were initiated. Cloud Functions requires Blaze, even when usage fits free allowances. For a small controlled test, $0–10/month is an illustrative planning range only, without a traffic forecast. Builds, Artifact Registry storage, Firestore operations and TTL deletes, logging, egress, hosting and SMS can incur charges. US SMS pricing varies by destination and current tariff. Set quotas, monitor usage and review actual regional pricing before approving. A budget does not stop spending.

References: [Firebase pricing plans](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans), [Functions billing](https://firebase.google.com/docs/functions/faq-and-troubleshooting), [Firestore pricing](https://cloud.google.com/firestore/pricing), [Identity Platform pricing](https://cloud.google.com/identity-platform/pricing), [Cloud budgets](https://docs.cloud.google.com/billing/docs/how-to/budgets), [billing permissions](https://docs.cloud.google.com/billing/docs/how-to/modify-project), [SMS MFA](https://firebase.google.com/docs/auth/web/multi-factor), [blocking functions](https://firebase.google.com/docs/auth/extend-with-blocking-functions).

## Preparation and deployment sequence

Use Node 22 and locked dependencies. The following are local preparation commands. Obtain the reviewed configuration and effective IAM evidence outside Git. The template is intentionally incomplete.

```powershell
$config = Join-Path $env:USERPROFILE 'private\lovelysiren-release-005.json'
node scripts/preflight-release-003.mjs $config
node scripts/build-company-024.mjs
node scripts/build-release-003-web.mjs $config
node scripts/prepare-release-003.mjs $config
node scripts/verify-release-003-iam.mjs $config (Join-Path $env:USERPROFILE 'private\iam-review.json')
```

Stop on failure. The generated root `firebase.release-003.review.json` is a review artifact. It is not a deployment authorization. Verify all paths, locked function dependencies, IAM and Hosting target bindings before use. Supply the reviewed server environment to the isolated function source through the approved deployment mechanism. The generated `runtime.env.review` is a template, not automatically loaded. Keep all gates false and provision disabled control records. No secrets belong in Git or browser assets.

After specific CPO approval, an operator should provision the approved resources, verify IAM, then deploy only the isolated company functions and reviewed Firestore rules/indexes. Install the blocking guard and verify it before any controlled sign-in. Deploy only approved Hosting targets after binding and route review. Never deploy the repository's default Firebase configuration. Capture deployed revision IDs and configuration hashes before opening gates. The generated configuration includes both Hosting targets and Firestore, so explicitly select approved resources for each step. Do not use unrestricted `firebase deploy`.

Use a separately approved expiring activation authorization and controlled subject permits. Enable only required server gates, with public enrollment false. Verify browser SDK and REST rejection for unauthorized signup and linking. Verify actual IAM, native SMS, account lifecycle and cross-project denial. Local tests cannot establish live platform behavior.

## Controlled acceptance

1. Create one approved Google-linked company identity and repeat sign-in on a second device. Verify the same permanent ID and synchronized profile. Exercise same-UID membership upgrade, verification, password reset and sign-out.
2. Bootstrap the named administrator separately. Verify Google plus SMS, denial for ordinary customers, revoked sessions, idle expiry, recent authentication and audit records.
3. With the RTA Producer, verify trusted caller token audience and subject, package and SKU ownership, link challenge, restore, refund and conflicting-owner rejection. Retain guest and RTA identities.
4. Verify achievements, duplicate/offline events, Pearl balance and claims, avatar ownership and synchronization, mailbox pagination and duplicate claims. Test deletion and recovery with disposable identities and retained purchase evidence. Verify unauthorized access and expired permits.
5. Review logs without tokens or personal information, budget alerts, quotas, latency and errors. Obtain a fresh CPO decision before public enrollment or broader activation.

## Rollback

Disable server gates and control documents first, revoke administrator sessions and permits, and restore the recorded prior Hosting/function revisions. Preserve identity mappings, purchase ledgers, deletion journals and required audit evidence. Reconcile partial deletion operations before reopening. Review TTL changes separately because deleted documents cannot be recovered by disabling TTL. Verify denial and public website availability after rollback. No RTA project changes are part of rollback.
