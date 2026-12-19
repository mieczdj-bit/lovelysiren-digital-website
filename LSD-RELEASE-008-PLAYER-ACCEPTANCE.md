# Release 008 · Controlled player acceptance

## Findings and scope

On 2026-12-19 both custom hosts returned HTTPS 200 with trusted certificates.
Authenticated Hosting reads reported HOST_ACTIVE, OWNERSHIP_ACTIVE and
CERT_ACTIVE for both. Temporary certificates expire on 2027-03-18.
Identity Platform reports Google enabled, US SMS MFA enabled, the blocking
guard configured, and client signup and deletion disabled. Both custom
hosts are authorized. The four company functions are ACTIVE with all
administrator and public enrollment gates false.

Unauthenticated POST probes to the direct identity function for
`identity.basic.v1`, `identity.resolve.v1`, `product.link.complete.v1` and
`purchase.restore.v1` returned 503. No live account, role, permit, gate,
deployment, billing or RTA resource was changed. Release 008 code is local
and committed for review until deployment is separately approved.

## Parallel preparation

Administrator acceptance continues under
[Release 007](LSD-RELEASE-007-ADMIN-BOOTSTRAP.md). The sole initial identity is
`lovelysirendigital@gmail.com`. Complete its read-only Google subject
verification, then obtain separate approval for the expiring role, approved
US phone and administrator gate. Native SMS enrollment and challenge
remain mandatory. Keep the Zoho address for correspondence.

Player acceptance can proceed independently after its own approvals.
Closed client signup prevents first-time Google Firebase users even when
a subject permit exists. The local operator tool verifies the Google
subject first and can provision a linked Firebase Auth user and expiring
subject permit after explicit approval. It never creates a company
identity or enables a gate. Existing conflicting identities and permits
require review.

## Operator preparation

1. Verify the company project and ADC as in Release 007. Create private
   configuration outside Git with `expectedEmail` for each approved test
   identity. Run `node scripts/prepare-test-identity-008.mjs <private-json>`
   for read-only Google verification. The local Google Identity Services
   origin is `http://localhost:8766`; obtain approval to add it to the
   correct OAuth client if needed, and remove it afterward.
2. After explicit provisioning approval, add `approvalReference`, `expiresAt`
   in Unix milliseconds, and optionally `purpose: "controlled-test"` to the
   private file. Repeat with `--apply`. Test permits last at most 24 hours.
   The operator needs Auth user and Firestore write permissions. Review
   `accountEnrollmentAudit` and reconcile any partial Auth creation.
   Do not use email alone to authorize a permit.
3. Assemble a private reviewed release configuration using
   `deployment/release-003/config.example.json` and real company web config,
   runtime identities, policy records and review evidence. For an initial
   identity-only pass, service audience may be null and callers empty.
   Supply an expiring `activationAuthorization` with the exact approved
   gates. No public enrollment, admin or public-read gate is permitted by
   the player preparation script.
4. Run `node scripts/prepare-player-008.mjs <private-config> <new-private-env>`.
   This validates the configuration and writes a review file outside Git.
   It never deploys. Review permissions, costs, rollback and the isolated
   company deployment before separately authorizing any deployment.
5. After approval, prepare `accountControls/basicIdentity` with
   `enabled: true`, `mode: "controlled-test"`, and the reviewed `policy`.
   Keep `enrollmentApproved` and `agePrivacyApproved` false. The matching
   `basicIdentityTestSubjects/<sha256("google.com:" + subject)>` permit must
   be enabled and unexpired. The server checks it on account access.
   Enable only approved identity and lifecycle gates first. Keep signup
   disabled. Do not write control documents during preparation.
6. Trusted integration also needs verified RTA caller and audience, approved
   product, feature and SKU definitions, and scoped controls
   `accountControls/productLinks`, `features`, and `purchaseLinks`.
   Use `controlled-test` for approved testing only. Feature, link and purchase
   gates require the reviewed caller in the release configuration.
   Verify indexes and runtime IAM before traffic. Keep public enrollment off.
7. Roll back by closing affected gates and disabling controls and permits.
   Preserve audit and purchase records. Review any partial deletion and
   revoke test sessions as appropriate.

## Live acceptance matrix

All rows require approved isolated test identities and a reviewed deployment.
Use separate disposable accounts for deletion and reviewer access.

| Check | Evidence to collect |
| --- | --- |
| Google and enrollment | New approved subject signs in after Auth provisioning; unapproved subject and closed signup are denied. Create once with valid adult consent. Repeat sign-in returns the same ID. |
| Identity and upgrade | Record permanent username and ID. Link password to the existing Google user using the grant flow. Verify same UID, ID and username after reauthentication. Reject expired grants and a different user. |
| Profile and devices | Edit display name, select an owned avatar, sign in on a second device, compare ID and profile. Reject unowned avatars. |
| Linking | Challenge on user token, verify RTA UID ownership on backend, complete with service token. Reject replay under another owner and incorrect audience. |
| Progress and rewards | Submit approved achievement and stat events twice with the same ID. Verify single award, Pearl balance and correct stat delta. Conflicting replay must fail. |
| Mail | Read and claim approved reward mail in game and portal. Repeat claim, page bulk actions, preserve unclaimed rewards and verify shared state. |
| Purchases | RTA verifies Play test purchase and refund, submits increasing revisions, restores only freshly verified ownership. Verify stale revisions and live-owner transfer are denied. |
| Deletion | Confirm recent login and explicit deletion on disposable account. Resume with protected secret until complete. Verify Auth and company data lifecycle, no access from old tokens, and verified restoration after deletion with a fresh identity. RTA-only deletion preserves company account. |
| Security | Verify missing, revoked and wrong-project tokens, unapproved subjects, wrong origins, invalid service identity and disabled controls fail. Verify audit and rollback. |

## Google Play reviewer access

Use a dedicated non-admin Google identity, provisioned through the same
verified subject flow with `purpose: "play-reviewer"` and explicit approval.
The operator tool permits up to 90 days for this purpose. Create a Full
account through normal consent and credential linking, using a distinct
Firebase password. Verify email/password sign-in on a clean device and
provide the reusable app credentials and English instructions only in
Play Console App access through the approved secure process. Never share
the Google account password or MFA codes. Customer authentication has no
administrator privileges. Keep the permit and any required controlled
access valid throughout review, monitor expiry and obtain renewal approval
before it lapses. Verify access from different locations and that no
real customer data is exposed. No reviewer account has been created.

For an approved renewal before expiry, run the same operator tool with
`--apply --renew`, `purpose: "play-reviewer"`, a new approval reference
and a later expiry within 90 days. The tool verifies the Google subject
again and updates only an active reviewer permit. Revoked or expired
permits require manual review. Keep approval, password rotation and expiry
tracking with the designated operator.

Google requires maintained, reusable and location-independent review
access. If the existing credential linking flow or account policy prevents
that, resolve it with the CPO before submitting. See
[Play review access requirements](https://support.google.com/googleplay/android-developer/answer/15748846).

## Dependencies

The CPO must approve test identities, permit expiry, scoped deployment and
gates, reviewer access and live test scope. Administrator provisioning and
activation require separate approval. The RTA Writer must provide the
verified backend identity, audience, SKU and event definitions and test
plan. See [the RTA handoff](contracts/rta-live-handoff-008.md).
