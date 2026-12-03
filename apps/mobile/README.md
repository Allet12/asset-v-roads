# Asset V Roads mobile

React Native / Expo SDK 58 app using the existing Asset V API and its custom session authentication. The RRAMS website is embedded separately; its acceptance testing remains deferred.

## Run

```powershell
cd C:\Users\User\IdeaProjects\asset-v-roads\apps\mobile
npm.cmd install
npm.cmd run typecheck
npm.cmd test
npx.cmd expo start --lan --clear
```

The public API connection is in src/config.ts; optional overrides are listed in .env.example. Never add service-role keys, database passwords or integration secrets to mobile configuration. Accepted login sessions are retained for the server's original 12-hour window: native tokens in OS SecureStore, browser sessions in an encrypted device store. Passwords are not saved. Restoration verifies current user and workspace with the server. Remembered email and platform password-manager autofill avoid retyping; this does not bypass expiry or revocation. Optional background-sync consent retains a short-lived session in OS SecureStore for up to 11 hours.

## Use

- Roads: search the server-side register, select an asset and open Asset360.
- Capture: verification, GPS, original evidence, maintenance/disposal requests, TMH 9 paved/gravel drafts, traffic counts, individual sign surveys and TMH 19 structure observations.
- More: saved history/amendments, review inbox, defects/issues, reports/audit, notifications, dashboard preferences and encrypted drafts/sync. Administrators also have account, role, reference, settings/status and assignment creation controls.
- RRAMS: existing engineering website with separate sign-in. Asset V tokens are never copied into its browser session.

Original evidence must be uploaded and reach Stored before it can be selected by an assessment. Uploads retain encrypted originals until the matching server acknowledgement. New assessment submissions are journalled before sending. Use Save encrypted draft to retain incomplete work; there is no form autosave. A successful online sign-in automatically prepares encrypted local access. The same email/password can later unlock saved work offline without creating a server session. Recently opened roads and up to ten active assigned roads are saved within the 100-snapshot limit. Foreground sync revalidates the account and workspace and sends only previously queued submissions. Optional OS-scheduled background sync sends only records already queued, with explicit short-lived credential-storage consent. Signed native builds are required for background acceptance.

Core assessment forms were confirmed working on iPhone before the workspace expansion. The new journal, recovery, review and administration paths need real-device acceptance. The web app automatically prepares an account-password-protected IndexedDB notebook and caches public app files. Storage or setup failures are displayed; do not rely on offline recovery until readiness is shown. Older separate-passphrase notebooks remain available and can be linked once without deleting their work. Server sign-in is online; offline unlock grants access only to retained local work.

## Server update required

Native original downloads and review decisions require the prepared backend update. Review buttons fail closed until /api/mobile/capabilities confirms installed guards. All four amendment forms use version-checked correction routes. TMH 9 requires the prepared server update and its capability flag; integration probe-only tests also require the new flag.

Review changes in C:/Users/User/asset-v-roads-backend, including the download-ticket and bounded audit-pack handlers and migration 202611130001_mobile_review_source_guards.sql. The migration and matching review/approval API changes must be staged together. Nothing has been deployed or applied to a database.

## Validation and release

Run npm.cmd test and npm.cmd run typecheck for local checks. The backend has separate new tests under tests/roads/mobile-*.test.mjs. Unit tests do not certify native encryption, database concurrency or real-phone behaviour.

EAS profiles are in eas.json. The suggested identifier com.assetvroads.app is configured for both platforms; store registration and signing still need verification. npm.cmd run release:check reports unmet release gates. See [RELEASE-STATUS.md](RELEASE-STATUS.md) for actual limits, deployment coordination and device acceptance requirements, and [FEATURE-PARITY.md](FEATURE-PARITY.md) for implementation scope.

## Offline web preview on Android and iPhone

Build and deploy to a stable test alias:

```powershell
npm.cmd run export:web
npx.cmd eas-cli@latest deploy --alias offline-preview
```

Use the alias URL printed by Expo, expected to be https://assetvroads--offline-preview.expo.app. A different immutable deployment URL is a different storage origin; notebooks are not shared between addresses. The export:web script adds the public service worker allowlist and iPhone install metadata after Expo export. A plain expo export does not run that preparation.

On iPhone, open the alias in Safari and use Share > Add to Home Screen. On Android, open it in Chrome and use Install app / Add to Home screen. Open the installed web app online first; an installed Home Screen app can use a different storage container from an ordinary Safari tab.

1. Wait for the app-files-cached message, then sign in online normally. Wait for Offline access ready.
2. Open the roads you need. The app saves opened roads and up to ten active assigned roads automatically. It does not download the entire register. The storage limit is 100 snapshots; a failed save must be retried while connected.
3. Turn on airplane mode and close/reopen this same browser or Home Screen app. Enter the same email and last successful online password, then tap Sign in. Connection failures use local unlock automatically; Open offline with this email and password avoids waiting for a network timeout.
4. Saved roads and drafts load automatically with an Offline mode banner. Create/edit assessments and explicitly save drafts; retain originals as needed. Live maps and server workflows remain online-only.
5. Reconnect and sign in normally. Already queued or uncertain submissions retry with their frozen keys after account/workspace checks; incomplete drafts remain local until reviewed and explicitly queued. Original uploads and engineering approval remain separate.
6. Existing separate-passphrase notebooks: unlock once under More > Encrypted drafts and sync, then use Link / refresh my normal password for offline access. This adds an encrypted key wrapper without replacing drafts, originals or the old unlock path.

