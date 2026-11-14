# Asset V Roads — Codex project instructions

## Goal
Build a fieldworker-focused Android/iOS mobile application complementing the existing Asset V Roads website and RiskGrid Field/RRAMS. Follow the website's real workflows and visual identity, not a speculative replacement for the entire engineering system.

## Context and verified UI findings (user-provided authenticated page text)
- Website: https://asset-v-roads.com/ ; repository: https://github.com/SOFTWARE-DONS/Asset_V_Roads (access was not confirmed from ChatGPT).
- Municipality: Capricorn District Municipality, South Africa; product: Rural Roads Asset Management.
- Main navigation: Road Operations, Roads & Structures, TMH 9 Road Assessments, Engineering Decisions, Road Defects & Issues, Road GIS & Mapping, Road Evidence Audit, Road Reports, Administration; external RiskGrid RRAMS.
- Road register displays 72,253 road/structure assets; list paginates 100 records. Search by road ID/name. Rows can include road reference, class, authority, municipality/ward, verification, evidence confidence.
- Dashboard has authenticated role-aware views (System Administrator, Asset Manager, Executive, Field Verifier, Finance, Internal Audit, Supervisor/Approver, Viewer), status of online/offline queue, road counts, verification and GPS coverage.
- TMH 9 page includes road visual assessment drafts, original photographic evidence, road selection, encrypted drafts and sync status, and a traffic/sign/structure capture area.
- Traffic count fields observed: registered road/structure, date, inspector, count station, method, direction, duration (hours), optional engineer-supplied expansion factor; separate observed counts for cars, light delivery vehicles, motorcycles, minibus taxis, buses, short/medium/long trucks, animal-drawn transport, pedestrians/cyclists; observation notes; optional latitude, longitude, GPS horizontal accuracy and UTC capture time; original evidence references. Blank count MUST NOT be treated as zero.
- Rapid Verify: QR/barcode scanner, asset identification, manual search fallback; campaigns and route assignments only if provided by API.
- Road Capture mentions road signs, structures, TMH 19 inspections, validation reports, GeoJSON and signed transfer to RRAMS. Exact capture schemas not yet verified.
- The existing website explicitly says some field capture remains online-only until encrypted offline commissioning. Do not assume production-ready offline APIs.
- Field observations are DRAFTS, not approved VCI/VGI or engineering decisions. Source evidence and road geometry require independent verification. Transfer workflow: field submission -> different approver -> signed server-to-server transfer -> RRAMS pending review. Do not bypass approvals.

## Scope and architecture
- First milestone: inspect existing repository, report architecture, identify backend/API/auth/data model and existing mobile/PWA code. DO NOT modify existing application until proposing a safe implementation plan.
- Proposed mobile stack (subject to repository review): React Native, Expo, TypeScript, Expo Router, React Native Paper, Zustand, TanStack Query, React Hook Form + Zod.
- Suggested navigation: Home, Roads, Capture, Map, More. Features: login, dashboard, road search/details, field assessments, photos/GPS/barcodes, offline drafts/sync queue, assignments if supported.
- Use real API contracts when available; otherwise clearly labelled mock services. Keep mobile app separate or under apps/mobile only after examining repository conventions and asking for approval.
- Offline requirements: encrypt drafts and original photos at rest, store keys securely, retain originals and provenance, support retries/idempotency/conflict handling, mark server-receipt status separately from engineering approval. SQLCipher/SQLite needs native development build rather than relying on Expo Go. Background sync is best-effort; support foreground/resume sync.
- Never embed Supabase service-role keys or server secrets in mobile code. Check tenant isolation, row-level security, role permissions, signed transfers and evidence integrity. Do not change production data or deploy without explicit approval.
- Road register must use server-side search/pagination and selective offline caching; do not download all 72,253 assets automatically.
- Real-device Android and iOS tests are required. Four-week MVP is conditional on API readiness and approved scope; not a commitment to full engineering platform parity.

## Known platform information (company-provided, not independently verified)
- Website frontend: HTML/CSS/JavaScript; backend Supabase/PostgreSQL and server-side endpoints/Edge Functions; Supabase Auth; Vercel/GitHub; Google Maps JS API; browser PWA/offline features; signed exchange with RiskGrid RRAMS.
- Existing API is reported to exist but its specification and availability remain unconfirmed.

## Working rules
1. Start by reading repository structure, README, package manifests, routing, auth, API clients, Supabase config, database migrations and test setup.
2. Explain findings and distinguish verified code facts from assumptions. Ask before significant refactors or creating a new app directory.
3. Do not invent engineering forms, official indices, GPS survey accuracy, API endpoints or permissions.
4. Implement incrementally with TypeScript, validation, tests, accessible field-friendly UI and South African English.
5. Preserve the existing website and production data; avoid destructive commands.
6. Ask for missing TMH 9 visual-assessment, road-sign and TMH 19 field definitions before implementing them as final schemas.

## Initial task for Codex
Inspect this repository read-only and produce: (a) current architecture and entry points, (b) relevant existing UI screens and API endpoints, (c) auth/roles and data model, (d) current offline/sync implementation, (e) recommended location for a mobile app, (f) gaps and questions, and (g) a phased implementation plan. Do not change files yet.
