# RTA commercial activation checkpoint

Company revision 00025-ven reports public enrollment and linking enabled, with reviewer and purchase linking disabled. The Firestore control is disabled and scoped to the two canonical RTA entitlements. Both external product IDs and their buy options match Release 016. Live anonymous service authorization returned 403. Purchase apply and restore returned 503 while closed.

Seven focused tests passed for canonical mappings, service authorization, account conflicts, idempotency, refund and restoration. The RTA purchase authority source excludes Google license-test purchases from the company sync queue. Its production deployment provenance and positive trusted invocation remain unverified. The company apply path has a current-state ledger, while cross-account restore writes a separate restoration audit. Per-revision production audit evidence has not been validated.

The Producer directed activation only after validation. Keep both purchase gates closed until the RTA runtime supplies redacted authenticated probe results and deployed-source evidence, and until account ownership, revision audit and eligible enrollment/linking acceptance are demonstrated. Then verify apply, replay, restore and revocation with approved controlled evidence. No real-charge transaction is needed for this checkpoint.
