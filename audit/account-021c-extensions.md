# Company extension data standard v1 — proposed

These records are design contracts. No rewards economy or catalog is activated.

- profiles/{lsid}: selectedAvatarId, profileRevision. Separate ownedAvatars/{lsid}/items/{avatarId} records with sourceTransactionId and acquiredAt. Only the server may grant ownership or select an owned avatar.
- statistics/{lsid}/games/{productId_gameId}: schemaVersion, validated aggregates, revision and updatedAt. Deduplicate bounded events by productId and stable eventId. Derive aggregates from trusted product validation.
- achievementDefinitions/{permanentId}: productId, gameId, definitionVersion, hidden, validationKind and approved reward reference. achievementProgress/{lsid}/items/{id}: progress, completedAt and completionId. Completion and any future award must be idempotent.
- rewardBalances/{lsid}: available and lifetimeEarned. rewardTransactions/{transactionId}: owner, source, delta, kind, timestamp. Update balance and immutable transaction in one transaction. Redemption requires sufficient balance and grants inventory atomically. Values and catalog remain unapproved.
- Offline clients keep an account-scoped queue of stable event IDs and schema versions. Submit on reconnect, acknowledge only after server acceptance, retry safely and discard on account switch. Local progress is provisional. Never award points based solely on an untrusted client event.

Company services own canonical records and balances. Product backends validate gameplay and send only necessary evidence. Private interfaces must authenticate the product service and check product scope, account lifecycle, and event replay. Public client access remains denied.
