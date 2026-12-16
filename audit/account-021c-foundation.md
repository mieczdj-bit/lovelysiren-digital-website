# LSD-ACCOUNT-021C — operational foundation

## Verified inventory, 2026-12-16

Authenticated as lovelysirendigital@gmail.com. LovelySirenDigital: lovelysirendigital-4efeb, number 338166736333, ACTIVE. Direct IAM policy lists unconditional roles/owner for this user. Billing API returned billingEnabled=false, consistent with Spark. No registered web apps or RTDB instances. Auth configuration and Google provider requests returned 404; initialized settings could not be verified. Firestore listing returned 403 with API unavailable. Identity Toolkit API is enabled, which does not prove provider configuration.

The CLI also lists road-trip-arcade (64562967612) and road-trip-arcade-staging (195243506347). Neither was modified. No cloud settings, billing, IAM, users or resources were changed. The web app template prepares the name LovelySiren Accounts; its API key and app ID remain unset until authorized registration.

## Database decision

Recommend the first Firestore Standard Native database. RTDB Admin SDK auth overrides do not independently constrain privileged credentials. No live RTDB instance exists to test. The new company entry point uses Firestore, leaving the legacy RTDB backend untouched. Any migration requires a separate reviewed mapping and no email-based linking.

Server SDKs bypass client rules. Proposed deny-all client rules are in firebase/company-firestore.rules. Restrict runtime identities to the company project. The API needs datastore.databases.get, datastore.entities.get/create/update and firebaseauth.users.get; verify actual SDK requirements with disposable data. The guard needs document reads. Review inherited bindings and test direct access denial to both RTA projects. IAM does not isolate individual documents. No live IAM evidence exists yet.

Firestore's first Standard database offers 1 GiB, 50,000 reads/day, 20,000 writes and deletes/day and 10 GiB monthly outbound transfer. RTDB uses separate storage/download pricing. Actual cost depends on traffic and region. Functions requires Blaze and can incur charges. The proposed $10 monthly budget has 25/50/75/100% alerts and is not a spending cap. Function limits are min 0 and max 1.

Sources https://firebase.google.com/docs/firestore/pricing and https://docs.cloud.google.com/firestore/native/docs/security/iam and https://firebase.google.com/docs/functions/quotas

## Local implementation

The separate company HTTP entry point exposes POST identity.basic.v1, identity.resolve.v1, membership.prepare.v1, membership.complete.v1, purchase.apply.v1 and purchase.restore.v1. All gates default off. No production endpoint exists. Basic enrollment requires a verified recent company Google token, matching stable provider subject, expiring tester permit, adult eligibility and current policy acceptance. Firestore transactions create reciprocal subject, UID and canonical records. Repeated requests return the same ID. Resolution never creates.

Membership preparation issues a five-minute grant bound to the existing identity. Link a password credential to the same Firebase user, verify email, reauthenticate with password, then complete using the grant. The transaction upgrades the existing ID without changing purchase records. Conflicting provider credentials require support; never merge by email. Real Google linking and blocking events require live verification.

Purchase operations require a trusted service OIDC token and configured product allowlist. Apply takes version, lovelySirenId, purchaseRef, sku, revision and state. Restore takes version, lovelySirenId and purchaseRef. The product must independently verify ownership and Play state. Revisions protect against stale replay; refunds/revocations remain recorded. No raw receipts are stored.

## Approval required

1. Approve region and creation of the first Firestore database, API enablement and deny-all rules. Approve registration of the LovelySiren Accounts web app and authorized domains.
2. Approve billing/Blaze before Functions deployment, required APIs and Identity Platform blocking configuration. Configure $10 alerts and restricted company runtime identities. Inspect effective inherited permissions and test denials to both RTA projects.
3. Approve deploying the isolated company package and configuring a single expiring tester permit, approved policies, origins and service allowlists. Test Google creation, direct signup/link bypass, password verification, revocation and real Play restoration. Disable server gates and roll back the function revision if validation fails. Keep public enrollment disabled.

## Local verification

With Node 22 and Java 21 on PATH, run node scripts/prepare-company-021c.cjs to assemble the isolated package in work/company-021c. Run node --test tests/company-021c.test.js tests/google-basic-identity-021.test.js and node scripts/test-company-021c-emulator.cjs. The emulator uses a demo project and synthetic records. No command here deploys.
