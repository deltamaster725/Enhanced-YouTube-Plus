param([switch]$Preview)
$ErrorActionPreference = 'Stop'
$workspaceRoot = if ($PSScriptRoot) { [IO.Path]::GetFullPath((Split-Path $PSScriptRoot)) } else { (Get-Location).Path }
Push-Location $workspaceRoot
$previousOutput = $env:YTE_STORE_OUTPUT
try {
    $version = (Get-Content -LiteralPath package.json -Raw | ConvertFrom-Json).version
    if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Invalid version.' }
    $suffix = if ($Preview) { '-preview' } else { '' }
    $buildId = [guid]::NewGuid().ToString('N').Substring(0,8)
    $candidate = Join-Path $workspaceRoot "store-output/github-$version$suffix-$buildId"
    $env:YTE_STORE_OUTPUT = Join-Path $candidate 'extension'
    & node node_modules/typescript/bin/tsc --noEmit
    if ($LASTEXITCODE -ne 0) { throw 'TypeScript compilation failed.' }
    if ($Preview) { & node scripts/build-store.mjs --preview } else { & node scripts/build-store.mjs --release }
    if ($LASTEXITCODE -ne 0) { throw 'Distribution build failed.' }
    & node scripts/check-store.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Package contents are invalid.' }
    $installation = @"
Enhanced YouTube+ $version$suffix

INSTALL
1. Extract this archive to a permanent folder.
2. Open edge://extensions (Edge) or chrome://extensions (Chrome).
3. Enable Developer mode, select Load unpacked, and choose extension.
4. Make sure the extension is enabled. Open YouTube, or click the extension
   icon and Open panel on an existing YouTube tab.

Keep the extracted folder. To update, replace its files in the same location
and click Reload on the extension card. Save editor changes before reloading
YouTube. Export a backup before moving to a separate installation.

No extension account or API key is needed. Personal tools work locally.
The interface selects a language automatically; change it in the popup or
language settings. Author projects use a separately enabled shared service.
Personal notes, bookmarks, and appearance settings are not published.

УСТАНОВКА
Распакуй архив в постоянную папку. В edge://extensions или chrome://extensions
включи режим разработчика, нажми «Загрузить распакованное» и выбери extension.
Проверь, что расширение включено. Открой YouTube или нажми значок расширения
и «Открыть панель» на уже открытой вкладке. Папку после установки не удаляй.
Перед обновлением сохрани правки; перед сменой установки скачай резервную копию.

Project: https://github.com/deltamaster725/Enhanced-YouTube-Plus
Help: https://seldom-skillful-bowling.tilda.ws/help
Privacy: https://seldom-skillful-bowling.tilda.ws/privacy
Support: enhancedyoutube@gmail.com
"@
    if ($Preview) { $installation = "PREVIEW BUILD`r`nSome language packs may still be incomplete.`r`n`r`n" + $installation }
    [IO.File]::WriteAllText((Join-Path $candidate 'INSTALL.txt'),$installation,[Text.UTF8Encoding]::new($false))
    $releaseFolder = Join-Path $workspaceRoot "release/github-$version$suffix-$buildId"
    New-Item -ItemType Directory -Path $releaseFolder -Force | Out-Null
    $archive = Join-Path $releaseFolder "Enhanced-YouTube-Plus-$version$suffix.zip"
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [IO.Compression.ZipFile]::CreateFromDirectory($candidate,$archive)
    $zip = [IO.Compression.ZipFile]::OpenRead($archive)
    try {
        foreach ($entry in $zip.Entries) {
            if ($entry.FullName -notmatch '^(extension[/\\]|INSTALL\.txt$)') { throw "Unexpected ZIP entry: $($entry.FullName)" }
        }
        if (!($zip.Entries.FullName -contains 'extension/manifest.json') -and !($zip.Entries.FullName -contains 'extension\manifest.json')) { throw 'Extension manifest is missing.' }
    } finally { $zip.Dispose() }
    Write-Output $archive
} finally {
    $env:YTE_STORE_OUTPUT = $previousOutput
    Pop-Location
}
