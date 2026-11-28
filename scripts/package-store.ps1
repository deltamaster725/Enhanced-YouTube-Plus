param([switch]$RequirePublicConfiguration)
$ErrorActionPreference = 'Stop'
$workspaceRoot = Split-Path $PSScriptRoot
Push-Location $workspaceRoot
try {
    $version = (Get-Content -LiteralPath package.json -Raw | ConvertFrom-Json).version
    $configPath = if ($env:YTE_STORE_CONFIG) { $env:YTE_STORE_CONFIG } else { 'store/config.json' }
    $channel = (Get-Content -LiteralPath $configPath -Raw | ConvertFrom-Json).channel
    if ($channel -notin @('edge','chrome') -or $version -notmatch '^\d+\.\d+\.\d+$') { throw 'Invalid package metadata.' }
    & node node_modules/typescript/bin/tsc --noEmit
    if ($LASTEXITCODE -ne 0) { throw 'TypeScript failed.' }
    $previousOutput = $env:YTE_STORE_OUTPUT
    $env:YTE_STORE_OUTPUT = Join-Path $workspaceRoot "store-output/package-$channel-$version-$([guid]::NewGuid().ToString('N').Substring(0,8))"
    try {
        if ($RequirePublicConfiguration) { & node scripts/build-store.mjs --submission } else { & node scripts/build-store.mjs }
        if ($LASTEXITCODE -ne 0) { throw 'Store build failed.' }
        & node scripts/check-store.mjs
        if ($LASTEXITCODE -ne 0) { throw 'Store file audit failed.' }
        $extensionRoot = [IO.Path]::GetFullPath($env:YTE_STORE_OUTPUT)
    } finally { $env:YTE_STORE_OUTPUT = $previousOutput }
    $readiness = Get-Content -LiteralPath "store-output/readiness-$channel-$version.json" -Raw | ConvertFrom-Json
    $packageRoot = Join-Path $workspaceRoot "release/store-$channel-$version-candidate"
    if (Test-Path -LiteralPath $packageRoot) { $packageRoot += '-' + [guid]::NewGuid().ToString('N').Substring(0,8) }
    $materials = Join-Path $packageRoot 'store-materials'
    New-Item -ItemType Directory -Path $materials -Force | Out-Null
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $archivePath = Join-Path $packageRoot "enhanced-youtube-plus-$channel-$version.zip"
    [IO.Compression.ZipFile]::CreateFromDirectory($extensionRoot,$archivePath)
    $zip = [IO.Compression.ZipFile]::OpenRead($archivePath)
    try {
        $files = @(Get-ChildItem -LiteralPath $extensionRoot -File -Recurse)
        if ($zip.Entries.Count -ne $files.Count) { throw 'Archive count differs from audited candidate.' }
        foreach ($entry in $zip.Entries) {
            $sourcePath = Join-Path $extensionRoot $entry.FullName
            if (!(Test-Path -LiteralPath $sourcePath -PathType Leaf)) { throw "Unexpected archive entry: $($entry.FullName)" }
            $sha = [Security.Cryptography.SHA256]::Create()
            $stream = $entry.Open()
            try { $entryHash = [Convert]::ToHexString($sha.ComputeHash($stream)) } finally { $stream.Dispose(); $sha.Dispose() }
            if ($entryHash -ne (Get-FileHash -LiteralPath $sourcePath -Algorithm SHA256).Hash) { throw "Archive differs: $($entry.FullName)" }
        }
    } finally { $zip.Dispose() }
    foreach ($name in @('listing.ru.json','REVIEWER-NOTES.md','DASHBOARD-DISCLOSURES.md','ASSETS.md','PUBLIC-PAGES.md')) { Copy-Item -LiteralPath (Join-Path $workspaceRoot "store/$name") -Destination $materials }
    if ($channel -eq 'chrome') { Copy-Item -LiteralPath store/CHROME-PREPARATION.md -Destination $materials }
    & node scripts/check-store-assets.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Store assets audit failed.' }
    $assets = Get-Content -LiteralPath store/assets/manifest.json -Raw | ConvertFrom-Json
    foreach ($asset in $assets.files) { Copy-Item -LiteralPath (Join-Path 'store/assets' $asset.file) -Destination $materials }
    Copy-Item -LiteralPath store/assets/manifest.json -Destination (Join-Path $materials 'assets-manifest.json')
    $summary = [ordered]@{ version=$version; channel=$channel; purpose='review-candidate'; publicPrivacyUrl=$readiness.publicPrivacyUrl; publicHelpUrl=$readiness.publicHelpUrl; configurationComplete=$readiness.configurationComplete; blockers=$readiness.blockers; remaining=$readiness.submissionChecksPending; publication=$readiness.publication; published=$false }
    $summary | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath (Join-Path $packageRoot 'PREPARATION-STATUS.json') -Encoding utf8
    @'
Enhanced YouTube+ — пакет подготовки к магазину

ZIP рядом с этим файлом — только устанавливаемое расширение.
В нём нет ТЗ, скриншотов, исходников сервера или отчётов разработчика.
Его содержимое проверено и сопоставлено со свежей сборкой по SHA256.

store-materials — отдельные материалы владельца для кабинета магазина.
Не загружай всю эту папку вместо ZIP расширения.

PREPARATION-STATUS.json перечисляет незавершённые пункты. Этот кандидат
не опубликован и не является гарантией одобрения модерации.
До отправки нужны настоящий публичный адрес политики и контакт поддержки,
проверка доступности страниц, проверка карточки и приёмка владельцем.
Для первого Edge-релиза рекламные плитки/скриншоты необязательны;
для Chrome нужен собственный обязательный набор изображений.

Аккаунт разработчика, подтверждение личности, принятие договора и отправка
через кабинет выполняются владельцем. Не добавляй пароли или API-ключи в ZIP.
Локальная проверка кандидата не заменяет пользовательский проход на YouTube.
'@ | Set-Content -LiteralPath (Join-Path $packageRoot 'НАЧНИ-ЗДЕСЬ.txt') -Encoding utf8
    $hash = (Get-FileHash -LiteralPath $archivePath -Algorithm SHA256).Hash.ToLowerInvariant()
    "$hash  $([IO.Path]::GetFileName($archivePath))" | Set-Content -LiteralPath (Join-Path $packageRoot 'SHA256.txt') -Encoding ascii
    $bundlePath = Join-Path $workspaceRoot "release/enhanced-youtube-plus-$channel-$version-preparation.zip"
    if (Test-Path -LiteralPath $bundlePath) { $bundlePath = Join-Path $workspaceRoot "release/enhanced-youtube-plus-$channel-$version-preparation-$([guid]::NewGuid().ToString('N').Substring(0,8)).zip" }
    [IO.Compression.ZipFile]::CreateFromDirectory($packageRoot,$bundlePath)
    [ordered]@{version=$version;channel=$channel;extension=$archivePath;preparation=$bundlePath;extensionSha256=$hash;configurationComplete=$readiness.configurationComplete;published=$false} | ConvertTo-Json | Set-Content -LiteralPath "store-output/package-$channel-$version.json" -Encoding utf8
    Write-Output 'PASS: fresh store compilation, allowlist, local links and ZIP byte equality.'
    Get-Item -LiteralPath $archivePath,$bundlePath | Select-Object FullName,Length
} finally { Pop-Location }
