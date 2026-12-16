# LSD-ACCOUNT-022 — controlled execution

## Local state

Baseline 6f1167a. Company project lovelysirendigital-4efeb (338166736333); Firebase CLI lists the company and both RTA projects. The private test interface is built with scripts/build-company-022.cjs and served on 127.0.0.1:18766 with scripts/preview-company-022.cjs. Supply a company public configuration JSON via COMPANY_022_PUBLIC_CONFIG before building. The example has no API key or endpoint. Public account pages remain unchanged. Loopback is private to the operator machine; no hosting publication is required.

The complete Node 22 suite is recorded below after verification. Firestore emulator covers concurrent identity creation, membership and synthetic purchase state. Live Google sign-in, blocking hooks, IAM and Play verification need controlled staging.

## Cloud prerequisites and operator boundary

The written orders do not authorize billing. An authenticated read-only billing-account list returned no visible accounts for lovelysirendigital@gmail.com. This does not prove no billing account exists. The Executive Producer must identify or grant access to the approved billing account and separately approve the actual attachment. Do not create or link billing accounts automatically. The proposed region is us-central1.

After approval, enable only the needed APIs, create the first default Firestore Standard Native database in us-central1, deploy deny-all client rules, register the LovelySiren Accounts web app, and configure company Authentication with Identity Platform. Set up separate restricted API and guard service accounts. Review effective IAM including inherited roles. API requires datastore.databases.get and datastore.entities.get/create/update plus firebaseauth.users.get; guard needs document reads. Verify actual SDK permissions and negative access to both RTA projects with synthetic records. Avoid broad administrative roles. Deployment needs reviewed invoker and provider configuration. Keep public signup off.

Configure $10 monthly budget alerts at 25%, 50%, 75%, 100% and applicable Cloud Run function spend controls if supported in the region. Alerts are not caps. Set min 0 max 1, artifact cleanup and bounded log retention. Rate-limit documents expire logically after two minutes; configure an approved cleanup/TTL policy separately and account for its cost. Do not enable unrelated services.

## Controlled identity procedure

Google provider signup is blocked unless the beforeCreate event contains the verified Google subject and a current server-side permit exists. The permit key is SHA-256 of google.com:<stable Google subject>. Obtain the subject through a verified Google OIDC ID token from the authorized adult tester, validating signature, issuer, audience, expiry and nonce on a trusted operator service. Never accept a pasted subject or email as proof. Verify the actual Firebase blocking event shape in staging. If the subject is absent, stop and revise the verified flow; do not open signup. Restrict the permit to one subject and a short expiry. Verify password signup and linking bypass behavior, policy hashes, adult eligibility, revocation and return sign-in. Do not retain raw DOB or tokens in logs.

## Remaining public-release work

Firestore deletion orchestration, profile management, policy reacceptance, recovery and cross-product identity linking remain incomplete. RTA owns Play verification and entitlements. Synthetic purchase tests do not establish real Play verification. Preserve the 021C RTA handoff. No live identity or billing should be claimed without evidence.

## Execution evidence

Node 22.24.0: all 92 Node tests passed. Legacy isolated Auth/RTDB/Functions emulator suite passed 28 tests and browser journey. Firestore emulator passed concurrent enrollment, upgrade, synthetic purchase restore and refund replay. Loopback browser smoke test passed with unconfigured controls disabled. Initial legacy emulator invocation lacked running emulators; rerun passed after starting them.

The billing-account listing returned no visible accounts. No billing attachment, cloud changes, live deployment or real identity creation took place. Executive Producer must identify the approved billing account and grant billing access, then explicitly authorize its attachment and us-central1 provisioning. A reply to the billing approval prompt alone does not identify the account.

For a controlled tester, use a trusted Google OIDC consent flow with a freshly generated session nonce and the registered company OAuth client ID. Verify the resulting ID token using scripts/verify-company-test-subject-022.cjs with GOOGLE_TEST_TOKEN_FILE pointing to a protected local file, GOOGLE_TEST_OAUTH_CLIENT_ID and GOOGLE_TEST_NONCE set in the operator session. It verifies signature, issuer, audience, expiry and nonce, and prints only the hashed permit key and a five-minute expiry. Review the tester's adult eligibility separately. Delete the protected token file after use. This helper does not create a permit or authorize enrollment. The actual blocking event and provider subject still require live verification.
