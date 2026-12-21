# Release 014 RC 006 trusted runtime activation

Observed 2026-12-21 UTC. The approved company caller is configured. The live
positive RTA invocation remains pending Writer evidence. Account-linked writes
remain disabled.

## Deployment

| Item | Result |
| --- | --- |
| Company baseline | `lovelysirencompanyidentityapi-00013-yod` |
| Initial update | `lovelysirencompanyidentityapi-00014-ner` |
| Current revision | `lovelysirencompanyidentityapi-00015-cex`, ACTIVE |
| Source SHA-256 | `2cb7a970aa6694f038dddd4a71fe77b28139f307d44a41e96a49dbc133eb8971` verified by downloading the deployed source |
| Runtime and ingress | Unchanged from baseline |
| Configuration | Only the service audience and caller entries changed in the release configuration and their matching environment variables. All other settings compared equal. |
| Recovery | Pre-activation configuration and source are held in the protected local snapshot outside Git. The source matches the baseline SHA-256 in the original deployment record. |

The first revision returned 503 for rejected probe credentials. A source-only
correction in the current revision maps authorization failures to 403.

## Authorized caller

- Project `road-trip-arcade`, service `rta-production-api`
- Email `rta-production-runtime@road-trip-arcade.iam.gserviceaccount.com`
- Numeric subject `115455960583015276235`
- Registry product `road-trip-arcade`, service scope `rta`
- Audience `https://us-central1-lovelysirendigital-4efeb.cloudfunctions.net/lovelysirenCompanyIdentityApi`

The server verifies Google signature, issuer, exact audience, verified email,
subject, expiration and freshness. The caller maps to the registered RTA
product. The new `service.auth-check.v1` accepts an empty server-side JSON
request and returns only the authorized product. It performs no account reads
or writes.

## Verification

- Read-only Cloud IAM and Cloud Run metadata confirmed the enabled service
  account and attached runtime identity. Function permission checks passed.
- Live missing, forged, expired-claim and browser-origin probe requests were
  denied with 403. The forged requests lack valid signatures, so they do not
  independently establish rejection of correctly signed wrong claims.
- Live linking completion, statistics, feature ingestion, launch, reviewer
  and purchase routes returned 503 with their gates closed.
- Customer and admin portal URLs returned 200. This checks reachability,
  including no new authenticated account or session.
- 23 targeted tests passed. Fixture tests cover wrong audience, subject,
  email, issuer, expiration, freshness, signature failure and unlinked
  identities without writes.
- [RTA Writer coordination](https://github.com/mieczdj-bit/RoadTripArcade/issues/2#issuecomment-7928434335)
  requests a live positive invocation and redacted evidence. The company
  operator did not impersonate the RTA identity or obtain its token.

## Remaining work

RTA Writer should invoke the read-only probe from the attached runtime and
report the status, timestamp and redacted claim checks. No tokens belong in
issues or Git. Signed wrong-identity and wrong-audience tests require approved
evidence from the relevant runtime; the local fixture and forged-token tests
cover the rejection logic and fail-closed transport.

After positive runtime acceptance, prepare the separate product-linking
activation and Firestore controls for approval. Launch attestation, feature
and reward synchronization, reviewer access and purchases remain gated pending
their own evidence and approval. Play permissions and signed-build attestation
remain RTA-owned. No IAM, OAuth, blocking trigger, RTA infrastructure, public
registration, purchase or reviewer changes were made.

## Rollback

The protected directory contains `rc006-pre-activation.json` and
`current-source.zip` with the original environment and source. The deployed
revision reference is recorded privately. With the protected directory set as
`LSD_014_PRIVATE_DIR`, `node scripts/deploy-release-014-rc006.mjs --rollback`
checks the current revision and expected settings before restoring both.
Stop and investigate any drift. Verify the original gates and portal access
after rollback. Preserve account, reward and audit records.
