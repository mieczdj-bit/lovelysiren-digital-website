> Release 009C supersedes the player and reviewer enrollment instructions below. Use [the controlled customer registration review](LSD-RELEASE-009C-ACTIVATION-REVIEW.md) for the designated accounts.

# Release 009B — Execution review

## Status

Preparation only. No provisioning, deployment, OAuth, IAM, billing, signing, purchase or website changes have been made. Final execution acceptance is pending. The private review drafts have no activation authorization and cannot generate an active environment as supplied.

## Read-only evidence · 19 December 2026

- Company project `lovelysirendigital-4efeb`, number `338166736333`, is active. The project reports no parent. Google is enabled, client signup and deletion are disabled, the before-create trigger is configured, and SMS MFA is enabled for US numbers.
- The isolated admin URL `https://lovelysiren-admin.web.app/admin/` returned HTTPS 200. The custom host redirected to `/admin/`. Use the isolated Hosting URL for this review.
- All four functions are ACTIVE on Node 22. All ten release gates are false. No enabled administrator role, subject permit, UID permit, registration invitation or administrator bootstrap permit was found. The four account control documents checked are absent.
- The published terms `website-terms-v1.1` and privacy `website-privacy-v1.2` returned HTTP 200 and matched both registered HTML hashes and source hashes.
- Billing is enabled. The project-filtered USD 10 budget has 50%, 90% and 100% alerts. Alerts do not cap spending. No billing changes are proposed.
- Project IAM contains the four expected custom runtime roles. The operator's tested project permissions covered function get/update, Auth get/create/update, Firestore get/create/update and database get, and quota use. `actAs` was confirmed separately on all four runtime accounts. Build and Hosting deployment permissions still require a preflight check before execution.
- Runtime token impersonation and Policy Troubleshooter returned HTTP 403. Direct role definitions and bindings were inspected, but effective runtime access and cross-project isolation remain unproven. No permission was granted to bypass this limitation. Obtain independent effective-permission evidence before execution.
- The existing Google Web client origin for `http://localhost:5000` could not be established from the provider read. Confirm the JavaScript origin in the company OAuth client console before using that listener. If absent, stop for separate approval. No OAuth settings may be changed under this scope.

## Proposed configuration

Both phases use the company project, `us-central1`, Node 22, `(default)` Firestore, zero minimum instances and one maximum instance. Preserve four distinct runtime identities.

| Function | Runtime identity | Recorded rollback revision |
| --- | --- | --- |
| `lovelysirenCompanyIdentityApi` | `lsd-company-api` | `lovelysirencompanyidentityapi-00001-ses` |
| `lovelysirenCompanyBeforeCreate` | `lsd-auth-guard` | `lovelysirencompanybeforecreate-00001-qad` |
| `lovelysirenCompanyAdminApi` | `lsd-admin-api` | `lovelysirencompanyadminapi-00001-fub` |
| `lovelysirenPublicReadApi` | `lsd-public-read` | `lovelysirenpublicreadapi-00001-vop` |

All identity names use `@lovelysirendigital-4efeb.iam.gserviceaccount.com`. The admin Hosting rollback version is `sites/lovelysiren-admin/versions/efaf1d4e30ea518c`; the account Hosting version is `sites/lovelysiren-account/versions/87bdc742309b0f7c`. Verify these remain available before execution. A function revision identifier alone does not guarantee a deployable rollback source. Preserve the previous environment and source artifact securely.

The private drafts contain the registered company web SDK settings, policy records, identities and baseline gates. `activationAuthorization` remains null. No phone, credentials or Google tokens are included. Complete the outstanding evidence and insert the final approval reference, expiry and exact gates only after acceptance.

| Gate | Phase A | Phase B only |
| --- | --- | --- |
| `COMPANY_ADMIN_ENABLED` | true | false |
| `BASIC_IDENTITY_ENABLED` | false | true |
| `COMPANY_IDENTITY_ENABLED` | false | true |
| `COMPANY_LIFECYCLE_ENABLED` | false | true |
| `COMPANY_PUBLIC_ENROLLMENT_ENABLED` | false | false |
| `COMPANY_FEATURES_ENABLED` | false | false |
| `COMPANY_LINKS_ENABLED` | false | false |
| `PURCHASE_LINKS_ENABLED` | false | false |
| `COMPANY_PORTAL_ENABLED` | false | false |
| `COMPANY_PUBLIC_READ_ENABLED` | false | false |

`COMPANY_ADMIN_ORIGIN` is `https://lovelysiren-admin.web.app`. `BASIC_IDENTITY_ORIGINS` contains only `https://lovelysiren-account.web.app`. `COMPANY_PUBLIC_ORIGINS` contains `https://lovelysirendigital.com`, with public read disabled. `IDENTITY_SERVICE_AUDIENCE` is unset and `IDENTITY_SERVICE_CALLERS` is `[]`. The release JSON carries the same values, all baseline gates false and the approved policy records. The runtime authorization expires and fails closed.

