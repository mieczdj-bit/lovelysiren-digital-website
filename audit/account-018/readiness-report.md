# LSD-ACCOUNT-018 — Account Activation Readiness

**Observed:** 2026-12-10 (America/New_York)  
**Status:** Development preparation only. No cloud resources, providers, policies, or registrations were activated.

## 1. Branch reconciliation

- Production baseline: `85ccbd6473ecca8ecfbf710c951faed08e5f4d12`.
- Account source merged from Pass 017 (`69597ad`) into `lsd-account-activation-readiness-018`; the latest production website files and legal registry were retained on conflicts.
- Account pages remain `noindex`; server/API, account registration, Google enrollment/linking, email delivery, marketing, deletion, and consent activation controls are all false. The API remains environment-gated.
- Account policy metadata now points to currently published Website Terms v1.1 and Website Privacy v1.2 (effective 2026-12-10) and their exact approved source/rendered hashes. This does **not** constitute consent approval for account activation. RTA Privacy v1.1 remains unchanged.
- `functions/src/index.js` now pins the account API candidate to the proposed account-only service identity, 0 minimum/1 maximum instance, 256 MiB, 30 seconds. No identity exists or has IAM grants yet. The Admin SDK database reader requires a dedicated account RTDB URL and uses the `lovelysiren-account-service` rules identity; no RTA default DB target is configured.

## 2. Pass 020A live publication verification

HTTP GETs to the public site returned 200 for Home, Company Information, Support, Website Terms, Website Privacy, Account & Data Deletion, and RTA Privacy. The five expected contact addresses are present on Company Information; Support no longer contains the old Gmail address. Website navigation/registration messaging shows account creation unavailable. The live policy publication record is dated 2026-12-10.

| Public legal document | Served SHA-256 | Published record |
| --- | --- | --- |
| Website Terms v1.1 | `7108ebadd9acf426c24a5407954be59182ba26aa767bc470f0eb119e5dcff0c4` | Match |
| Website & Account Privacy v1.2 | `4279fee1fa34959d1a4dec3746d4173028ca5b71a7770ac6265253cf05add551` | Match |
| Account & Data Deletion v1.1 | `acf4edb868ccaf5e9c969d090f59256df9e3a75033a48e5c093f4a025f568304` | Match |
| Road Trip Arcade Privacy v1.1 | `71631de16651f39b17a405ff8df71a6ae81d5912852197bc19e2e68208096e01` | Match; unchanged |

The served hashes match `legal/publication-records/2026-12-10.json`. Zoho MX records (`mx.zoho.com`, `mx2.zoho.com`, `mx3.zoho.com`) were observed. This confirms domain mail routing only; individual mailbox existence, message delivery, SPF/DKIM/DMARC, and contact-form delivery were not tested. No email was sent.

## 3. Fresh Firebase and Google Cloud inventory

Firebase CLI authentication was available. `firebase projects:list` returned:

| Project | Number | State | Inventory scope |
| --- | --- | --- | --- |
| `road-trip-arcade` | `64562967612` | ACTIVE | Full authenticated read-only inventory below; current target |
| `road-trip-arcade-staging` | `195243506347` | ACTIVE | Project list/resource identifiers only; not selected for account staging |

For the target, billing API returned `billingEnabled:false` (Spark/no linked billing is the resulting plan inference). Current charges cannot be queried without billing attachment; historical charges and the former/current billing account were not accessible. `gcloud` is not installed/on PATH, so no Google Cloud CLI identity or Cloud Billing Console data was verified. No budget alert or spend cap was created; existing budget configuration was not independently verified. Do not interpret unavailable charge history as a zero-charge history.

Verified target resources/settings:

- Auth: Google enabled and OAuth client configured; email/password and anonymous providers absent/disabled. Authorized domains: `localhost`, `road-trip-arcade.firebaseapp.com`, `road-trip-arcade.web.app`. Improved email privacy is true. DEFAULT verification/reset templates exist; delivery untested. No Auth blocking function is configured.
- Apps: active Road Trip Arcade Android/Web and Road Trip Arcade Staging Android/Web Firebase apps.
- RTDB: only `road-trip-arcade-default-rtdb` (`us-central1`, ACTIVE). Root read/write are false; the existing top-level paths include RTA player IDs/users, suggestions, finished games, friends/sessions/invites/presence; `lovelySirenAccountsV1` is absent. A private local copy of the deployed rules is ignored under `work/`; manifest SHA-256: `21eb68a441f784821421e232afd5141fd9c20a6f1cfc3f38536f0128c9c6b9f6`.
- Firestore, Functions v1/v2, Cloud Run, Cloud Build and Artifact Registry resource enumeration was blocked because their APIs are disabled (or access unavailable); this is not proof that historical deployment artifacts do not exist. Their material APIs (`cloudfunctions`, `run`, `cloudbuild`, `artifactregistry`, `eventarc`, `firestore`) report DISABLED.
- Hosting: target site `road-trip-arcade` at `https://road-trip-arcade.web.app`; staging project list reports its `road-trip-arcade-staging` site. No LovelySiren account site/channel exists. Cloud Storage bucket listing was verified empty in the target project.
- Service accounts/IAM: the only listed user-managed service account is active `firebase-adminsdk-fbsvc@road-trip-arcade.iam.gserviceaccount.com`. It has Firebase Auth Admin, RTDB Admin, service-agent, and token-creator role bindings; do not reuse it for the account runtime. Target IAM also lists two Owners. The proposed dedicated account runtime identity/role is not provisioned.
- Logging: `_Default` retention 30 days; `_Required` 400 days and locked. No usage volume was exported. The inventory captured API enablement and selected quotas; examples include Auth provision requests 10/min/project and RTDB database create/read/write requests 100/600/120 per minute/project. These quotas are shared with RTA and are not spend caps.
- The inventory did not enumerate project deployment history or customer records. No personal customer records, private keys, credentials, or raw access tokens were copied into the repository. Private rules backup is ignored.

