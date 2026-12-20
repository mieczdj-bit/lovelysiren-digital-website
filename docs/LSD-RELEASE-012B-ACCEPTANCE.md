# Release 012B disposable account acceptance

## Results

| Check | Result |
| --- | --- |
| Controlled email/password registration and email verification | Passed, Executive Producer |
| Password recovery and replacement-password login | Passed, Executive Producer |
| Website achievements and repeat visit | Passed, awarded once |
| Targeted mailbox and repeat reward claim | Passed, one award and repeat blocked |
| Account deletion and old session/password denial | Passed, Executive Producer |
| Customer deletion completion | Passed, redirects to sign-in |
| Google re-registration using the same email | Passed, Executive Producer |
| New company identity and no inherited rewards | Passed, server-side verification |
| Returning Google sign-in | Passed, Executive Producer; dashboard reopened |

The disposable account was the only account used for destructive testing. The administrator, permanent player and reviewer accounts were preserved. Public signup remained disabled outside the guarded enrollment window and was restored to disabled after Google authentication. The new disposable account has a time-limited access permit.

## Deployment and verification

- Company identity API revision `lovelysirencompanyidentityapi-00012-sup`.
- Before-create guard revision `lovelysirencompanybeforecreate-00004-wih`.
- Customer Hosting version `969564426913ab2a`, with prior version `0416f12bc6782dbe` available for rollback.
- Google enrollment is limited to a verified, approved disposable email permit with a bounded signup window. Normal eligibility, policy acceptance and identity allocation still apply.
- The server verified the old Auth identity is absent, the old company identity is deleted, and the new identity is active and distinct. The new account has zero achievement records and reward transactions, with a confirmed zero Pearl balance.
- Backend suite passed 145 tests. The disposable Auth/Firestore emulator test and the Google setup browser test passed.
- No RTA configuration, public enrollment, purchase settings or administrator privileges were changed.

Deployment rollback restores the prior source for the two functions and the previous Hosting version. Keep signup disabled during rollback. Preserve account deletion tombstones and reward ledger history.
