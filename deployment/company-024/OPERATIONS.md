# Company deployment package 024

Build locally with Node 22 using `node scripts/build-company-024.mjs`. The output under work/company-024/functions contains only the company entry and its source dependencies. Install with npm ci in the output for an isolated package verification. No test identities or preview servers are included.

Copy config.example.json outside the repository, replace all placeholders, and run `node scripts/preflight-company-024.mjs <config-path>` after building. The example intentionally fails preflight. The Firebase template is for review. Generate an approved deployment configuration pointing its functions source to the isolated output. Do not deploy the repository's general functions directory. The default package entry is company-entry.js.

## January checklist

1. Obtain Executive Producer approval for billing, budget, resource limits, project and region. The proposed $10 monthly alert is not a spending cap. Configure budget alerts, monitoring and service quotas separately.
2. Verify lovelysirendigital-4efeb and provision the approved Firestore database. Apply deny-all client rules and reviewed indexes after approval. Configure TTL for publicReadLimits and identityRateLimits.
3. Create distinct API, Auth guard, admin and public-read runtime identities. Review the role files in this directory. Verify inherited permissions and deny access to RTA projects. Firestore IAM is database/project scoped and does not enforce collection-level restrictions. Isolate the public read service in a separate approved read model or project if the required least privilege cannot be met.
4. Configure Identity Platform, authorized domains, Google sign-in, password recovery and SMS MFA only after approval. Keep ordinary customer sign-in free of admin MFA requirements. Limit SMS regions and quotas, and validate provider abuse protection.
5. Populate the reviewed runtime environment with explicit project ID, database URL and instance ID where legacy functions require them, four distinct service identities, exact origins, and approved service caller audiences. Set every activation gate false. The company package entry uses Firestore; legacy RTDB entry is excluded.
6. Run the package build, preflight and local regression. Deploy only after explicit authorization using the approved generated configuration. Verify deployed code and disabled gates, unauthorized requests, isolation and logs. Enable controlled tests one gate at a time after separate approval.
7. Verify real purchase ownership with the product backend, native SMS and revocation, deletion recovery, public cache behavior and abuse protection in an isolated authorized environment.
8. Roll back by disabling affected gates, revoking admin grants and sessions, and restoring the prior approved revision. Preserve audit and deletion operations. Investigate before reopening.

## Administrator bootstrap and recovery

The Executive Producer must independently verify the Google UID and phone out of band. A trusted operator provisions an expiring adminPermissions/{uid} grant with administrator role and phoneHash equal to SHA-256 of admin-phone: followed by the E.164 number. Never store the raw number in the grant. Verify the Google identity, authorize native Firebase SMS enrollment for that fingerprint, then require a fresh Google plus SMS session. The backend checks the token factor and role. Review audit entries and revoke sessions on removal.

If the sole administrator loses the phone, an independently authorized cloud operator verifies the Executive Producer through an approved out-of-band process. Disable the grant, revoke refresh tokens and portal sessions, remove the old Firebase factor using trusted administration, independently verify the replacement number, and update the fingerprint. Re-enable the expiring grant only after review. Enroll the replacement and test a fresh session. Record the operator action. If verification fails, keep access disabled. Maintain a separately controlled cloud recovery authority. TOTP recovery remains disabled.

## Retention recommendations — approval pending

| Collection | Proposed handling |
| --- | --- |
| lovelySirenIdentities, googleSubjects, firebaseIdentities | Remove profile data on deletion; retain minimal non-reallocation tombstones pending approved duration and recovery policy. |
| companyProfiles, companyProgress, companyStatistics, companyAvatarInventory, companyEventInbox | Delete on closure after fencing. |
| companyAchievementRecords, companyStatisticRecords, companyAvatarRecords, companyEventRecords | Delete in resumable pages if introduced. |
| companyRewards, companyRewardTransactions | Delete personal data; review whether detached transaction evidence needs 90 days for fraud disputes. |
| adminMail, adminMailRead | Delete private mail and account read state on closure. Shared broadcasts remain. |
| companyProductIndex, companyProductOwners, productIdentityLinks | Delete account mappings on closure. |
| verifiedPurchaseLinks | Retain minimum anti-replay and purchase evidence pending legal and financial review; proposed annual review. |
| membershipGrants, productLinkChallenges | Delete on closure; expire unused grants after their short validity window. |
| policyAcceptances | New records include an owner for paginated deletion. Review legacy hashed records and legal retention with Producer; proposed review after 12 months. |
| companyDeletionOperations | Keep minimum recovery evidence until completion; proposed 30-day review for cleanup. |
| adminAudit, releaseRevisions | Retain restricted audit history subject to approved period; proposed annual review. |
| adminSessions, adminAuthExchanges, adminAuthLimits, identityRateLimits, publicReadLimits | Expire or revoke sessions and clean expired counters with TTL; proposed 30-day audit review for session metadata. |

These periods are recommendations only. Do not configure permanent retention or automated purging until approved. Review historical records and unindexed legacy mappings before activation.
