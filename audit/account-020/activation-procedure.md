# Pass 020 activation procedure (not executed)

These steps are a future controlled procedure. The current pass authorizes source preparation only. Do not run cloud-write commands until the Executive Producer explicitly authorizes project creation, billing, APIs, IAM, configuration, and deployment.

## 1. Establish the project

Producer creates or selects a dedicated Firebase/Google Cloud project, confirms the permanent project ID (the preferred `lovelysiren-digital` is unverified), selects a U.S. region after reviewing data residency, and records the project number and owner contacts. Do not reuse `road-trip-arcade`. Set `$CompanyProjectId` below only to the confirmed ID.

```powershell
$CompanyProjectId = '<confirmed-company-project-id>'
firebase projects:list
firebase use --add
```

The `firebase use --add` interactive flow must select the confirmed company project and use a new alias. Do not update the website production project's `.firebaserc` alias. Create an account-only Hosting site and a company RTDB instance in the approved region, or explicitly choose the new project's default RTDB. Record the exact site ID, database instance ID, returned HTTPS database URL, project number, and service URLs. Review that the project contains no RTA resources or user data.

## 2. Create principals and minimum permissions

Create separate `lovelysiren-account-api` and `lovelysiren-auth-guard` service accounts inside the company project; use attached workload identity only, never download JSON keys. Grant the API identity a project-scoped custom Auth role containing only `firebaseauth.users.create` and `firebaseauth.users.get`. Grant the guard no Auth permissions. Do not grant either identity Owner, Editor, Firebase Admin, Identity Platform Admin, RTDB Admin, or RTA project access. **Do not proceed to a live function deployment until an approved, least-privilege RTDB access role is demonstrated.** Current Firebase documentation says a service account with no project role cannot read/write RTDB; built-in RTDB Admin is broad and Viewer only exposes instance metadata. No custom role or other supported minimum grant is verified by this pass. Test a proposed constrained role in disposable company staging; require a rules-enforced read/write probe and verify that removing the fixed override does not bypass restrictions. If a safe role cannot be established, stop and redesign the server data-access approach. Set the Functions runtime service identity explicitly only after this is resolved. Review project and inherited organization/folder grants so automatic Editor access is absent.

Configure the account database rules from `firebase/account-database-staging.review.rules.json`. The API and guard use the existing separate override UIDs. Emulator tests can confirm rules and code behavior, but do not establish the live IAM permission model. First prove a least-privilege runtime grant can access only rule-authorized company paths; current pass has not resolved this. If such proof succeeds and the grant is approved, test each real service identity against the RTA default RTDB twice: (a) standard no-override Admin SDK access; and (b) a deliberately caller-selected `databaseAuthVariableOverride` equal to `users/<known-test-uid>`. Both must be denied by absence of IAM in RTA. Any inherited cross-project role blocks activation until removed or otherwise independently constrained.

## 3. Install Auth signup restriction first

In Firebase Console for the company project, open Authentication settings and enable Identity Platform if required. Keep all client sign-in methods disabled initially. Set **User actions → Create** disabled and **Delete** disabled (`client.permissions.disabledUserSignup=true`, `disabledUserDeletion=true`) before enabling email/password sign-in or deploying the account backend. Read back the config and preserve unrelated `client` settings. Do not apply a blind whole-resource overwrite.

Use the official project configuration API only if the Console does not expose these controls, with a reviewed field mask and an access token authorized for the company project. Example shape (not executed):

```powershell
$AccessToken = gcloud auth print-access-token
$Body = '{"client":{"permissions":{"disabledUserSignup":true,"disabledUserDeletion":true}}}'
Invoke-RestMethod -Method Patch `
  -Uri "https://identitytoolkit.googleapis.com/v2/projects/$CompanyProjectId/config?updateMask=client.permissions.disabledUserSignup,client.permissions.disabledUserDeletion" `
  -Headers @{ Authorization = "Bearer $AccessToken" } `
  -ContentType 'application/json' -Body $Body
```

Read the full config before and after; confirm only the two intended booleans changed. Before turning on email/password sign-in, run live tests for raw Web SDK creation, Identity Toolkit REST `accounts:signUp`, anonymous creation, Google first sign-in, Admin SDK invitation provisioning, existing invited-user sign-in, and provider linking. Expected: all direct client account creation denied; Admin SDK creation for a valid invitation succeeds; RTA Google behavior is unchanged in its own project; company Google first-time creation remains denied. Emulator tests cannot validate this Identity Platform setting.

## 4. Bind and deploy only after separate approval

Fill the generated `.env.lovelysiren-project.example` from approved non-secret project values, rename to `.env.<actual-project-id>` in the private deploy checkout, and bind Hosting/Database targets to the created company-only resources. Keep account/public registration, Google enrollment, API and resolver gates false until a controlled test is approved. Do not commit filled `.env` files.

After a separately approved deploy:

```powershell
firebase deploy --only database:company-account --config firebase.account-020.review.json --project $CompanyProjectId
firebase deploy --only functions:lovelysirenAccountsApi,functions:lovelysirenIdentityApi,functions:lovelysirenBeforeUserCreated,functions:lovelysirenBeforeUserSignedIn --config firebase.account-020.review.json --project $CompanyProjectId
firebase hosting:channel:deploy lovelysiren-account-test --only company-account --expires 7d --config firebase.account-020.review.json --project $CompanyProjectId
```

These commands have not been run or cloud-validated. Confirm Firebase CLI's generated function resource names and Identity Platform blocking trigger deployment behavior against the provisioned project before using them; then deploy to staging, never the public company site. Add only the exact preview hostname to Auth authorized domains. Verify invitation provisioning, verification/password-reset email, canonical ID uniqueness, policy acceptance, disabled account paths, and RTA isolation. Keep public registration false.

## 5. Rollback and cost

For a staging fault, turn off backend gates, disable company client providers, redeploy the last reviewed function bundle, restore the reviewed rules or deploy the deny-all rollback rules if access containment is needed, and stop the temporary preview channel. Do not delete account records or alter RTA resources.

Create the previously proposed $10 monthly budget with 25/50/75/100% notification thresholds only after billing is separately approved. It is not a hard spend limit. Preserve minimum instances 0 and maximum 1, apply reviewed quotas and abuse limits, inspect Logging/Artifact Registry retention and cleanup settings, and review cost after each staging test. Do not activate multiplayer services in this pass.
