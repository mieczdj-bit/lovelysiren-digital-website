# Company authentication contract — Release 009

Status: local implementation for review. Release 008 remains the baseline for ecosystem and lifecycle contracts. Production provisioning and deployment require explicit approval.

## Identity and ownership

The company Firebase project is the authority. Verify ID tokens with revocation checks, exact issuer and audience, non-tenant scope, enabled user and verified email. Only Google and password providers are accepted. Sensitive initialization, provider linking, membership changes and deletion require recent authentication within five minutes.

Both methods initialize through identity.basic.v1. A transaction allocates the permanent lsid UUID, unique company username, random editable Player display name, private personal profile, current policy consent and initial standard avatar inventory. Retries resolve the existing UID and do not repeat initialization. Existing Google accounts retain their Google subject anchor. Password-first accounts retain a Firebase UID-derived anchor after linking. Email equality never merges accounts.

## Registration and verification

For controlled password enrollment, an approved, expiring invitation is bound to the normalized email hash. POST registration.password.v1 with invitation, email, password, firstName, lastName, birthDate, accepted, termsVersion and privacyVersion. The server creates an unverified Firebase user and a pending registration. Passwords are handled by Firebase Auth and are never written to company records. The client signs in, requests registration.resend.v1 and sends Firebase verification mail. Registration is pending for 24 hours. After the verification link, reload the user, refresh the ID token, check registration.status.v1 and call identity.basic.v1 with an empty object. Expired pending registrations require a newly authorized recovery process. No protected access is granted while unverified.

Names accept 1–80 Unicode letters and marks, spaces, periods, apostrophes and hyphens. Date of birth uses YYYY-MM-DD and the existing UTC adult eligibility rule. Passwords require 15–128 characters. Consent must match the approved published terms and privacy versions. Registration is limited to 20 attempts per IP per ten minutes. Resend is limited to one per minute and five per hour per pending account. Firebase mail quotas and abuse controls also apply.

For Google, sign in to the company project, obtain available verified Google profile names, collect missing names and date of birth, and record policy acceptance. Call identity.basic.v1 with firstName, lastName, birthDate, accepted, termsVersion and privacyVersion. Google does not supply the required birth date. Controlled Google enrollment uses an approved subject permit and the existing bootstrap process. Public Firebase signup remains closed.

## Linking and membership

For password-first linking, reauthenticate with the existing password, call provider.google-prepare.v1 with an empty object, link Google to that same Firebase user, reauthenticate with Google, then call provider.google-complete.v1 with the short-lived grant. The server checks the same UID, permanent identity, Google subject and existing bindings. Conflicting subjects fail closed. Resolve an existing-account conflict by signing into the owning account and using approved recovery. Never automatically merge or transfer ownership by email.

For Google-first password linking, prepare the existing membership grant with recent Google authentication and current consent. Add the password credential to the same Firebase user, verify the email if required, reauthenticate with password and submit membership.complete.v1 with the grant. The web client uses the Identity Platform accounts:signUp endpoint with the current ID token for the protected-email linking flow. Confirm the UID before continuing. See the Google email enumeration protection guidance linked in the verification report. A separate password is optional for Google sign-in.

Basic and Full retain existing membership semantics. Password-first registration starts Basic and can explicitly prepare and complete the existing upgrade. No benefits or eligibility are redefined. Producer review is needed for the password-first upgrade presentation and for any future change to membership eligibility.

## Lifecycle

Restore Firebase sessions before resolving company identity. Resolve on each account switch and keep local work bound to the original identity. Suspension, restrictions, consent renewal, deletion and purchase restoration remain enforced by the existing server lifecycle and trusted backend contracts. Provider changes do not transfer entitlements or statistics. Guest gameplay stays local until explicit, authenticated product linking. Company deletion requires recent authentication and durable completion. RTA-only deletion preserves the company account. Controlled permanent players are protected from destructive acceptance tests.
