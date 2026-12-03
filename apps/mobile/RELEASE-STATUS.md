# Release status - 3 December 2026

The latest implementation is local and ready for user acceptance testing. It is not certified as a 100% replica or a production-ready release. Older sections below are historical checkpoints; FEATURE-PARITY.md records current coverage and limits. Deployment remains with the user.

## Recorded kilometre headlines — 1 December 2026

The local dashboard/network headlines now show recorded km and expandable surface/subcategory breakdowns. TypeScript, seven client tests, five backend handler/scope checks, web export and fixture-only browser dropdown checks passed. The user reported successful application of the SQL in Supabase. A dedicated read-only Edge Function, asset-v-road-network-summary, is prepared and wired into the app; it uses the existing hashed/expiring sessions and does not require deploying the main API checkout. Ten backend guard/auth/CORS checks and 24 focused client/parity checks passed. The new Edge Function is not yet deployed. Live totals remain unavailable until it is activated; they are never inferred from segment counts. See FEATURE-PARITY.md for the source-length and missing-data rules.

## Website design alignment — 1 December 2026

Local UI now follows the website's final white/turquoise overrides, shared typography and controls, sign-in card, desktop sidebar, lagoon-wave mobile header, dashboard figure strip, register table, assessment entry panels and lighter Asset360 styling. Automatic offline sign-in and existing encrypted work are preserved. Browser confirmation actions now render a real modal; native dialogs remain native.

Validation: TypeScript passed; the existing 130 contract/model tests passed; the 11 browser-offline tests also passed after changing export metadata/styles. The exported browser build passed a headless Chrome smoke check with fixture-only API interception: sign-in, dashboard and register at desktop/phone sizes, no page-width overflow at sign-in/register, and report confirmation opening/cancellation without runtime exceptions. Screenshots and results are under `.validation/website-ui/`. No production credentials or data were used in that check.

This is not complete visual or functional parity. Full GIS, track recording, bulk assignment management, complete Asset360 records, notebook backup/import, integration delivery UI and dashboard widgets remain tracked in FEATURE-PARITY.md. Native device tests and live role-by-role acceptance remain outstanding. These local changes have not been deployed or pushed by this task.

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

## Automatic offline flow - 27 November 2026

Implemented shared normal-sign-in handling across native Android/iOS and web. Only NETWORK/TIMEOUT failures may fall back to encrypted local unlock; incorrect credentials, activation requirements and server denials never do. A valid online sign-in verifies workspace identity before preparing access, refreshes minimal cached roles, and saves at most ten active assigned assets; opened roads are saved automatically within the existing snapshot limit. Offline access creates no server session.

Native identity uses account-password-derived AES-GCM protection and existing OS-protected data keys. Optional authenticated SecureStore biometric unlock is explicitly enrolled in signed native builds; device-PIN-only and browser biometric unlock are not claimed. Browser access adds a password-encrypted data-key wrapper to the existing header. Initial browser setup commits its wrapper atomically; older notebooks can be linked once without rewriting encrypted rows.

Foreground/resume/browser-online events revalidate account/workspace before retrying frozen Queued/Uncertain records, preserving idempotency and separate server receipts. Drafts are not automatically submitted. No retained server session is added; optional OS background sync still requires separate consent. Captured originals still need their existing verified upload workflow.

The earlier native WorkDatabase_Impl failure passed a user-supplied Firebase Pixel 5/API 30 Robo retest and screenshots after the keep-rule fix. That evidence predates this automatic-flow change. New signed Android/iOS, browser/Home Screen airplane-mode, password-rotation, biometric-cancellation and reconnect acceptance remain outstanding. No deployment, push or production database mutation is claimed for this work.

Automatic-flow validation: 129 tests passed at the first complete checkpoint; 18 focused automatic-flow cases include native storage adapters, browser atomic setup, changed-password recovery and blocking access after known online rejection without deleting the encrypted data key. Native crypto/Keychain and actual browser acceptance are still pending. All-platform Metro/Hermes export and app-shell cache preparation completed; final checks are recorded in .validation locally.

