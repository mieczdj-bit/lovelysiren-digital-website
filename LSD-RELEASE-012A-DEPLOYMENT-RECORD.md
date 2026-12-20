# Release 012A deployment record

## Outcome

The company identity API is active at
`lovelysirencompanyidentityapi-00009-nuw`. Customer mailbox authorization
is enabled in mode `self-mailbox-v1`, reference `LSD-RELEASE-012A`.
Website achievement authorization remains disabled. All other environment
settings and the runtime identity match the saved baseline.

## Preflight

The existing company API identity was enabled. The expanded project allow
analysis completed and the existing custom role included Firestore get,
list, create and update. No project deny or principal boundary policies were
returned. The operator had the required deployment permissions. A
project-scoped budget had notifications at 50%, 90% and 100%. No IAM grants
were changed. The original source archive and environment were retained
outside Git.

## Deployment and rollback

- `00006-kug` activated both approved authorizations.
- Review found the website endpoint accepts an authenticated caller's
  asserted event without server-side evidence of the qualifying action.
  A valid caller could claim a page event directly. This was a source review
  finding, not a live exploit against a customer account.
- The first rollback, `00007-fem`, restored the environment but the
  downloaded source still matched the candidate. A fresh upload of the
  saved baseline produced `00008-wev`. The downloaded archive matched the
  original byte for byte and the environment and identity were restored.
- The independent mailbox authorization was then deployed at
  `00009-nuw`. Its downloaded source matched the reviewed candidate archive.
  The website award flag remains unset. No new website achievement records
  appeared in the read-only count after rollback.

## Verification

Live mailbox and mail-action endpoints rejected signed-out requests and
invalid tokens with HTTP 401, and untrusted origins with HTTP 403.
The reviewed candidate passed local isolated tests for concurrent claims,
read status, protected removal, award deduplication and account deletion.
The live catalog had no published mail at preflight. Positive live mailbox
claims, cross-account isolation and website display acceptance still need
a separately authorized disposable account and a targeted test message.
No permanent account was used for destructive testing.

## Remaining approval

Review a revised website action contract before enabling awards. Bind
sign-in awards to recent authentication and page awards to server-side
delivery of the relevant authenticated content. A browser page view alone
cannot be independently attested. Confirm that the server-observed action
meets the approved achievement rule before deployment. Keep ledger history
intact during any rollback.

Public registration, RTA OAuth, trusted callers, purchases and reviewer
access were unchanged.
