# Administrator bootstrap and custom domains

## Administrator designation · 2026-12-19

The CPO designated `lovelysirendigital@gmail.com` as the sole initial
administrator. `admin@lovelysirendigital.com` remains a Zoho correspondence
address. Secondary administrator provisioning is deferred until explicitly
requested. The bootstrap still requires verification of the Google subject,
native SMS MFA, a separately authorized expiring server-side role and audit.

## Findings

On 2026-12-18 both custom hosts reported HOST_ACTIVE and OWNERSHIP_ACTIVE.
Their certificates were TEMPORARY / CERT_VALIDATING. Normal HTTPS validation
failed with a hostname mismatch. Both CNAMEs and the current ACME TXT values
resolved through public DNS. Firebase had also observed the HTTP challenges.
Firebase says provisioning can take up to 24 hours. Recheck Hosting custom-domain
status and HTTPS before entering credentials. If validation stalls, compare
current challenge values in Firebase with IONOS, check conflicting DNS and any
CAA instructions Firebase actually displays, and contact Firebase support.
Keep the existing CNAMEs and current challenges. No apex changes are needed.

`auth/admin-restricted-operation` matches Firebase's documented response
when a new user attempts creation while end-user signup is disabled.
Google is enabled with an OAuth client configured. Both portal hosts are
authorized domains. Client signup and deletion remain disabled. The deployed
admin function still has COMPANY_ADMIN_ENABLED=false, so successful Google
authentication alone cannot open the dashboard. No live administrator role or
phone was created in this investigation.

## First administrator · operator procedure

1. Wait for valid HTTPS on the custom host. The Firebase Hosting URL
   https://lovelysiren-admin.web.app/admin/ remains available for inspection.
   Confirm the exact Google account, US phone and time-limited administrator
   role with the CPO through a secure channel. Never put them in Git or chat.
2. Use an independently authorized operator with Google Application Default
   Credentials for this company project. The operator needs Firebase Auth
   user create/update/get and Firestore read/write permissions; use scoped
   credentials. Firebase CLI login alone does not configure ADC. The local
   bootstrap uses Google Identity Services to verify a signed, nonce-bound
   Google ID token for the configured OAuth client. Configure the OAuth web
   client's authorized JavaScript origin `http://localhost:8765` if required,
   with CPO approval. Never enable unrestricted Firebase signup.
3. Create a private JSON file outside the repository with `expectedEmail` set
   to the designated Gmail address for the read-only dry run. For an approved
   `--apply` operation also supply `phone` (E.164 US number),
   `approvalReference` and `roleExpiresAt` (Unix milliseconds, at most
   24 hours ahead). Use Node 22 and install locked
   functions dependencies with `npm ci --prefix functions`. Run
   `node scripts/bootstrap-admin-007.mjs <private-json-path>` from the repo
   root. Open the displayed localhost URL and select the approved account.
   The default is a dry run. The script verifies the Google subject and email
   and checks for existing conflicting identities.
4. After reviewing the dry run and receiving explicit role-provisioning
   approval, repeat with `--apply`. It creates or reuses the matching
   Firebase Auth identity, links the verified Google provider and writes an
   expiring administrator role and phone fingerprint with an audit record.
   It never grants a session or bypasses SMS. If linking fails, inspect the
   partially created Auth record before retrying; never match by email alone.
   Remove the private file and any temporary OAuth localhost origin when done.
5. Prepare a private reviewed release configuration using the current
   [release validator](functions/src/release-configuration.js). Include real
   project, runtime identities, policy hashes, origins and evidence, all
   initial gates false, null serviceAudience and empty serviceCallers.
   Set adminOrigin to the chosen portal origin and activationAuthorization
   to the CPO approval reference, future expiresAt and gates containing only
   COMPANY_ADMIN_ENABLED. Run
   `node scripts/prepare-admin-activation-007.mjs <private-release-json> <new-private-env-path>`.
   This produces a private local runtime environment outside Git. Review and deploy
   only after explicit activation approval. The script does not deploy.
   The runtime must receive those environment values on all four functions,
   with the same project and distinct service accounts. Keep all other gates,
   especially COMPANY_PUBLIC_ENROLLMENT_ENABLED, false. For custom-host use,
   set COMPANY_ADMIN_ORIGIN to the custom HTTPS origin and rebuild the admin
   portal from the approved configuration before publishing the isolated site.
6. On the chosen HTTPS host choose **Enroll approved phone**, sign in with the
   provisioned Google account, enter the approved phone, and complete native
   Firebase SMS verification. Sign out, then choose Google sign-in and complete
   SMS again. Verify the Secure, HttpOnly, SameSite Strict session cookie,
   30-minute idle expiry, revocation, audit and non-admin denial. The server
   independently verifies the role and SMS factor. Never share codes or tokens.

## Failure and rollback

If authentication fails, check the chosen host, provider, current role,
authorized origin and Firebase Auth user. Do not enable public signup or use
email as an administrator authorization check. If an operator detects partial
provisioning, revoke the role and sessions, review the audit record and
reconcile the Auth record manually. Disable COMPANY_ADMIN_ENABLED and revoke
the role and sessions to roll back activation. Preserve audit evidence.
The release's other gates and both RTA projects remain unchanged.

References
[Firebase user self-service restrictions](https://firebase.google.com/docs/auth/users/),
[Admin provider linking](https://firebase.google.com/docs/auth/admin/manage-users),
[Hosting certificates](https://firebase.google.com/docs/hosting/custom-domain),
[Google ID token verification](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token).
