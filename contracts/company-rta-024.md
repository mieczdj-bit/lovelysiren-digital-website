# RTA integration 024

Initial release requires guest gameplay to remain independent of company services, safe public announcement retrieval and local caching if announcements are enabled, and product-authoritative purchase verification and restoration when purchases are offered. Company identity linking must use verified Google subject and product ownership; never match by email. Keep company registration and optional services gated until approved.

Subsequent updates may add membership recognition, achievements, statistics, avatar synchronization and private mail after the corresponding gates and UI are approved.

Public GET announcements.v1?product=road-trip-arcade&cursor=<JSON> and releases.v1 with the same product return bounded pages. Omit cursor initially. Announcements return messages, cursor, hasMore and serverTime. Releases return items and next. Cache by product, apply removed tombstones and expiry, and retry with backoff. A failed service must never block play.

Authenticated company calls use the company Firebase token and exact allowed origin. identity.resolve.v1 returns existing identity. product.link.challenge.v1 returns a short-lived challenge; the trusted product backend calls product.link.complete.v1 with its verified productUid. purchase.apply.v1 and purchase.restore.v1 require a trusted service identity, not a client token. Product verification remains authoritative.

features.ingest.v1 accepts stable eventId, gameId and stat or achievement evidence from the trusted product backend. Retry identical events; conflicts require review. avatar.select.v1 and features.profile.v1 synchronize owned selections. Private mail requires an authenticated product binding. Use product-scoped retrieval and markRead, then readChanges for cross-device state. Account switching must isolate caches. Company deletion is a separate authorized workflow; RTA-only deletion must preserve the company account.

Error handling: 401 refresh sign-in, 403 stop unauthorized operations, 409 resolve conflicts, 429 back off, 503 retry later. Keep tokens out of URLs and logs. Endpoints and service identities remain disabled pending deployment approval. No RTA source changes are included.