The separate player generator defaults to Phase B only. If Phase A is still active, do not silently disable it. A combined deployment requires a fresh approval covering both gate sets and an expiry no later than either approved window. The prepared `--preserve-admin` option supports that exact union. It does not extend the administrator role. The validator change supporting this union is included in the proposed source review.

## Phase A execution checklist

1. Resolve effective IAM and isolation evidence, verify deployment/Hosting permissions, current quotas, rollback artifacts and the unchanged live baseline. Confirm the OAuth JavaScript origin and exact portal URL. Stop on any mismatch. Existing custom role definitions are recorded in the private read-only inventory. Do not grant Owner or Editor.
2. Obtain final execution acceptance, a role expiry within 24 hours and the designated US phone through a secure operator channel. Supply the phone only in the private operator file. Never send it or SMS codes through chat or Git. Confirm no other enabled administrator exists immediately before bootstrap.
3. In the private Phase A draft, add the approved reference, expiry and only `COMPANY_ADMIN_ENABLED` to `activationAuthorization`. Complete evidence fields from actual observations. Run `node scripts/prepare-admin-activation-007.mjs <private-config> <new-private-env>`. This generates a local environment only.
4. Build the reviewed package with `node scripts/build-company-024.mjs` and the admin portal assets with `node scripts/build-release-003-web.mjs <private-config> --portal-assets-only`. Stage the reviewed environment as `work/company-024/functions/.env.lovelysirendigital-4efeb` securely. Compare all environment values and the four runtime identities against the review. Deploy only the four `company-024` functions and the isolated `lovelysiren-admin` Hosting site after approval. Review the CLI target list before confirming. Exclude rules, indexes, customer Hosting, public website, RTA and other resources.
5. Use the private bootstrap JSON with `expectedEmail`, `phone`, `approvalReference` and `roleExpiresAt`. Run `node scripts/bootstrap-admin-007.mjs <private-admin-json> --localhost-5000 --apply`. The designated administrator completes fresh Google authentication. The operator script creates or reuses the matching Auth user and writes one expiring role plus its audit record. It rejects conflicting player bindings. If creation partially succeeds, stop and reconcile the Auth record.
6. Open the isolated HTTPS portal. Choose **Enroll approved phone**, enter the approved US number, authorize enrollment, send the SMS and enter the code directly in the portal. Sign in again with Google and SMS. Verify server authorization, audit, session expiry and denial of a non-administrator. Never share tokens or codes.

## Phase A rollback checkpoint

Before execution preserve the prior environment, source artifact and Hosting version above. If acceptance fails, stop. Under rollback authorization disable the role and revoke refresh tokens with `node scripts/rollback-admin-bootstrap-009.mjs <private-rollback-json> --apply`. The file contains the verified UID, approval reference and expiry. The script disables the role and audits before revoking tokens; session checks then deny access. If revocation fails, keep the role disabled and retry under the same valid approval. Set the admin gate false and restore the recorded function configuration and isolated Hosting version as needed. Preserve Auth, MFA and audit records. Do not delete users.

## Phase B execution review

1. Obtain final player approval and a permit expiry at most 24 hours ahead. Prepare the private Phase B JSON with the exact three gates in the table. Run `node scripts/prepare-player-activation-009.mjs <private-config> <new-private-env>`. Use `--preserve-admin` only with the separately approved combined scope described above.
2. Prepare `accountControls/basicIdentity` with `enabled: true`, `mode: controlled-test`, `policy` equal to the reviewed policy object, `enrollmentApproved: false` and `agePrivacyApproved: false`. No feature, product-link or purchase control documents are created. Apply the control only after approval and audit the change.
3. Run `node scripts/prepare-test-identity-008.mjs <private-player-json> --localhost-5000 --apply` after approval. The file contains `expectedEmail`, `purpose: permanent-player`, `approvalReference` and `expiresAt`. Fresh Google authentication binds the approved subject and creates the expiring permit and audit entry. No administrator role is granted.
4. Build the controlled acceptance client with `node scripts/build-player-review-009b.mjs <private-config>`. It provides Google sign-in, identity initialization, display name and optional membership upgrade. Its isolated account Hosting deployment requires approval alongside the player functions. No automatic website awards are invoked. Sign in, supply personal fields and policy consent, then resolve the permanent ID and username. Repeat sign-in on a second device. An optional Full upgrade links a password to the same UID and completes the recent-authentication grant. Handle any requested email verification securely.
5. Preserve legitimate purchases, achievements and statistics. Do not use this identity for deletion, synthetic awards or purchase tests. Features, RTA linking and purchase endpoints remain gated off. Avatar and economy acceptance require a later scoped review.
6. Rollback disables the player gates and the temporary permit, records the change and restores the prior isolated Hosting/function versions if needed. Revoke sessions only under approval. Preserve Auth and all company records. Before permit expiry, plan an approved renewal or transition. A production enrollment transition requires separate authorization and must retain the same identity.

The player Hosting configuration is `firebase.release-009b.player-hosting.json`. It targets only the isolated `lovelysiren-account` site.

RTA OAuth, trusted callers, reviewer and disposable identities remain outside this approval. No live changes are authorized by this document.
