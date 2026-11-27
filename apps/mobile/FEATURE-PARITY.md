# Mobile functionality coverage — 24 November 2026

Target: native Asset V Roads workflows plus the existing RiskGrid RRAMS website embedded inside the app, as requested. This is an implementation inventory, not a claim of 100% tested parity.

The active website assigns official register engineering, VCI/VGI, costing, Form D, TMH18/TMH22, GIS commissioning and municipal imports to RRAMS. See backend docs/SYSTEM-ROLES.md. Dormant Asset V engineering screens are not the current website contract. The app opens RRAMS inside its dedicated workspace; authentication remains separate.

| Website area | Mobile source coverage | Required acceptance |
| --- | --- | --- |
| Accounts | Sign-in/out, session expiry, password change, invitation request/activation with verified email proof | Email callback flow, revocation and account switching |
| Register | Server search/pages, profile/surface/municipality/ward filters, new field-discovered roads/structures, version-checked editing, RRAMS ownership lock | New/edit permissions, revision conflicts, source field round trips |
| Asset360 | All eleven detail sections, verify, GPS, original evidence/resume/download, evidence PDF, maintenance, incidents, transfers, disposal and financial requests where supported by existing API | Every action and denied role on both devices; updated backend contracts |
| Rapid verification | Native QR/barcode camera and manual lookup; trusted asset identity only | Camera permissions, actual municipal labels and duplicate matches |
| Field observations | TMH9 paved/gravel, traffic counts, signs and TMH19; original evidence selection and GPS provenance | User previously confirmed core forms; retest expanded queue and recovery |
| Sign batches | Up to 50 independent encrypted sign records per batch, recovery, per-record frozen keys and partial receipts | Interruption, lost response, batch continuation and duplicate prevention |
| History/amendments | Four capture types, correction reason/version check, preserved evidence, retained provenance and review guards | TMH9 requires new backend; concurrency tests in staging |
| Reviews | Governed Asset360 request decisions, separate methodology preview and existing independent assessment review routes | Database source locks/transactional approvals must be installed; no self approval |
| Defects | Raise, list, resolve and receipt checks | Device and role tests; listing is bounded |
| Mapping | Selected-asset native map plus server viewport network clusters/centrelines, progress colours, source geometry, satellite toggle and pagination | Android Maps key, both phones, real viewport service; official editing in embedded RRAMS |
| Reports | Complete paginated network/structure/verification CSV, original GeoJSON, TMH9 drafts, bounded issues/audit, RRAMS CSV preflight ZIP and existing evidence PDF | Large exports, cancellation, native share/print and source comparison; engineering reports in RRAMS |
| Exchange | Preview, request, independent approval/rejection, signed server delivery batches and progress | Configured bridge, snapshot limits, failed/resumed delivery; original media bytes are not in register transfer |
| Dashboard/account tools | Source counts, widget preferences, notifications, mark read, campaigns list/create | Role-specific widget and campaign acceptance |
| Assignments | Personal queue, status transitions and administrator creation | Scheduling and authorised user tests |
| Administration | Overview, organisation, users/invites/resend/suspension/session revocation, roles/permission definitions, read-only role preview, references/location coordinates, settings, GIS dataset status, integration configuration/vault secrets/probe and health | Last administrator protections, all roles, vault/probe failures; stored MFA flags do not implement MFA |
| Offline/receipts | AES-GCM journals, OS-protected key, identity binding, explicit drafts, immutable queued retry payloads and matching server receipts | Kill/relaunch, interrupted journal, wrong identity/key loss, server accepted but response lost |
| Background sync | Optional explicit consent; OS-protected session for up to 11 hours; already-queued records only; revoked/expired sessions rejected | Signed native build, OS scheduling, locked device, disable/logout; Expo Go does not establish background acceptance |
| Native offline reopening | Separate passphrase-encrypted local identity, existing SecureStore-backed encrypted work, selected road/structure snapshots, native local unlock/capture after restart, original retention and explicit reconnect sync | Dependency installation, native bundle checks, Android/iPhone airplane-mode/restart and secure-key acceptance; reported APK startup crash still undiagnosed |
| Offline web app (Android Chrome / iPhone Safari) | Cached public app shell, Home Screen manifest/icons, separate passphrase-protected IndexedDB notebook, explicit snapshots (100 assets), drafts (200 active), retained original files and local unlock without server login | Real browser/device airplane-mode and reload acceptance; same stable origin/browser required; browser eviction and forgotten passphrases cannot be recovered; live API/maps/RRAMS remain online |
| Embedded RRAMS | Existing website, separate sign-in, trusted navigation, download/print bridges | Sign-in, map, upload, download and print checks were deferred and remain unverified |

Prepared backend edits remain local. No database migration or deployment has been performed. Release gates intentionally stay unsatisfied until staging, signed builds and device evidence exist. See RELEASE-STATUS.md.
