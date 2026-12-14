# LSD-ACCOUNT-020 — Company infrastructure separation

**Status:** development preparation only. No Firebase project, database, Hosting site, IAM binding, API, billing, Authentication setting, or deployment was created or changed.

## Decision

LovelySiren Account must run in its own Firebase project. The preferred ID `lovelysiren-digital` is not reserved or verified. The Executive Producer must create/authorize the project and confirm its actual ID before binding a deployment. The new project owns company Authentication, `lsid_` allocation, account/policy/lifecycle records, identity resolution, and account Hosting preview. RTA retains its current Firebase project, users, game records, purchase ledger, entitlements, multiplayer, and Google sign-in. This pass changes no RTA repository or resource.

## Authentication restriction

Install Identity Platform's project-level `client.permissions.disabledUserSignup=true` before enabling any client email/password sign-in or account creation. Set `disabledUserDeletion=true` too; company deletion remains server coordinated. This is a global end-user signup control for the company project, not a provider-specific switch. Firebase documents that the Admin SDK/console can still create users when end-user self-service is disabled. The existing invitation backend is the only intended company account creator. Keep both blocking functions installed as defense in depth; `beforeCreate` rejects every client provider and `beforeSignIn` continues to enforce current account state for password identities.

Because the company project is separate, the signup restriction does not affect RTA's Google provider or RTA Google users. Company-project Google enrollment/linking remains disabled until a company-owned, invitation-authorized Google flow is designed and tested. The current RTA UID cannot be reused as a company Firebase UID. Do not associate identities by matching email.

The client switches remain false in `account/config.js` and server gates remain false. `disabledUserSignup` is not set in this repository or any live project. After project creation, prove that Web SDK and Identity Toolkit REST sign-up attempts fail with the platform's restricted-operation response while invited Admin SDK provisioning succeeds. Emulator checks are not proof of the remote Identity Platform switch.

## Runtime and database boundary

`functions/src/deployment-config.js` requires an explicit company project ID, matching Cloud Functions project, a non-RTA HTTPS RTDB endpoint and instance ID, and two service-account principals in that company project. It rejects missing values, the known RTA project/hosts/principals, runtime project mismatches, and emulator hosts in non-emulator runs. Emulator use stays pinned to `demo-road-trip-arcade` and loopback.

The runtime identities are unbound templates, not provisioned credentials. Never grant them Owner, Editor, Firebase Admin, Identity Platform Admin, RTDB Admin, or RTA project access. The account API needs only Firebase Auth `firebaseauth.users.create` and `firebaseauth.users.get` (custom role scoped to the company project). The auth guard needs no Firebase Auth role. No RTDB IAM permission has been selected: the minimum-privilege path is unresolved and is an activation blocker. Firebase's Admin Database SDK documentation says an identity with no project role cannot read or write data; its built-in RTDB Admin role grants full RTDB resource access, and RTDB Viewer is metadata-only. `databaseAuthVariableOverride` limits requests through RTDB rules, but is not an independent IAM boundary. Do not grant RTDB Admin/Editor to make the SDK work. A controlled staging proof or a revised data-access design is required before provisioning runtime identities.

Firebase's Admin Database SDK documentation distinguishes Editor-style database admin access, which bypasses rules, from limited access using `databaseAuthVariableOverride`. The account runtime must use the latter, but the minimum IAM permission that allows that mode has not been established. A staging test must determine whether the intended server identities can reach the company RTDB with a narrowly scoped custom role while still being constrained by RTDB rules. If not, stop and revise the server data-access architecture; do not silently substitute a broad role. After a working permission model is independently approved, test each exact runtime identity against both RTDBs: normal company namespace operations should pass; attempts using no override and a caller-chosen override against RTA's default database must fail. Review direct and inherited IAM bindings before the test. This live proof cannot be made against resources that do not exist.

The company project is intended to contain only company account data. Prefer its default RTDB instance unless location or operational requirements justify another instance. Bind the exact database instance and returned URL only after creation; do not infer isolation from the URL or SDK options.

## Cross-project account resolution

Current `identity.resolve.v1` accepts a company Firebase ID token and validates the company project audience/issuer. It cannot resolve an RTA-project token, and an RTA UID is not a company UID. A server-to-server identity assertion alone also does not prove which RTA user is acting.

Proposed integration (requires a separately reviewed company endpoint and RTA adapter):