The service worker caches only public exported app files, never API replies, session tokens or remote evidence. Browser records use AES-256-GCM with a per-notebook salt and PBKDF2-SHA256 (600,000 iterations). The data key stays in memory while unlocked and its persisted automatic wrapper is encrypted under a password-derived key; the password itself is never saved. A reload, explicit lock, sign-out or five minutes in the background requires unlocking again. Existing in-memory records can be migrated after unlock without discarding conflicting copies.

Browser storage is not a permanent backup. Private browsing, clearing site data, device storage pressure and browser eviction may remove it. Use the same address and browser/container; synchronise regularly. Live register searches, official map tiles, approvals, reports requiring server data and embedded RRAMS are not available offline. No Safari background delivery is promised. The WorkManager startup crash was reproduced in Firebase and addressed with a narrow release keep rule; the subsequent Pixel 5/API 30 Robo test and screenshots passed. This does not certify the new automatic flow.

## Update the installed Android APK

```powershell
npx.cmd eas-cli@latest build --platform android --profile preview
```

Version 0.1.2 uses remote Android version-code auto-increment for preview builds. Keep the same com.assetvroads.app package and existing EAS Android keystore. Install the resulting APK as an update over the old app; uninstalling or clearing app data can remove retained encrypted fieldwork. This build includes the current shared/native source, while browser-only PWA features stay in the web deployment.

The previous WorkDatabase_Impl startup fault passed its Firebase retest after the keep-rule fix. Retest this new APK, including offline access. scripts/capture-android-crash.ps1 remains available for an authorised USB-connected device.

## Automatic offline reopening (Android and native iOS)

The normal online sign-in automatically stores an AES-256-GCM protected minimal local identity, using PBKDF2-SHA256 at 600,000 iterations. It stores neither the password nor a server token. Existing per-owner data keys, drafts, originals and journals retain their format. Subsequent successful online sign-ins refresh the protected identity and role. Password changes inside the app refresh access while preserving data.

Use the same sequence as the web app above: sign in online once, wait for readiness, open relevant roads, then reopen offline with the same email/password. Optional biometric unlock can be explicitly enrolled under More > Encrypted drafts and sync on a signed native build with enrolled biometrics. It uses authenticated OS SecureStore; Expo Go and browsers use password unlock. A device-PIN-only unlock is not implemented.

Existing separate-passphrase native profiles remain supported. There is no destructive data migration. Explicit lock/sign-out, restart or returning after at least five minutes in the background locks local access. A camera/file action already in progress can finish retaining its original for the same owner.

Account-password reset on another device cannot decrypt a browser's existing password wrapper. Sign in online with the new password, then open More > Encrypted drafts and sync. Supply the previous online password in the recovery field and the current password to link the same encrypted data key. If local access is not blocked, unlocking offline with the previous password before signing in also preserves the key for rewrapping. Do not clear site/app data. Forgotten old passwords/passphrases and lost OS keys may make local data unrecoverable. Revocation cannot be learned while disconnected; known online rejection locks automatic access, while encrypted work remains retained.

Android and iOS share the native source, but signed-device acceptance is required separately. The web/Home Screen app also requires a new web export/deployment. Changing code or building Android does not update the hosted web app or native iOS installation. No automatic-offline release has been deployed by this change.

### Latest website integration

See WEBSITE-REFERENCE-UPDATE.md for the pinned website reference and acceptance limits. Browser GIS works with authenticated viewport geometry; optional Google street/satellite imagery uses EXPO_PUBLIC_GOOGLE_MAPS_WEB_API_KEY with website referrer restrictions. The key is public client configuration, never a server credential.

TMH 9 block/concrete sheets retain the website observation codes, context and construction applicability. Local draft status and confirmed server receipts remain separate from engineering approval. Do not clear browser storage or reinstall to refresh a build containing unsynced work.

To reuse the existing website public browser map key, run `node scripts/use-website-maps-key.cjs` in apps/mobile, then restart with `npx expo start --clear`. This only updates the app local .env. Google website/referrer restrictions must allow localhost and the deployed app domain. It does not alter restrictions or enable offline basemap downloads.

## Local acceptance pass - 3 December 2026

From apps/mobile, run `npx.cmd expo start --clear` to test the current source. Keep existing app/site data so unsynchronised fieldwork is preserved. This command starts development; it does not deploy a release.

1. Sign in online and compare the landing, navigation, wording, road filters/details and assessment forms with the pinned website. Confirm the km dropdowns and the separate progress-map and condition-GIS purposes.
2. Open relevant roads and wait for automatic offline readiness. For the complete geometry layer, explicitly choose Prepare all roads offline under Encrypted drafts & sync and wait for the verified road-count confirmation.
3. On a signed native build (or a previously loaded stable hosted web app), switch to airplane mode, restart and unlock using the same account email/password. Confirm saved roads, local assessment drafts and prepared-map name search/condition details. Street/satellite imagery needs internet. A development server cannot establish a cold-start offline web-shell result.
4. Reconnect and verify frozen queued submissions receive matching server receipts once. Retained drafts are not silently submitted. Check changed-revision conflicts and original photographs. RRAMS centrelines cannot be replaced by GPS observations.
5. On Android and iPhone separately, check actual GPS/camera permissions, background interruption, encrypted recovery, native sharing and map configuration. A successful JavaScript/Hermes export is not physical-device acceptance.

Current local results and release limitations are in RELEASE-STATUS.md. No production deployment or Git push was performed.
