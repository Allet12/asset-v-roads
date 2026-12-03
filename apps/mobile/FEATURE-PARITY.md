# Mobile functionality coverage — 24 November 2026

Target: native Asset V Roads workflows plus the existing RiskGrid RRAMS website embedded inside the app, as requested. This is an implementation inventory, not a claim of 100% tested parity.

## Recorded kilometre headlines — 1 December 2026

Dashboard and network-map headlines now use a shared recorded-length summary in km, with expandable total/surface/subcategory breakdowns. Gravel follows Earth, Ashfield, Reflect, Lock; Paved follows Block Paved, Flex Pave, Concrete. Unspecified or other recorded categories remain visible rather than being silently discarded. Non-length operational counts are separate from the kilometre headlines.

The prepared dedicated backend endpoint is `GET /functions/v1/asset-v-road-network-summary`, backed by `202612010001_road_length_summary.sql` in the existing backend checkout. It aggregates the complete authenticated entity's road-linear register on the server. Valid source chainage takes precedence, with explicit recorded lengthKm used when chainage is absent. Missing/invalid lengths remain unknown and are excluded with a coverage notice. No geometry length estimates or bulk client register downloads are used.

Validation: seven client contract/data-quality tests, five backend route/scope tests, TypeScript and web export passed. Isolated browser checks passed for km labels and both surface dropdowns on phone/desktop layouts using fixture responses. The user reported successful application of the SQL in Supabase. Live endpoint activation and native device acceptance are still pending. Until the dedicated summary function is deployed, the app explicitly reports unavailable lengths instead of substituting segment counts.

## Website design alignment — 1 December 2026

The existing local website is the reference, without fetching newer changes. The final white/turquoise stylesheet overrides, panels, controls, desktop sidebar, lagoon-wave mobile header/navigation, sign-in composition, dashboard tiles, register table and assessment entry layout have been aligned to that reference. Browser confirmations now use an actual modal instead of react-native-web's empty Alert implementation. Native confirmations retain the operating system dialogs.

This remains an adaptation, not certified 1:1 parity. See the 2 December continuation below for subsequently implemented workflows. Remaining differences include full GIS/work-area downloads, notebook backup/import, non-RRAMS authoritative GPS geometry updates, and platform-specific RRAMS behaviour. Complete visual and role-by-role functional equivalence has not been established. Shared styling does not implement those workflows. Native iOS/Android device acceptance and authenticated role-by-role comparison remain required.

`node scripts/verify-website-ui.cjs` checks the exported web build in an isolated headless Chrome profile with intercepted fixture API responses; it never signs into production. It records phone/desktop screenshots and checks report confirmation opening/cancellation. It is a browser smoke check, not a visual equivalence certificate or an offline acceptance test.

The active website assigns official register engineering, VCI/VGI, costing, Form D, TMH18/TMH22, GIS commissioning and municipal imports to RRAMS. See backend docs/SYSTEM-ROLES.md. Dormant Asset V engineering screens are not the current website contract. The app opens RRAMS inside its dedicated workspace; authentication remains separate.

| Website area | Mobile source coverage | Required acceptance |
| --- | --- | --- |
| Accounts | Sign-in/out, session expiry, password change, invitation request/activation with verified email proof | Email callback flow, revocation and account switching |
| Register | Separate Inventory workspace with selection/columns, complete ZIP and selected CSV exports, recycle-bin/restore service contracts; server search/pages and profile/surface/subtype/verification/municipality/ward filters, new field-discovered roads/structures, version-checked editing, RRAMS ownership lock | New/edit permissions, revision conflicts, source field round trips |
| Asset360 | All eleven detail sections, verify, GPS, original evidence/resume/download, evidence PDF, maintenance, incidents, transfers, disposal and financial requests where supported by existing API | Every action and denied role on both devices; updated backend contracts |
| Rapid verification | Native QR/barcode camera and manual lookup; trusted asset identity only | Camera permissions, actual municipal labels and duplicate matches |
| Field observations | TMH9 paved/unpaved, traffic counts, signs, TMH19, road-status and photographed unpaved-to-paved re-assessments; original evidence selection and GPS provenance | User previously confirmed core forms; retest expanded queue and recovery |
| Sign batches | Up to 50 independent encrypted sign records per batch, recovery, per-record frozen keys and partial receipts | Interruption, lost response, batch continuation and duplicate prevention |
| History/amendments | Six capture types, correction reason/version check, preserved evidence, retained provenance and review guards | TMH9 requires new backend; concurrency tests in staging |
| Reviews | Governed Asset360 request decisions, separate methodology preview and existing independent assessment review routes | Database source locks/transactional approvals must be installed; no self approval |
| Defects | Raise, list, resolve and receipt checks | Device and role tests; listing is bounded |
| Mapping | Selected-asset native map plus server viewport network clusters/centrelines, progress colours, source geometry, satellite toggle and pagination | Android Maps key, both phones, real viewport service; official editing in embedded RRAMS |
| Reports | Complete paginated network/structure/verification CSV, original GeoJSON, TMH9 drafts, bounded issues/audit, RRAMS CSV preflight ZIP and existing evidence PDF | Large exports, cancellation, native share/print and source comparison; engineering reports in RRAMS |
| Exchange | Preview, request, independent approval/rejection, signed server delivery batches and progress | Configured bridge, snapshot limits, failed/resumed delivery; original media bytes are not in register transfer |
| Dashboard/account tools | Source counts, widget preferences, notifications, mark read, campaigns list/create | Role-specific widget and campaign acceptance |
| Assignments | Personal queue, status transitions and administrator creation | Scheduling and authorised user tests |
| Administration | Website settings landing, manage-user and role/security navigation; overview, organisation, users/invites/resend/suspension/session revocation, roles/permission definitions, read-only role preview, references/location coordinates, settings, GIS dataset status, integration configuration/vault secrets/probe and health | Last administrator protections, all roles, vault/probe failures; stored MFA flags do not implement MFA |
| Offline/receipts | AES-GCM journals, OS-protected key, identity binding, explicit drafts, immutable queued retry payloads and matching server receipts | Kill/relaunch, interrupted journal, wrong identity/key loss, server accepted but response lost |
| Background sync | Optional explicit consent; OS-protected session for up to 11 hours; already-queued records only; revoked/expired sessions rejected | Signed native build, OS scheduling, locked device, disable/logout; Expo Go does not establish background acceptance |
| Native offline reopening | Automatic normal-password local access after online sign-in, optional native biometrics, existing SecureStore-backed encrypted work, automatic opened/assigned snapshots, local unlock/capture and guarded reconnect sync | Signed Android/iPhone airplane-mode/restart, password rotation and secure-key acceptance; previous startup fix passed a Pixel 5/API 30 Robo retest |
| Offline web app (Android Chrome / iPhone Safari) | Cached public app shell, Home Screen manifest/icons, normal-password-protected IndexedDB notebook, automatic opened/assigned snapshots (100 assets), preserved older passphrase notebooks, drafts (200 active), retained original files and local unlock without server login | Real browser/device airplane-mode and reload acceptance; same stable origin/browser required; browser eviction and forgotten passphrases cannot be recovered; live API/maps/RRAMS remain online |
| Embedded RRAMS | Existing website, separate sign-in, trusted navigation, download/print bridges | Sign-in, map, upload, download and print checks were deferred and remain unverified |

