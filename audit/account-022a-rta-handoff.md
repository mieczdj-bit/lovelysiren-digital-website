# RTA integration handoff — Pass 022A

The current interfaces are local and gated. See account-022a-integration.md for lifecycle and feature contracts and account-021c-rta-handoff.md for purchase apply/restore. No live endpoint or service credentials are available.

Use identity.basic.v1 / identity.resolve.v1 with a verified company Firebase token. Keep RTA authentication and guest identity separate. For a link, obtain product.link.challenge.v1 from the signed-in company user, verify the RTA user server-side, then call product.link.complete.v1 with the challenge and verified RTA UID using a short-lived allowlisted service OIDC token. Never link by email.

RTA remains authoritative for Play verification and entitlement state. Use purchase.apply.v1 and purchase.restore.v1 with verified opaque product-scoped references. Handle refunds and revision conflicts. After linking, send server-validated features.ingest.v1 events for approved stats or achievements. Persist an account-scoped offline queue with stable event IDs and retry on reconnect. Do not award points locally. Read features.profile.v1 for owned and selected avatars; select through the company user interface or an appropriately authorized company client. Refresh after changes on another device.

Do not embed service credentials in the game. Implement account switching, revoked-token handling and conflict UI. All catalogs, point values and validation rules await approval. No RTA changes were made.
