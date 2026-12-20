# Release 009B administrator activation checkpoint

Read-only preflight, 2026-12-20 UTC. Execution stopped before production provisioning or deployment because required effective IAM and isolation evidence could not be obtained.

## Observations

- Project `lovelysirendigital-4efeb` is active. Google authentication and US SMS MFA are enabled. Client signup and deletion are disabled and the before-create guard is configured.
- All four existing functions are active on Node 22. The observed release gates are false. No enabled administrator roles or enrollment permits were found. The account control documents checked are absent.
- The project has a USD 10 budget with 50%, 90% and 100% alerts. Budget alerts do not cap spending.
- Operator checks confirmed function update, build creation, artifact upload, Cloud Run update and service usage permissions at project scope. `actAs` was confirmed on each of the four runtime identities. Hosting deployment permissions still require resource-specific verification.
- Direct custom role bindings and definitions were readable. Runtime impersonation and Policy Troubleshooter returned HTTP 403, so effective permissions and isolation from the RTA project remain unverified. No IAM grants were changed.
- The isolated admin Hosting rollback version `efaf1d4e30ea518c` is finalized. Source metadata for the four recorded function revisions was readable. Restoration has not been exercised and the source and environment must be retained securely before deployment.
- Published policy hashes matched. The existing Google Web client’s authorized JavaScript origins were not independently confirmed. The earlier temporary localhost authorization does not authorize another OAuth change.

## Required before resuming

1. Have an authorized IAM operator supply effective-permission evidence for the four runtime identities and verify no RTA access. Confirm Hosting version and release permissions for the isolated admin site. Do not grant broad roles to work around the 403.
2. Confirm the intended fresh-authentication origin is already authorized for the company Web client. If it is absent, obtain separate approval for an OAuth change or use an already authorized origin.
3. Verify deployable rollback sources and the previous environment, and retain them outside Git. Recheck the live baseline before execution.
4. After the prerequisites pass, use the approved private bootstrap flow for the designated administrator, a role expiry no more than 24 hours ahead, and direct secure phone and SMS entry. Keep public enrollment and all player, reviewer and RTA gates off.

No role, Auth user, MFA factor, deployment, public registration or other production setting was changed. No fresh authentication or acceptance test was performed. Player and reviewer preparation remains deferred until administrator acceptance.
