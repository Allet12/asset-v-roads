# App changes in 12 ordered parts

The `app-parity/` branches form a cumulative series from the existing main commit `5cb301d`. Each branch adds one focused commit to the previous part. The complete, locally tested application is on `app-parity/12-integration-and-release-checks`. Intermediate parts share dependencies and are not separately deployable releases.

| Part | Branch suffix | Changes |
| --- | --- | --- |
| 01 | branding-and-navigation | Website marks, icons, theme and navigation |
| 02 | website-source-contracts | Pinned source modules, boundaries and provenance |
| 03 | sessions-and-offline-access | Twelve-hour sessions and automatic offline access |
| 04 | encrypted-notebook-storage | Encrypted work, portable backups and recovery |
| 05 | dashboard-and-road-lengths | Source dashboard, kilometres and derived-summary SQL |
| 06 | gis-and-road-details | Progress/condition maps and source road details |
| 07 | inventory-and-register | Inventory, register controls, exports and recycle bin |
| 08 | field-assessment-workflows | Source assessments, re-assessments and assignments |
| 09 | gps-track-sync | Observed GPS tracks and guarded receipt-based sync |
| 10 | management-and-reports | Administration, approvals, validation, reports and deliveries |
| 11 | prepared-offline-maps | Encrypted municipal geometry preparation and offline viewing |
| 12 | integration-and-release-checks | Routes, API integration, dependencies, scripts and acceptance notes |

Push the parts one at a time from the repository root:

```powershell
& .\apps\mobile\scripts\push-parity-branches.ps1
```

Use `-DryRun` to list the 12 intended pushes without contacting GitHub. The script checks the origin and every local branch before starting. It stops at the first failed push, uses no force pushes and never pushes main. Existing local credentials and generated builds are excluded. Pushing these branches does not merge them or deploy an app.

For ordered review, compare part 01 against main, then each later part against its immediate predecessor. For the complete change, compare part 12 against main. Current test evidence and physical-device acceptance limits are in RELEASE-STATUS.md.
