# RTA live integration handoff · Release 005

The approved Android package is `com.lovelysirendigital.roadtriparcade`. RTA Producer must confirm the Play Console app, actual product IDs, signing configuration and test tracks before verification. No SKU, service identity or live endpoint has been approved. The RTA repository and both RTA Firebase projects remain unchanged.

Use the [Release 003 contract](rta-production-handoff-003.md) and [game contract](../GAME-ECOSYSTEM-CONTRACT-V1.md) for payloads. Company identity lives in the independent company Firebase project. Preserve existing RTA UIDs, Player IDs, guest saves and offline gameplay. Never infer a company identity from an email match.

## Routing and trust

The proposed customer route is `https://<approved-customer-host>/api/company/<operation>`. Trusted server calls use the deployed company function URL plus the operation path, with the exact reviewed audience and a short-lived Google service ID token. The company verifies issuer, audience, subject, email and freshness against a product allowlist. A Firebase user token alone cannot authorize trusted calls. The customer route accepts a company Firebase ID token and approved browser origin. Never embed service credentials or send tokens in links.

After authorized Google sign-in, resolve the existing identity. Controlled enrollment requires age and policy consent and an approved permit. Membership upgrade retains the same ID. Request `product.link.challenge.v1` as the user, then call `product.link.complete.v1` from the trusted RTA backend only after verifying the RTA UID belongs to that player. Keep company and RTA sessions separate. No silent enrollment or automatic email merging.

RTA remains authoritative for Google Play purchase verification, refunds and entitlement decisions. Configure Play API access in the approved Google Cloud project and grant the trusted service account scoped Play Console access. Google lists View financial data, orders and cancellation survey responses and Manage orders and subscriptions for Play Billing API access. Review the minimum rights with the Producer before granting them. Use keyless service identity where supported. Never put Play tokens in the company ledger or client logs.

Call `purchase.apply.v1` only after verification, with an opaque purchase reference, approved SKU and increasing revision. For restoration use `purchase.restore.v1` only after fresh Play and target-ownership verification. Retry identical requests with backoff on 429/503, investigate 409, refresh user sign-in on 401 and obtain consent on 428. Keep offline events bound to the original identity and stable event IDs.

## Acceptance and dependencies

The RTA Producer supplies the service account email and immutable subject, approved SKU mapping, package verification evidence, and refund/test-purchase plan. The Website Producer supplies the exact audience and deployed URLs after authorization. Test first enrollment, repeat sign-in, cross-device profile and avatar, achievement and Pearl deduplication, mailbox claims, purchase restoration/refunds and unauthorized requests. RTA-only deletion preserves the company account. Company deletion uses its separate coordinated workflow. Verify both with disposable accounts before public enrollment.

Reference: [Google Play API setup](https://developers.google.com/android-publisher/getting_started).
