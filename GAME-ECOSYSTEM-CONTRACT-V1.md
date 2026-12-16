# Game integration contract · v1

This is a local development contract. No endpoint is live or authorized for deployment. Use the configured company API base and authenticated HTTPS only when separately activated.

## Trust boundaries

The game client never receives service credentials. The product backend obtains a short-lived Google service ID token with the configured company audience. The company verifies issuer, audience, signature, expiry, subject and email against its server-managed caller registry. User Firebase tokens alone cannot authorize service operations. The company verifies user tokens, revocation, provider, consent and lifecycle for customer operations. Never use matching email as ownership proof.

## Operations

- identity.basic.v1 creates an identity only in the authorized enrollment flow. identity.resolve.v1 resolves an existing identity without creating one. Missing accounts return missing-company-account. Preserve the same LSD ID across devices and membership upgrades.
- product.link.challenge.v1 and product.link.complete.v1 establish a verified product association using a short-lived challenge and trusted backend. Never transmit service credentials to clients.
- purchase.apply.v1 and purchase.restore.v1 accept only trusted product-backend verification results. Preserve ownership and revocation revisions. Google Play verification remains the product backend’s responsibility.
- features.ingest.v1 accepts lovelySirenId, eventId, gameId and kind. For achievement include achievementId. For stat include stat and nonnegative integer value. The product backend validates evidence and supplies a stable event ID. Retry the identical payload after uncertain outcomes. A conflict requires investigation.
- ecosystem.game.v1 accepts lovelySirenId and operation profile, mail, action or bulk. Mail accepts an optional cursor with at and id. Action accepts messageId and kind read, claim or delete. Bulk accepts up to 100 ids and kind. Profile returns the selected avatar, owned IDs, balance and five recent earned achievements. The service checks the product association and audience. Guests use the public announcement view, without account claims.
- features.profile.v1 and avatar.select.v1 provide authenticated customer profile and selection. portal.account.v1 supplies the customer balance and earned records. portal.features-page.v1 pages achievements, statistics or transactions. portal.mail-action.v1 and portal.mail-bulk.v1 operate on the authenticated customer’s mailbox.
- account.delete.v1 starts company deletion after recent authentication. Resume only with the returned operationId and secret via account.delete-resume.v1. RTA-only deletion remains a separate product operation and must not delete the company identity.

## Examples

Trusted event request: {"lovelySirenId":"lsid_<uuid>","eventId":"match-123-award","gameId":"rta","kind":"achievement","achievementId":"first-win"}

Trusted mail request: {"lovelySirenId":"lsid_<uuid>","operation":"action","messageId":"<id>","kind":"claim"}

Responses use structured error codes. 401 requires sign-in, 403 denies authorization, 404 indicates unavailable records, 409 indicates conflicts or a capacity boundary, 428 requires current consent, 429 requires backoff and 503 indicates an unavailable service. Retry transient errors with exponential backoff and jitter using the same event or claim reference. Never retry an account-bound request under another account.

## RTA handoff

Keep guest play and existing product IDs. After authorized sign-in, resolve and link the existing product identity using the challenge. Verify purchases through the existing trusted RTA service. Queue only authenticated, account-bound events locally and synchronize on reconnect. Display earned notifications in order, refresh selected avatars on return, and render one collection of unlocked avatars. Mail state is shared across website and game. Do not implement Pearl purchases or a public leaderboard. The adapter and live service authorization remain to be implemented and separately approved. No RTA source was changed.

## Compatibility

Preserve v1 field meanings and immutable IDs. Add optional fields compatibly. Breaking changes require a new version and a migration window. No client may directly write company records.

## 026A additions

`ecosystem.game.v1` profile returns `companyUsername` (permanent), `displayName` (editable, defaults to username), and the existing canonical ID, selection, ownership and balance. Never use either name as ownership proof. Reject restricted scopes with 403 account-restricted and clear sensitive cached views.

For complete mailbox processing, submit `operation: "bulk-page"`, `kind: "claim" | "delete" | "read"`, and optional `after`. Repeat with the returned `next` cursor until null. Inspect each result for errors or protected messages. Claim marks read, and deletion preserves unclaimed rewards. Retry failed entries under the same verified account. The website equivalent is `portal.mail-page-action.v1`.

`achievement.share.v1` creates a public link for one authenticated earned achievement. The public `achievement-share.v1` read accepts only the opaque share token. It returns the achievement ID, title, description, origin, artwork and definition version. No account identifier is returned. Trusted game backends may request operation `share` with `achievementKey` for their own product after user action; the service verifies the linked account and earned record. Never put credentials in the link.

The company owns account restriction decisions. Consolidation requires a separate approved ownership and reconciliation process. RTA must preserve its own IDs and cannot merge accounts by email or name.
