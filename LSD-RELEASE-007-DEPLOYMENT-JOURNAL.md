# Release 007 · Controlled company deployment

## Home workstation recovery · 2026-12-19

Recovered branch `lsd-release-007-controlled-deployment` from
`699f073aaf2a0b641aac294a5f1bf4310f92d5c0`. The CPO revised the initial
administrator designation to `lovelysirendigital@gmail.com` only.
`admin@lovelysirendigital.com` is for Zoho correspondence. Secondary
administrator provisioning is deferred. The bootstrap script rejects other
addresses before making cloud requests and still requires a verified Google
subject, separate role approval, phone fingerprint and audit record.

Both custom portal URLs returned HTTP 200 with normal TLS verification.
Their CNAMEs resolve to the expected Firebase Hosting sites. This establishes
HTTPS reachability. Authenticated Hosting API checks returned HOST_ACTIVE,
OWNERSHIP_ACTIVE and CERT_ACTIVE for both domains. The reported temporary
certificates expire on 2027-03-18.

Node 22.24.0 and pnpm 11.25.0 were used for locked dependency installation
and Node regression tests. The local Google Cloud CLI is 596.0.1. Google
Cloud CLI, ADC and Firebase CLI sign-in are separate operator steps. The
initial inspection found no local ADC or Firebase CLI account. The operator
subsequently signed in to Google Cloud and ADC as the designated Gmail account.
ADC verified project `lovelysirendigital-4efeb` (338166736333). The local ADC
quota project was set to the company project. Firebase CLI `apps:list` succeeded
using ADC, although `login:list` still reports no separate CLI account.

Live Identity Platform reads confirmed Google enabled, SMS MFA enabled for
US, the blocking guard configured, both custom domains authorized, and
client signup and deletion disabled. All four functions reported ACTIVE
with administrator and public enrollment gates false. The bootstrap's
direct Identity Toolkit requests now include the company quota project.

No cloud settings, roles, billing, DNS, deployments or RTA resources were
changed in this recovery pass. Keep the administrator backend and public
enrollment disabled. Complete authenticated read-only verification and the
Google identity dry run before requesting explicit role-provisioning approval.

## Result · 2026-12-18 UTC

Company infrastructure and gated portal builds deployed. Full interactive Google,
SMS and company identity acceptance remains pending a CPO-designated Google
identity and verified phone. Public enrollment remains closed. No public website,
RTA project, apex DNS, billing plan or customer data was changed.

Project `lovelysirendigital-4efeb` (338166736333), region `us-central1`.
The authenticated company account was used for all cloud changes. Billing API
reported an open associated billing account and billingEnabled=true. The
company monthly USD 10 budget was verified at 50%, 90% and 100% thresholds,
including credits. Budget alerts are not spending caps. Trial balance and actual
incurred costs were not independently available from the billing association
API; review Billing reports and credits before further testing.

## Changes and checkpoints

- Enabled required Firestore, Functions, Run, Build, Artifact Registry, IAM,
  IAM Credentials, Identity Platform, Hosting and supporting deployment APIs.
  Enabled the Billing Budget API in the company project for read-only budget
  inspection. Firebase CLI also enabled Extensions, Eventarc and supporting
  service agents during function deployment.
- Created native Firestore `(default)` in `us-central1` with delete protection.
  Deployed deny-all client rules and reviewed indexes. All six `purgeAt` TTL
  fields report ACTIVE. Expiration is enforced independently of asynchronous TTL.
- Created four keyless runtime accounts with the custom project roles
  `lsdCompanyApi`, `lsdAuthGuard`, `lsdAdminApi` and `lsdPublicRead`.
  No runtime Owner or Editor grants. Project-level Firestore IAM cannot isolate
  collections. Temporary operator token-creator grants used for effective
  permission tests were removed after testing.
- Registered the company portal web app, initialized Identity Platform,
  enabled Google and email/password, restricted SMS to US, and enabled
  optional PHONE_SMS MFA. The admin backend requires the verified phone
  factor and server-managed role; ordinary customers do not require MFA.
- Deployed the before-create guard first. A synthetic direct password signup
  was rejected with BLOCKING_FUNCTION_ERROR_RESPONSE during a brief guarded
  test. Global client signup was immediately closed again. With signup closed,
  direct REST signup returned ADMIN_ONLY_OPERATION. No public registration
  gate was enabled.
- Created and released Hosting sites `lovelysiren-account` and
  `lovelysiren-admin` only. Both serve noindex/no-store. Custom domains were
  added to Hosting but DNS was left unchanged.