Prepared backend edits remain local. No database migration or deployment has been performed. Release gates intentionally stay unsatisfied until staging, signed builds and device evidence exist. See RELEASE-STATUS.md.


## Website workflow continuation - 2 December 2026

The website remains read-only at 246dca21. Added its missing Approvals, Road Data Validation and Assessed Kilometres navigation entries; governed-only approval inbox; source validation pipeline, loaded-page quality counts and CSV template; report landing wording and field report actions; applied dashboard visibility/order, assessed-progress widget and source surface/proclamation summaries; bounded 100-road bulk assignments and administrator-wide assignment listing; integration delivery queue/retry with matching receipts. Asset360 exception counts now use real scoped server records rather than a fixed unavailable value, and remain a lower bound when the response reaches its 1000-record cap.

The Record track action uses the website GPS quality thresholds, actual accepted fixes, 5 m spacing, 10 s freshness, 45 m/s jump rejection and 5000-point limit. RRAMS field observations are stored separately, encrypted at rest and bound to project/user/road, then exported as source-format GeoJSON for review. Recording pauses outside the active app. It does not replace master geometry, claim survey accuracy or invent a backend capture type. Non-RRAMS tracks can now queue the existing ROAD_METADATA_UPDATE operation, freezing the source revision and actual measured geometry. Fresh permission, asset revision and RRAMS ownership checks precede a PATCH. A matching existing server record acknowledges a lost response without replay; conflicting changes require review. RRAMS centrelines remain unchanged. Existing encrypted drafts, evidence, idempotency and sync workflow remain in place.

No production data mutation, website edit, push or deployment was performed. Full parity and native GPS/storage acceptance remain unverified.


## Offline and GPS completion - 3 December 2026

Added portable AES-GCM notebook backup/restore for the same project, municipality and account. All records and original hashes are checked before restoration; an existing notebook is never overwritten. The app backup format is not interchangeable with the website backup format. The current portable plaintext record limit is 28 MiB (about 14 MiB of originals after hexadecimal encoding), and oversized work is retained rather than partly exported. Prepared full-map packs and independent track-history files are separate device caches and are not included in this notebook backup.

Explicit Prepare all roads offline downloads source geometry with bounded area splitting/pagination, checks distinct IDs against the source overview, verifies encrypted-device readback, and commits a completion manifest only on success. Cancellation/failure retains the last complete pack. Saved name searches, condition layers and read-only Asset360 work after a cold reload and normal-password local unlock without API access. Street/satellite imagery remains online. These are downloaded source observations, not a fresh live road condition assessment.

Successful fresh server authentication can reopen automatic offline-saving after a normal page reload, using a device-bound encrypted key recovery ticket. This is bound to the original 12-hour session expiry, identity, role, permissions and password-wrapper generation. It stores no account password and cannot create an offline server session. Native key access remains OS-protected.

Non-RRAMS GPS updates use a separate encrypted queue and exact original revision. Their receipts are independent of assessment receipts. A paving reassessment accepts its existing Delivered/RRAMS-confirmed contract; other field captures require Staged. Existing evidence bytes, draft journals and frozen idempotency keys are retained. GPS recording currently requires an authenticated app session; cold offline unlock opens the separate local notebook and prepared map, not online-only register editing.

Implementation checks do not certify complete visual identity, production API availability or physical-device acceptance. The website reference remains unchanged at 246dca21. No production data changes, push or deployment were performed.
