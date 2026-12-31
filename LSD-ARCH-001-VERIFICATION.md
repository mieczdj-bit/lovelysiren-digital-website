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

## ARCH-001 operator runbook

Run from the website repository with Node 22. Verify the current checkpoint is the reviewed branch head before operating.

```powershell
$env:LSD_ARCH_PRIVATE_DIR = "$env:USERPROFILE\.codex\private-releases\lsd-arch-001"
node scripts/verify-arch-001-release.mjs --dry-run
if ($LASTEXITCODE) { throw 'ARCH-001 preflight failed' }
```

The preflight is read-only. It pins six artifact SHA-256 values, current remote main, the exact live Settings HTML and bundle, Hosting version, and complete API runtime and build configuration. It passed twice. Apply mode and a missing-artifact run were rejected. An already-applied public patch also passed the reverse applicability check. A failed preflight invalidates the candidate until the baseline is reviewed again.

### Account Hosting

After approval and a passing preflight, use Firebase Hosting API v1beta1 for sites/lovelysiren-account. Clone version 32505bbd1a60d77d with finalize=false. Require the clone's configuration and complete file inventory to match the baseline. In the clone populate only /account/controlled.js using the SHA-256 of its gzipped content, upload any required hash and finalize. Compare inventories again and require exactly that one changed path. Recheck the currently published baseline version before creating the release for the finalized clone. Record the new version ID and compare the served file with the reviewed artifact. If a check fails before release, stop. If a post-release check fails, confirm that the failing version still serves and create a release targeting 32505bbd1a60d77d.

### Company API

After separate approval and a passing preflight, generate a GEN_2 upload URL for projects/lovelysirendigital-4efeb/locations/us-central1/functions, PUT api-candidate.zip as application/zip, and PATCH lovelysirenCompanyIdentityApi with updateMask=buildConfig.source and the returned storageSource. Wait for operation success. Confirm all service configuration fields except generated revision metadata remain equal, plus the entry point and runtime. Confirm anonymous denial and the current closed purchase gate. Record the new revision. If verification fails, confirm that revision still serves and repeat the source-only upload and patch using api-baseline.zip. Preserve the same environment and IAM throughout.

### Public page and managed verification

For public copy, on an approved clean checkout of remote main run git apply --check against music-wheel.patch before applying it. Confirm only the Music Wheel allowance changed. Rollback is a revert of that copy commit.

Only the default database was visible in the company production project. No isolated managed staging database was verified or used. The staging prerequisite is an existing approved isolated managed Firestore database with the same indexing settings, a test-only company API environment, and disposable records for linked, unlinked, active and revoked cases. Run the exact equality-only recognition query there and verify it returns the expected scoped results without an index error. Do not seed the production database. The emulator run is the current evidence.

After Hosting approval, use the existing authorized adult tester on Android. Open account.lovelysirendigital.com/account/settings.html, save an approved display name, reload, and refresh the linked RTA profile. Report the timestamp, status and redacted result. Actual Play checkout, restoration and refund verification remain RTA's independent acceptance path.

## Settings state reconciliation follow-up

Observed production overlay architecture has independent reads in controlled.js and customer-nav.js. The navigation reader can expose the Settings card while the legacy reader reports failure as sign-in required. Existing unpublished Save handling alone does not resolve this conflict.

The revised controlled source skips the legacy Settings initializer when the modern settings-gate is present. The completion navigation module initializes the form and avatar gallery from its verified profile, clears the stale error, and hides the card on missing/failed profile. Profile-request failure receives a load-error message. Server account eligibility, consent and authorization are unchanged.

Chromium fixtures passed signed-out/pending, absent/incomplete profile, failed profile, basic/full membership and failed-refresh states. The actual legacy Settings form Save/reload fixture also passed. Auth, API, deletion UI and session notifications were simulated in these browser tests. The production Android exception and a real linked-game refresh remain unverified. Earlier prepared bundle checksums do not include this follow-up and must be regenerated before deployment approval. Current production was only read; David's session was not used.

## Google sign-in and test-account cleanup follow-up

The live generic catch hides popup closure/blocking, network failure, service restrictions and identity conflicts behind the same message. Source now reports those categories separately without reflecting raw server or Firebase messages. The original device failure category is still unverified. Browser Settings Save/reload and account-state fixtures passed after this change.

Direct Firebase Auth deletion is not the company deletion protocol. Active company mappings can survive and deliberately reject a newly created principal. Existing universal enrollment allows re-enrollment only when the old Google mapping and identity both carry completed-deletion tombstones. No automatic reassignment or cleanup was added. Recovery of a manually deleted test principal requires an approved, exact record reconciliation after inventory.

A cleanup dry run must accept a privately approved explicit test-account allowlist. For each exact account, record only redacted counts of Auth identity, company membership, reciprocal product links, events/statistics/achievements, Pearl transactions, mailbox grants/claims, avatars, test promos and purchase projections. Exclude every administrator, reviewer until separately approved, service principal, legitimate paid ownership, mixed/unattributable record and unrelated player. Mark ambiguous records for review. Compare RTA's separate ledger and retained refund/replay evidence before proposing deletions. No blanket reset by email domain, age of record or absence of purchases is acceptable. Use the existing bounded company deletion orchestration for approved test memberships after the dry run and separate approval. RTA data cleanup remains its own authorized operation. Preview reset must not reissue permanent IDs or merge accounts.

