# LSD-ACCOUNT-021B provisioning

## Verified inventory

The supplemental Firebase CLI inventory on 2026-12-16, using `lovelysirendigital@gmail.com`, lists all three projects as ACTIVE.

| Project | Project ID | Project number | Purpose |
| --- | --- | --- | --- |
| LovelySirenDigital | `lovelysirendigital-4efeb` | `338166736333` | Company account infrastructure |
| Road Trip Arcade | `road-trip-arcade` | `64562967612` | Existing RTA production |
| Road Trip Arcade Staging | `road-trip-arcade-staging` | `195243506347` | Existing RTA staging |

The list confirms project visibility through this login. IAM ownership roles were not inspected. Only the company project is a candidate for LSD account provisioning. Both RTA projects remain untouched.

On 2026-12-16, the Firebase CLI authenticated as lovelysirendigital@gmail.com listed LovelySirenDigital, project lovelysirendigital-4efeb, number 338166736333, state ACTIVE. Its Hosting site identifier is lovelysirendigital-4efeb. The app list was empty and the RTDB instance list returned no instances. Firestore database listing returned 403 because the Firestore API is disabled. A read-only Cloud Billing API request returned billingEnabled=false and an empty billing account name, consistent with the Producer's Spark confirmation. No cloud settings were changed.

## Database decision

Recommend Firestore Native Standard for company identity, subject to Producer approval. RTDB's fixed SDK auth override cannot constrain a credential independently. The company project has no listed RTDB instance, so a live RTDB permissions test would require provisioning and permissions first. Firestore supports atomic transactions across documents and IAM permissions for reads, creates and transaction starts. Server libraries bypass client Security Rules. Use a custom project role with `datastore.databases.get`, `datastore.entities.get`, `datastore.entities.create` and `datastore.entities.update` if updates are required. Review effective inherited grants and test denied operations. IAM does not enforce per-document restrictions on the server credential. Keep the database private to company services and deny all client access.

Firestore's first database has a free quota of 1 GiB, 50,000 reads/day, 20,000 writes/day, 20,000 deletes/day and 10 GiB monthly outbound transfer. Functions requires Blaze and other services can incur charges. The proposed $10 budget is an alert. Sources are [IAM](https://firebase.google.com/docs/firestore/security/iam), [transactions](https://firebase.google.com/docs/firestore/manage-data/transactions), [pricing](https://firebase.google.com/docs/firestore/pricing) and [Functions billing](https://firebase.google.com/docs/functions/faq-and-troubleshooting).

The existing membership backend still uses RTDB. Moving that backend requires a separately reviewed repository adapter and migration plan. The new Basic Identity module is a separate Firestore path. No migration has been performed.

## Approval and provisioning

1. Approve a company Firestore Native Standard database and its location. Enable the Firestore API and create the first database with deny-all client rules. No new project is needed.
2. Register a company web app and obtain its public SDK configuration. Keep all account flags off until the approved controlled test. The current client config contains only the confirmed project ID and auth domain.
3. Approve dedicated company runtime identities. Grant the Basic Identity runtime the custom Firestore permissions above plus the Auth user lookup permission. The Auth guard needs Firestore document reads for controlled Google permits. Separate its identity from the API identity. Review effective permissions for both RTA projects using IAM policy inspection without changing them. Do not grant cross-project roles.
4. Separately approve Blaze, required APIs and Functions deployment. Configure the $10 alert and instance limits. Identity blocking requires Identity Platform. Configure Google sign-in only for the controlled test and review the end-user creation controls. Do not enable the prior global disabledUserSignup setting if it prevents the approved Google flow. Disable other providers and anonymous sign-in. Test direct password and Google signup and provider linking.
5. The proposed guard checks a preapproved Google subject in `basicIdentityTestSubjects/{sha256('google.com:'+subject)}` and the controlled-test control document. Verify that Google subject data is present in real beforeCreate events. The platform does not invoke blocking functions for anonymous or custom authentication. The Basic endpoint independently requires a recent Google Firebase token, verified email, adult eligibility and accepted published policies. Keep public enrollment off. Test account creation, repeat requests, conflicting mappings, linking and disabled accounts with disposable users.
6. Obtain separate approval to set the server gate, permitted origins, policy controls and test subject. Deploy only reviewed company functions after resolving the legacy RTDB dependency in function startup. Verify runtime permissions in staging, including access denied to both RTA projects. No live deployment or IAM changes were authorized in this pass.

## Local implementation and next work

Each test-subject permit must include a future millisecond `expiresAt`. The legacy function entry point still requires RTDB configuration at startup. Split the Firestore functions into a separate entry point before deployment so the legacy backend can remain unprovisioned.

`identity.basic.v1` creates a random permanent ID in a Firestore transaction with reciprocal Google subject and Firebase UID mappings. Repeat requests return the same ID. Email is never used to link identities. The endpoint is disabled by default. The local tests exercise an in-memory transaction substitute. Real Firestore contention, blocking event shape and deployed IAM remain unverified.

Full Membership upgrade, verified purchase linking and restoration, and RTA integration remain pending. Preserve the Basic ID when adding credentials. RTA remains authoritative for purchase verification and entitlements. Future statistics, achievements, reward transactions and avatars should be separate records keyed by the canonical ID, with server validation, idempotency keys and an auditable ledger. Reward values and catalog content await Producer approval.
