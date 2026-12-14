# LSD-ACCOUNT-019 — controlled staging procedure

**Prepared only. Do not run cloud-changing steps without separate Executive Producer approval.** Billing is currently off; no database, Hosting site/channel, service account or Identity Platform change was made in Pass 019.

## Required decisions before staging

1. Resolve the shared-project Auth IAM finding in `security-design.md`. A `firebaseauth.users.create/get` custom role is not scoped to LovelySiren UIDs.
2. Get RTA Producer confirmation of every Auth provider used by RTA and approve project-wide Identity Platform blocking triggers. Google is preserved; other providers are denied by this candidate.
3. Approve billing/Blaze, the shared `$10/month` project-wide alert-only budget, a single invited adult test account, the isolated account database and the 7-day preview channel.
4. Approve the real Identity Platform and IAM validation described in the exact live validation section below. Do not enable email/password before both hooks are deployed and verified.

## Candidate configuration

- Project: `road-trip-arcade` (shared with RTA); not changed.
- Auth: upgrade to Identity Platform only after approval; keep Google settings; deploy both blocking functions before enabling email/password. The providers are project-wide.
- Account database: create the approved dedicated account-only RTDB instance in `us-central1`; never select `road-trip-arcade-default-rtdb`; apply `firebase/account-database-staging.review.rules.json` only to that new instance.
- Runtime API: `lovelysiren-accounts-staging@road-trip-arcade.iam.gserviceaccount.com`, Node 22, 256 MiB, 30 seconds, `minInstances=0`, `maxInstances=1`; candidate Auth permissions only `firebaseauth.users.create/get`; no database IAM. These project-wide Auth permissions remain a blocker until isolation is resolved.
- Blocking guard: `lovelysiren-auth-guard@road-trip-arcade.iam.gserviceaccount.com`, 256 MiB, 7 seconds, `minInstances=0`, `maxInstances=1`, no Auth/RTDB IAM. It uses fixed Rules UID `lovelysiren-auth-guard` and reads only the requested `authAccess` marker. This keeps normal function code from impersonating an RTA UID; the live IAM test must still prove a compromised/caller-chosen override cannot reach the RTA default database.
- Website preview: existing Hosting site `road-trip-arcade`, expiring channel `lovelysiren-account-test`, 7 days, `noindex`; add only the exact generated host to Auth authorized domains after the preview exists and is approved.
- Email: retain current Firebase verification/recovery templates until a live sender/action-link review. Delivery has not been verified.
- Cost: retain a proposed `$10/month` alert-only budget at 25%, 50%, 75%, 100%, scoped to the shared project. It is not a hard cap and includes RTA use. No multiplayer infrastructure.

## Local review artifact

Run with the project Node 22 runtime:

```powershell
npx --yes node@22 scripts/prepare-account-activation-019.cjs
```

