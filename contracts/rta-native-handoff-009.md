# RTA native integration handoff — Release 009

Status: implementation prepared locally. Producer and Writer review is pending. This extends [Release 008](rta-live-handoff-008.md) and the [company authentication contract](company-authentication-009.md). No RTA infrastructure changes are authorized.

## Transport

Company project lovelysirendigital-4efeb, region us-central1. The deployed function address is https://us-central1-lovelysirendigital-4efeb.cloudfunctions.net/lovelysirenCompanyIdentityApi . The new operations require an approved deployment and configuration. Native clients POST JSON to the base plus /operation, with Authorization: Bearer followed by a fresh company Firebase ID token. Omit Origin and cookies. Browser clients use /api/company/operation on the customer host with the allowed Origin. Native transport never grants service authority.

## User flows

| Operation | Body and behavior |
| --- | --- |
| registration.password.v1 | No token. invitation, email, password, firstName, lastName, birthDate, accepted, termsVersion, privacyVersion. Requires an expiring email-bound approved invitation in controlled mode. Sign in with the supplied password after success. |
| registration.status.v1 / registration.resend.v1 | Empty object with password-provider token. Status returns verification-pending, verification-expired, verified or active. Resend authorizes a Firebase verification email subject to limits. Reload and refresh the token after the email link. |
| identity.basic.v1 | Password registration sends an empty object after verification. Google sends firstName, lastName, birthDate, accepted, termsVersion, privacyVersion. Obtain available Google names and ask for missing information. Recent sign-in required. Returns permanent ID and membership. |
| identity.resolve.v1 | Empty object. Resolves an existing account without creating one. Use after restoring the Firebase session and on account switch. |
| membership.prepare.v1 | accepted, termsVersion, privacyVersion. Recent authentication returns a short-lived grant if Basic. |
| membership.complete.v1 | grant. Reauthenticate with the linked password on the same UID. Google-first users add a password if desired and verify email where required. |
| provider.google-prepare.v1 / provider.google-complete.v1 | Reauthenticate with password, prepare with an empty object, link Google to the same Firebase user, reauthenticate with Google, then complete with grant. Never merge by email. |
| profile.read.v1 / profile.update.v1 | Empty object or displayName respectively. Company username remains permanent. |
| features.profile.v1 / avatar.select.v1 / avatar.standard.v1 | Empty object or avatarId for select and standard claim. |
| product.link.challenge.v1 | product set to rta. Recent user authentication returns the short-lived challenge for the trusted backend. |
| policy.accept.v1 | accepted, termsVersion, privacyVersion for renewed consent. |
| account.delete.v1 | confirm set to true, recent authentication. Use only an approved disposable identity for acceptance. |
| account.delete-resume.v1 | operationId and secret from deletion initiation. Repeat until completed. Protect the recovery secret. |

Password reset uses Firebase sendPasswordResetEmail. Show a neutral response and handle expired action links by requesting another. Restore Firebase auth state before account resolution. Support logout, explicit account switching and optional guest play. Keep guest data local until authenticated linking is approved. Bind queued work to the original company account and suspend it on logout or switch.

Names are 1–80 Unicode letters and marks, spaces, periods, apostrophes or hyphens. Birth date is YYYY-MM-DD and must satisfy the existing adult eligibility rule. Password length is 15–128 characters. Consent versions must match approved published policies. Never log passwords, ID tokens, invitations or grants.

## Trusted backend

Only the RTA backend calls product.link.complete.v1, features.ingest.v1, ecosystem.game.v1, purchase.apply.v1 and purchase.restore.v1. Use a Google-signed service ID token with the configured audience, exact allowlisted service email and numeric subject. The proposed audience is the direct function base above, pending invocation verification. Use keyless credentials. No service tokens or credentials in the Android app.

Payloads and ownership checks remain as documented in Release 008. Product linking sends challenge and verified productUid. Statistics and achievements use stable event IDs and approved definitions. Mail and reward operations use ecosystem.game.v1. Purchases and restoration require fresh trusted Play verification and the existing opaque purchase reference. Preserve ownership and idempotency across retries.

## Errors and recovery

401 sign-in-required or recent-login-required means authenticate again. 403 email-verification-required means complete email verification. 403 not-authorized or registration-denied means stop and check approved enrollment. 404 missing-company-account means offer the controlled registration path. 409 identity-conflict or registration-conflict means stop and use secure account recovery. 428 consent-required means obtain current consent. 429 rate-limited and 503 temporarily-unavailable or not-ready require bounded backoff and status checks. Surface expired verification and request approved recovery. Never silently create a replacement account.

## Writer configuration and acceptance

Follow the [Release 009A OAuth resolution](../LSD-RELEASE-009A-ANDROID-OAUTH.md). Preserve the RTA Android OAuth client and both registrations. The proposed native Google token audience is the RTA Web client, safelisted in company Auth after approval. Keep RTA as the default Firebase configuration and initialize a separate named company Auth instance. Exchange the native Google credential into that instance. Configure company email/password, verification and reset action handling. Confirm provider linking and recent authentication on supported devices.

Provide the backend service email, numeric subject, runtime environment, proposed audience and keyless invocation plan. Supply approved SKU, game, statistic and achievement definitions plus Play verification and refund handling. Coordinate controlled identities, guest linking and cross-device acceptance with the Producer and CPO. No direct company database access is needed.
