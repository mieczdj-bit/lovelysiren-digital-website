# Release 011B Customer Account Experience

## Deployment

Public website main commit 9a0349558ec566f567f5f03f8158659a664fcd04.
Account Hosting version 2821aa48ff40a88f. The previous version
c9113bf60e283779 remains the rollback checkpoint.
Only website files changed. Company backend, IAM, OAuth, account records,
signup controls and RTA configuration were unchanged.

- [Public website](https://lovelysirendigital.com/)
- [My Account](https://account.lovelysirendigital.com/account/)
- [Account Settings](https://account.lovelysirendigital.com/account/settings.html)

The account site reads existing customer APIs. The public site uses an
account-origin frame to receive only the menu name and avatar identifier.
Messages are checked against the exact origin, frame and random nonce.
Firebase tokens stay on the account origin and are sent to the company API
in the Authorization header. No tokens are placed in URLs or messages.
Account state is cleared on sign-out, account changes and page hiding.
Existing account controls continue to determine access.

## Verification

- 165 automated tests passed.
- Browser fixture tests passed for desktop, mobile, empty states, switching,
  sign-out and rejected cross-origin messages.
- The local Firebase Auth emulator passed cross-origin menu synchronization,
  switching, sign-out and cleanup after an API rejects a session.
- Live signed-out checks passed for the account home, settings, sign-in,
  public home and support pages, with no browser page errors.
- Live authenticated production acceptance remains to be performed with the
  Executive Producer's own session. Sign in from the public home, check the
  name and avatar menu, open My Account and each destination, then sign out
  from the public menu and confirm the account tab clears. Repeat with the
  other approved customer account and verify no previous data remains.

Screenshots in artifacts/release-011b/ include live signed-out pages and
clearly named local fixture screenshots. Fixture names and balances are
synthetic. No production account data was captured.

## Username correction

The current backend allocates a technical Siren_ company username and a
generated Player_ display name. The website suppresses those generated
values and displays a chosen customer name when available. Otherwise it
shows “LovelySiren member” until the naming change is approved and deployed.
The permanent company ID remains unchanged.

The [RTA convention request](https://github.com/mieczdj-bit/RoadTripArcade/issues/2#issuecomment-7892214242)
is awaiting confirmation of the format and collision rules. The dry-run
planner in staging/customer-experience-011b/username-plan.mjs requires an
approved generator and checks collisions. It preserves existing display names
unless there is explicit evidence they were generated.

The eventual backend change needs separate deployment review. Allocate and
reserve the new username transactionally, retain the old username as an
alias, update lookup and deletion behavior for aliases, and preserve every
company ID and product link. Review ambiguous display names individually.
Do not execute the planner against live records or infer a customer's intent
from the name pattern alone.

## Remaining integration

RTA trusted synchronization, premium reviewer entitlements and purchase
integration remain gated under Release 010. Mailbox availability continues
to depend on existing server authorization. No new backend gates were enabled.

## Rebuild and rollback

Build with scripts/build-experience-011b.mjs and the approved private
configuration supplied outside Git. Run node tests/customer-experience-011b.mjs,
node tests/emulator-experience-011b.mjs, and npm test.
The emulator test uses only the local demo project.

The public website can be reverted by reverting the public commit on main.
For the account site, restore the Hosting version identified above using the
existing Hosting release procedure. No backend rollback is needed.
