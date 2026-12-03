# Website reference update — 1 December 2026

Reference: `SOFTWARE-DONS/Asset_V_Roads`, commit `246dca21`.
Reference checkout: `C:\Users\User\IdeaProjects\asset-v-roads-website-latest`.
Website source is read-only. Changes in this update belong to the app repository.

## Applied to the app

- Road Infrastructure Assets terminology and Assessed Kilometres navigation.
- Current register subtypes: Gravel Road, Earth Road, Flexible Pavement, Block pavement and Concrete pavement. Legacy register values remain accepted for existing records.
- Website assessment draft validation and surface policies, including earth-road exclusions and the source adapter's restrictions on coded block/concrete observations. Subtypes survive encrypted draft recovery and submission.
- Inventory facts and phone cards: length, condition, surface, verification and Asset360 navigation. Approximate mapped distances are labelled; missing facts remain missing.
- Assessed Kilometres report using `GET /api/reports/assessed-km`: municipality, village/town, surface, assessor and date filters; distinct-road coverage; monthly, assessor and surface breakdowns; paginated saved records. Dates use Africa/Johannesburg. Repeated assessments do not double-count a road within a group.
- Native GIS rotation/tilt and an available map when the overview request fails. Municipality-scoped area queries remain separate from headline length queries.
- Browser offline shell verification and per-file repair/retry without clearing encrypted notebooks or caching authenticated data. Production exports are required for service-worker functionality; Metro development does not install the offline worker.

The pure website modules copied into `src/vendor` have SHA-256 provenance in `website-reference.json`. No website deployment, database change or Git push is included.

## Limits requiring separate integration or acceptance

This update does not establish complete website parity. The new website history includes substantial workflows beyond these changes: full Google/native/offline GIS parity, licensed imagery and work areas, RCAM network-denominator reporting, surface re-assessment and RRAMS delivery, and additional approval/audit tools.

The report reads the existing configured API. If that server lacks the report route, the app reports that dependency rather than inventing totals. Location filters can only distinguish locations returned by the API. The Supabase source route currently returns fewer location/RCAM fields than the website's Cloudflare reporting implementation. No Cloudflare session or endpoint is silently substituted.

Native runtime, physical-device gestures, offline airplane-mode recovery and live authenticated report availability still need device/server acceptance. Local fixtures are not production measurements.

## Continued app integration - 2 December 2026

- Browser GIS now reads authenticated, bounded viewport geometry and supports search, selection, pan and zoom. Optional Google street/satellite imagery needs a configured browser key; geometry remains available without it. Assessment progress and surface use the website colour rules. No offline imagery is claimed.
- Asset360 includes paginated assessment history, saved observation/context snapshots, registered assessor attribution, related structures and recorded traffic. Approval and official results remain separate from field drafts; missing values stay missing.
- TMH 9 context editors retain source fields in encrypted drafts. Block and concrete forms now use the actual Part D/C observation catalogue and canonical source validator, including jointed/reinforced applicability. Blank, zero and explicitly not-applicable observations remain distinct. No engineering index is calculated.
- Mobile shortcuts follow website role priorities using existing grants. Audit and report links open distinct report modes. Assessment status reads encrypted local draft, queue, receipt and saved-asset counts without changing them.
- Unfinished offline drafts can recover before choosing a surface; queued assessments still require valid surface fields. Original specialised records remain protected during amendments.

Acceptance still needed: physical Android/iOS devices, airplane-mode recovery, production write receipts, configured Google imagery and server-specific report coverage. Fixture checks do not establish complete 1:1 parity or engineering acceptance.

Road names are clickable in phone cards and desktop tables and open the selected asset Map tab directly. Saved offline asset cards expose their retained geometry without an API request; missing geometry is explicitly reported.

## Strict website presentation and session update

The website remains the sole UI/copy reference. The landing page now puts the actual Road Network Map directly below the km cards. App-only welcome/tool panels and the header logo/wave were removed. The sidebar follows the website workspace labels, including Inventory, and uses the original municipal crest. Native/PWA launcher icons use the original AV-only website mark. The original header palette is retained as a compact ambient background.

