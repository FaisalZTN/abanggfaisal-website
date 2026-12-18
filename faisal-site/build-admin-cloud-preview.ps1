$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
$tempExport = Join-Path $env:TEMP ('admin-preview-data-' + [guid]::NewGuid() + '.json')
try {
    $env:WRANGLER_HIDE_BANNER = 'true'
    $env:PYTHONUTF8 = '1'
    $python = uv python find 3.12 --offline
    if ($LASTEXITCODE -ne 0) { throw 'Python 3.12 lokal belum tersedia.' }
    $rows = npx.cmd --offline wrangler d1 execute ruang-admin-preview --remote --command "SELECT id,feature,title,content,published,revision FROM study_admin_items ORDER BY rowid" --json
    if ($LASTEXITCODE -ne 0) { throw 'Gagal membaca database situs uji.' }
    $rows | Set-Content -LiteralPath $tempExport -Encoding utf8
    $snapshot = node read-admin-cloud-snapshot.mjs $tempExport
    if ($LASTEXITCODE -ne 0) { throw 'Data situs uji gagal diverifikasi.' }
    $snapshot | & $python admin-preview.py
    if ($LASTEXITCODE -ne 0) { throw 'Build situs uji gagal.' }
} finally {
    Remove-Item -LiteralPath $tempExport -ErrorAction SilentlyContinue
    Pop-Location
}