Detailed sanitized evidence: `work/firebase-review-018/road-trip-arcade/inspection-summary.json` (local/ignored); private rules copy: `work/firebase-review-018/road-trip-arcade/deployed-database.rules.json` (local/ignored).

## 4. Account risk and first-account boundary

**Confirmed risk:** If Firebase email/password sign-in is enabled without a server-side Auth creation restriction, clients can call Firebase Auth SDK/REST sign-up endpoints directly; the LovelySiren invitation API does not mediate those requests. A successful direct Firebase Auth sign-up alone does not create a canonical LovelySiren ID or active company profile, but it creates an unauthorized Firebase Auth user outside the intended registration path. Hiding website buttons or checking CORS does not prevent this.

**Required before enabling email/password:** keep the provider disabled until a shared-project-compatible server-side Auth creation control is designed and tested against both (1) raw direct email/password sign-up and (2) invited server-side Admin SDK provisioning. It must preserve existing RTA Google sign-in/account creation, and deny unapproved company enrollment. Current Auth has no blocking function. Identity Platform blocking functions require an Identity Platform upgrade and cloud deployment; neither is authorized in this pass. The exact cross-product policy must be coordinated with the RTA Producer before activation.

Other first-account controls: one invitation only; 18+ eligibility; exact currently published policy versions and hashes; email verification before profile access; safe password recovery; backend-only permanent ID assignment; profile read/write authenticated to the same Firebase UID; no public registration. Google website enrollment/linking is a later stage. A first account cannot be tested against production until an isolated account database, Hosting review origin, service identity, and server-side direct-sign-up control exist.

## 5. Minimum infrastructure and cost controls

### A. One controlled account test

Use the existing shared Auth project only after separate billing/activation approval; create a dedicated account-only RTDB instance (never the RTA default), deploy the account API only to `us-central1` with a distinct least-privilege service identity, and use a short-lived noindex Firebase Hosting review channel with the exact generated domain allowlisted. First prove runtime access to the account DB and denial against RTA DB rules. Keep public registration off and use one invited adult account.

### B. Eventual public LovelySiren Accounts

Reuse the canonical account API and dedicated company account database; pin service/registration/lifecycle gates to server-side controls; enable only reviewed Auth providers and exact production origins; add monitored abuse/rate controls, verified legal-policy hashes, support/deletion operations, and privacy-reviewed retention. Public release requires its own security, cost, legal, and launch approvals.

### C. RTA identity/purchases

No RTA source or data change is included. Use the Pass 006/013/014 integration contracts: company service resolves canonical identity; RTA retains Firebase UID, Player ID, purchases/verification and entitlement authority. Stage only after an RTA adapter and B2 deletion/service compatibility are approved. No purchases are read or modified here.

### D. Multiplayer

Internet multiplayer services can be deferred while RTA advances its BLE-first plan. Do not provision a multiplayer backend as a prerequisite to a single account test.

| Resource / control | Test estimate | Notes |
| --- | --- | --- |
| Dedicated RTDB | `$0` expected at one-account test usage inside allowance; overage is usage-based | On Blaze, RTDB retains 1 GB storage + 10 GB/month downloads no-cost; overages are $5/GB-month storage and network usage beyond free tier is charged. A second RTDB instance in the same project requires Blaze. |
| Account API, request-based, min 0/max 1, 256 MiB/30 s | `$0` expected for a few tests within aggregate free tiers; not guaranteed | Cloud Run functions free tier includes 2M invocations, 180K vCPU-seconds, 360K GiB-seconds, and 5 GiB network egress/month. Build/artifact/deploy charges can still occur; free tiers are shared by billing account. |
| Firebase Hosting short channel | `$0` expected inside current project quota | Hosting no-cost limits are 10 GB stored and 10 GB/month transfer. Quotas are project-wide across sites/channels; RTA usage consumes them too. |
| Cloud Build | `$0` expected within account allowance | 2,500 build-minutes/month free for e2-standard-2 in default pool; additional minutes currently $0.006/min. |
| Artifact Registry | `$0` expected under allowance | First 0.5 GiB-month free per billing account; above that currently $0.000136986/GiB-hour. Configure cleanup before deployments. |
| Cloud Logging | `$0` expected if under limits | First 50 GiB/project/month free; then $0.50/GiB; `_Default` retention is 30 days, and longer retention costs extra. Avoid logging raw email, tokens, invitation codes, or DOB. |
| Billing budget | Proposed `$10/month`, alerts at 25/50/75/100% | Notification only. A budget alert does not cap charges. Scope is shared project, so RTA activity contributes. No budget is created. |

