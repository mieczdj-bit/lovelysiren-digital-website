# Release 013 company integration

Development contract. No caller, deployment, OAuth, IAM, purchase or enrollment authorization is implied.
Baseline `7aa967fa580050dcc04d4aab37ff102203b8bd75`. RTA lifetime catalog copied from
`mieczdj-bit/RoadTripArcade` commit `29f3cda050964b57bed03461cfa2ff40059f517e`,
`docs/verification/ecs-001/statistics-v1.json`. The source is a development mapping pending approval.

## Lifetime statistics

Trusted backend POST `statistics.ingest.v1` using the existing service authorization boundary and
company identity/product link. Use `{lovelySirenId,eventId,statId,value}` for additive deltas or
`{lovelySirenId,eventId,statId,values:["CA","VA"]}` for `the-united-states-of-you`.
The 24 catalog definitions are independent of achievement conditions. Twenty-three use additive
deltas and one uses a union of the 50 US state codes. Maximum and bounded distinct-value
aggregation are supported by the aggregation helper for future reviewed definitions; no RTA
statistic has been reclassified as a maximum. Event IDs must be stable across retries and unique
within the account/product lifetime stream. Reuse with different content returns `event-conflict`.
The response is `{duplicate,value}`. Transactions serialize concurrent updates. No date boundary,
game attribution, backfill or achievement threshold is inferred. RTA must validate gameplay and
allocate stable event IDs before submission. Do not send raw game text or personal data.
The separate legacy achievement metric `rta.license-plate-hunt.plate-maximum` uses maximum
aggregation (0–50), as defined by the RTA single-game achievement source. It is not the lifetime
state union. Existing records are preserved; any historically inflated values require review.
Legacy `road-bingo.bingo-patterns` accepts `value:1` and a `detail` from the eight RTA pattern
IDs. It unions distinct patterns and rejects unreviewed legacy counts. Other legacy `games` and
`days` metrics require RTA-confirmed qualifying events and attribution before activation.

## Inventory, Pearls and mailbox

Profile, customer summary, selection and mailbox grants use the same catalog and ownership
resolution. Standard avatars are available immediately; game avatars require a matching verified
installed-app launch and product owner. Special avatars require an existing server-managed grant.
Unknown catalog IDs and unverified game grants cannot be selected. Existing ownership records
are preserved. New products need an authorized launch recorder before their game avatars unlock.

Customer and trusted game profiles read the same `companyRewards` document. An absent balance
is zero only when no legacy progress or ledger exists; otherwise it is null (review required).
Award and claim transactions use deterministic ledger keys. Refresh the profile after a claim or
achievement; never calculate a balance by adding a notification amount locally.

`ecosystem.game.v1` supports profile, mail, action, bulk and bulk-page. Website and game share
`adminMailRead` state and claim ledger keys. Both use the same audience, publication, expiry,
recall and entitlement checks. Process each page until `next` is null, retaining per-message
errors for retry. Unclaimed attachments protect a message from deletion. Read status and claims
are shared across interfaces. Product-scoped calls cannot claim another product's entitlement mail.

## Native authentication

Use the company Firebase Auth app, separate from RTA Auth. Use SDK sign-in with Google or password;
never transmit passwords or tokens in URLs. For controlled password registration POST
`registration.prepare.v1` with email, invitation, personal fields and current policy acceptance,
then use Firebase `createUserWithEmailAndPassword`, `sendEmailVerification`, reload and refresh
the ID token. Complete through `identity.basic.v1`; prepared password registration supplies the
stored details. For authorized Google enrollment use Google sign-in followed by `identity.basic.v1`
with personal fields and policy acceptance. Enrollment remains gated and requires the approved permit.
`identity.resolve.v1` only resolves an existing account. Policy changes use `policy.accept.v1` after
recent authentication. Password recovery uses Firebase `sendPasswordResetEmail` with the branded
action settings. Google linking from a password account uses recent password authentication,
`provider.google-prepare.v1`, Firebase credential linking and `provider.google-complete.v1` with the
grant. Full membership upgrade uses `membership.prepare.v1`, Firebase password credential linking,
email verification and recent password sign-in followed by `membership.complete.v1` with the grant.
Preserve UID and canonical ID. No email-only identity merge is allowed.

Legacy `lovelysirenAccountsApi` registration/provision and the RTDB identity service are superseded
for this native flow. Do not use their endpoints or infer enrollment from Firebase sign-in alone.
SDK/provider linking and Identity Platform blocking behavior still require controlled live validation.
The company package exports `lovelysirenCompanyBeforeCreate` and
`lovelysirenCompanyBeforeSignIn`. Password sign-in requires an active password account,
an authorized pending registration, or a short-lived UID-bound membership upgrade grant.
Google sign-in remains independent. The legacy RTDB sign-in guard is outside this package.
Verify Identity Platform blocking registration and direct SDK/REST signup and linking
behavior in approved staging before activation.
The new blocking hook needs the existing restricted company Firestore read permissions;
register it only after CPO approval. Its temporary upgrade grants use the existing
`membershipGrants` TTL and deletion cleanup. Firebase emulators do not prove live blocking
hook registration, provider-link behavior or revocation enforcement.
`registration.prepare.v1` is the company HTTP route; the older `registration.password.v1`
in the historical staging client is not a supported company route. The native transport does
not allow anonymous registration preparation; use the approved browser enrollment flow or
coordinate a separately reviewed native preparation transport before enabling it.
Customer credentials are not service credentials. Product linking uses `product.link.challenge.v1`
and trusted `product.link.complete.v1` with verified product UID; keep the challenge short-lived.

## Activation and rollback

RTA must supply signed runtime identity and audience evidence, stable event IDs and validated
gameplay mapping. CPO approval is required for caller allowlisting, IAM/OAuth changes, gate activation,
controlled identities and live purchase verification. Leave public enrollment closed. Roll back to
the prior deployed revision and disable the affected service gate if an acceptance check fails.
Do not delete ledger, identity or statistic records during rollback. This pass performs no deployment.

## Local validation

With Node 22, Java 21 and locked dependencies installed, run `npm test` and
`node scripts/test-release-013.cjs`. The latter starts isolated demo Auth and Firestore
emulators with `firebase/company-firestore.rules`, then runs the Release 013, ecosystem
026A and company completion suites. Use the existing browser refinement suite after building
its local customer overlay. The build script `node scripts/build-company-024.mjs` includes
the pinned statistics JSON in the isolated deployment package.
