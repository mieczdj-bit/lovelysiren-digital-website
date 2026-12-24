# LSD Release 017 — Public Google Account Enrollment

## Production result

Public account creation is open through the customer account website:

https://account.lovelysirendigital.com/account/create.html

Customers use a verified Google account, confirm their name and adult eligibility, and accept the published Terms and Privacy Policy. No invitation is required. First-time Google sign-in creates the authentication identity; completing the customer setup creates the permanent LovelySiren account identity through the existing server flow.

The public create page no longer presents the invitation-only email/password registration form. Existing email/password sign-in and recovery remain available. The backend still denies uninvited email/password account creation, including direct Firebase SDK requests. Private reviewer enrollment remains separate.

## Guarded activation

- Company project: `lovelysirendigital-4efeb`.
- Active company API revision: `lovelysirencompanyidentityapi-00023-vah`.
- Customer Hosting version: `sites/lovelysiren-account/versions/dc4866187aa3e225`.
- `COMPANY_PUBLIC_ENROLLMENT_ENABLED=true` under a separate `publicEnrollmentAuthorization` tied to the currently published Terms and Privacy versions.
- `accountControls/basicIdentity` is `production-approved`, with adult and policy approval required.
- Identity Platform client signup is enabled so first-time Google identities can reach the installed before-create guard.
- The before-create guard remains installed. It admits verified Google accounts under the public enrollment authorization and rejects password self-registration.
- Account deletion remains disabled at the Identity Platform level; company account deletion continues through the existing server-controlled lifecycle.
- Existing administrator, identity, ecosystem, mailbox, feature, and RTA link gates were preserved. RTA launch, purchases, reviewer access, public reads, OAuth clients, and other projects were not changed.

The browser still must complete the normal Google sign-in, eligibility, profile, and policy acceptance steps. This release does not create or modify a customer account.

## Verification

- Page returned HTTP 200 and displayed the Google creation action, age requirement, and Terms and Privacy links.
- The deployed page contains no private-invitation or email/password registration form.
- The API revision is active and its public enrollment authorization validates against the published policy versions.
- Identity Platform's before-create hook remains configured, and account deletion remains disabled.
- A direct unauthenticated email/password signup attempt was rejected by the before-create guard with `PERMISSION_DENIED`; no Firebase identity was created.
- A live Google account creation was not performed as a test. The Executive Producer can complete that customer flow at the URL above.
- Focused enrollment, runtime authorization, controlled account, and release configuration checks passed: 14 tests.

## Rollback

The private pre-activation API, Identity Platform, Firestore control, and Hosting snapshots are stored outside Git. The operator script `scripts/activate-public-google-enrollment-017.mjs --rollback` first disables client signup, restores the prior API source and environment, restores the controlled-test enrollment record, and republishes the prior account Hosting version. Enrollment audit records are retained. Any accounts created after activation are preserved and must be reviewed separately; rollback does not delete customer data.

## Scope note

“Public signup” in this release means Google registration. The current email/password registration backend is invitation-based and remains closed to public self-registration. Opening public email/password registration would require a separate implementation and review of that provisioning route.
