# Pass 022A — local company interfaces

All routes are disabled by default. The company Firestore implementation is independent of legacy RTDB. No cloud changes or billing activation are authorized.

## Customer lifecycle

Use company Firebase ID tokens on the existing company API. POST profile.read.v1 with {} and profile.update.v1 with displayName. For changed published policies, policy.accept.v1 takes accepted, termsVersion and privacyVersion after explicit consent and recent sign-in. The backend records document hashes. Password recovery uses Firebase sendPasswordResetEmail in the company client; configure verified sender and authorized domains before enabling it. Password login requires Full Membership.

POST account.delete.v1 with confirm:true after recent authentication. It fences the identity before returning operationId and a secret. Store the secret securely until account.delete-resume.v1 completes with operationId and secret. It authorizes retry without a now-deleted user token. The operation deletes Auth and the bounded company profile/progress/reward/avatar/inbox records, removes product identity mappings and retains minimal identity tombstones to prevent reallocation. A partial Auth failure remains fenced for retry. Product purchase evidence is retained separately. Before live release, approve retention periods, deletion of policy and challenge records, operator recovery for lost responses, and a verified process for restoring legitimately owned purchases after deletion. No automatic identity reassignment is permitted.

## Product linking

POST product.link.challenge.v1 with product using a recently authenticated company user. Transfer the short-lived opaque challenge to the product backend. That backend must verify its own user and send product.link.complete.v1 with challenge and productUid using its allowlisted service OIDC token. The company enforces reciprocal one-to-one ownership. Repeated identical completion is safe; conflicts require review. No email matching or client-supplied ownership proof.

## Features

features.profile.v1 returns selectedAvatarId and ownedAvatarIds. avatar.standard.v1, avatar.select.v1 and avatar.redeem.v1 take avatarId; redemption also takes a stable requestId. The server validates the approved catalog and debits points atomically. Only owned avatars can be selected. Read again on other devices for the current selection.

A trusted product backend calls features.ingest.v1 with lovelySirenId, eventId, gameId, kind (stat or achievement), and stat/value or achievementId. The service identity supplies product scope. The backend requires a product link and Full Membership. Queue validated events offline with stable IDs and retry until acknowledged. Duplicate payloads are accepted once, conflicting reuse is rejected. Definitions, permitted stats and point amounts come from server controls. Client-only gameplay evidence cannot award points. The website signed-in visit route is achievement.website-visit.v1, with no client-supplied points. Its requirements and reward remain unapproved until configured.

## Limits and release gates

The local bounded documents reject new entries at 500 and require a sharded ledger migration before scale. Product links are capped at 50 per account. No final avatar artwork, prices, achievement conditions or reward values are approved. Test catalog values are synthetic only. Keep COMPANY_LIFECYCLE_ENABLED, COMPANY_FEATURES_ENABLED, COMPANY_LINKS_ENABLED and existing gates false. Live activation requires billing and infrastructure approval, IAM isolation tests, approved legal retention and recovery, real authentication/linking and product verification, and a reviewed scalable retention strategy. RTA source and infrastructure remain unchanged.
