# LSD Release 018 — Website Email Registration

## Customer flow

- `account/create.html` opens directly on the LSD email and password creation form. It no longer asks for a private invitation or offers Google setup on that page.
- `account/sign-in.html` shows the LSD email and password fields first, followed by **Continue with Google** for existing Google-linked accounts.
- New website accounts accept the current Terms and Privacy Policy, meet the adult eligibility rule, and verify their email before company identity allocation.
- Google sign-in and Google account enrollment used by the app remain available. RTA projects and OAuth clients were not changed.

## Registration controls

- The website calls the existing exact-origin `registration.prepare.v1` endpoint before Firebase password-account creation. The password is never sent to that endpoint.
- The endpoint requires the existing production public-enrollment gate and matching Release 017 approval reference, current policy versions, adult eligibility, and per-IP/per-email rate limits.
- Firebase `beforeCreate` requires a prepared public-enrollment record with the matching approval reference, policy acceptance, adult eligibility, and unexpired permit. `beforeSignIn` permits only the pending verified-email workflow until enrollment completes.
- The normal authenticated identity initializer allocates the company ID and username after email verification. It consumes the pending record in the same transaction.
- The exact date of birth is checked in memory and is not saved in the temporary enrollment record or customer profile.
- Firebase client signup, the existing blocking function, account deletion restriction, RTA gates, purchase gates, reviewer gates, IAM, and OAuth settings were unchanged.

## Production deployment

- Company API revision: `lovelysirencompanyidentityapi-00025-ven`.
- Account Hosting version: `sites/lovelysiren-account/versions/3e9b84fe9fb29dbd`.
- Hosting paths updated: `/account/create.html`, `/account/sign-in.html`, and `/account/controlled.js` only.
- Hosting configuration was cloned and preserved. The source update preserved the existing function service account and environment.
- Previous function source and Hosting version are retained outside Git in the protected Release 018 workstation directory for rollback.

## Verification

- Live create page contains the email/password form and no invitation field.
- Live sign-in page places the email/password form before Google sign-in.
- Live unauthenticated minor-registration request returned HTTP 403. This did not create an Auth user or company identity.
- Live Firebase config confirms client signup remains enabled, the before-create guard remains installed, and account deletion remains disabled.
- Focused Release 018 and related enrollment tests passed: 8/8. `git diff --check` passed.
- A positive live account creation was not run because it would create a real customer account. The Executive Producer can now validate by opening the customer-facing Create Account link and completing registration with an account they intend to keep.
