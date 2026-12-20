# Release 011 — Company readiness

## Outcome

Local corrections and isolated tests are ready for review. No production deployment, account mutation, signup window, email delivery, OAuth change or RTA configuration change was performed. The administrator, permanent player and reviewer remain protected.

## Company checklist

| Area | Live evidence | Local result / remaining work |
| --- | --- | --- |
| Customer sign-in and identity | Account site responds; Release 009C accepted Google and password registration, persistent identity, upgrades and second-device login | Existing flows retained. Profile, avatar gallery, policy links, membership upgrade and password reset are implemented. Live reset delivery remains untested. |
| Account deletion | Published deletion page offers email requests; deployed account settings lack self-service deletion | Added a local confirmation and recent reauthentication flow, bounded resumable cleanup and server protection for administrator and designated accounts. Disposable live acceptance and retention approval remain open. |
| Administrator | Isolated site responds; Release 009B/009C accepted Google + SMS MFA, single permanent role and non-admin denial | Source supports mail draft/preview/publish/schedule/recall, release history and corrections, product registry, catalog and avatar management, audit and session controls. UI exposes Mail Center, Achievements & Avatars, Products and Version History. Sensitive live mutations were not exercised. Product-backed effects remain gated. |
| Policies | Published Privacy 1.2, Terms 1.1 and deletion instructions return HTTP 200 | Privacy promises retention of eligibility, not full birth date. Aggregate read-only query found two private profiles containing birth dates. New local writes retain eligibility only. Existing records require separately approved minimization and audit. No legal document body was changed. |
| Enrollment | Identity Platform client signup disabled, blocking functions configured, email enumeration protection on, MFA enabled. Controlled-test mode; public and age/privacy approvals false | Local invitation-bound disposable enrollment added. Adult screening, policy version checks and IP limits exist. Public readiness still requires approved eligibility/privacy rules, edge abuse controls, monitoring and load validation. No public gate was opened. |
| Public navigation | Public home and nine linked content routes return 200. Public Account links still point to development account pages | Corrected local navigation to isolated account site and added support/deletion links. Public Pages deployment requires separate approval. |
| Mobile and indexing | Chrome checks passed on ten live and local public routes at 320, 768 and 1280 px. Sitemap and robots return 200. Account and admin pages carry noindex directives | Sitemap lists public pages. Search queries returned no results during this review. Search engine coverage is unconfirmed without Search Console access. |

## Authentication and abuse review

The password form enforces 15–128 characters locally. The read-only Identity Platform configuration did not report an enforced password policy. Confirm server-side password policy and bypass resistance before opening public registration. Password reset uses Firebase's email reset service and a neutral response with email enumeration protection. Provider delivery, action-link handling, expired links and throttling need controlled live verification. No reset was sent to an existing account.

Registration preparation uses an email-bound invitation, expiry, policy versions and an IP counter of 20 per ten minutes. Authenticated API requests are limited to 30 per minute per UID. Public read requests have a separate 60 per minute IP counter. These application counters do not establish edge protection or capacity under distributed abuse. Confirm trusted client IP handling, quotas, monitoring, alerting and a reviewed edge protection design before public activation. The public enrollment gate and age/privacy approvals remain false.

The local disposable path uses an expiring permit, creates no permanent controlled-account grant, and requires actual registration and email verification. The three designated accounts are excluded from the preparation helper. The live blocking guard and signup switch must be independently verified before any approved test window. Finish deletion before permit expiry.

## Separate controlled live acceptance

1. Obtain Executive Producer approval for the scoped company backend and isolated account Hosting revisions, a separate public navigation deployment if desired, and a short disposable signup window. Review the exact bundle, unchanged admin controls, runtime IAM, budget alerts and rollback snapshots first.
2. Supply a new disposable email and an approved review reference through a private channel. Generate a private invitation artifact using `node scripts/prepare-disposable-enrollment-011.mjs <private-input.json> <new-private-output.json>`. Input fields are `email`, `disposableConfirmed: true`, `reviewReference` and `windowEndsAt` in epoch milliseconds. Both paths must be outside the repository. Restrict file ACLs to the operator. The helper performs no cloud writes.
3. After approval, verify the deployed fail-closed guard and provider restrictions, create only the scoped invitation using the approved operator process, and enable client signup for the shortest window. Verify an unapproved identity is rejected. Close signup immediately on failure or after registration, with an independent expiry watchdog.
4. Register the disposable account through the customer site, verify email, request a password reset, follow the genuine email link, set a new password and sign in. Confirm the prior password fails and the company ID persists. Use the disposable account only for deletion.
5. In Account Settings confirm deletion after fresh authentication. Verify completed cleanup, Auth user absence, no access with prior tokens, tombstones and expected retained audit/purchase evidence. Exercise retry on a synthetic interrupted operation. Verify public signup remains closed and administrator access remains intact.
6. Capture redacted evidence and remove the private invitation artifact securely. Roll back the affected function and account Hosting revisions if needed, close signup and retain audit history. Do not delete or alter the three existing accounts.

The current live baseline from Release 009C is company identity revision `lovelysirencompanyidentityapi-00003-vaw` and account Hosting version `8dccae666a7d130c`. Reconfirm the active revisions and capture deployable source, environment and Hosting release before any approved deployment. Restore the captured revisions and Hosting version through the scoped rollback procedure. The public site requires its own previous Pages commit if separately deployed.

## Executive Producer decisions

- Approve or defer the scoped live test and deployment, and provide a separate disposable mailbox securely.
- Approve a narrowly scoped remediation for the two existing birth-date fields and retention rules for pending records, audit evidence and identity tombstones. Review the published legal wording with the appropriate reviewer.
- Decide whether to approve the public navigation correction separately. Public enrollment requires its own eligibility, consent and abuse review.
- Release 010 responses are recorded in the integration review. Runtime identity, Play-signed evidence, catalog approval and controlled integration authorization remain outstanding.

## Verification

Node 22 unit suite passed 154 tests. Customer and company bundles compiled using synthetic configuration. Playwright verified public layout at three widths locally and live, plus avatar keyboard and selection behavior. Read-only cloud inspection confirmed closed signup and the policy controls above. Live password delivery, disposable deletion and authenticated admin mutations remain untested pending approval.

## Password reset return navigation

The local reset adapter now supplies a fixed Firebase action continue URL to the existing authorized account sign-in domain. The customer page build includes a direct “Return to LovelySiren Digital website” footer link. Firebase owns the default reset confirmation screen and controls the continue button label. A direct public-domain continue URL would require confirming that domain is authorized first. No Firebase settings or live deployments were changed. Newly generated reset emails will use the updated settings after an approved account deployment.
