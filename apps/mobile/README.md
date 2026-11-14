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

Core assessment forms were confirmed working on iPhone before the workspace expansion. The new journal, recovery, review and administration paths need real-device acceptance. Web preview keeps local drafts in memory, without plaintext persistent storage.

## Server update required

Native original downloads and review decisions require the prepared backend update. Review buttons fail closed until /api/mobile/capabilities confirms installed guards. All four amendment forms use version-checked correction routes. TMH 9 requires the prepared server update and its capability flag; integration probe-only tests also require the new flag.

Review changes in C:/Users/User/asset-v-roads-backend, including the download-ticket and bounded audit-pack handlers and migration 202611130001_mobile_review_source_guards.sql. The migration and matching review/approval API changes must be staged together. Nothing has been deployed or applied to a database.

## Validation and release

Run npm.cmd test and npm.cmd run typecheck for local checks. The backend has separate new tests under tests/roads/mobile-*.test.mjs. Unit tests do not certify native encryption, database concurrency or real-phone behaviour.

EAS profiles are in eas.json. The suggested identifier com.assetvroads.app is configured for both platforms; store registration and signing still need verification. npm.cmd run release:check reports unmet release gates. See [RELEASE-STATUS.md](RELEASE-STATUS.md) for actual limits, deployment coordination and device acceptance requirements, and [FEATURE-PARITY.md](FEATURE-PARITY.md) for implementation scope.
