# LSD-ACCOUNT-019 — Authentication and data isolation design

**Status:** implementation prepared; cloud changes and activation are not authorized or performed.
**Base:** `lsd-account-activation-readiness-018` at `db166ee9c2e6f4023490a56ee51e9b04a0a8d9ef`.

## Firebase Authentication gate

Two Identity Platform blocking functions are exported: `lovelysirenBeforeUserCreated` and `lovelysirenBeforeUserSignedIn`.

- `beforeCreate` allows `google.com` so existing and newly enrolled RTA Google users retain their Firebase UID and Google flow. It rejects password, anonymous, custom-token and other providers. The invitation API provisions password users with the Admin SDK after server-side invitation, age and published-policy checks; Admin SDK user creation does not invoke the blocking trigger.
- `beforeSignIn` checks a server-written `/lovelySirenAccountsV1/authAccess/$uid` record. Google sign-in remains allowed regardless of whether the LovelySiren marker is missing, active or closed, so company lifecycle changes do not block the shared Google credential used by RTA. LovelySiren APIs still deny access for non-open company lifecycle states. Password sign-in requires the matching UID in `provisioned` (unexpired), `pendingVerification`, or `active`. Missing, mismatched, expired, disabled, closing, deletion-blocked and deleted password markers are denied. Database errors fail closed.
- The API writes the marker only after its server-side invitation and eligibility checks. The profile and marker are committed together during account completion. Password provisioning creates a short-lived `provisioned` marker before Admin SDK creation. The first verified profile read transitions both to `active` in one database transaction.
- Account lifecycle transitions and deletion initiation/block/completion update the marker. Closing state is fenced before destructive deletion work begins.
- No custom claims are used. This avoids requiring `firebaseauth.users.update` and preserves unrelated Firebase custom claims. The API uses only candidate `firebaseauth.users.create` and `firebaseauth.users.get` permissions.
- Email/password remains disabled in the real project until blocking triggers have been installed and validated. Public registration and all browser feature flags remain off.

## RTA compatibility and known trigger limits

Blocking triggers are project-wide, not scoped to one website. The current Pass 018 inventory showed Google enabled and email/password and anonymous providers disabled. RTA must confirm no production flow uses anonymous, custom-token or another provider before any hook is deployed. Google sign-in/create remains permitted. Existing RTA UIDs and records are not modified, and no permanent `lsid_` is allocated by the hooks.

Firebase's documented email/password linking path does not invoke the sign-in blocking event at link time. The provider link itself can therefore persist for a signed-in user. It cannot create a LovelySiren ID or pass the company gate: every later password sign-in without a server-issued company marker is rejected. This behavior requires an explicit RTA integration test and Producer acceptance; do not claim the hook reverses a provider link.

## Service access and database rules

The account API continues to require `ACCOUNT_DATABASE_URL` and rejects the RTA default URL at startup. It uses rules identity `lovelysiren-account-service` only beneath `/lovelySirenAccountsV1`. The blocking function uses a fixed, non-user `lovelysiren-auth-guard` override and reads only the requested `/lovelySirenAccountsV1/authAccess/$uid` marker. Account rules permit this fixed identity to read the minimal authAccess markers and deny marker writes. The fixed override prevents ordinary guard code from presenting as an RTA user. The actual RTA rules backup (SHA-256 `21eb68a441f784821421e232afd5141fd9c20a6f1cfc3f38536f0128c9c6b9f6`) permits a matching authenticated UID to read `/users/$uid`; the guard identity is not that UID, so the dedicated emulator check denies it access to the RTA user record while the actual test user retains own-record access.

The URL and SDK override are configuration selectors, not independent isolation. Google's Admin SDK documentation says an SDK with an Editor role has full database access regardless of rules, while limited-privilege access relies on Rules and its service identity. The proposed API and guard roles therefore omit Realtime Database data access and broad database roles. A runtime credential that can reach RTA's default database with a caller-chosen auth override could satisfy RTA's per-UID rules; the fixed UID in source does not constrain a compromised credential that can change its own SDK configuration. Local emulator tests prove the fixed-identity rules behavior, not the live identity's IAM enforcement. Deployment remains blocked until an isolated live test with the exact attached runtime identities demonstrates both database URLs, no override and adversarial override requests are denied on RTA, while the dedicated database operations still work. If that cannot be enforced in the shared project, move the account database/service boundary to a separate project or redesign the RTA data rules before activation.

## Unresolved shared-project IAM blocker

The API's narrow candidate custom role contains only `firebaseauth.users.create` and `firebaseauth.users.get`, and omits `users.update`, `users.delete`, Auth configuration, database, Firebase Admin, Editor and Owner roles. Firebase Auth user permissions are project-wide; this role can still create/read RTA Auth users if the LovelySiren API identity is compromised. No per-UID IAM boundary was established in this pass. A separate Auth project or a different, enforceable identity-isolation design must be evaluated before deployment approval. Do not grant this role on the basis of this proposal alone.

The auth-guard service account receives no Auth IAM role and no RTDB IAM role; the candidate account API role has only Auth create/get, with no RTDB permissions. Do not attach service-account keys to source, browser bundles or game clients. Neither actual runtime identity exists yet, so this is a proposed minimum-permission design, not verified live isolation.

## Permanent identity and eligibility

The invitation backend remains the only writer of canonical identity mappings and `lsid_` IDs. Preparation validates adult eligibility (18+), invitation, email and exact published Website Terms v1.1 / Privacy v1.2 version and hashes. A Google user is not silently enrolled: the existing Google UID must be explicitly invited and pass the same eligibility/policy checks. Existing RTA Auth UIDs and RTA database rows remain untouched.
