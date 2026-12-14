# LSD-ACCOUNT-019 — verification report

**Run date:** 2026-12-14
**Branch:** `lsd-account-final-security-019`
**Verification scope:** local only; no live Firebase, billing, Hosting, production Auth, or RTA writes.

## Results

| Check | Result |
| --- | --- |
| Node 22 unit suite (`tests/*.test.js`) | 82 passed, 0 failed |
| Additional CJS/readiness suites (`account-018-readiness`, `policy-integration-015`, `account-019-preflight`) | 8 passed, 0 failed |
| Auth-blocking policy unit tests | 3 passed, 0 failed |
| Firebase Auth/RTDB/Functions emulator account journey | 28 passed, 0 failed; includes direct SDK and REST password-create denial, invitation provisioning, UID marker lifecycle, Google compatibility, recovery and RTA data sentinels |
| Browser account journey | Passed against local emulator; responsive/authenticated account screens, verification, policy renewal, profile edit, logout/relogin and recovery; zero browser page errors and zero external network requests |
| Pass 008 lifecycle/deletion emulator regression | 20 passed, 0 failed; includes closing-state marker fence and the stale-read race regression |
| Pass 019 review artifact generator | Passed; unbound database/Hosting targets, all account/guard gates off, source hashes recorded, no cloud changes |
| `git diff --check` | Passed; line-ending normalization warnings only |

## Scope limits

- Emulator testing confirmed the trigger handlers register and execute locally, including direct SDK and REST denial. It does **not** prove deployed Identity Platform behavior, project-level rollout, provider side effects, trigger registration or production IAM.
- The account database is not created. The proposed service identities do not exist. Real IAM-based access to the RTA default database, with and without adversarial SDK overrides, remains unverified. The captured RTA rules allow reads where `auth.uid` matches `/users/$uid`; the fixed guard UID avoids that rule in ordinary operation but is not a credential-level boundary.
- Google-to-password provider linking may persist because Firebase's documented blocking trigger does not run for that link operation. The emulator test verifies no un-enrolled password sign-in or company identity is granted and that Google access remains. A production staging test and RTA Producer approval remain required.
- The API's candidate Auth `create/get` role is project-wide in the shared RTA project. That shared-project privilege remains an activation blocker; the proposal does not claim per-UID IAM isolation.
- An attempted emulator composition using the full saved RTA rules did not produce a reliable combined account-flow test, so no pass result is claimed for that combined configuration. The saved rule source was read-only inspected and its SHA-256 recorded; a live IAM test with the exact service identities remains mandatory.
- The original 10 historical test failures were obsolete baseline expectations. Updated legal and policy tests now assert published Terms v1.1 and Website Privacy v1.2 and retain integrity, archive, generation, and staging-contents assertions.

## Commands

```powershell
npx --yes node@22 --test tests/*.test.js
npx --yes node@22 --test tests/account-018-readiness.test.cjs tests/policy-integration-015.test.cjs tests/account-019-preflight.test.cjs
npx --yes node@22 scripts/run-emulators.cjs
npx --yes node@22 scripts/run-emulator-tests.cjs
$env:FUNCTIONS_EMULATOR='true'
$env:FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:19099'
$env:FIREBASE_DATABASE_EMULATOR_HOST='127.0.0.1:19000'
npx --yes node@22 --test --test-timeout=60000 tests/lifecycle-008.emulator.mjs
```
