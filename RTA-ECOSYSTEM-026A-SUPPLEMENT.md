# RTA Producer supplement · 026A

Baseline 207d28e. Website development only. No RTA changes or live services were made.

- Consume companyUsername and displayName from the authenticated profile response. Keep the RTA player ID and permanent LSD ID separate. An absent editable display name falls back to the company username.
- Use bulk-page with the server cursor for Claim All & Mark Read and Delete All. Surface partial failures and protected messages. Confirm deletion and retry only under the same account.
- Honor account-restricted and account-unavailable responses for each scope. Never grant locally from cached mail or pending events.
- Public share links represent one earned achievement and its origin. No identity or email is included. Request operation share with achievementKey through the trusted RTA backend for RTA-origin achievements only.
- Keep pending authenticated events account-bound; preserve existing guest activity and purchase verification.
- Staging requires approved service identity, feature gates, public share endpoint configuration, indexes and security review. No production verification is claimed.
