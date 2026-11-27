# Release status — 24 November 2026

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

## Offline browser expansion — 24 November 2026

Prepared for both Android Chrome and iPhone Safari/Home Screen: opt-in encrypted IndexedDB storage, selected asset snapshots, original retention, passphrase-only local access and a public app-shell cache. Export preparation injects manifest/apple-touch metadata for Expo single-page output and generates a versioned worker from an exact public asset allowlist. Changing worker policy changes its cache version. No API/session/evidence-response caching or offline server impersonation is used.

The focused contract suite covers passphrase recovery, encryption/proof binding, damaged entries, scope separation, concurrent generations and network-only authenticated requests. Desktop browser automation was attempted but the controlled browser could not connect/start in this environment; it is not recorded as passing. Safari and Android browser airplane-mode, reload, permission, quota and reconnected upload/sync acceptance remain mandatory. The native Android APK has a reported immediate-close fault; compilation success does not resolve it.

Use the stable offline-preview alias and the acceptance sequence in README.md. Backend deployment and production release gates remain separate. No production database update was made by this browser expansion.

Latest local offline validation (24 November): 101 tests passed; TypeScript passed; 98 source files passed Expo Babel transforms with no runtime import cycles. The web export completed with 56 cached public files (~1.6 MB), verified manifest/apple-touch metadata and install icons. EAS CLI access from this execution session failed before authentication could be checked, so no updated hosted deployment is claimed.

## Native offline reopening expansion — 24 November 2026

The source now adds offline reopening without preserving a server login: a passphrase-encrypted native profile, local route available from sign-in, explicitly encrypted asset snapshots and capture/original recovery through the existing vault. Source data keys and file journals retain their existing format. Native profile identity includes the last verified role and is scoped to API project, tenant and user. Native setup is online; local unlock/capture needs no server session. Live permissions are checked on reconnected submissions.

Nine focused native profile/snapshot model tests passed at the initial checkpoint, using Node PBKDF2/AES-GCM to exercise identity binding and ciphertext corruption. The actual Expo crypto/Keychain/file adapter still needs native-device testing. @noble/hashes 1.8.0 is now installed and recorded in the lockfile. All 111 contract/model tests and TypeScript pass, including the standard PBKDF2-SHA256 vector and a comparison at the production 600,000-iteration cost. Native Expo crypto/file/Keychain behaviour still requires real-device acceptance; passing Node tests does not certify that adapter.
