# Release 014 company deployment and controlled acceptance

The [production manifest](LSD-RELEASE-014-PRODUCTION.json) records the observed public
Firebase configuration, policy identifiers, endpoints and gate states. The company
API source was updated from revision `00012-sup` to `00013-yod`. Its downloaded
source archive matched the candidate SHA-256. The API environment, runtime identity
and ingress were unchanged. No RTA resources were changed.

## Live verification

- Firebase project `lovelysirendigital-4efeb` (338166736333), billing enabled.
  The project-scoped $10 monthly budget has 50%, 90% and 100% alerts.
- Google provider enabled with a configured OAuth client. Authorized domains include
  the customer and admin custom domains and their Firebase Hosting domains.
  Email/password is enabled and direct signup is disabled in Auth configuration.
- Only the existing before-create blocking trigger is registered. The new
  before-sign-in export is in the API source package, but has not been deployed
  as a separate function or registered as a blocking trigger. Native password
  linking acceptance needs separate controlled validation and approval of that
  trigger change. Do not assume the new hook is active.
- Customer portal https://account.lovelysirendigital.com/account/ and admin portal
  https://admin.lovelysirendigital.com/admin/ returned HTTPS 200. The public
  account link redirects in HTML to the customer portal. The observed admin
  API origin remains the Firebase Hosting domain; custom-domain admin sign-in
  and MFA still need an authenticated acceptance test.
- The website terms and privacy HTML matched the checked-out public files after
  newline normalization. The policy content hashes in the manifest refer to
  source Markdown, as required by the policy registry.
- An unauthenticated user-resolution request through the customer rewrite returned
  401. Trusted statistics and purchase routes returned 503 with their gates off.
  No real account, purchase or reward was created during smoke testing.

## RTA contract and authorization

The live user endpoint is POST `identity.resolve.v1` at the manifest API base.
Supply a **company Firebase ID token** as the bearer. A successful response is
`{version:1,lovelySirenId,membership}`. RTA independently verifies its own
Firebase session and binds the two sessions to its immutable product UUID.
The legacy RTA request envelope and RTA UID response are not supported by this
endpoint. Missing or denied company accounts must not create a local identity.

The proposed service-token audience is
`https://us-central1-lovelysirendigital-4efeb.cloudfunctions.net/lovelysirenCompanyIdentityApi`.
It is not currently configured in the company allowlist. RTA should supply its
actual attached runtime service-account email and immutable numeric subject,
with metadata-token audience evidence through the existing coordination channel.
The company verifier checks Google signature, issuer, exact audience, email,
subject and freshness. Never put a service token in a client. Once verified,
prepare the scoped allowlist and gate configuration for separate CPO approval.
Trusted linking, launch, statistics, awards, mailbox, purchase and reviewer
operations also require their server-side controls. No live purchase or
reviewer grant is active.

RTA's RC 005 separate-session adapter matches the user contract. Its gameplay
evidence cannot prove physical observations from offline clients; agree on
acceptable server verification before enabling rewards or statistics.
Purchase verification and restoration remain RTA-owned, including Play
ownership, refunds, replay controls and device fencing.

## Controlled family enrollment

1. Keep `COMPANY_PUBLIC_ENROLLMENT_ENABLED=false` and the Firestore
   `accountControls/basicIdentity` in controlled-test mode. Obtain the approved
   family email, purpose, reference and bounded expiry privately.
2. For Google enrollment use the operator's reviewed permit procedure. The
   existing `scripts/prepare-test-identity-008.mjs` accepts a private JSON file
   with `expectedEmail`, `purpose`, `approvalReference`, `expiresAt`. Its
   dry run verifies Google identity; `--apply` can provision an Auth user and
   a scoped permit. Use `permanent-player` only for explicitly approved durable
   players. The operator requires company Cloud/Firestore/Auth access. No
   credentials belong in Git. Existing users require ownership checks.
3. Alternatively, use the email permit workflow for an approved new Google user
   before sign-in. The historical `prepare-controlled-email-009c.mjs` is
   restricted to its designated prior account and cannot authorize arbitrary
   family members. Use a separately reviewed scoped operator procedure for
   any additional email. Do not bypass the blocking function.
4. The player opens the customer portal, signs in with the approved Google
   account, supplies adult eligibility and policy acceptance, then completes
   `identity.basic.v1`. Verify repeat login retains the ID. Family members
   must each use their own approved identity. No public registration is enabled.
5. After RTA runtime authorization, test separate sessions, product linking,
   cross-device refresh, controlled reward replay and Play restoration with
   approved test purchases. Reviewer access requires a verified full password-only
   reviewer account, matching RTA binding, scoped expiring grant and separately
   approved reviewer gate. No reviewer grant is activated in this release.

## Remaining approval and rollback

CPO approval is required for trusted service allowlisting and activation,
reviewer grants, purchase controls, any new auth blocking trigger and any
OAuth/IAM change. Admin MFA and positive customer enrollment require actual
authorized human sessions. No credentials or customer records are included here.

The private release snapshot contains the original function configuration and
source archive. To roll back, first confirm the current revision matches the
recorded deployed revision and the environment is unchanged, then run
`node scripts/deploy-release-014.mjs --rollback` with
`LSD_014_PRIVATE_DIR` pointing to the protected snapshot directory and the
company Firebase CLI account available. The script verifies the original
archive hash. Preserve identities, ledgers and audit records. The private
snapshot must be transferred through an approved secure channel if needed
on another workstation.
