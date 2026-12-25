# LSD Release 019 — Customer Account Greeting

## Change

- The account home now greets a customer by their editable display name first, then by a customer-facing permanent username.
- Generated `Player_`, `Siren_` and internal `lsid_` values stay hidden. If neither friendly name exists, the page says “Welcome back!” and points the customer to Account Settings to choose a display name.
- The signed-in account menu uses the same resolved name.

## Account review

A read-only check of the designated personal company profile found a linked RTA product identity, but the company profile contains only generated names. The RTA player name is not present in the company profile response, so the website cannot yet greet this account as “Cockatiel 6119” automatically. No account fields, identity links, purchases, rewards or history were changed.

The player can set the website greeting at `https://account.lovelysirendigital.com/account/settings.html`. The display name can be the RTA player name or any other chosen name. Synchronizing the RTA player name into the company profile requires a separate approved RTA profile synchronization contract.

## Deployment and verification

- Account Hosting version: `sites/lovelysiren-account/versions/32505bbd1a60d77d`.
- Only `/account/customer-dashboard.js` changed in Hosting; Hosting configuration stayed the same.
- Live bundle serves the personalized greeting and no longer contains the generic “LovelySiren member” fallback.
- Greeting tests passed: 3/3. `git diff --check` passed.