Progress map and Full GIS have distinct source meanings. Progress uses saved assessment state, the signed-in assessor aggregate and source-backed black trail sections. Full GIS uses the copied website condition projection, retaining historical conditions and unknown-condition context; saved progress is never treated as a VCI/VGI. The website municipal outlines are bundled without altering geometry.

Duplicate landing reads are shared and account/session scoped. Last successful totals/overview can return from encrypted device cache after user/workspace validation while stale data is refreshed. An initial request still needs the server; no totals or centrelines are fabricated. Twelve-hour sessions retain their original expiry and are checked against the backend. Credentials never include a saved password. Native landing cache files are encrypted separately from field notebooks; sign-out clears the login/cache, preserving saved roads, drafts and originals.

Acceptance must distinguish code/bundle and fixture checks from live device/production acceptance. No database or website source change, Git push or deployment is part of this update.

## Personal productivity landing panel - 2 December 2026

Matched the supplied assetvroads.vercel.app screenshot to the existing reference's road-engine/assessor-progress.mjs and CSS. The landing page now includes MY FIELD PRODUCTIVITY, the four source-labelled kilometre cards, Daily/Weekly/Monthly history, twelve-period paging and CSV export. Mobile uses the source two-column metric layout. The data request is shared with the network map's personal-distance aggregate, with no whole-register download or assessor/entity query parameters. Daily/weekly/monthly and lifetime semantics are retained from the server rather than re-totalled by the client.

An older server summary without history remains usable by the map. The panel shows unavailable values and the source unavailable-history message, never assumed zero. Live endpoint history availability and native-device acceptance still require verification. The reference checkout remains unchanged at 246dca21; this panel was an app parity gap, not a new Git commit.

Landing-cache follow-up: successful dashboard/length/overview responses now persist independently, so a map timeout cannot prevent saving road totals. Each response keeps its own freshness time. Mutations mark memory entries stale while retaining their last verified values for background refresh; logout/account changes still clear the cache. Focused tests cover map failure, cancelled sessions and invalidated in-flight requests. First uncached totals still depend on the authenticated server RPC; no latency benchmark or database optimisation is claimed.

## Continued screen and workflow matching

Inventory is now a separate workspace using the source heading, register modes, selection, columns, permission-gated editing, complete register ZIPs, selected-page CSV and recycle-bin service contracts. Its 100-record pages and search/filter requests remain server-scoped. Complete exports stream bounded pages to temporary files; source column projections and manifests come from the pinned website module. No incomplete archive is offered after a changed count or cancelled request.

Road Infrastructure Assets now includes the source Field assessments and Re-assessments tabs and a searchable, paginated road register. Road status and unpaved-to-paved forms use the exact source field validator, constrained registered ranges, original photo requirements and existing idempotent capture transport. Surface changes are acknowledged only for a matching Delivered capture with RRAMS receipt; ordinary status observations cannot delete a road or change its classification. New form types retain the encrypted draft/frozen-key pipeline.

Progress-map road selection now exposes Same as prev. It reads only the authenticated assessor's history and available encrypted local frozen observations. A new sheet gets a fresh identity/date, the selected road's own location and chainage, and no copied photos, GPS or engineering approval. Cross-surface ratings are not copied. Administration uses the source settings landing view while keeping the existing server-controlled account/role forms.

These are implemented app changes, not a certification of full website parity. Source service availability, final bundles and physical Android/iOS acceptance must be checked separately. No production writes, website changes, Git push or deployment were performed for this work.


## Completion checks - 3 December 2026

The website source remains unchanged at 246dca21. App-only work in this batch completes existing source GPS metadata updates and preserves the offline addition: encrypted notebook backups, safe recovery after session reload, and explicitly prepared municipal road geometry/conditions with local name search. Full-map packs do not include Google street/satellite imagery. Source RRAMS ownership, fresh permissions, original revisions and matching receipts govern register updates; independent observations do not replace an RRAMS centreline. See FEATURE-PARITY.md and RELEASE-STATUS.md for measured checks and remaining device acceptance.
