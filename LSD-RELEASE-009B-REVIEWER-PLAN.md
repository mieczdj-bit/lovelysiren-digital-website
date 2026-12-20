> Release 009C supersedes the account creation and hosting instructions below. Use [the controlled customer registration review](LSD-RELEASE-009C-ACTIVATION-REVIEW.md) for the designated reviewer. RTA premium access still requires separate approval.

# Release 009B — Google Play reviewer preparation

## Status

The Executive Producer designated one company mailbox for a reusable reviewer identity. Its address is held in the private review draft. No account, invitation, grant, password, IAM binding or deployment has been created. The reviewer scope requires final execution approval.

## Proposed enrollment

1. Confirm control of the designated mailbox and approve the handling of the required adult eligibility and policy consent fields. Use genuine authorized information. The current registration flow requires names, birth date and consent. A company mailbox does not establish an individual’s age or consent. Approve a separately reviewed organizational enrollment design if those fields are unsuitable.
2. Review the narrow `firebaseauth.users.create` permission needed by `lsd-company-api`. The last observed custom role lacks it. Request a separately approved custom-role update if using the existing password registration flow. Verify effective permissions and isolation first. No Owner or Editor grant is proposed.
3. Include the reviewer setup client only in the separately approved combined isolated account Hosting release. Build with `node scripts/build-player-review-009b.mjs <private-config> --with-reviewer`, then `node scripts/build-reviewer-review-009b.mjs <private-config>`. The ordinary player build remains separate. Use `firebase.release-009b.player-reviewer-hosting.json` only after approval.
4. Prepare an email-bound invitation using `node scripts/prepare-registration-invite-009.mjs <private-input> <new-private-draft>`. Set `purpose` to `play-reviewer`, `expiresAt` to at most 24 hours ahead and `permitExpiresAt` to the approved access expiry, at most 90 days ahead. Keep the invitation private. After approval, with controlled enrollment active, run `node scripts/apply-reviewer-invitation-009b.mjs <private-input> <private-draft> --apply`. The default validates locally. This creates only the invitation and an audit record.
5. The authorized operator opens the isolated `/reviewer/` setup page, enters the private invitation, designated email, password and approved fields, then completes email verification once. Use a password generated and stored in an approved password manager. Never put passwords, invitation tokens or verification links in Git, logs, chat or issue comments. Complete the optional Full membership upgrade using the same password and UID. Subsequent normal reviewer sign-in uses email and password only.
6. Confirm the resulting permanent ID, verified email, password-only provider, no enrolled MFA factor and no administrator role. Keep the identity for future reviews. Do not link Google, enroll SMS or create purchase records.

## RTA access

The proposed `reviewer.access.v1` endpoint is a trusted-backend-only POST to the company identity function. The backend supplies `version: 1`, `lovelySirenId` and `productUid`, using a Google-signed service ID token for the reviewed company audience. The service checks the RTA caller, both product ownership mappings, the active company identity, password-only verified Auth user, absence of an admin role, the reviewer grant and the unexpired reviewer permit. A successful response contains `reviewer: true`, explicit `features`, `skus` and `expiresAt`. Ordinary linked players receive `reviewer: false`. Invalid links or callers fail closed.

The grant is a separate `reviewerAccessGrants` record. It creates no `verifiedPurchaseLinks`, Play receipts, refunds, rewards or artificial statistics. RTA must authenticate its own player session, verify the product UID mapping, apply only the returned review scope, and honor expiry and revocation. Keep real purchase verification and restoration unchanged. No client-provided reviewer flag or email match may confer access.

[RTA Writer review issue](https://github.com/mieczdj-bit/RoadTripArcade/issues/2) requests the full feature and premium SKU inventory, enforcement points, service identity and numeric subject, offline behavior and revocation tests. The Writer has not yet confirmed these requirements. No RTA project changes or distribution are authorized.

After Writer confirmation and separate approval, prepare the exact reviewer runtime with `node scripts/prepare-reviewer-activation-009b.mjs <private-config> <new-private-env>`. Its gates are `BASIC_IDENTITY_ENABLED`, `COMPANY_IDENTITY_ENABLED`, `COMPANY_LIFECYCLE_ENABLED`, `COMPANY_LINKS_ENABLED` and `COMPANY_REVIEWER_ACCESS_ENABLED`. Use `--preserve-admin` only with approval covering the union. All public enrollment, purchase, feature, portal and public read gates stay false. Configure only the reviewed RTA caller and exact company function audience. The controlled `accountControls/productLinks` record must separately authorize `rta`; keep `accountControls/basicIdentity` in controlled-test mode. The current player-only generator cannot enable reviewer access.

After approved product linking, prepare a private grant input with the verified UID, permanent ID, RTA product UID, expected email, approved explicit feature and SKU lists, approval reference and expiry. Run `node scripts/provision-reviewer-grant-009b.mjs <private-grant-json>` for read-only review, then `--apply` only under grant approval. The grant cannot outlive the permit. `--apply --renew` extends the same scope and permit with a new approval, up to 90 days from renewal. Renew access before future reviews without recreating the account or changing credentials.

## Rollback and acceptance

Disable the reviewer grant with `node scripts/revoke-reviewer-grant-009b.mjs <private-rollback-json> --apply` after scoped approval. The private file contains the UID, permanent ID, approval reference and expiry. The default is read-only. Disable the reviewer gate in an approved rollback deployment if necessary. Preserve the account and real purchase history. Review access is revoked immediately on the next server check. RTA must invalidate cached access within the agreed expiry and revocation window.

Verify password login on a second device, no normal-login MFA or Google prompt, full approved premium access, ordinary-player denial, expired and revoked grant denial, and unchanged purchase records. Do not run deletion or artificial economy tests on this account. Submit credentials to Google Play Console through its secure app-access process only after approval. Platform risk challenges and recovery remain governed by Firebase and Google Play policies.

## Outstanding approvals

- Final deployment and invitation approval, secure mailbox and password handling, approved eligibility/consent treatment and bounded expiry.
- Narrow runtime Auth-create permission and effective IAM verification. Confirm mail delivery and rollback artifacts.
- RTA Writer confirmation, complete premium inventory, trusted caller and linking approval, and grant approval. Keep the reviewer gate false until these are complete.
