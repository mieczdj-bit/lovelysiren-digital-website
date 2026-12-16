# RTA handoff — company in-game mail and release history

No game repository or live service has been changed. The shared implementation is local in functions/src/admin-delivery.js. No public endpoints are activated.

## Proposed service contract

Use product ID `road-trip-arcade`. The eventual HTTPS host and routes require separate deployment approval. Mount these methods behind a narrowly scoped backend, with validated request sizes, rate limits and service identity where privileged access is involved.

- Retrieve eligible messages with `retrieve({product, token?, after?})`. Omit the token for guests. An authenticated token must be verified by the company identity resolver, including the product binding. Never accept a client-supplied account ID as authorization. Return `messages, cursor, serverTime, hasMore`. Repeat using the returned cursor while hasMore is true.
- For authenticated read state call `markRead(token, product, id)` and `readChanges(token, after?)`. Read writes are idempotent. Keep guest read state on the device.
- Retrieve published releases with `releases(product, after?)`. Return `items, next`; the cursor contains date and id. No draft is exposed.

Cache by product and canonical account, with separate guest storage. Remove expired entries using server time and process removed tombstones on sync. On account switch discard the active view and load the appropriate cache. Keep gameplay available offline and on service failure. Display unread counts locally. Open only approved HTTPS action links on explicit user action. Preserve private message isolation and never log tokens.

Scheduled messages become eligible at their server publication time. Persist cursors only after applying a page. Read-state changes are a separate stream. Recall and expiry require client synchronization or local expiry enforcement. A disconnected device cannot be remotely cleared.

## Security and activation

All Firestore client access is denied. Only the trusted backend may access administrative collections. Customer authentication never confers an administrative role. The admin backend requires Google plus the pinned SMS factor. TOTP recovery is disabled. The production customer resolver, endpoint hosting, quotas, IAM, indexes, retention and monitoring need separate review and approval. No live URL is available yet.