Amounts are planning estimates based on published Google/Firebase free tiers and current list prices, not guaranteed account bills. A modest test could remain within free usage, but Blaze is required for multiple RTDB instances and a valid billing account is required for Functions deployment. There is no established hard RTDB spend cap in this plan. A Cloud Run spend cap could pause shared RTA services; defer it until the RTA service inventory and impact are reviewed. Source references: [RTDB billing](https://firebase.google.com/docs/database/usage/billing), [multiple RTDB instances](https://firebase.google.com/docs/database/usage/sharding), [Cloud Run functions pricing](https://cloud.google.com/functions/pricing), [Hosting quotas/pricing](https://firebase.google.com/docs/hosting/usage-quotas-pricing), [Cloud Build pricing](https://cloud.google.com/build/pricing), [Artifact Registry pricing](https://cloud.google.com/artifact-registry/pricing), [Cloud Logging pricing](https://cloud.google.com/products/observability/pricing), [budget alert behavior](https://cloud.google.com/billing/docs/how-to/budgets).

## 6. Verification results

- Focused legal/contact/account readiness suite: **19/19 passed** after correcting line-ending normalization in source-hash tests. The Pass 018 staging-artifact readiness suite also passed **4/4**, including current-source packaging, unbound isolated targets, false activation gates, and unchanged RTA privacy/rules targeting.
- Real Auth/RTDB/Functions emulator test suite: **26/26 passed** (invite-only registration, adult gate, concurrent permanent-ID allocation, verification/recovery, policy gates, disabled service controls, denied unauthenticated writes, RTA sentinel preservation).
- Chrome browser emulator flow: **passed** (registration, verification, dashboard persistence, policy reacceptance, profile edit, sign-out/re-login, recovery; no external network). It exposed and verified the fix for a duplicate post-verification profile-read 409 race.
- Full local Node suite: **88/98 passed; 10 failed**, all from historical Pass 007/015 test assertions that are incompatible with the later 019/020A legal/public baseline. Failures: `legal-policy.test.js` (3 old legal-draft assumptions), `policy-integration-015.test.cjs` (2 old preview bundle/file path assumptions), and `privacy-readiness-007.test.js` (5 old draft/registry/Terms version assumptions). No account functional test failed in that run. These historic checks need a separately scoped test-maintenance cleanup; they were not rewritten as part of activation readiness.
- `firebase projects:list` and target inventory were read-only. No Auth setting, rules, APIs, IAM, billing, database, Hosting resource, or production code was changed.

## 7. Remaining blockers / decisions

1. Executive Producer must explicitly authorize linking billing / Blaze and the shared-project impact; current project billing is off, and historical cost data is unknown.
2. Resolve and approve the shared-project direct password-sign-up control, including RTA Google compatibility, before enabling email/password.
3. Approve exact Hosting review channel/site and domain, dedicated account RTDB ID/region/rules, and single-use invitation details.
4. Approve new least-privilege runtime service account and test its denial against RTA DB. Do not use the existing Firebase Admin SDK account.
5. Decide whether $10 project-wide alert budget is acceptable; understand it is notifications only and shared RTA usage counts.
6. Cloud Functions/Run/Build/Artifact inventory and deployment history remain unavailable while APIs are disabled; obtain Console access/authorization for that read-only check before deploying.
7. Email/password provider, templates/delivery, custom sender, and SPF/DKIM/DMARC have not been tested in a real message flow.
8. Google enrollment/linking, RTA adapter/purchases, deletion workflows, and public account registration remain separate follow-up scopes.

## 8. Confirmed defect fixed in this pass

After a verification link was applied, concurrent authenticated profile reads could race while moving the profile from `pendingVerification` to `active`; the stale lifecycle comparison returned 409 and the browser stayed in `setup-required`. `readProfile` now rechecks the current lifecycle inside its guarded transaction instead of requiring the previous snapshot to remain unchanged. A concurrent six-read emulator regression and the end-to-end Chrome flow pass. This change does not permit access to closing, deleted, or otherwise non-open accounts.
