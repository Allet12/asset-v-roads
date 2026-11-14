# Prepared backend integration updates

These files are the mobile integration changes prepared against SOFTWARE-DONS/Asset_V_Roads base commit 4cf4a5b688c3b7ce10b86c77c6001c7e5cb9d346. The existing backend repository remains the complete backend source. This directory is a reviewable integration bundle, not an independently deployable service.

The directory structure matches the original backend. Before applying, compare the upstream source version and review all changes. Preserve any newer upstream work. The migration and matching review/approval writers need coordinated staging rollout. New download tickets, bounded audit packs, TMH9 corrections and probe-only integration tests require the matching API changes.

No migration or deployment has been run. PostgreSQL concurrency and Deno runtime acceptance remain required. Read the original backend supabase/live-migrations/README.md before reconciling its migration history; do not blanket-push migrations into production.

The source-only integration bundle omits unchanged backend modules. To run its tests, first apply the reviewed files in a checkout of the complete backend. Then use:

```powershell
node --test tests/roads/mobile-evidence-ticket.test.mjs tests/roads/mobile-audit-pack.test.mjs tests/roads/mobile-amendments.test.mjs
```

Local result before packaging: 12 focused tests passed. This is not database, production or security certification.
