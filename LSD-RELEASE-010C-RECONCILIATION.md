# Release 010C — Integration readiness and workstation reconciliation

## Baseline and conflict decisions

Integration starts from backend 6c1eb7c84be8e3dfc46ae38f7f33e615ffc39cc2 and merges
customer 07daccdd1d7dedd796d78c0f5b9d7535bc6c23fb. Both original branches remain
unchanged. Public HTML, navigation, legal and SEO files retain main
2035ccfbb242e9587cd1116cd4e39bc3a3b8091c. Customer Hosting source and backend
source remain separately deployable artifacts; this merge does not deploy either.

The eight conflicts were reviewed individually.

- company-entry retains scoped customer activity and capabilities and adds the
  separately gated trusted product launch route.
- company-lifecycle retains protected-role checks, deletion recovery and disposable
  cleanup, adds a pre-Auth-deletion protection recheck, and removes RTA launch
  records with the product link.
- company-principal, customer-registration and universal-identity retain the
  deployed disposable acceptance permit and fresh Google re-enrollment behavior.
- customer-ecosystem-read retains the verified launch catalog and conservative
  missing-balance handling. The website branch's unverified inventory shortcut
  was not adopted.
- the two conflicting tests retain the backend's identity and catalog safeguards.
- Historical tests now compare public pages to the current main checkpoint,
  use the branded reset return URL, and include the public navigation assets in
  the isolated static review allowlist.

## Security acceptance

The live Firebase Rules API returned release
projects/lovelysirendigital-4efeb/releases/cloud.firestore pointing to ruleset
009af534-c3a3-4c1e-b7a5-1d696f50ae72. Its source matches
deployment/company-024/firestore.rules after newline normalization. This is a
deny-all client ruleset. The isolated emulator loads that exact file.
tests/company-firestore-rules-010c.mjs exercises unauthenticated and two
synthetic authenticated users against seven paths, including rewards,
achievements, purchases, avatar ownership and administrator permissions.
All direct reads and writes were denied; privileged SDK access succeeded.
Backend authorization and isolation are additionally covered by the Node suite.
This does not prove deployed IAM or a real administrator's live session.

## RTA handoff

See the existing 010B mapping and reconciliation, RTA issues 1 and 2, and the
010C replies. Source uses com.lovelysirendigital.roadtriparcade. The actual
Play-signed certificate, selected release Firebase app and generated audience
still require Play Console/artifact evidence. Both registrations are preserved.
Runtime service principal and numeric subject, token freshness and invocation
evidence remain unverified. The audience is the company identity API listed in
the 010B report. No OAuth safelist, IAM or production gate was changed.

The local product.launch.v1 route requires a trusted caller and enabled feature
and link controls, active identity, matching one-to-one ownership and product
link. It records an idempotent launch for ten RTA avatars. Actual installed-app
attestation must be verified by the RTA backend before calling it. Do not
enable it on a client assertion. The company API and RTA adapter must be
jointly acceptance-tested using separate Firebase tokens and stable event IDs.

The existing 010B mapping covers 18 achievements, stat aliases, ten badges,
Base and Holiday SKU aliases and scoped online reviewer grants. Non-additive
statistics require authoritative deduplication. Company username remains
immutable and distinct from display name; the proposed correction planner is
read-only pending an approved naming convention. No customer names were changed.

## Activation checkpoint

Obtain Executive Producer approval for the exact Web OAuth safelist addition
after capturing existing provider settings, attached RTA runtime principal
and audience, approved catalog/aliases, trusted caller allowlist, scoped
reviewer grant, product-link and feature controls, and separately verified
Play purchase/restore integration. Keep public enrollment disabled. No
permission grants, billing, production writes or deployment are included here.

Use only disposable approved accounts for controlled Play-signed testing.
Exercise same identity on two devices, explicit linking and conflicts, switching,
one-time achievement/Pearl awards, ten avatar unlocks, statistics, reviewer
expiry/ordinary-user denial, purchase/restore/refund, and duplicate retries.
Preserve administrator, permanent player and reviewer histories.

## Workstation and rollback

Node 22 and pnpm 11.25.0, locked functions dependencies, Java 21, Firebase CLI,
Chrome and Google Cloud SDK are available. Use the Node 22 runtime explicitly
when the system Node is 26. GitHub CLI is optional; the GitHub connector handles
issue coordination. Cloud SDK is installed and version-verified, with no new
Cloud SDK login or IAM grant made.

Retain private source archives and environment snapshots for identity revision
00012-sup and guard 00004-wih, Hosting 969564426913ab2a and prior
0416f12bc6782dbe, and the existing admin Hosting release f535d80767a0999e.
Store them in approved encrypted storage outside Git. Capture current provider
configuration, service identity, environment and Hosting rollback references
before any authorized deployment. Never copy credentials into Git or chat.
The original release artifacts and original branches remain the rollback
references. Restore source and environment together, verify the deployed
archive and gates, and preserve identity tombstones and reward ledgers.

No production deployment, RTA source modification, customer mutation, billing
change, IAM grant or OAuth modification was performed.
