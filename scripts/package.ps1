$ErrorActionPreference = 'Stop'
$workspaceRoot = Split-Path $PSScriptRoot
Push-Location $workspaceRoot
try {
    $releaseVersion = (Get-Content -LiteralPath package.json -Raw | ConvertFrom-Json).version
    if ($releaseVersion -notmatch '^\d+\.\d+\.\d+$') { throw 'Invalid release version.' }
    & ./build.ps1
    & node server/build.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Server build failed.' }
    $releaseRoot = Join-Path $workspaceRoot 'release'
    $stageRoot = Join-Path $releaseRoot ('package-' + [guid]::NewGuid().ToString('N'))
    $sourceStage = Join-Path $stageRoot 'source'
    $serverStage = Join-Path $stageRoot 'service'
    New-Item -ItemType Directory -Path $sourceStage,(Join-Path $sourceStage 'server'),(Join-Path $serverStage 'server/generated') -Force | Out-Null
    foreach ($directory in @('src','public','docs','scripts','store')) { Copy-Item -LiteralPath (Join-Path $workspaceRoot $directory) -Destination $sourceStage -Recurse }
    foreach ($file in @('package.json','pnpm-lock.yaml','tsconfig.json','build.ps1','README.md','LICENSE','THIRD-PARTY-NOTICES.txt','.gitignore')) { Copy-Item -LiteralPath (Join-Path $workspaceRoot $file) -Destination $sourceStage }
    foreach ($file in @('build.mjs','start.mjs','service.mjs','youtube.mjs')) { Copy-Item -LiteralPath (Join-Path $workspaceRoot "server/$file") -Destination (Join-Path $sourceStage 'server') }
    foreach ($file in @('start.mjs','service.mjs','youtube.mjs')) { Copy-Item -LiteralPath (Join-Path $workspaceRoot "server/$file") -Destination (Join-Path $serverStage 'server') }
    Copy-Item -LiteralPath server/generated/validators.mjs -Destination (Join-Path $serverStage 'server/generated')
    foreach ($file in @('LICENSE','THIRD-PARTY-NOTICES.txt')) { Copy-Item -LiteralPath $file -Destination $serverStage }
    Copy-Item -LiteralPath docs/PUBLICATION-SERVER.md -Destination $serverStage
    @'
Enhanced YouTube+ prebuilt publication API
Requires Node.js 24. No dependency installation required for this archive.
From this directory in PowerShell:
  $env:YOUTUBE_API_KEY = '<YouTube Data API v3 server key>'
  node server/start.mjs
Default: http://127.0.0.1:8787 . Remote deployments require HTTPS reverse proxy.
Validators are already bundled; server/build.mjs instructions in PUBLICATION-SERVER.md apply to the source checkout.
No API credentials or database are included. Real YouTube channel confirmation is not yet verified.
'@ | Set-Content -LiteralPath (Join-Path $serverStage 'README.txt') -Encoding utf8
    $archives = @(
        @{ Name="enhanced-youtube-plus-$releaseVersion.zip"; Directory=(Join-Path $workspaceRoot 'dist') },
        @{ Name="enhanced-youtube-plus-server-$releaseVersion.zip"; Directory=$serverStage },
        @{ Name="enhanced-youtube-plus-source-$releaseVersion.zip"; Directory=$sourceStage }
    )
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    foreach ($archive in $archives) {
        $destination = Join-Path $releaseRoot $archive.Name
        if (Test-Path -LiteralPath $destination) { Remove-Item -LiteralPath $destination }
        [System.IO.Compression.ZipFile]::CreateFromDirectory($archive.Directory,$destination)
    }
    $hashes = foreach ($archive in $archives) { $hash = Get-FileHash -LiteralPath (Join-Path $releaseRoot $archive.Name) -Algorithm SHA256; "$($hash.Hash.ToLower())  $($archive.Name)" }
    $hashes | Set-Content -LiteralPath (Join-Path $releaseRoot "SHA256-$releaseVersion.txt") -Encoding ascii
    $archives | ForEach-Object { Get-Item -LiteralPath (Join-Path $releaseRoot $_.Name) } | Select-Object Name,Length
} finally { Pop-Location }