Final automatic-flow validation: version 0.1.2; TypeScript passed; 130 tests passed, zero failures/skips; 113 source files have no runtime import cycles. Metro exported web plus Android and iOS Hermes bundles successfully. Public offline-shell preparation completed for the local validation artifact. These artifacts are excluded from Git and are not a deployed release.

## Website workflow continuation - 2 December 2026

Implemented separate Inventory, six-type capture/history, the Road Infrastructure Assets register and re-assessment tabs, source-backed status/paving forms, progress-map Same as prev, and the Administration settings landing. Existing permission, version, idempotency, evidence and encrypted-journal guards remain in use. No production assessment, restoration, website edit or deployment was performed.

Current validation: full 201-test suite passed; final TypeScript passed; web export passed; isolated intercepted browser checks passed for Inventory selection, columns, recycle-bin view, status-to-paving forms and Administration with no runtime exceptions. Screenshots were reviewed at phone size. These fixtures do not verify actual municipal service availability or certify complete visual/functional parity. Native bundles and real-device acceptance are separate checks.

Final bundle check for this batch: EXPO_OFFLINE=1/CI=1 Metro export completed for web, Android and iOS; native Hermes artifacts are approximately 5.9 MB each under .validation/bundles. Final 23 focused tests passed after the last permission/navigation adjustments. Public web offline shell rebuilt (64 files, 3,796,506 bytes). Non-fatal noble/hashes crypto.js export warnings remain. No signed APK/IPA or hosted release was created by these checks.


## Additional website workflow implementation - 2 December 2026

Dashboard preferences now affect the landing page. Added source navigation destinations, validation screen/template, report landing, bulk field scheduling with partial-result accounting, all-assignment view, scoped Asset360 exception counts, and delivery retries. Added independent GPS field-track observation recording/export with source quality rules and encrypted device storage. The website checkout is unchanged. No new business feature is intended beyond the existing offline addition.

Validation checkpoint: 209 automated tests passed, zero failures; TypeScript passed before the final storage/UI adjustments; Android, iOS and web Metro/Hermes export completed. Final web fixture and TypeScript checks are recorded below when finished. These are build/fixture checks, not signed-device or live-service certification. Existing offline drafts were not migrated or deleted. Native GPS permissions, recorder interruption/recovery, encrypted-file replacement and native share still require device acceptance.


## Current completion checkpoint - 3 December 2026

GPS track updates, encrypted portable notebook backup/restore, session-bound automatic notebook reopening and explicit full-municipality offline geometry preparation are implemented. Existing offline assessment forms, encrypted originals and receipt-based synchronisation remain present. The source website checkout is clean at 246dca21.

231 automated tests passed with zero failures. Final TypeScript passed. Expo export completed for Android, iOS and web; Android/iOS Hermes bundles are approximately 6.1 MB each. The public web offline shell contains 69 files (3,915,730 bytes). Offline-map browser checks passed: preparation/readback, cold-reload normal-password unlock, saved name search, source condition and cached Asset360, with no offline API calls and zero runtime exceptions. Final isolated browser checks also passed for dashboard preference saving, validation, approvals, report landing, bulk selection, observed GPS fixes, encrypted GPS queue receipt and no duplicate PATCH after reload; Inventory, column controls, recycle-bin view, road-status and paving reassessments, Administration; map-first landing, assessed-kilometre history tabs, session restoration and original 12-hour expiry; encrypted backup, refusal to overwrite existing notebook records and restoration into an empty notebook preserving current offline access. All five browser fixture suites reported zero runtime exceptions. These checks used only intercepted fixture data.

Native camera/GPS, permissions, encrypted file moves, sharing, airplane-mode restart and actual API writes still require signed Android/iPhone acceptance. Android street/satellite imagery also requires a correctly restricted EXPO_PUBLIC_ANDROID_MAPS_API_KEY in the build environment; it is absent locally and remote EAS configuration has not been verified. Prepared road geometry is available separately from online imagery. No acceptance evidence was invented, no release gate was waived, and no APK/IPA was built or deployed.

Final syntax/transform check: Expo Babel transformed 217 source files successfully. The complete Metro dependency graph was separately resolved by the all-platform export above. No real-device acceptance is inferred from either check.
