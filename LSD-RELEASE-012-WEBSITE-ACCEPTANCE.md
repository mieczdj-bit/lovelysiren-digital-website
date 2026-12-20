# Release 012 website acceptance

The accepted customer design is preserved. The account Hosting release
`6f7e8c10cb980cd8` contains the scoped dashboard, account settings,
session bridge and password recovery changes. The prior Hosting version
`065aeced3e4aabcd` is the rollback checkpoint. The public navigation
update was pushed to main at `2035ccfbb242e9587cd1116cd4e39bc3a3b8091c`.

## Live checks

- The public account navigation script contains the game-page bridge event.
- The account dashboard, navigation and bridge match the built files.
- Sign-in, settings and password recovery pages returned HTTP 200.
- A signed-out Chrome smoke test passed without page errors.
- The password reset adapter now requests the branded sign-in return URL.
  The domain was already authorized in the company Firebase project.

## Remaining acceptance

The account dashboard uses the new narrowly scoped mailbox and website
achievement endpoints when the backend is approved and deployed. The
current production backend does not yet authorize these operations.
Account deletion is shown only when the server returns eligibility.
The three operational accounts were not used for destructive tests.

An isolated Auth and Firestore emulator test passed reset, registration,
deletion, protected-account denial and duplicate award and claim checks.
The mailbox browser fixture also passed. Live reset email delivery and
deletion require a separately approved disposable account.

Backend preparation and the exact approval scope are in
[Release 012 functional review](https://github.com/mieczdj-bit/lovelysiren-digital-website/blob/988d69eb7217b2fa428c5c13a9c0de0f9fcb80a1/LSD-RELEASE-012-FUNCTIONAL-REVIEW.md).
