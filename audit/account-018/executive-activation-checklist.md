# Pass 018 — Executive Producer activation checklist

This checklist is for a later, separately authorized staging activation. None of these steps have been taken. **Do not run cloud-changing steps until the Executive Producer approves billing and the shared-project/RTA impacts.** Current project is `road-trip-arcade` (`64562967612`); current RTDB rules and RTA identities must remain unchanged.

## Gate 0 — Producer decisions (required before any cloud write)

- [ ] Approve linking an existing billing account to `road-trip-arcade` / switching to Blaze, including who can authorize charges. There is no billing account attached now; historical spending is not verified.
- [ ] Approve a `$10/month` project-wide **alert-only** budget and 25%, 50%, 75%, 100% email alerts. This includes RTA usage and does not cap spend.
- [ ] Approve the shared Authentication direct-signup safeguard design. Do not turn on email/password until it blocks raw unauthenticated sign-up while the backend Admin SDK invited flow works and RTA Google account creation still works. Identity Platform blocking functions require upgrading Firebase Authentication with Identity Platform. Review side effects with the RTA Producer first.
- [ ] Approve one invited adult tester, a private invitation delivery method, and a test window. Do not put their email, code, or password in Git/issues/logs.
- [ ] Approve the exact Hosting review site/channel and seven-day lifetime. The proposed channel is `lovelysiren-account-test` on existing site `road-trip-arcade`; the generated host is not known until deployment.
- [ ] Approve an isolated RTDB instance ID and region, proposed `road-trip-arcade-lovelysiren-accounts-staging` in `us-central1`. Firebase controls actual URL/availability.
- [ ] Approve a least-privilege runtime service account and custom role. Proposed SA: `lovelysiren-accounts-staging@road-trip-arcade.iam.gserviceaccount.com`; it does not exist. Candidate Auth permissions are user create/get only. Do not grant RTDB Admin/Editor or use the existing `firebase-adminsdk-fbsvc` account.
- [ ] Confirm the current published Website Terms v1.1 / Privacy v1.2 are the intended account agreements. Their publication is verified; account consent activation is still off.

## Gate 1 — Manual Console work after written approval

1. In **Google Cloud Console → Billing → My projects**, link the approved billing account to project `road-trip-arcade`. Record the billing account owner/approver and initial project budget. Do not upgrade or link billing on `road-trip-arcade-staging` unless separately authorized.
2. In **Cloud Billing → Budgets & alerts**, create the approved `$10` monthly project-scoped notification budget with 25/50/75/100 thresholds. Confirm notification recipients. Treat alerts as warning only.
3. In **Firebase Console → Realtime Database**, create the dedicated account-only database in `us-central1`. Never select or replace `road-trip-arcade-default-rtdb`. Record the exact instance ID and URL. Confirm it is empty and distinct before rules deployment.
4. In **Google Cloud Console → IAM & Admin → Service Accounts**, create the proposed runtime service account and a reviewed custom role. Grant only Firebase Auth user create/get. Bind the service account to the account API runtime only. RTDB access remains subject to the isolated instance's rules and its `databaseAuthVariableOverride` UID `lovelysiren-account-service`; validate that RTA data access is denied.
5. In **Firebase Console → Authentication → Sign-in method**, keep Google unchanged. Upgrade to Firebase Authentication with Identity Platform only if the Producer approved it, then configure a before-create policy for direct password sign-up. Test direct Auth REST/SDK sign-up is denied, invited server Admin SDK provisioning works, and RTA's Google sign-in/new Google user flow remains supported. If all three cannot be demonstrated, stop and keep email/password disabled.
6. In **Firebase Console → Authentication → Settings → Authorized domains**, add only the exact HTTPS Firebase Hosting preview hostname after deployment. Keep production domain allowlisting unchanged unless separately approved. Review verification/reset email action URLs, sender wording and actual test-mail delivery; no real email test without authorization.
7. In **Firebase Console → Hosting**, verify the existing `road-trip-arcade` site. Do not create or deploy a permanent public account site. Use the approved expiring preview channel only.
8. In **Google Cloud Console → APIs & Services → Enabled APIs**, enable only services required by the approved Functions v2 deployment (Cloud Functions, Cloud Build, Artifact Registry, Cloud Run and Eventarc as confirmed by the current CLI). Do not enable Firestore or other unrelated APIs. No APIs were enabled in Pass 018.
9. In **Google Cloud Console → Logging → Logs Storage**, retain `_Default` 30-day and `_Required` 400-day locked buckets unless a specific review justifies change. Add no log sinks/long retention for this test. Never log invitation codes, DOB, passwords, raw email, or Auth tokens.

## Gate 2 — Candidate binding and limited staging deploy (technical operator after approval)

Generate a fresh review artifact from the approved branch:

```powershell
npx --yes node@22 scripts/prepare-account-activation-018.cjs
```

