# Release 011C backend

The Executive Producer approved the scoped company identity API deployment.
Revision lovelysirencompanyidentityapi-00005-woq replaced
lovelysirencompanyidentityapi-00004-fiw. Environment, runtime identity, entry
point and ingress were verified unchanged. The previous source and
configuration are retained outside Git for rollback.

The authenticated profile and customer self-read endpoints now expose the
16 standard avatars. Road Trip avatars require the existing server-owned
verified installed-app launch and matching product ownership. Selecting an
avatar preserves all prior inventory entries and changes only the selection
and, when needed, the selected inventory entry. No bulk account migration
was performed.

The self-read endpoint returns zero Pearls for a missing balance only when
both the legacy progress record and reward ledger are absent. Inconsistent
or malformed data remains unavailable for review. Existing balances and
reward records are unchanged.

Focused tests cover standard and game eligibility, missing and malformed
balances, preserved inventory, and denied unverified selections. A read-only
check against the designated verified Google account confirmed 16 standard
avatars, no verified RTA launch, and a zero balance under the new rules.
This check used operator read access to the actual account records.
The customer-authenticated browser acceptance remains separate.

The deployment script requires the private release directory through
LSD_011C_PRIVATE_DIR. It verifies the expected baseline and source archive
fingerprint. Rollback is limited to the recorded deployed revision and
restores the captured source without changing environment settings.
