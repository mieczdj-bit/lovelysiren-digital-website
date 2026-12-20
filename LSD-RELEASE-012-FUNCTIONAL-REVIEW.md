# Release 012 functional review

## Deployment boundary

The current company identity revision is `lovelysirencompanyidentityapi-00005-woq`.
The candidate updates only the company identity API source. No production
backend deployment, IAM grant, signup change, RTA change or account mutation
was performed in this release. The three existing accounts remain intact.

The website is deployed separately. Its new mailbox and achievement actions
remain unavailable until their respective server authorizations are approved
and deployed. Account deletion is displayed only when the server confirms
eligibility. The existing administrator, protected player and reviewer are
excluded by the candidate server check.

## Candidate preparation

Use `node scripts/prepare-release-012.mjs <extracted-00005-source> <new-output-directory>`.
The script checks the four changed baseline files and overlays only
`company-entry.js`, `company-features.js`, `company-lifecycle.js`,
`mailbox-actions.js` and the new `customer-activity-authorization.js`.
Keep the downloaded baseline, deployment archive and runtime configuration
outside Git. The candidate archive prepared for review has SHA-256
`6a83b0098153b053cb1af0c1eaf5f8bf9fcb727a5582b6c9a7406178fa2cc1c4`.
Archive hashes can differ when repackaged.

## Approval requested

Approve a scoped source and environment update of the company identity API and the two
independent authorizations below, subject to checking the current revision,
source, service identity, runtime configuration, budget and rollback source
again immediately before deployment. Preserve all other function settings.

- `COMPANY_CUSTOMER_WEBSITE_ACHIEVEMENTS_ENABLED=true` with
  `customerWebsiteAchievementsAuthorization` in the release configuration,
  containing mode `website-events-v1`, an approval reference and its timestamp
  in milliseconds. This permits authenticated website sign-in, game-page and
  achievements-page events for the existing three catalog entries. The
  default is 15 Pearls per entry, subject to the approved catalog value.
  Records and reward ledger entries are written transactionally and deduplicated.
- `COMPANY_CUSTOMER_MAILBOX_ENABLED=true` with `customerMailboxAuthorization`
  containing mode `self-mailbox-v1`, an approval reference and timestamp.
  This permits authenticated access to eligible published messages and
  read, claim and remove actions. Unclaimed attachments prevent removal.
  Claims use the existing transactional reward ledger.
- The profile response adds deletion eligibility. Server-side deletion rejects
  protected players, reviewers and administrator records. Verify the existing
  API runtime identity can read the necessary Firestore documents and perform
  the existing writes. Stop if any new IAM grant is required.

Keep public enrollment, portal, global features, product links, purchases and
reviewer gates unchanged. Keep RTA OAuth and trusted writes unchanged.
Do not deploy the username correction helper with this candidate.

## Rollback and acceptance

Before updating, retain the current function source reference, revision and
private environment snapshot and verify the isolated Hosting release is
recoverable. If acceptance fails, restore the previous source and exact
environment through a scoped company API update, verify the restored revision
and check existing admin and customer access. Disable the new permissions
first if immediate containment is needed. Preserve the award ledger and
investigate any committed transactions before considering corrections.

Verify authenticated self access and cross-account denial, one award per
approved website event, repeated visits and claims without duplicates, and
mail removal protection. Legacy balances without a trustworthy central
record require review. Test password delivery, reset and full deletion only
with a separately approved disposable account. Never delete the three
operational accounts. Test existing administrator MFA and session controls
without changing privileges.

## Independent findings

- Username generation awaits RTA confirmation of the approved convention.
  The unrouted correction helper requires an approved generator and reference,
  reserves names transactionally, retains the legacy alias and preserves
  chosen display names. Review records without sufficient provenance.
- Basic and Full retain the same ordinary rewards. Full adds a verified
  password sign-in option to the existing identity. No payment is required.
- Public enrollment remains disabled. Adult eligibility and versioned policy
  acceptance are checked server-side. Controlled invitation rate limits and
  authenticated API throttling exist. Public password enrollment and
  abuse controls need separate design, security review and authorization
  before opening signup.
- Administrator source covers mail lifecycle and rewards, release history,
  product registry, catalog management and account restrictions. Live
  authenticated operations and role-specific acceptance remain to be verified
  without making production edits. No administrator permissions were changed.
- Release 010 still requires intended Play package/signing evidence and
  runtime identity/audience and mapping confirmation. Existing OAuth clients
  and RTA gates remain unchanged. See RTA issues 1 and 2.

## Verification

The isolated Auth and Firestore emulator test passed password reset,
disposable registration and deletion, protected administrator denial,
concurrent website award and mailbox claim deduplication, and legacy balance
protection. The scoped unit suite and username helper test passed. These tests
use synthetic local data. Live authenticated award, mailbox and deletion
acceptance requires the approvals above and disposable-account access.
