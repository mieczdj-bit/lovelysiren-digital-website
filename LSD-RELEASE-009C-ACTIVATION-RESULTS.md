# Release 009C activation results

## Deployment

The Executive Producer approved commit `477a6230b971f5262c74323b4eae9c57e82c988d`. On 20 December 2026, the company functions and isolated account Hosting site were deployed to `lovelysirendigital-4efeb`. The public website and admin Hosting site were unchanged. No RTA configuration or OAuth settings were changed.

| Function | Ready revision |
| --- | --- |
| Company identity API | `lovelysirencompanyidentityapi-00003-vaw` |
| Before-create guard | `lovelysirencompanybeforecreate-00003-tat` |
| Company admin API | `lovelysirencompanyadminapi-00003-nab` |
| Public read API | `lovelysirenpublicreadapi-00003-fah` |

The account Hosting release is `sites/lovelysiren-account/versions/8dccae666a7d130c`. The admin Hosting release remained `sites/lovelysiren-admin/versions/530418fd27251692`.

## Acceptance

- All 137 local tests passed before deployment.
- The designated administrator retained the existing Google identity and SMS factor. The single administrator role became permanent. A fresh successful login was recorded after promotion, with session expiration and revocation still enforced.
- The designated Google player registered through the customer website. The company identity and username were allocated normally, and the account has no administrator role. The admin denial was recorded in the audit log.
- The designated reviewer registered through the email/password form, verified the email, and received a separate permanent company identity with no administrator role. Two independent password logins resolved to the same identity. The admin eligibility endpoint returned 403.
- The live guard blocked an unapproved signup during the enrollment window. The watchdog restored `disabledUserSignup=true` after both registrations completed at 16:41 UTC. A subsequent signup probe was denied with `ADMIN_ONLY_OPERATION`. Public enrollment remains disabled.
- Neither account was subjected to deletion testing or artificial purchases, statistics, rewards or achievements. No backend account pre-creation was used.
- **PASS — permanent player cross-device login.** The Executive Producer confirmed successful login on a second device on 20 December 2026.
- **PASS — Google Play reviewer cross-device login.** The Executive Producer confirmed successful login on a second device on 20 December 2026.

## Remaining verification and dependencies

Both cross-device acceptance requirements are closed on Executive Producer confirmation. Independent password sessions also passed locally. Retain the recorded company identities and legitimate history.

Replace the reviewer credential before external distribution. The credential is stored outside Git in a Windows user-bound encrypted file. No credential or invitation is included in this record.

RTA linking, trusted authorization and premium reviewer access remain disabled pending separate RTA Writer confirmation and approval. The reviewer account has no artificial purchase entitlement.

## Rollback checkpoint

The private activation snapshot contains the previous function configuration and Hosting version. The pre-activation account Hosting version was `sites/lovelysiren-account/versions/87bdc742309b0f7c`. Signup is closed. If rollback is needed, follow the private Release 009B restoration procedure with the captured 009C preflight revisions and restore the account Hosting version. Preserve both customer identities and audit history. Disable affected authorization and revoke sessions only under the approved scoped rollback.