1. The company client signs in to an eligible, verified, active account and requests a short-lived, single-use link challenge for product `rta`. Store only a hash of the random challenge; bind it to the company UID and expire it quickly.
2. The client presents that opaque challenge inside the RTA app. RTA's backend verifies the RTA token against RTA's own project (issuer, audience, signature, expiry, revocation/disabled status) and derives the RTA UID server-side. It does not accept a client-supplied UID or email as proof.
3. RTA's backend calls a company link-completion endpoint using a Google OIDC identity token issued for the exact company endpoint audience. The company allowlists the RTA backend service-account subject, email, and product, then verifies challenge, expiry, company lifecycle/consent, and the server-derived RTA UID.
4. The company atomically claims reciprocal, one-to-one `rtaUid ↔ lsid_` mappings. Repeating the same pair is idempotent; conflicting mappings fail. No email matching, UID migration, account merge, silent account creation, transfer, purchase mutation, or RTA data deletion occurs.
5. For later resolution, RTA's backend calls a private company lookup with its authenticated service identity and verified RTA UID. The company returns an explicit missing-company-account result if no link exists. RTA remains authoritative for gameplay and purchases.

No part of this proposed linking API or RTA adapter is implemented by Pass 020. The RTA Producer must review and implement the RTA-side verifier and route; the company team must implement and test the challenge/binding endpoint before any integration is claimed as available.

## Activation configuration

The review artifact is generated by `node scripts/prepare-account-activation-020.cjs` under ignored `work/`. Its project, Hosting site, database target, and service principals are intentionally unbound. `functions/runtime.env.example` and the generated `.env.lovelysiren-project.example` contain public names/false defaults only; they are not secrets and are not deployment-ready. Copy a filled template to the Firebase-required `.env.<actual-project-id>` only after project creation/authorization. No service-account private keys belong in Git or `.env`.

- Account API and Auth guard: `us-central1`, Node 22, minimum instances 0, maximum instances 1, 256 MiB; API timeout 30 seconds, Auth hook timeout 7 seconds.
- Account Hosting: a separately created, account-only Firebase Hosting site and short-lived, noindex preview channel. Do not target the public LovelySiren production site.
- Authorized domains: preserve the new project's default Firebase Hosting domains and add only the exact approved preview hostname once it exists. Do not add RTA's production domain or wildcards by default.
- Email: configure and verify sender/action links only after the company domain and mail route are approved; test verification and password recovery in staging. No live customer email in this pass.
- Budgets and estimate: the initial low-volume controlled-test service-usage estimate is **$0/month if all usage remains within current no-cost quotas**, plus a possible small deployment/storage/egress charge. Identity Platform currently lists 50,000 monthly active email/social users at no cost; Realtime Database lists 1 GB stored and 10 GB/month downloaded at no cost; Cloud Functions lists no-cost monthly invocation/compute/egress allowances. Deployments still require a billing-enabled plan and artifact storage can be chargeable after its no-cost allowance. Actual cost cannot be estimated more tightly without a region, test traffic, build retention and log volume. Preserve the proposed $10/month budget with 25/50/75/100% notifications; it is alert-only, not a spending cap. Keep concurrency/instance limits and set service quotas/alerts where supported; inspect actual charges. Configure Artifact Registry cleanup and log retention before repeat deployments. Do not disable required audit logs or log raw personal data.
- Rollback: keep service/account gates false, disable the Auth provider if test setup must stop, redeploy the reviewed previous function source, deploy deny-all account rules only if containment is needed, and stop the preview channel. Never wipe account data or change RTA rules as rollback.

## Remaining blockers

- Producer creates/authorizes the separate project and confirms its ID, billing timing, region, and resource provisioning approval.
- Live platform proof of `disabledUserSignup`, blocking hook order, direct SDK/REST denial, Admin SDK invitation provisioning, email verification, password recovery, and authorized domains.
- **Blocking:** establish a least-privilege RTDB access permission model for server identities, then prove rule-limited company operations and denied RTA access in staging. Current docs do not establish a safe grant; no RTDB IAM permission is recommended or authorized.
- Actual IAM review including inherited grants and adversarial RTA database access tests for each runtime principal.
- Company-only RTA link challenge contract, implementation, compatibility review, and joint staging tests.
- Producer separately authorizes any cloud writes, billing attachment, service activation, controlled account creation, or deployment. This pass authorizes none of them.
