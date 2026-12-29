# Company purchase audit deployment

Company revision 00026-lip is active. Source-only deployment preserves enrollment and linking enabled and purchase linking and reviewer access disabled. Anonymous service probe returned 403. Apply and restore returned 503 behind the closed gate.

Isolated Firestore demo project passed concurrent eligible enrollment and canonical identity preservation, synthetic apply/replay/restore/refund, stale revision denial and per-revision audit reads. The synthetic reference is explicitly non-Google and non-commercial. These writes occurred only in the disposable emulator.

Rollback source is held outside Git in the operator's private release directory as 00025-ven.zip. SHA-256 is 6BB66FFBA16E867E2E0B28B686EBD162D5B606A94143FCFB4FEE92DA4ED587BE. Rollback is a source-only redeploy of this archive after confirming no intervening source change.

Live eligible enrollment and RTA linking still require an authorized interactive test-account session. No Play transaction is a pre-upload requirement.