The preceding binary candidate checksums are superseded by the subsequent Settings-state and Google-error source corrections. New exact compiled overlays require a fresh reviewed composition before release.

Regenerated session candidates are controlled.session-candidate.js (SHA-256 f7d848adb3a40b9667d2ccd31688d944fd57b9938cdb6cc36c1abdb8504ef375) and customer-nav.session-candidate.js (849a30153158ef13e49a4f148c0dbbf5c1856795dc9d02ea7b05ba8d61ffdb02), built by scripts/build-arch-session-candidate.mjs. The controlled candidate preserves the captured bundle and patches only reviewed seams. The navigation candidate is rebuilt from source and requires parity review against later production overlays before release. These are static Hosting changes. No backend recovery change is proposed. Exact combined-candidate browser verification and navigation overlay parity remain pending; source-entry fixtures passed.

## Final combined static candidate, January 2027 preparation

The authoritative static release pair is now controlled.session-candidate.js (ad30538dc6068e59b9b513e983127cb14aebe7fb4b30f54344216abb88432752) and customer-nav.session-candidate.js (8500bffb7ece7b44fcce611e65a11937606444e5feab84b0bc25222a73bbbbb0). All previous session-pair hashes above are superseded. They reside in the existing private candidate directory. The dry-run script pins both files and the live navigation baseline in addition to the original artifacts.

Navigation is composed from the captured live bundle, replacing only the Settings callback and adding the existing gallery renderer. The original prefix/suffix, Firebase runtime, authentication observer, seven destination links, greeting, deletion actions, event/session behavior and other production overlays are preserved byte-for-byte outside that replacement (the original capture added a trailing newline). Live navigation hash is 00de7bf404bfe046dccd4c22d276e4d5a5b91ca1542599a378f51880de56dec0 and was rechecked. The callback builder now rejects CRLF/source-seam mismatches; a previous local candidate omitted the callback due to line-ending mismatch and was discarded.

Combined Chromium verification uses the captured live Settings/sign-in/create HTML and the actual two candidate bundles. Only Auth/API/session seams are replaced for fixtures. Tests cover mobile 375px and desktop 1440px, Save POST and reload, seven navigation destinations, active Settings, signed-out/pending/failure visibility, wrong password/nonexistent/passwordless-equivalent invalid credential using identical nonenumerating guidance, Google popup/network failures, policy and identity conflicts remaining on sign-in, successful existing Google login, and required signup-consent structure. No browser runtime errors occurred. Node 22 regression passed 185/185. Existing registration unit coverage checks verification, consent, account linking and conflict protection. These tests do not establish a live Firebase error code, real Google login, real registration, or Android persistence.

Password sign-in no longer routes every resolution failure to email verification: only verification-required routes there. Policy and identity conflicts retain their distinct guidance. No recovery reassignment was introduced. Google-only and missing/password-rejected identities share guidance to check credentials, use Google when originally used, or reset a password. This is a static Hosting correction; no backend change or account-data cleanup is required to ship the messages and Settings state fix.

After separate approval, clone current pinned Hosting baseline and upload exactly /account/controlled.js and /account/customer-nav.js with these two files. Require exactly those two inventory changes and all routing/configuration preserved. Retain the captured old files and version for rollback. The API recognition candidate remains a separately approved additive backend release with its existing gates. The public Music Wheel patch remains separately reviewable. Current live user identity/profile errors require a fresh user-driven attempt after static release, recording only timestamp and safe error category. The original screenshot does not identify either disputed RTA SQL principal and provides no account-ownership attribution.

## Approved static publication

David authorized the two-file static release through Lyra at 07:42 ET. Read-only pinned preflight passed at source commit 167cece13091682fd6443dbb6f18aafb8295b728 before publication. The ARCH-specific runner cloned prior Hosting version 32505bbd1a60d77d and verified the entire inventory and configuration before overlaying exactly /account/controlled.js and /account/customer-nav.js. Finalized candidate inventory matched baseline plus those two hashes. Serving baseline was rechecked immediately before release.

New live Hosting version is d35bda100ad1f89f. Both served file hashes match the approved session candidates. Hosting configuration and all other file hashes match the baseline. Read-only company API check still reports revision 00026-lip with purchase and reviewer gates false.

Fresh signed-out Chromium contexts passed at 375px and 1440px for live Settings, sign-in and create pages. Settings hides editing controls, displays its gate, exposes all seven navigation destinations, and has no stale error. Sign-in form and Google option render; signup consent remains required. All pages returned 200, with no horizontal overflow or JavaScript runtime errors. The browser smoke did not authenticate or submit account data. David's real Android login, Save/reload and linked RTA refresh remain user acceptance.

Rollback archive metadata, prior/full file inventory and release records are in the private artifact directory. If post-release verification fails while d35bda100ad1f89f still serves, run:
```powershell
$env:LSD_ARCH_PRIVATE_DIR = "$env:USERPROFILE\.codex\private-releases\lsd-arch-001"
node scripts/deploy-arch-001-static.mjs --rollback
```
The rollback runner refuses if another version has since been published. It restores Hosting version 32505bbd1a60d77d. No rollback was needed after successful live verification. No backend, account, payment, gate, public Pages, RTA or cleanup operation occurred.
