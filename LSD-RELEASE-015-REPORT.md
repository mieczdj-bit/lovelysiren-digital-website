# Release 015 — Production integration activation

The company side is deployed. RTA Writer can begin controlled integration testing now. Live end-to-end acceptance remains open until the RTA runtime supplies a valid signed token and verified, linked-account evidence.

[Production manifest](LSD-RELEASE-015-PRODUCTION.json) lists the endpoints, public Firebase configuration reference, policy versions, gates and blockers. The public browser key is referenced from the existing Release 014 manifest to avoid duplicating the secret-scanning finding. Keep tokens, passwords, private snapshots and customer identifiers outside Git and issue comments.

## Deployment and verification

- Final API revision `lovelysirencompanyidentityapi-00017-jem`, source SHA-256 `9b4648a49f8de8780c7340ce491e0d49dc57203033731d9ebf75277f8a3e36f9`. Revision 00016 activated the scoped controls. Revision 00017 corrected error translation for unauthorized service requests.
- The live source hash, runtime identity and ingress were checked. Only the release authorization and feature/link/launch environment settings changed. Existing administrator and customer controls remained in place.
- The exact approved RTA runtime email and numeric subject are configured with the company audience. Google signature, issuer, audience, verified email, subject, expiry and five-minute freshness are checked server-side.
- Live denial probes passed for missing service authorization, invalid signature, forged audience/subject/expiry, and unauthenticated customer routes. Purchase, reviewer and launch endpoints returned 503 while closed. The forged tokens also have invalid signatures, so they do not independently demonstrate rejection of validly signed tokens with each incorrect claim.
- All 174 local tests passed. Live artwork for all 18 achievements matched the approved files. Hosting version `d177509ef1e88125` preserves the existing site configuration and adds the artwork.
- Google provider settings were inspected in the company Firebase console. The previous external safelist was empty. Only the RTA Web client was added; reopening showed exactly that entry. The company primary Web client remained configured and enabled. No Android clients, signing keys or Firebase app registrations changed.
- Firebase client signup remains disabled. No accounts, customer rewards, purchases or reviewer grants were created during this deployment.

## Capability status

| Capability | Status |
| --- | --- |
| Identity and lifecycle | Existing company identity, recovery and deletion gates preserved. User resolution uses a company Firebase ID token. |
| Linking | Enabled for `rta`, with a short-lived customer-authorized challenge and trusted completion. Ownership conflicts are rejected. |
| Achievements and Pearls | 18 approved definitions, 1,500 total available Pearls. Server-side transaction and event records protect against repeat awards. No retrospective guest progress. |
| Lifetime statistics | 24 approved definitions, 23 additive and one US-state union. Separate achievement maximum/distinct rules remain in the existing contract. |
| Mailbox | Trusted game mailbox operations enabled, sharing the company records with the website. Claims use the existing atomic reward and protected-deletion rules. |
| Avatars | Standard ownership preserved. Ten RTA avatars remain locked until verified installed-app launch evidence is accepted. |
| Purchases | Both mappings prepared in a disabled control. Purchase and restoration gates remain closed pending Play verification, ownership, refund and restoration evidence. |
| Reviewer | Existing verified company reviewer account retained. No RTA ownership binding or grant exists. Reviewer gate remains closed. |
| Family enrollment | Awaiting four approved identities through a private channel. No signup window opened. Public enrollment remains disabled. |
| OAuth | RTA Web client safelisted. Native acceptance remains pending the intended Play-signed build and audience verification. |

The feature and linking authorization expires at 2027-01-20 22:30:29.714 UTC under the current runtime policy. Review and renew it before expiry to avoid an integration interruption.

## RTA Writer actions

The company is ready for controlled linking, achievement, statistics and mailbox tests. Use the existing [coordination thread](https://github.com/mieczdj-bit/RoadTripArcade/issues/2). Start with `service.auth-check.v1` using a fresh Google service ID token from the attached production runtime and the exact audience in the manifest. Expect HTTP 200 and `{version:1,authorized:true,product:"rta"}`. Report only redacted claim checks and status.

Use separate company and RTA user sessions. Verify challenge/completion against the immutable RTA product UID, isolation between two authorized accounts, repeated and concurrent achievement/statistic events, actual central balance and mailbox claim replay. Use verified gameplay evidence and stable event IDs. No guest backfill. Enable the RTA-side integration gate only under RTA's own deployment authority.

Provide the reviewer’s verified product binding through the approved secure channel. Confirm Play Developer API access, store ownership verification, restoration and refund reconciliation, and Play-signed package/certificate and launch attestation evidence. Keep external reviewer distribution pending secure credential rotation. The intended package is `com.lovelysirendigital.roadtriparcade`; preserve the legacy registration. Play-installed acceptance and final AAB distribution remain RTA responsibilities.

## Family enrollment

The Executive Producer must supply four approved email identities privately, with whether each already has an RTA Google account. Do not send passwords or tokens. Reuse existing company identities after checking ownership. The operator may review a private JSON file containing `projectId`, `approvalReference` (`LSD-RELEASE-015`), `expiresAt` (no more than 24 hours ahead), and `emails` (four distinct addresses).

Run `node scripts/prepare-release-015-family.mjs <private-file>` for review, then repeat with `--apply` to create only email-scoped permits for new identities. The script creates no accounts. Before opening a signup window, verify the deployed before-create trigger, provider restrictions and exact permits. Use the existing guarded signup procedure with an independent automatic close and a negative unapproved-signup test. Close immediately after enrollment or on failure. Each new player uses https://account.lovelysirendigital.com/account/sign-in.html, chooses their own Google identity, supplies genuine adult eligibility and accepts current policies. Verify repeat login retains the same company identity. Linking to RTA requires its separate authenticated proof.

## Reviewer and Play activation

Once the RTA binding is verified, use the existing scoped reviewer grant procedure with the verified product UID, matching company identity, only `base-content` / `rta.base-content` and `theme-holiday` / `rta.theme-holiday`, and a bounded expiry. The grant must be checked online and revocable. It creates no purchase. Enable the reviewer and purchase gates only after their evidence is verified and the scoped configuration is reviewed. No real-charge purchases or public distribution are authorized.

## Rollback

Protected snapshots and source archives remain outside Git in the operator’s restricted release directory. The recorded baseline is API revision `lovelysirencompanyidentityapi-00015-cex`, source SHA-256 `2cb7a970aa6694f038dddd4a71fe77b28139f307d44a41e96a49dbc133eb8971`.

Set `LSD_015_PRIVATE_DIR` to that protected directory and verify the current revision and controls. Run `node scripts/activate-release-015.mjs --rollback` from the repository root. It checks drift, disables the created feature/link controls and restores the baseline source and environment. It preserves customer data, ledgers and audits. If controls have changed, stop and review the changes before restoration. The disabled purchase mapping can be removed with `node scripts/prepare-release-015-purchases.mjs --rollback` if unchanged.

To restore the previous customer Hosting version, run `node scripts/deploy-release-015-art.mjs --rollback` with the same protected directory. To undo the OAuth change, inspect the current Google provider safelist and remove only the RTA Web client added here, preserving every other entry and the primary client. If only the error-translation repair must be reverted, use `node scripts/repair-release-015-denial.mjs --rollback` first.
