param([switch]$DryRun)
$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../../..')).Path
$branches = @(
    'app-parity/01-branding-and-navigation',
    'app-parity/02-website-source-contracts',
    'app-parity/03-sessions-and-offline-access',
    'app-parity/04-encrypted-notebook-storage',
    'app-parity/05-dashboard-and-road-lengths',
    'app-parity/06-gis-and-road-details',
    'app-parity/07-inventory-and-register',
    'app-parity/08-field-assessment-workflows',
    'app-parity/09-gps-track-sync',
    'app-parity/10-management-and-reports',
    'app-parity/11-prepared-offline-maps',
    'app-parity/12-integration-and-release-checks'
)
$remoteUrl = & git -c "safe.directory=$repoRoot" -C $repoRoot remote get-url origin
if ($LASTEXITCODE -ne 0 -or $remoteUrl.Trim() -notin @('https://github.com/Allet12/asset-v-roads.git', 'git@github.com:Allet12/asset-v-roads.git')) {
    throw 'Origin must point to the authorised Allet12/asset-v-roads repository.'
}
foreach ($branch in $branches) {
    & git -c "safe.directory=$repoRoot" -C $repoRoot show-ref --verify --quiet "refs/heads/$branch"
    if ($LASTEXITCODE -ne 0) { throw "Missing local branch: $branch" }
}
foreach ($branch in $branches) {
    if ($DryRun) {
        Write-Host "Would push $branch"
        continue
    }
    Write-Host "Pushing $branch"
    & git -c "safe.directory=$repoRoot" -C $repoRoot push --set-upstream origin "refs/heads/${branch}:refs/heads/${branch}"
    if ($LASTEXITCODE -ne 0) { throw "Push stopped at $branch. Earlier successful pushes remain on GitHub. Fix the reported error and rerun; no force push is used." }
}
if (-not $DryRun) { Write-Host 'All 12 branches pushed. Main was not changed.' }