- Function deployment first timed out during discovery. Retried with
  FUNCTIONS_DISCOVERY_TIMEOUT=60 and FIREBASE_FUNCTIONS_DISCOVERY_OUTPUT_PATH=true.
  All four functions created successfully. CLI reported cleanup policy missing;
  subsequently set and verified a 7-day artifact cleanup policy.

| Function | Active revision | Runtime identity |
| --- | --- | --- |
| lovelysirenCompanyBeforeCreate | lovelysirencompanybeforecreate-00001-qad | lsd-auth-guard |
| lovelysirenCompanyIdentityApi | lovelysirencompanyidentityapi-00001-ses | lsd-company-api |
| lovelysirenCompanyAdminApi | lovelysirencompanyadminapi-00001-fub | lsd-admin-api |
| lovelysirenPublicReadApi | lovelysirenpublicreadapi-00001-vop | lsd-public-read |

All report Node 22, 256 MiB, max 1; HTTP timeouts 30 seconds and guard 7 seconds.
Minimum instances are zero by default. Build image storage and request usage
can incur charges. The deployment used no new paid plan conversion.

## Live evidence

- [Customer portal](https://lovelysiren-account.web.app/) and
  [administrator portal](https://lovelysiren-admin.web.app/admin/) returned
  HTTPS 200, no-store and noindex. Chrome checks at 375, 768 and 1440 pixels
  passed for both, with no horizontal overflow or page errors. Both Google
  buttons opened accounts.google.com. Interactive sign-in was not completed.
- Direct signup was rejected with the guard active. Anonymous Firestore read
  returned 403. Disabled APIs returned 503. A disposable password user created
  through the trusted operator API signed in, received 503 on gated operations,
  was disabled, received USER_DISABLED, and was deleted. No company identity
  or customer record was created.
- Effective IAM tests for all four runtime identities returned the expected
  company permissions and no requested permissions on either RTA project.
  Tests queried permissions only. Organization policy listing returned no
  project policies; project ancestry reported the project alone. Budget
  verification required the company quota project and Budget API enablement.
- Focused Node regression tests: 22 passed. Live browser checks: 6/6.
  No real SMS, verified Google identity allocation, full membership,
  administrator session, reward claim, deletion or Play restoration was tested.

## DNS · CPO action

Firebase currently reports HOST_UNHOSTED / OWNERSHIP_MISSING. Add the following
records at the DNS provider after reviewing existing records. Values are the
current Firebase-provided values; recheck the Hosting console if they change.
Do not alter the apex or GitHub Pages records.

| Type | Hostname | Value |
| --- | --- | --- |
| CNAME | account.lovelysirendigital.com | lovelysiren-account.web.app |
| CNAME | admin.lovelysirendigital.com | lovelysiren-admin.web.app |
| TXT | _acme-challenge.account.lovelysirendigital.com | cnsHQf9RtbRTuzpHyIKS9Bwa0_jawvt5FYNEmG6ZZo0 |
| TXT | _acme-challenge.admin.lovelysirendigital.com | jdcQk7X50n9uDikxb_kwr1ChAzBn04AL-c1o_hEcFYo |

After certificate validation, change the server admin origin and portal build
to the custom host in a reviewed deployment. The current admin origin is the
Firebase Hosting address; the custom hostname is not yet an active login origin.

## Controlled acceptance and rollback

Obtain a CPO-designated disposable Google subject and an administrator's
approved US phone through a secure operator channel. Use expiring hashed
subject permits and independently assigned admin role/phone fingerprint.
Do not commit identifiers or phone data. Prepare scoped, expiring release
authorization and server-side controlled-test documents before enabling
individual gates. Public enrollment must stay false. The existing release
validator requires a reviewed trusted RTA caller for gate activation; obtain
the real RTA backend identity and audience first, or review a separate
portal-only activation configuration. Do not invent evidence or callers.

Verify account creation, repeat sign-in, upgrade, same ID, isolation, SMS
challenge, access denial, session expiry/revocation, ledger and mailbox replay,
deletion/resumption and retention using disposable identities. Managed TTL
is asynchronous; no permanent collections are covered. Stop on a failed check.

Rollback first disable affected environment gates and controlled permits,
revoke test sessions, preserve identity, purchase, deletion and audit records,
then restore a known-good Hosting release/function revision. Unregister the
before-create trigger before removing that function. No earlier live revisions
existed for these new functions; keep gates closed if rollback is required.
TTL deletion cannot be reversed by disabling TTL.

See [live RTA handoff](contracts/rta-live-handoff-007.md). No live RTA caller or
purchase verification has been activated.
