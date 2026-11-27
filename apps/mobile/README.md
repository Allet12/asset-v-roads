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

The public API connection is in src/config.ts; optional overrides are listed in .env.example. Never add service-role keys, database passwords or integration secrets to mobile configuration. App sessions stay in memory by default. Optional background-sync consent retains a short-lived session in OS SecureStore for up to 11 hours.

## Use

- Roads: search the server-side register, select an asset and open Asset360.
- Capture: verification, GPS, original evidence, maintenance/disposal requests, TMH 9 paved/gravel drafts, traffic counts, individual sign surveys and TMH 19 structure observations.
- More: saved history/amendments, review inbox, defects/issues, reports/audit, notifications, dashboard preferences and encrypted drafts/sync. Administrators also have account, role, reference, settings/status and assignment creation controls.
- RRAMS: existing engineering website with separate sign-in. Asset V tokens are never copied into its browser session.

Original evidence must be uploaded and reach Stored before it can be selected by an assessment. Uploads retain encrypted originals until the matching server acknowledgement. New assessment submissions are journalled before sending. Use Save encrypted draft to retain incomplete work; there is no autosave or offline sign-in. Connect once after sign-in to verify the notebook identity. Reopen retained work under More > Encrypted drafts and sync. Foreground synchronisation is explicit. Optional OS-scheduled background sync sends only records already queued, with explicit short-lived credential-storage consent. Signed native builds are required for background acceptance.

Core assessment forms were confirmed working on iPhone before the workspace expansion. The new journal, recovery, review and administration paths need real-device acceptance. The web app supports an opt-in passphrase-encrypted IndexedDB notebook and a public app-shell service worker. Until enabled and unlocked, browser drafts remain in memory. Server sign-in is online; offline unlock grants access only to retained local work.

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

1. Wait for the app-files-cached message, sign in, and select a road/structure from Roads.
2. Open More > Encrypted drafts and sync. In Offline access, enable the encrypted browser notebook with a separate passphrase of at least 12 characters. Confirm it; no reset/recovery is available.
3. Choose Keep [asset tag] for offline capture. Only selected snapshots are downloaded, up to 100. Repeat for the planned fieldwork.
4. Open saved offline work and load its roads/drafts. Turn on airplane mode, close/reopen the app, then unlock using the same email and offline passphrase. This is local access, not a server session.
5. Start or resume an assessment and explicitly Save encrypted draft. Pending original photos/files can be retained per asset. Original hashes and file names remain visible after refreshing the notebook.
6. Reconnect, sign in as the same account, unlock the existing browser notebook under More, and reopen drafts. Submit only after checking observations/GPS; frozen uncertain submissions retain their original key. Upload retained originals from the same Asset360 before linking their server evidence IDs to an assessment.

The service worker caches only public exported app files, never API replies, session tokens or remote evidence. Browser records use AES-256-GCM with a per-notebook salt and PBKDF2-SHA256 (600,000 iterations). The derived key stays in memory; a reload, explicit lock or sign-out requires unlocking again. Existing in-memory records can be migrated after unlock without discarding conflicting copies.

Browser storage is not a permanent backup. Private browsing, clearing site data, device storage pressure and browser eviction may remove it. Use the same address and browser/container; synchronise regularly. Live register searches, official map tiles, approvals, reports requiring server data and embedded RRAMS are not available offline. No Safari background delivery is promised. The installed Android APK's startup crash is separately awaiting a device crash log.

## Update the installed Android APK

```powershell
npx.cmd eas-cli@latest build --platform android --profile preview
```

Version 0.1.1 uses remote Android version-code auto-increment for preview builds. Keep the same com.assetvroads.app package and existing EAS Android keystore. Install the resulting APK as an update over the old app; uninstalling or clearing app data can remove retained encrypted fieldwork. This build includes the current shared/native source, while browser-only PWA features stay in the web deployment.

The reported immediate-close fault has not been diagnosed without its Android crash log. A successful build is not evidence that this fault is fixed. Capture the new build's crash report if it still closes; scripts/capture-android-crash.ps1 is available for an authorised USB-connected device.

## Native offline reopening (Android APK and iOS native builds)

Install the password-key derivation dependency before the next build:

```powershell
npm.cmd install
npm.cmd run typecheck
npm.cmd test
npx.cmd eas-cli@latest build --platform android --profile preview
```

The native offline profile uses @noble/hashes PBKDF2-SHA256 (600,000 iterations) and Expo AES-256-GCM. The profile contains only the last verified user/workspace identity and role, encrypted under a separate offline passphrase; it never retains a server password or bearer token. Existing encrypted drafts and originals keep their current per-owner SecureStore-protected key and file journals. New source snapshots use the same OS-protected key with their own authenticated namespace. No destructive data/key migration is performed.

In the newly installed APK, prepare access while online:

1. Sign in, select a road/structure and open More > Encrypted drafts and sync.
2. Under Offline reopening on this device, choose a separate passphrase (at least 12 characters), confirm it and enable offline reopening. An already complete profile must be unlocked or explicitly disabled online before replacement. Interrupted profile files are preserved.
3. Use Save [asset tag] for offline capture. Repeat for the roads planned for fieldwork, up to 100 snapshots. Incomplete and existing drafts can still be resumed without a snapshot.
4. Open saved local roads and drafts and load the notebook. Turn on airplane mode, close and reopen the installed app, then use Unlock saved offline work on the sign-in screen. Enter the same email and offline passphrase, then load the retained work.
5. Start/resume TMH9, traffic, sign or TMH19 drafts, capture optional GPS where the source form permits it, and retain original photos/files. Save drafts explicitly. Offline work does not establish verification or engineering approval.
6. Reconnect and sign in as the original account. Reopen the usual encrypted drafts page and submit/retry using the retained source records. The server verifies current roles, identity, source versions and evidence before accepting records. Upload retained originals from the same Asset360 before linking their server evidence IDs.

The local profile unlocks no server session and cannot fetch a live register or decide approvals. It locks on restart, explicit lock/sign-out/account changes and returning after at least five minutes in the background. A camera/file action that began while unlocked may finish retaining its original under that same owner even if the UI is locked on return. Uninstalling/clearing app data, key loss or forgetting the passphrase can make offline work unavailable; preserve the existing signing identity and synchronise regularly.

Android/iOS native source is shared, but real-device acceptance is still required for both platforms. The reported older Android APK startup crash remains a separate unresolved fault pending a device crash log; no claim is made that adding local access fixes it. iPhone standalone distribution still requires Apple signing; the web/Home Screen offline option remains separate.
