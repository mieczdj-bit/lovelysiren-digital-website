# Release 009 implementation and verification

## Scope and status

Release 009 extends Release 008 with independent password registration, shared initialization, secure provider linking and customer portal flows. All changes are local preparation. No production provisioning, deployment, Firebase configuration, RTA infrastructure, billing or public registration changes were applied.

The company project remains authoritative. Existing Google identities retain their anchors and permanent IDs. Password-first identities use a UID-derived anchor. Initialization writes private personal data, consent, unique username and initial avatar inventory transactionally. Linking preserves ownership. Account deletion, suspension, consent renewal and purchase restoration retain the existing server controls.

## Verification

The full company unit suite passed 121 of 121 tests. Run npm test to reproduce. The isolated Auth emulator test is tests/universal-auth-009.emulator.mjs using firebase.release-009.emulators.json and a demo project. One case passed and one was skipped for the emulator limitation. Password verification, reset, cross-device sign-in and password-to-Google linking passed. The Google-first password linking case is skipped when the emulator rejects same-email linking. Live controlled verification remains required. Google documents the authenticated accounts:signUp flow for email enumeration protection at https://docs.cloud.google.com/identity-platform/docs/admin/email-enumeration-protection . The REST reference is https://firebase.google.com/docs/reference/rest/auth/ .

The company bundle and portal assets were built using isolated synthetic configuration. No live email, Google subject verification, MFA enrollment, Play purchase, native device or deployment acceptance was performed. See the [acceptance matrix](LSD-RELEASE-009-ACCEPTANCE-MATRIX.md), [authentication contract](contracts/company-authentication-009.md) and [RTA handoff](contracts/rta-native-handoff-009.md).

## Deployment configuration for review

1. Review the company project Auth providers, authorized domains, email templates, delivery, password policy and email enumeration protection. Keep public signup disabled. Google controlled enrollment requires an approved subject permit. The password endpoint accepts only email-bound, expiring controlled invitations. Firebase Admin creation is restricted to the server.
2. Review the API runtime identity permissions for Auth user creation and existing user verification. Review Firestore access to registrationInvitations, pendingCompanyRegistrations, companyUidTestPermits, companyPrivateProfiles, providerLinkGrants, providerLinkAudit, registrationRateLimits and policyAcceptances. Keep guard, admin and public identities separate. No IAM changes are applied here.
3. Review retention and cleanup for pending registrations, invitations, rate counters and link grants. Pending verification expires after 24 hours. Reconcile orphaned Auth users through an approved recovery procedure. Do not delete the permanent player. Configure retention only after approval.
4. Review scoped activation of BASIC_IDENTITY_ENABLED, COMPANY_IDENTITY_ENABLED, COMPANY_LIFECYCLE_ENABLED, COMPANY_FEATURES_ENABLED, COMPANY_LINKS_ENABLED, PURCHASE_LINKS_ENABLED and COMPANY_PORTAL_ENABLED. Validate required origins, approved published policy versions and hashes, service audience and exact RTA caller identity. Keep COMPANY_PUBLIC_ENROLLMENT_ENABLED false and retain controlled-test database mode. Administrator activation remains a separate approval with SMS MFA.
5. Review the private, uncommitted configuration and invitation drafts. Run node scripts/review-release-009.mjs with the private draft path to identify missing review evidence. They are review-only and may expire. Apply permits and runtime changes only after explicit approval, using the approved deployment procedure. Do not commit private configuration or credentials.

## CPO decisions and manual actions

Approve or revise the scoped company deployment and controlled enrollment plan after reviewing configuration. Confirm the approved policies and age/privacy treatment, retention and recovery handling, and password-first membership presentation with the Producer. Authorize separate disposable deletion and reviewer identities. The reviewer can use a dedicated verified email/password identity without a separate Google account. Supply a working dedicated inbox and share credentials securely through the Play Console review process. Review access expiry and renewal before submission.

For the permanent player and sole administrator, complete the respective approved Google subject verification sessions independently. No subject is considered verified until the user completes the Google flow and the resulting evidence is reviewed. Administrator bootstrap retains mandatory SMS MFA and separate server authorization. After approval, run the controlled acceptance matrix and collect evidence before considering public enrollment.

## Remaining blockers

Live deployment, provider configuration, service IAM and allowlist approval, published policy evidence, test identity provisioning, Google subject verification, actual email delivery and native RTA integration remain pending. Google-first password linking needs live controlled verification. RTA Producer and Writer must review the revised contract and provide service identity, Android configuration requirements and product definitions. Public enrollment needs a separately approved abuse-protected Google signup design and activation review.
