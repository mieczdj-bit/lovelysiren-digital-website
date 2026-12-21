# Release 011C customer refinement

The account Hosting version 065aeced3e4aabcd is live. The prior version
6d07fc17d33f48d4 and original version 2821aa48ff40a88f are rollback checkpoints.
The company identity API revision 00005-woq was separately approved and
deployed. Public website code and RTA configuration were unchanged.

- [My Avatars](https://account.lovelysirendigital.com/account/?view=avatars)
- [My Pearls](https://account.lovelysirendigital.com/account/?view=pearls)
- [Account Settings](https://account.lovelysirendigital.com/account/settings.html)

The gallery uses the approved artwork. Standard portraits are available to
registered customers, while Road Trip badges require verified launch
evidence. Selection updates the account header and public menu through a
same-origin change notification and an authenticated profile refresh.
Settings shares the dashboard presentation and explains optional Full
Membership before showing the existing upgrade form.

The designated verified Google account was inspected read-only. Its
inventory previously contained one standard avatar and its balance document
was absent. No reward ledger or legacy progress existed. The new server
rules returned 16 standard avatars and zero Pearls. No account selection,
purchase, reward or identity was changed during verification.

Browser fixture and Firebase Auth emulator tests passed, including selection
and public menu refresh. Live signed-out mobile checks, artwork delivery and
unauthenticated denial passed. Live customer-session acceptance should
confirm the gallery, balance and menu with an actual signed-in session.

Basic and Full retain equal access to ordinary rewards. Full adds verified
email/password sign-in to the existing identity and requires no payment.
Any additional membership benefits need Executive Producer direction.

The permanent username convention remains with RTA for confirmation.
The Release 010 trusted synchronization, reviewer and purchase gates remain
separate. No RTA project was modified.

Screenshots in artifacts/release-011c use synthetic fixture accounts.
