# Pass 025 verification and activation

Branch: lsd-ecosystem-integration-025. All changes remain in development. No production deployment, cloud provisioning, billing, or RTA changes were performed.

## Local evidence

Node 22 regression suite passed 95 of 95. Customer portal and admin emulator suites passed. The deletion regression passed with 6,000 synthetic records. The dedicated Firestore emulator test covers Basic and Full reward parity, concurrent website awards and claims, event replay, historical award values, avatar selection, guest visibility, entitlement targeting, scheduling, recall and deletion. Browser checks cover customer and admin layouts at 390, 768 and 1440 pixels. Screenshots are in artifacts/ecosystem-025. Synthetic identities and local MFA simulation were used.

Run with Node 22 and Java installed:

    node --test tests/*.test.js tests/admin-sms.test.mjs
    node scripts/portal-023.cjs --ecosystem
    node scripts/portal-023.cjs
    node scripts/admin-emulators.mjs --test

For screenshots run the customer preview and admin preview separately because the emulators share ports. Run scripts/capture-ecosystem-025.cjs with Node 22 while the customer preview is open, then use --admin while the admin preview is open.

## Activation prerequisites

Obtain Executive Producer approval for billing and deployment, provision isolated company resources and restricted service identities, configure the service caller audience and allowlist, review Firestore indexes and retention, validate Google/SMS MFA in a controlled staging environment, and verify rollback and cost alerts. Keep public enrollment and all activation flags disabled until approved. Emulator results do not establish live IAM or SMS behavior.

## Cost estimate

No cloud resources were activated. Firebase lists one Firestore free database with 50,000 reads, 20,000 writes and 20,000 deletes per day, 1 GiB storage and 10 GiB monthly outbound transfer. Cloud Functions lists a free invocation allowance, with compute, storage and networking also relevant. Small controlled testing can fall within allowances after billing is enabled where required. Actual costs depend on region, traffic, indexes, retention and hosting. Budget alerts are not spending caps. Review current pricing before activation.

Sources: https://firebase.google.com/docs/firestore/pricing and https://firebase.google.com/pricing

## Decisions

Approve provisional achievement names, game-specific definitions and evidence rules, special edition catalog, retention periods and production activation separately. No Pearl redemption or promotions drawing is authorized.

## Pass 026A

The original company Pass 026 directive was not present in the supplied attachments or repository. The available RTA directive was used as integration context and the explicit 026A instructions define this implementation. No RTA source was changed.

Run `node scripts/portal-023.cjs --026a` with Node 22 and Java. The test covers opaque sharing, product authorization, account restrictions, 105-message bulk processing, protected messages, consolidation review and deletion. The full Node suite passed 95/95. The 025 portal and admin suites and 6,000-record deletion test are also rerun for 026A.

The controlled build accepts an optional approved `publicReadEndpoint` in its external configuration. Without it, the share page remains unavailable. The public endpoint and feature gates require separate authorization. No deployment or billing was performed.

Final verification passed the 95 Node tests, 026A and 025 ecosystem emulators, portal and admin emulators, the 6,000-record deletion exercise, and the company 022A emulator. Browser history checks passed at 390, 768 and 1440 pixels. Historical fixtures were updated for mandatory active account records, the five-minute recent-authentication window and disabled avatar redemption.
