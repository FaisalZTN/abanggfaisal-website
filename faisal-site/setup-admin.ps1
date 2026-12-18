$ErrorActionPreference = 'Stop'
$folder = Join-Path $env:LOCALAPPDATA '.abanggfaisal-admin/8202'
New-Item -ItemType Directory -Path $folder -Force | Out-Null
Write-Host 'Callback Google Web: http://127.0.0.1:8202/api/study-account/callback'
$owner = (Read-Host 'Gmail pemilik').Trim().ToLowerInvariant()
if ($owner -notmatch '^[a-z0-9][a-z0-9.]{0,62}[a-z0-9]@gmail\.com$') { throw 'Alamat Gmail tidak valid' }
$client = (Read-Host 'Client ID Google Web').Trim()
if ($client -notmatch '^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$') { throw 'Client ID tidak valid' }
$secret = Read-Host 'Client secret (tersembunyi)' -AsSecureString
if (!$secret.Length) { throw 'Client secret wajib diisi' }
@{owner=$owner; client=$client; secret=($secret | ConvertFrom-SecureString)} |
  ConvertTo-Json | Set-Content -LiteralPath (Join-Path $folder 'oauth.json') -Encoding utf8
$secret.Dispose()
Write-Host 'Konfigurasi lokal tersimpan. Secret terenkripsi dengan akun Windows ini.'
