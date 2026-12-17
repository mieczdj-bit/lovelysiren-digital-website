# RTA integration handoff · Release 003

All routes remain disabled by default. This contract describes local code, with no live endpoint or service identity approved. The RTA Producer owns the adapter and Google Play verification. See [v1](../GAME-ECOSYSTEM-CONTRACT-V1.md) and [026A](../RTA-ECOSYSTEM-026A-SUPPLEMENT.md) for event and mailbox details.

## Authentication and routing

The company customer Hosting rewrite exposes POST `/api/company/<operation>` for user requests. Send the company Firebase ID token in Authorization Bearer, with JSON and an exact approved Origin. The company checks revocation, Google subject, UID, lifecycle and consent. Resolve never creates an identity. Enroll only after approved adult eligibility and policy acceptance. A password upgrade retains the same UID and LSD ID.

Trusted backend routes use the approved company function base plus the operation name. Send a short-lived Google service ID token with the exact configured audience, verified subject and email mapped to product `rta`. A Firebase user token does not authorize these routes. Never ship service credentials in the app. Confirm actual URLs and caller identities with the CPO before integration.

| Operation | Caller | Purpose |
| --- | --- | --- |
| identity.resolve.v1 | company user | Resolve existing ID or return missing-company-account |
| product.link.challenge.v1 | company user | Obtain short-lived single-subject challenge for product rta |
| product.link.complete.v1 | RTA backend | Submit challenge and independently verified productUid |
| purchase.apply.v1 | RTA backend | Record verified purchase state and revision |
| purchase.restore.v1 | RTA backend | Restore verified ownership after completed company deletion |
| features.ingest.v1 | RTA backend | Submit validated, account-bound stat or achievement event |
| ecosystem.game.v1 | RTA backend | Profile, share, mail, action, bulk or bulk-page |

The backend must verify the product UID belongs to the authenticated player before calling link completion. No email or display-name matching. Existing RTA IDs and guest saves remain independent. A missing company account never triggers silent enrollment.

## Purchase restoration

Use an opaque stable purchase reference derived and retained by the trusted RTA backend. Never send raw Play tokens to the company. Example apply body:

```json
{"version":1,"lovelySirenId":"lsid_<uuid>","purchaseRef":"<opaque-reference>","sku":"<approved-sku>","revision":1,"state":"active"}
```

Apply only after server-side Play verification. Use monotonically increasing revisions for refunds and revocations. Retry identical requests after uncertain outcomes. A conflicting owner returns 409. Restore takes version, lovelySirenId, purchaseRef and verifiedRestore. Set verifiedRestore true only after fresh store and target ownership verification. The company permits reassignment only from a deleted identity and an active approved SKU, with an audit record. It never grants Play entitlements itself. Never restore from an email match or transfer a live owner's purchase.

## Operations and failure handling

Preserve guest play offline. Queue validated events under the original account with stable event IDs. Retry the identical payload with backoff and jitter on 429/503; stop on 403 and investigate 409. Refresh user authentication on 401, and obtain current consent on 428. Never replay under a different account. For mailbox bulk-page follow next until null and display per-item failures and protected rewards. Profile returns companyUsername, displayName, selectedAvatarId and owned IDs. Share only the opaque individual achievement URL. No credentials in URLs or logs.

RTA adapter work, real Play verification/refunds, cross-device restoration and live service-token validation require a separately authorized staging test. RTA-only deletion preserves the company account. No RTA source or infrastructure was changed in Release 003.
