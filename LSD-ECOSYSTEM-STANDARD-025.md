# LovelySiren Digital Ecosystem Standard · 1.0

The company identity service owns the permanent LSD ID, linked authentication identities, verified entitlement references, achievements, Siren’s Pearls, statistics, avatar ownership and selection, product associations and mailbox state. Basic and Full accounts have equal access to ordinary rewards. Upgrading retains the ID. Guests can play without an account and cannot earn account rewards.

## Records and authority

- Products register stable IDs and a service identity. Linking requires a verified, product-authenticated ownership challenge. Games retain authority over gameplay and purchase verification. Never link by matching email.
- Only trusted product backends report supported, validated gameplay events. Event IDs are unique per account and product. Replays with the same payload are safe; conflicting replays fail. Persist pending events against the originating account and discard or quarantine them on account switch. Anonymous activity is never backfilled.
- Achievements have stable IDs, origin, artwork, description, conditions and a versioned Pearl value. An earned record snapshots the definition and award. Retiring or editing a definition affects future awards only. Customers see earned records exclusively.
- Pearl balances and ledger entries change together in a transaction. Games cannot write balances. Spending and redemption are disabled. Future cosmetic types can be introduced through the catalog and grant registry after approval.
- Standard avatars are available to every account. Game avatars require association with the originating game. Approved special editions can be granted through mail. Selection is stored against the canonical ID.
- Statistics are private, separately validated and deduplicated. There are no public leaderboards. Sharing links contain public URLs and public titles only and never award Pearls.
- Mail is addressed by audience, subject to account-only restrictions, delivery time and expiration. Read, claim and deletion state belongs to each recipient. Recall removes visibility and prevents unclaimed rewards; completed grants remain owned. Administrative audit records preserve actions. Retention periods require approval before activation.
- Administrative operations require server-enforced permissions, Google sign-in and native SMS MFA with recent authentication for sensitive changes. Public registration, deployment and billing remain disabled.

## Notifications

Present each newly earned achievement with its icon, name and Pearl value in a nonblocking status notification for approximately five seconds. Queue multiple notifications sequentially. Respect the user’s sound setting. No acknowledgment is required.

## Deferred

Promotions Center may later coordinate approved login promotions, drawings, anniversaries and exclusive cosmetics with the same audience and mail grant controls. Drawing rules, entry and winner selection are deferred. Pearl spending, cosmetic storefronts and final promotional rules require separate approval.
