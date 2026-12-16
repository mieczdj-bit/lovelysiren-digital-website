# Company portal 023

This development branch combines account 022A and administrator 001A–C with the customer portal. Production main was already an ancestor of both baselines. The private local preview uses synthetic identities and records only.

## Local verification

Use Node 22 and Java 21 with the locked dependencies installed. Run:

    node scripts/portal-023.cjs
    node scripts/test-company-022a.cjs
    node --test tests/admin-sms.test.mjs
    node scripts/admin-emulators.mjs --test

For the customer preview run `node scripts/portal-023.cjs --preview` and open http://127.0.0.1:18768/. The administrator preview uses `node scripts/admin-emulators.mjs` at http://127.0.0.1:18767/admin/. Stop each with Ctrl+C. Both use the same emulator ports, so run one at a time. Browser capture uses `node scripts/capture-portal-023.cjs` while the customer preview is running.

## Architecture

The customer read model uses the same canonical identity and lifecycle checks as the account service. Product registry entries map the website ID to the product service ID. Verified purchase records are read from server-managed links. Basic membership retains purchase recognition. Full membership uses the existing Google-to-password linking and verified-email upgrade flow in staging/company-021c-client.js and staging/company-022.js. The local dashboard is a synthetic review interface, not a publicly activated account site.

Portal API operations are gated by COMPANY_PORTAL_ENABLED in addition to the existing company authentication and origin controls. The company entry point is separate from the public website. The admin session service remains independently gated, requiring a Google token with the approved phone second factor and a server-managed role. TOTP recovery remains disabled. Customer authentication does not require admin MFA.

## Data lifecycle

Deletion fences identity before cleanup. It removes company profile, progress, rewards, avatar inventory, event inbox, statistics, product association indexes and private mail and read records. Shared broadcasts and administrative audit records remain. Verified purchase evidence is retained separately for ownership and anti-replay review. Identity tombstones prevent automatic reallocation. Policy acceptances, membership grants, product challenges and deletion-operation records may retain identifiers; their retention and cleanup periods require Producer approval before live activation. Administrative drafts and audit records must be reviewed for personal data and retention. No new retention period is authorized here.

The local cleanup refuses more than 150 private messages or 150 read records per account, keeping the transaction bounded. A durable paginated cleanup and operator recovery process are required before scale. Account deletion does not automatically re-enroll the subject or transfer purchases.

## January activation procedure — approval required

1. Obtain separate Executive Producer approval for billing, budget and infrastructure. Confirm the independent company project and retain RTA projects unchanged.
2. Provision company Firestore, deny-all client rules, reviewed indexes and restricted service identities. Verify actual IAM allow/deny behavior. Do not grant broad project roles.
3. Configure company authentication and authorized domains. Validate Google identity, invitation controls, policy hashes and adult eligibility. Keep public enrollment disabled.
4. Configure Identity Platform SMS MFA only after authorization. Approve SMS regions and quotas, provision the administrator role and independently verified phone fingerprint, and test actual SMS and revocation with a controlled administrator.
5. Deploy the approved company API and separately approved admin handler with all feature gates off. Verify authentication, authorization, logs and rollback. Configure trusted product service identities and purchase verification.
6. Activate customer, admin, purchase, mail and rewards gates independently for controlled testing. Verify account isolation, recovery, deletion and restore before any broader activation. Approve real catalogs, reward values and retention periods separately.
7. Public reads require a separately reviewed read-only endpoint with bounded pagination and abuse controls. No public endpoint or dashboard is published by this branch.
8. Roll back by disabling the affected server gates, revoking admin grants and sessions, and restoring the previously approved backend revision. Preserve audit and operation records. Do not delete production records as a rollback shortcut.

Live provisioning, IAM isolation, native SMS, provider linking and actual purchase verification remain unverified. No cloud changes are authorized by this document.
