# Release 009 controlled acceptance matrix

All live cases are pending explicit deployment and provisioning approval. Use the designated permanent player only for non-destructive checks. Use separately approved disposable identities for deletion and isolated test awards. The reviewer identity is separate from the administrator and permanent player.

| Case | Local evidence | Controlled live acceptance |
| --- | --- | --- |
| Password registration and validation | Unit tests and isolated Auth emulator | Verify invitation scope, personal fields and consent |
| Verification, resend and reset | Unit tests and isolated Auth emulator | Verify real email delivery, expiration and action links |
| Google registration | Existing Google tests and shared initializer | Verify company subject, names and missing fields |
| Session restore and cross-device | Isolated Auth emulator sign-in | Restore and resolve the same ID on two devices |
| Password to Google | Unit binding tests and Auth emulator | Reauthenticate both providers and verify unchanged ownership |
| Google to password | Existing unit tests, emulator case skipped | Verify same UID with Identity Platform protected-email linking |
| Basic to Full | Unit upgrade tests | Confirm existing membership rules and consent |
| Profile and avatars | Existing unit tests | Verify edits, immutable username and selected avatar |
| RTA linking and guest transition | Existing contract tests | Verify trusted backend ownership and guest save handling |
| Achievements, Pearls and statistics | Existing ecosystem unit tests | Verify approved events and replay without duplicate awards |
| Customer mail and rewards | Existing ecosystem unit tests | Verify claim, read and duplicate prevention |
| Purchases and restoration | Existing purchase unit tests | Verify fresh Play proof, revocation and ownership |
| Deletion | Lifecycle tests and permanent-player protection | Disposable identity only, verify durable completion |
| Denial and suspension | Existing authorization and lifecycle tests | Verify unverified, unauthorized, suspended and revoked sessions fail |
| Administrator | Existing independent bootstrap preparation | Sole designated administrator, mandatory SMS MFA and server authorization |
| Reviewer | Private review-only invitation preparation | Dedicated verified email/password account, no administrator role |
