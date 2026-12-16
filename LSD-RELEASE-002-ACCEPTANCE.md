# Local release acceptance

Baseline is Pass 001 at `2d5b2377126fe6b54a830a6669633ffe0548420e`. This preview uses synthetic accounts and loopback-only Firebase emulators. It creates no cloud resources.

## Start

From the repository root, select Node 22 and Java 21. Install the locked root and Functions dependencies using the instructions in HOME-DEVELOPMENT-SETUP.md. Google Chrome is needed for browser checks.

```powershell
node --version
java -version
node .\scripts\release-002-preview.mjs
```

Wait for the emulator and portal readiness messages. Open these in Chrome:

- Public website: http://127.0.0.1:18769/
- Customer portal: http://127.0.0.1:18768/
- Administration portal: http://127.0.0.1:18767/admin/

Use **Sign in as test player** or **Sign in as synthetic administrator**. These buttons are local fixtures and require no real credentials or SMS. The portals are separate previews. Changes are disposable and may reset when restarted. Stop with Ctrl+C. Ports 18080, 19099, 18767–18769 and the Firebase emulator hub must be available. Do not enter real personal data.

## Verification

With the preview running, use a second terminal with Node 22:

```powershell
node .\scripts\check-release-002-browser.cjs
node .\scripts\capture-portal-023.cjs
node .\scripts\capture-admin-001.cjs
```

Screenshots are saved under `artifacts/release-002/`. Stop the preview before running emulator suites because they share ports.

```powershell
node --test tests/*.test.js tests/admin-sms.test.mjs
node .\scripts\portal-023.cjs
node .\scripts\portal-023.cjs --ecosystem
node .\scripts\portal-023.cjs --026a
node .\scripts\portal-023.cjs --deletion
node .\scripts\admin-emulators.mjs --test
node .\scripts\test-company-022a.cjs
```

The legacy Auth/RTDB/Functions suite additionally needs the demo emulators running. In one terminal run `node .\scripts\run-emulators.cjs` and wait for readiness. In a second terminal set the following environment variables before running the test.

```powershell
$env:FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:19099'
$env:FIREBASE_DATABASE_EMULATOR_HOST = '127.0.0.1:19000'
$env:FUNCTIONS_EMULATOR = 'true'
node .\scripts\run-emulator-tests.cjs
```

Without an explicitly supplied RTA rules file this legacy suite verifies the isolated account namespace only. It does not establish compatibility with deployed RTA rules.

## Acceptance results

- Node 22: 99 tests passed. Portal, ecosystem, 026A, deletion, admin and company Firestore emulator suites passed. Legacy Auth/RTDB/Functions suite passed 28 tests and its browser journey.
- Browser acceptance passed at 375, 768 and 1440 pixels. Customer screenshots cover desktop, tablet and mobile; admin screenshots cover desktop and mobile.
- Corrected stale portal screenshot navigation and completed required fields in the admin preview test fixture. Added a single local preview entry point and explicit public-page allowlist.
- Live Google/SMS authentication, actual Play purchase verification, production permissions and deployment remain unverified and separately authorized. Simulated restoration and local security checks do not establish live provider behavior.
