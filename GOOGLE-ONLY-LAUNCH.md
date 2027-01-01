# Google-only website launch candidate

This branch starts from public main d63877c. Existing Company membership implementation remains on codex/lsd-arch-001 at254b98e and its historical predecessors. Production Company records, configurations and deployment are preserved. This candidate has not been published.

## Implemented behavior

The hosted account entry shows Google sign-in, minimal own Google name/email state and Sign Out. Firebase authentication restoration survives reload. Only a Google-authenticated session is accepted for this page. A cached password-authenticated session is asked to continue with Google. Google-derived values use textContent. No Firebase UID, token, credentials or membership identity is displayed or transmitted to a game. The page creates no Company membership and makes no Company identity, enrollment, profile, link, reward, purchase, or Firestore calls.

Eight historical customer page entry points are replaced locally by the same simple Google page (session-bridge.html is inert). Five obsolete account scripts become inert in the candidate, and three new Google static files provide the entry. The public account menu links to Google sign-in directly, with no cross-origin session bridge or game-page awards. Public design, product content, support and legal files remain intact. Public account footer/menu labels are updated on nonlegal pages. Necessary privacy, Terms and account/data-deletion links and the approved privacy contact remain available.

No address, telephone, date of birth or legal-name collection is introduced. No password enrollment, membership upgrade, cross-game profile/avatar/achievement/Pearl/mailbox or purchase recognition is in this active launch flow. Historical data is retained.

## Candidate and tests

Private directory: C:\Users\miecz\.codex\private-releases\lsd-google-only-launch
Hosting baseline: sites/lovelysiren-account/versions/aeed69b49871e4d0.
The private baseline includes full existing config and file inventory. candidate-manifest.json enumerates all16 exact static paths and their hashes. None is an admin path.

| Artifact | SHA-256 |
| --- | --- |
| google-only-hosting-candidate.zip | dec6c450f55685067c8266cef8ef1425eae2e349eb07c3c5b3900181866e34ff |
| candidate-manifest.json | c03019e34405d4b9e83f232d0f1248d28c1b992ddcc58020b80f8d81350e2d12 |
| public-google-navigation.patch | 05c182ac5738d448e3b83df3c45ad65d098abec0db305f38d968d1af0795f86a |

Passed Google adapter fixture checks for signed-out, Google-only provider enforcement, own-only projection, failed auth read and account selection. The exact shipped DOM controller and HTML passed Chromium375px/1440px sign-in/sign-out/reload, popup/network feedback, HTML-injection safety, all retired page entries, no password/eligibility forms, public menu and no iframe. Tests monitored requests and observed no application membership/commerce endpoint requests. The synthetic adapter supplied Auth responses. No real Google login/user creation, existing user mutation or production data access was used.

Read-only preflight passed candidate hashes, account-only overlay paths, current public main, Hosting version/config/full inventory and Google mark availability. Package lock is committed. Run npm ci, then npm test with CHROME_PATH set to installed Chrome. The build requires GOOGLE_LAUNCH_PRIVATE_DIR pointing outside Git and firebase-public.json containing the existing registered Firebase browser config. The template is launch/firebase-public.example.json. Browser config is public; Firebase CLI refresh credentials remain in the local CLI store and are never packaged. Inventory/build and verify scripts require the existing globally installed authenticated Firebase CLI. Source builds do not require Company application secrets.

## Existing infrastructure and costs

The candidate adds static files and uses the existing Firebase Google provider. Read-only inventory showed four existing Company functions (identity, admin, public read and before-create), all ACTIVE with zero minimum instances. They are retained. Existing Firestore, Hosting, Auth, logs, artifacts and current billing configuration also remain. Google authentication may still invoke the currently installed Auth blocking hook, which is existing infrastructure. No membership is created by this candidate. This pass does not establish a zero-dollar project bill or remove retained storage/usage charges. Any later shutdown or auth-hook change requires its own reviewed scope so existing records and administrator access can be preserved.

## Review and deployment prerequisites

Before publication, the Producer should review existing Website Privacy, Terms and deletion instructions against the reduced Google-only functionality. Published legal wording and version/hash records were not changed here. In particular, historical membership rights remain relevant to retained data, while the new page no longer offers its former self-service settings/deletion interface. Existing deletion instructions and Privacy contact remain accessible. No replacement policy or effective date is invented.

After separate publication approval:
1. Re-run npm run verify against the reviewed private manifest. Stop on source artifact, main, Hosting version/config/inventory or Google-mark drift.
2. Clone the pinned account Hosting version, keep its full configuration unchanged, and overlay exactly the16 paths from candidate-manifest.json. Preserve every other file and all /admin/ and legal paths. Verify finalized config and inventory against baseline plus those targets, and recheck the currently serving version before release. Record new version and verify served hashes.
3. From a clean branch of the pinned public main, apply public-google-navigation.patch, inspect the scoped navigation/footer-only changes, and publish through the existing Pages process after approval. Preserve existing legal bytes. No Company development branch is merged into main.
4. Verify signed-out pages, ordinary Google login/out and reload using an authorized user after approval. Verify a first-time Google identity can authenticate through the existing provider/blocking hook without membership setup. No Company endpoint should be invoked. Check Terms/privacy/data request links. RTA commerce remains independent.
5. Roll back the public patch by reverting its exact commit. Roll back account Hosting by releasing prior version aeed69b49871e4d0 only if the newly published reviewed version still serves. Verify restored hashes/config. No data migration, deletion, Auth/provider/IAM/rules/gate changes or backend deployment is part of this procedure.

Remaining live acceptance is real Google provider/blocking-hook behavior and publication/legal review. No candidate code fault remains in the tested synthetic flows. No public issue comment was posted for this private scope decision.
