# Release 014 desktop activation review

Baseline commit `62d8ac8771cbdce564c8c1f4478e4b1e1a07b0e1`. Review performed 2026-12-21 UTC. This checkpoint makes no production changes.

## Evidence

| Check | Result |
| --- | --- |
| Company API | Live metadata confirms `lovelysirencompanyidentityapi-00013-yod`, the company API runtime and the recorded source SHA-256 `217cddbb3beb0afc7a7774546bff871d105a2a82c096d1b4e532c4d07a5bcc64`. |
| RTA production | Live Cloud Run metadata confirms `rta-production-api-00005-xwc` and attached `rta-production-runtime@road-trip-arcade.iam.gserviceaccount.com`. Read-only IAM inspection confirms the account is enabled and its unique ID is `115455960583015276235`. No impersonation was used. |
| Token evidence | [RC 006 handoff](https://github.com/mieczdj-bit/RoadTripArcade/blob/rta-production-backend-rc-006/docs/RTA_RC_006_PRODUCTION_BACKEND.md) reports Google-signed audience verification. [Writer coordination](https://github.com/mieczdj-bit/RoadTripArcade/issues/2#issuecomment-7928072655) requests redacted invocation evidence. No service token was obtained or independently verified on this workstation. |
| Recovery | Current function configuration and matching source archive are readable in an ACL-protected local directory outside Git. Cloud Run revision `00012-sup` has the same runtime and all 30 compared environment variables. The historical source archive was copied into the protected directory and matches the recorded SHA-256 `97820550f7c46c3fc77e2df4ec88cf91405a19e2f42c7bebdaf998f2ec26a919`. The original Release 014 private directory and the Firebase CLI module at the script's expected path are unavailable here. |
| Offline validation | The proposed caller and audience pass the runtime configuration validator against the current protected snapshot. No gates change. No credentials or tokens are written by the planner. Four targeted test files passed all 14 tests. |

## Proposed first authorization

Request CPO approval to add only the following trusted caller and audience to the company API configuration. Preserve all existing settings and gates.

- `IDENTITY_SERVICE_AUDIENCE` and `COMPANY_RELEASE_CONFIG.serviceAudience` become `https://us-central1-lovelysirendigital-4efeb.cloudfunctions.net/lovelysirenCompanyIdentityApi`.
- `IDENTITY_SERVICE_CALLERS` and `COMPANY_RELEASE_CONFIG.serviceCallers` contain one entry with product `rta`, email `rta-production-runtime@road-trip-arcade.iam.gserviceaccount.com`, and subject `115455960583015276235`.
- Leave feature, link, purchase, reviewer, public enrollment and public read gates disabled. Preserve current administrator and customer gates. This allowlist alone does not enable trusted routes.
- Await the Writer's redacted signed-token evidence and CPO approval before applying. The backend checks signature, issuer, exact audience, verified email, subject and token age. Never send a service token to a client or post it in an issue.

The offline planner is `scripts/plan-release-014-rta-authorization.mjs`. Set `LSD_014_REVIEW_SNAPSHOT` to the protected current function JSON and run with Node 22. It validates the proposed in-memory configuration and prints a redacted summary. It cannot deploy.

## Execution and rollback after approval

1. Recheck live revision, runtime, environment, ingress, budget and Writer evidence. Stop on drift or new IAM requirements. Confirm a deployment operator with the required company permissions and secure access to the snapshot.
2. Save a fresh protected snapshot of the full configuration and source. Apply only the four configuration fields above as a scoped environment update, preserving all other environment variables. The existing `deploy-release-014.mjs` handles source-only changes against revision `00012-sup`; it is unsuitable for this environment update and must not be run against the current revision.
3. Verify the new revision, unchanged runtime/ingress and existing customer and administrator access. Verify trusted routes remain closed. Record revision and rollback data privately.
4. On failure, restore the saved environment to the same function after checking the resulting revision and settings against the recorded change. Restore the saved source only if it changed. Verify the prior gates and access; preserve account records, ledgers and audit history. Keep credentials and full snapshots outside Git.

## Separate decisions and external evidence

- Obtain CPO authorization for each later gate and its Firestore controls, starting with scoped product linking and verified launch. Review mappings, idempotency and reward evidence before enabling statistics or awards. Approve reviewer grants and purchase verification separately.
- RTA reports the Play read-only probe returned HTTP 403. RTA Writer must confirm Play Console permissions, the intended signed build and signing certificate, and reliable installed-launch evidence. RTA owns Play verification and restoration. No signing, OAuth, IAM or RTA changes are authorized here.
- The separate before-sign-in blocking trigger is not registered. Any trigger deployment and native password-linking acceptance need separate approval. Existing Google user resolution remains available through the company-token contract.
- For controlled family enrollment, approve each identity and bounded permit privately. Public enrollment remains disabled. The existing historical helper is limited to its prior designated identity.
- Custom-domain administrator sign-in and SMS MFA need human acceptance. Preserve existing accounts and avoid destructive or artificial reward testing.