The generator writes under ignored `work\`; it does not bind targets or call Firebase cloud APIs. Inspect `account-activation-019-manifest.review.json`. Keep `.firebaserc`, `.env.road-trip-arcade`, service credentials, invitation values and test-user information outside Git.

## Exact authorized deployment order (future use only)

After independent written authorization and approved resource binding:

1. Create the dedicated account database. Verify its instance ID and URL; confirm it is distinct from the RTA default. From the generated artifact, bind and deploy the review rules to that instance only before any blocking hook can run:

   ```powershell
   firebase target:apply database account-staging <approved-account-database-id> --project road-trip-arcade
   firebase deploy --only database:account-staging --config firebase.account-019.json --project road-trip-arcade
   ```

   Then test deny-by-default paths and the guard UID's `authAccess/$uid` read before proceeding.
2. Create/verify the two service identities and reviewed role assignments. Do not grant any database IAM role. Stop if the shared-project Auth create/get role risk is not resolved.
3. Upgrade the shared Authentication product to Identity Platform only after RTA approves project-wide trigger effects. Do not enable email/password yet.
4. Set `ACCOUNT_DATABASE_URL` privately in the functions environment. Keep `ACCOUNT_TEST_API_ENABLED=false`, service controls false, invitation list empty, Identity resolver disabled, Google company enrollment/linking disabled, and deletion disabled.
5. Deploy only the guard functions first:

   ```powershell
   firebase deploy --only functions:lovelysirenBeforeUserCreated,functions:lovelysirenBeforeUserSignedIn --config firebase.account-019.json --project road-trip-arcade
   ```

   Confirm the blocking triggers are registered in Identity Platform. If trigger installation/availability is ambiguous, do not enable the provider.
6. While email/password remains disabled, confirm existing RTA Google sign-in and new Google sign-in still work. Then, only for the approved controlled test, enable email/password with a minimum 15-character password policy while both hooks are active. Test raw Firebase Auth SDK **and** REST sign-up denial, invited Admin SDK provisioning, unverified-email denial, password sign-in and recovery, and the unapproved Google-to-password linking case. Immediately turn the provider off if either raw signup succeeds.
7. From the generated `work\` artifact, after the existing Hosting site target is approved, bind the target locally and deploy the 7-day noindex preview. Confirm the `ACCOUNT_TEST_API_ENABLED=false` response and all server-side gates remain off. Add only its exact HTTPS host to Authentication → Settings → Authorized domains.

   ```powershell
   firebase target:apply hosting account-staging road-trip-arcade --project road-trip-arcade
   firebase hosting:channel:deploy lovelysiren-account-test --only account-staging --expires 7d --config firebase.account-019.json --project road-trip-arcade
   ```

8. Test database identity with each actual runtime service identity: correct override + dedicated database + allowed namespace works; no override and arbitrary caller-chosen overrides against the default RTA database are denied for reads and writes. Include a subject UID that matches a real RTA user-rule pattern. Verify the auth guard can read required account authAccess markers but cannot read/write any RTA records. Do not use a service-account JSON key; use approved impersonation/attached identity and sanitized status results. If the RTA database accepts the adversarial override, stop and redesign in an isolated Firebase project; do not proceed to account activation.
9. Only after all previous checks and a separate controlled-test approval, deploy `lovelysirenAccountsApi`, set the API environment gate, seed one invitation through the private operator procedure and enable server registration for the approved window. Never enable public registration.

   ```powershell
   firebase deploy --only functions:lovelysirenAccountsApi --config firebase.account-019.json --project road-trip-arcade
   ```

10. Disable service/registration controls, set the API environment gate false, disable email/password if the test is over, expire the channel, preserve sanitized evidence and confirm no RTA records changed.

The Firebase CLI config path and target mappings are local to the generated `work\` artifact. Do not run these commands from the source checkout or against production hosting. The generated `firebase.account-019.json` has an unbound `account-staging` database/hosting target until an approved operator binds it locally.

### IAM commands (proposal only)

The role proposal is not authorized for creation or binding while the project-wide Auth permission risk remains open. If that issue is resolved and the Producer approves the change, the compatible commands are:

```powershell
gcloud iam roles create lovelysirenAccountTestRuntime --project=road-trip-arcade --file=staging/account-runtime-custom-role-019.gcloud.review.json
gcloud iam service-accounts create lovelysiren-accounts-staging --project=road-trip-arcade
gcloud projects add-iam-policy-binding road-trip-arcade --member=serviceAccount:lovelysiren-accounts-staging@road-trip-arcade.iam.gserviceaccount.com --role=projects/road-trip-arcade/roles/lovelysirenAccountTestRuntime
gcloud iam service-accounts create lovelysiren-auth-guard --project=road-trip-arcade
```

The guard identity receives no Firebase Auth or Realtime Database IAM binding. Do not bind the custom Auth role until the shared-project issue is resolved; do not grant `firebaseauth.users.update` or broaden to a predefined Admin role.

## Exact live tests still needed

- Identity Platform production execution of the before-create/before-sign-in triggers on the shared project. Emulator wiring passed, but it does not prove the deployed Identity Platform behavior, rollout, timeout or provider configuration.
- RTA's existing and new Google users under the project-wide hooks; confirm no RTA provider is unexpectedly denied.
- A Google-only RTA user who links a password provider without enrollment: link may persist, but password sign-in must be denied; the user's Google sign-in must continue.
- Admin SDK invitation provisioning succeeds only through the API, with adult and published policy checks. The Admin SDK bypasses `beforeCreate`, so the API IAM and application boundary are critical.
- Runtime identities cannot read/write the RTA default database with no override or adversarial `databaseAuthVariableOverride`; guard identity reads only required account authAccess markers; API identity can access only the dedicated account DB namespace. This is a required live stop/go test, not yet proven.
- Verification/reset email arrives with the correct sender, action URL, exact authorized domain and no accidental public registration.

## Rollback

First turn off account service/registration server gates and `ACCOUNT_TEST_API_ENABLED`; then disable email/password. Do not delete Auth users or RTA identities. Revert only the two blocking trigger deployments after provider is disabled and RTA approves. Apply deny-all rules only to the approved dedicated account database. Expire only the approved preview channel. Keep the RTA default database rules untouched.

## Cost estimate

For one standard email/Google test account, Identity Platform MAU charges are expected to remain within its free tier, subject to plan-specific limits: Spark has a 3,000 daily-active-user limit, while Blaze lists 50,000 no-cost MAUs before paid tiers. Cloud Functions requires Blaze and has published monthly no-cost invocation/compute allowances. A second RTDB instance in the same project requires Blaze; database storage and downloads are usage-billed after applicable no-cost quotas. RTA and the account system share project billing metrics. With no shared-project usage history or forecast, this is not a guaranteed `$0` quote. The `$10/month` alert is shared with RTA, notification-only, and does not cap spend. Keep min instances at zero and max at one. Do not activate multiplayer. Review current Firebase and Identity Platform pricing before provisioning; obtain explicit billing approval.
