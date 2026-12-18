$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    $env:ADMIN_PYTHON = uv python find 3.12 --offline
    if ($LASTEXITCODE -ne 0) { throw 'Python 3.12 lokal diperlukan untuk build pratinjau.' }
    node admin-preview.mjs
} finally {
    Pop-Location
}
