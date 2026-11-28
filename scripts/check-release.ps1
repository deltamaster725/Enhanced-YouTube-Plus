$ErrorActionPreference = 'Stop'
$workspaceRoot = Split-Path $PSScriptRoot
Push-Location $workspaceRoot
try {
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $version = (Get-Content -LiteralPath package.json -Raw | ConvertFrom-Json).version
    $checksums = Get-Content -LiteralPath "release/SHA256-$version.txt"
    function Read-ZipText($zip, [string]$name) {
        $entry = $zip.GetEntry($name)
        if ($null -eq $entry) { throw "Missing archive entry: $name" }
        $reader = [IO.StreamReader]::new($entry.Open())
        try { return $reader.ReadToEnd() } finally { $reader.Dispose() }
    }
    foreach ($kind in @('extension','server','source')) {
        $name = if ($kind -eq 'extension') { "enhanced-youtube-plus-$version.zip" } else { "enhanced-youtube-plus-$kind-$version.zip" }
        $path = Join-Path $workspaceRoot "release/$name"
        $hash = (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant()
        if ($checksums -notcontains "$hash  $name") { throw "Checksum mismatch: $name" }
        $zip = [IO.Compression.ZipFile]::OpenRead($path)
        try {
            foreach ($entry in $zip.Entries) {
                if ($entry.FullName -match '(^|/)(node_modules|\.tools|test-results|\.git)/|(^|/)(\.env(?:\..*)?|[^/]+\.(sqlite|db)(?:-wal|-shm)?)$') { throw "Unexpected private/runtime entry: $($entry.FullName)" }
            }
            if ($kind -eq 'extension') {
                $manifest = (Read-ZipText $zip 'manifest.json') | ConvertFrom-Json
                if ($manifest.version -ne $version -or $manifest.name -ne 'Enhanced YouTube+') { throw 'Wrong extension metadata' }
                foreach ($file in @('content.js','preview-main.js','background.js','popup.js','popup.html','editor.js','editor.html','transfer.js','transfer.html','theme.js','theme.html','icons/icon-16.png','icons/icon-32.png','icons/icon-48.png','icons/icon-128.png','DATA-GUIDE.md','INSTALL.md','COMPATIBILITY.md','TEST-CHECKLIST.md','LICENSE','THIRD-PARTY-NOTICES.txt')) {
                    $entry = $zip.GetEntry($file)
                    if ($null -eq $entry -or $entry.Length -eq 0) { throw "Missing/empty extension file: $file" }
                }
                foreach ($file in @('content.js','preview-main.js','background.js','popup.js','editor.js','theme.js','transfer.js')) {
                    if ((Read-ZipText $zip $file) -cne [IO.File]::ReadAllText((Join-Path $workspaceRoot "dist/$file"))) { throw "Stale runtime: $file" }
                }
                if ((Read-ZipText $zip 'TEST-CHECKLIST.md') -cne [IO.File]::ReadAllText((Join-Path $workspaceRoot 'docs/TEST-CHECKLIST.md'))) { throw 'Stale user test checklist' }
            } elseif ($kind -eq 'source') {
                foreach ($file in @('package.json','pnpm-lock.yaml','public/manifest.json','src/content.tsx','src/ui/FeedbackPanel.tsx','src/ui/useVisualNotes.ts','src/studio-context.ts','src/ui/StudioApp.tsx','docs/TEST-CHECKLIST.md','scripts/build.mjs','scripts/check-release.ps1','docs/SPEC-2026-11-27.md','server/service.mjs')) {
                    if ((Read-ZipText $zip $file) -cne [IO.File]::ReadAllText((Join-Path $workspaceRoot $file))) { throw "Missing/stale source: $file" }
                }
            } else {
                foreach ($file in @('server/start.mjs','server/service.mjs','server/youtube.mjs','server/generated/validators.mjs')) {
                    if ((Read-ZipText $zip $file) -cne [IO.File]::ReadAllText((Join-Path $workspaceRoot $file))) { throw "Missing/stale server: $file" }
                }
            }
            Write-Output "PASS: $name (SHA256, contents and current files)"
        } finally { $zip.Dispose() }
    }
} finally { Pop-Location }
