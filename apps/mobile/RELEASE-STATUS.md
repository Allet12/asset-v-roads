# Release status — 14 November 2026

The parity expansion is implemented locally. It is not yet certified as a 100% replica or production-ready release. FEATURE-PARITY.md maps the source coverage to actual website workflows and identifies the remaining acceptance.

## Local validation

- 90 mobile contract/model tests passed.
- 12 focused backend evidence-ticket, audit-pack and amendment tests passed.
- TypeScript passed; Expo Babel transformed 83 app/source files; runtime import analysis found no cycles at that checkpoint. Final checks are rerun after subsequent edits.
- The earlier all-platform Metro export stalled without producing a verified bundle. Source transform success is not a native build success.

## Backend activation

Review the local backend diff, including amendment-contract.ts, evidence-download-ticket.ts, audit-pack.ts, index.ts, road-routes.ts, tmh19-independent-review.ts and migration 202611130001_mobile_review_source_guards.sql. Apply matching source-version locks and API writers together in an isolated staging environment. Test simultaneous review/amendment, independent maker/checker, transaction rollback, lost responses and cross-tenant requests.

No PostgreSQL/Docker/Deno runtime was available to execute the migration here. The existing browser staging mode is not an isolated Supabase staging database. Reconcile the baseline according to backend supabase/live-migrations/README.md; do not blanket-push its migration history into production. No production deployment is authorised or performed.

Review/approval controls fail closed until /api/mobile/capabilities reports installed database guards. TMH9 amendments and integration probe-only testing also require the matching new capability flags. Other existing endpoints remain subject to server permissions and limits.

## Native commissioning

Use signed preview builds for camera/background/native acceptance. Optional background sync retains a short-lived bearer session in OS SecureStore only after explicit consent, for at most 11 hours. Disable, logout and expiry clear consent. The OS chooses scheduling; this is not guaranteed delivery or offline sign-in. Foreground sync remains available. Encrypted keys require an unlocked device.

Test every row of FEATURE-PARITY.md on iPhone and Android with actual authorised test accounts. Earlier confirmation that the app/forms work does not certify newly added actions. Include denied permissions, key loss, interrupted drafts, changed revisions, duplicate submissions, exported original hashes, cancelled reports, print/share cleanup and embedded RRAMS. Sync or preserve pending Expo Go work before switching application sandboxes: keys/files do not automatically migrate.

## Build and release gates

- Complete all-platform bundle export and signed preview builds.
- com.assetvroads.app is configured for both platforms; verify registration/signing and supply EXPO_PUBLIC_ANDROID_MAPS_API_KEY restricted to the Android package and signing certificate.
- Run npm audit with working npm advisory access. Previously reported moderate advisories are not cleared by these checks. Review fixes before accepting breaking dependency upgrades.
- Verify native report/sharing temporary-file lifecycle and local retention policy before large campaigns. The encrypted notebook currently caps at 200 record identities.
- The legacy audit chain and signed bridge still need staging concurrency, transfer-limit and security testing. Stored policy settings are not evidence of implemented MFA or full security certification.

npm.cmd run release:check must remain failing until real acceptance evidence exists. Record genuine results in release-acceptance.json; never fabricate evidence to satisfy a gate. Deployment, store signing/submission and production approval remain separate steps.