Copy the artifact path printed by the script into `$Artifact`, then work inside that ignored `work\` directory. Review `account-activation-018-manifest.json`; it must show Node 22, only current Pass 018 source, `ACCOUNT_TEST_API_ENABLED=false`, no account service identity provisioned, and unbound `account-staging` Hosting/database targets.

After the separately approved RTDB instance/site exist, bind their IDs only in the local artifact (this writes a local `.firebaserc` there, not to the repository):

```powershell
$Artifact = '<absolute work\staging-... path printed by the generator>'
Set-Location $Artifact
$AccountDatabaseId = '<approved isolated account RTDB instance ID>'
firebase target:apply database account-staging $AccountDatabaseId --project road-trip-arcade
firebase target:apply hosting account-staging road-trip-arcade --project road-trip-arcade
```

Set `functions-account\.env.road-trip-arcade` using the exact approved database URL and keep `ACCOUNT_TEST_API_ENABLED=false`, `IDENTITY_RESOLVER_ENABLED=false`, empty service callers, and no secrets. Verify Firebase CLI resolves the DB target to the account-only ID and Hosting target to existing site `road-trip-arcade`.

Deployment is a separate authorization point. Once approved, first deploy only isolated RTDB rules and the seven-day noindex preview, verify them while all service gates are off, then deploy only the account HTTP function:

```powershell
firebase deploy --only database:account-staging --config firebase.account-018.json --project road-trip-arcade
firebase hosting:channel:deploy lovelysiren-account-test --only account-staging --expires 7d --config firebase.account-018.json --project road-trip-arcade
firebase deploy --only functions:lovelysirenAccountsApi --config firebase.account-018.json --project road-trip-arcade
```

These commands target the generated artifact and named account target. Do not run them until resource IDs, deployment permissions, billing, and exact target resolution have been reviewed. Keep `ACCOUNT_TEST_API_ENABLED=false` and server controls off through deployment and smoke checks. Do not deploy `lovelysirenIdentityApi` or the production website in this stage.

## Gate 3 — Controlled activation and first account (separate written approval)

1. Reconfirm the dedicated RTDB URL/rules, service identity, candidate code hash, disabled default RTA rules, noindex Host channel, actual preview origin and Auth provider safeguard. Verify no endpoint points to the RTA default DB.
2. Configure server-side control records with exact published policy versions/hashes; keep service and registration false until the account operator is ready. Set exact preview origin on server allowlist. This is not authorization merely because the client config contains an origin.
3. Approve the email/password provider only after direct signup block tests pass. Keep Google website enrollment/linking off.
4. Prepare the single-use invitation through the approved secure operator channel; verify its expiry and hash; no bulk invitations.
5. Run the adult age check, invite-only registration, Firebase Auth provisioning, verification email, verified sign-in, sign-out/re-login, permanent `lsid_` persistence, policy acceptance, profile edit and password recovery. Confirm every record is only in the isolated account DB. Verify a raw direct signup remains denied and RTA Google sign-in remains functional.
6. Capture sanitized result/status/hash evidence only. Do not capture emails, invitation codes, DOB, passwords or ID tokens. Disable gates and close the channel immediately after the approved test window.
7. Public registration, production deployment, Google company enrollment/linking, RTA purchase binding, deletion coordination, and website legal publication require separate approvals.

## Rollback / emergency stop

1. First set server-side `registrationEnabled=false` and `serviceEnabled=false`, then redeploy with `ACCOUNT_TEST_API_ENABLED=false` if the backend remains reachable. Verify all registration/API routes return not-ready/denied.
2. Disable email/password sign-in in Auth to stop new client password registrations. Do not delete Auth users or RTA identities as a rollback action.
3. Apply the generated **deny-all rules** only to the approved account RTDB instance; this locks access and does not erase account records. Never apply it to the RTA default database.
4. Remove/expire the approved Hosting preview channel in Firebase Console. Verify its exact site/channel before deletion.
5. Preserve the last reviewed function/config/rules artifacts, record partial outcomes, and notify the Executive Producer. Do not make a broad deletion sweep. Restore only after reviewing exact failed component and previous known-good versions.

## Deferred / shared-impact controls

- A Cloud Run spend cap is **not recommended at this stage**: functions and any cap could affect shared RTA workloads. It is not a substitute for the operator kill switch.
- RTDB has usage quotas, not a proven hard $10 cap. The `$10` budget is alert-only, project-wide, and shared with RTA.
- Cloud Functions/Cloud Run/Build/Artifact Registry resource inventory was blocked because relevant APIs are disabled. Before deployment, obtain a Console/CLI review for existing artifacts and budget/RTA impact; do not enable APIs merely to inspect.
- If the direct password sign-up gate cannot be implemented without disrupting RTA Google auth, leave the provider disabled and defer the first email/password account test.
