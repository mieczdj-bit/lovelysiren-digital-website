# LSD-ARCH-001 verification and release procedure

Node 22 regression passed 184 of 184 tests. The local browser ran the actual Settings template and entry point with simulated Auth and API. It confirmed the Save POST, success state and reload readback. The isolated Firestore test confirmed link conflict denial, active recognition, account isolation, revocation, a name update visible through the game-facing profile response, consent enforcement, and link removal on membership deletion. The synthetic purchase ledger remained intact after deletion. RTA device and storefront acceptance are separate.

The live Android incident showed no update POST in company logs. The exact client-side exception and production persistence remain unverified. The Settings change waits for restored authentication and gives save-specific feedback. It does not change server authorization or policy requirements.

After separate approval, capture the current account Hosting version, public Pages commit and company API archive. Build an account Hosting candidate from the current production baseline, overlaying the verified Settings handler while preserving current registration, navigation and other production overlays. Run the Settings browser check against that candidate, then test Android Save, reload and linked RTA refresh with an authorized eligible account. Publish the separate Music Wheel copy change from current public main. Roll back the Settings or public copy release by restoring its respective prior Hosting version or Pages commit.

The recognition API is additive and uses existing reciprocal links and verified ledger records. No schema migration or ownership backfill is required for this endpoint. Verify the query and deployed rules on staging. Keep the production purchase control unchanged unless explicitly approved. After approval, use a scoped API release, verify denial and link isolation, and restore the prior API archive and gate state on failure. No production state changed during this pass.

## Local release candidates

Private directory: C:\Users\miecz\.codex\private-releases\lsd-arch-001. Account Hosting baseline is 32505bbd1a60d77d and API baseline is 00026-lip. The capture script uses read-only operations and saves the exact baseline before replacing the single Settings handler. The API ZIP starts from the downloaded production archive and changes only the entry point and recognition module. Runtime flags are outside the archive. The public patch is based on main d63877c.

| Artifact | SHA-256 |
| --- | --- |
| controlled.js | 83BBE6D94E94485755CFE2BE03FBA2B57DDAF92E6E23BB7720D81473AD308E2D |
| api-candidate.zip | 97466D033355090D3A0B9442F54B2EA1284979423EECF11D0DC0903C5870FF1E |
| music-wheel.patch | 21A974A4CEE9BC8EF3C6248225C8FFBE6374746D7D4DDE5FA063B9AA3C6EE8EE |

The captured Settings HTML and exact candidate handler passed Chromium POST and reload checks with simulated Auth, API and navigation visibility. The isolated Firestore query passed with the company rules configuration. The production field-override list for verifiedPurchaseLinks was empty. The query uses equality filters and a limit, with no custom sort. Staging should still verify index serving in the managed database.

## Approved deployment procedure

1. Run scripts/capture-arch-001-candidate.mjs with LSD_ARCH_PRIVATE_DIR set to a new private folder and compare live revision, Hosting version and baseline hashes before using the reviewed files.
2. Hosting uses the clone/populate/finalize/release sequence in scripts/deploy-release-018-email-registration.mjs with only /account/controlled.js as the upload target. The historical script itself is tied to Release 018, so do not run its apply mode for this release. Compare the cloned config and file inventory before releasing. Roll back by creating a release on sites/lovelysiren-account using version 32505bbd1a60d77d after confirming no intervening release.
3. API uses the source-only generateUploadUrl, PUT, and PATCH with updateMask=buildConfig.source sequence used in that same script. Submit api-candidate.zip. Verify the full environment map and runtime identity against api-baseline.json. Roll back with the same source-only operation and api-baseline.zip, after a revision drift check.
4. From a clean checkout of current main, run git apply --check on music-wheel.patch, then git apply, review the one-file diff, commit and push only after public website approval. Roll back with git revert of that commit.
5. Verify Settings with an authorized Android session and verify the linked game refresh. Keep recognition separate from independent RTA commerce.
