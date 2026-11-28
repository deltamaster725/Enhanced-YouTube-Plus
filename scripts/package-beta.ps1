$ErrorActionPreference = 'Stop'
$workspaceRoot = Split-Path $PSScriptRoot
Push-Location $workspaceRoot
try {
    & ./build.ps1
    if ($LASTEXITCODE -ne 0) { throw 'Build failed.' }
    $version = (Get-Content -LiteralPath dist/manifest.json -Raw | ConvertFrom-Json).version
    $releaseRoot = Join-Path $workspaceRoot 'release'
    $betaRoot = Join-Path $releaseRoot "beta-$version"
    # A fresh directory prevents development files left by older builds leaking in.
    if (Test-Path -LiteralPath $betaRoot) { $betaRoot += '-' + [guid]::NewGuid().ToString('N').Substring(0,8) }
    New-Item -ItemType Directory -Path $betaRoot -Force | Out-Null
    $files = @('manifest.json','content.js','preview-main.js','background.js','popup.js','popup.html','popup.css','editor.js','editor.html','transfer.js','transfer.html','theme.js','theme.html','privacy.html','ui-guide.html','ui-slots.svg','LICENSE','THIRD-PARTY-NOTICES.txt','examples/localization-demo.mp4','examples/purple-ui.json','examples/purple-youtube.json','icons/icon-16.png','icons/icon-32.png','icons/icon-48.png','icons/icon-128.png')
    foreach ($file in $files) {
        $destination = Join-Path $betaRoot $file
        New-Item -ItemType Directory -Path (Split-Path $destination) -Force | Out-Null
        Copy-Item -LiteralPath (Join-Path $workspaceRoot "dist/$file") -Destination $destination
    }
    $popupPath = Join-Path $betaRoot 'popup.html'
    $popup = [IO.File]::ReadAllText($popupPath)
    $popup = $popup.Replace('<p class="hint"><a href="TEST-CHECKLIST.md" target="_blank" rel="noopener noreferrer">Что проверить в этой сборке</a></p>','')
    [IO.File]::WriteAllText($popupPath,$popup)
    $guidePath = Join-Path $betaRoot 'ui-guide.html'
    $guide = [IO.File]::ReadAllText($guidePath)
    $guide = $guide.Replace('<a href="UI-GUIDE.md" download>Полная инструкция и формат</a>','').Replace('<a href="YOUTUBE-THEME.md" download>Оформление и восстановление</a>','')
    [IO.File]::WriteAllText($guidePath,$guide)
    $manifestPath = Join-Path $betaRoot 'manifest.json'
    $manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
    $manifest.version_name = "$version — закрытая бета"
    $manifest | ConvertTo-Json -Depth 20 | Set-Content -LiteralPath $manifestPath -Encoding utf8
    @'
Enhanced YouTube+ — закрытая бета

Установка в Edge
1. Распакуй архив в постоянную папку.
2. Открой edge://extensions и включи «Режим разработчика».
3. Нажми «Загрузить распакованное» и выбери эту папку, где лежит manifest.json.
4. Разреши доступ к YouTube и обнови открытые вкладки YouTube и Studio.

Обновление существующей установки
Сначала скачай резервную копию в расширении. Замени файлы в прежней
папке расширения и нажми «Обновить» на его карточке. Не удаляй установку:
новая папка может получить другой ID и отдельное хранилище данных.

Начало работы
На YouTube нажми кнопку Enhanced YouTube+. Мастер настройки можно пройти
повторно через «Ещё → Настройки зрителя → Пройти первичную настройку».
Оформление применяется ко всему YouTube и панели расширения.
Редактор автора доступен в меню и в YouTube Studio.
Подробное обучение: «Как подготовить видео» в редакторе.

Если что-то не работает
«Ещё → Сообщить об ошибке»: подготовь и скачай отчёт, пришли его в чат,
где получил эту сборку. Отправка не происходит автоматически.
Для восстановления оформления нажми значок расширения в браузере,
затем «Восстановить стандартный YouTube».

Авторская разметка сохраняется локально. Другому зрителю её можно передать
через JSON; общий сервис публикации требует отдельного подключения.
Это бета: возможны ошибки и различия между вариантами интерфейса YouTube.
'@ | Set-Content -LiteralPath (Join-Path $betaRoot 'НАЧНИ-ЗДЕСЬ.txt') -Encoding utf8
    # Validate the allowlist and every packaged local HTML dependency.
    $allowed = @($files) + @('НАЧНИ-ЗДЕСЬ.txt')
    $actual = @(Get-ChildItem -LiteralPath $betaRoot -File -Recurse | ForEach-Object { [IO.Path]::GetRelativePath($betaRoot,$_.FullName).Replace('\','/') })
    foreach ($name in $actual) { if ($allowed -notcontains $name) { throw "Unexpected beta file: $name" } }
    foreach ($htmlFile in Get-ChildItem -LiteralPath $betaRoot -Filter '*.html' -File) {
        foreach ($match in [regex]::Matches([IO.File]::ReadAllText($htmlFile.FullName),'(?:href|src)="([^"]+)"')) {
            $reference = $match.Groups[1].Value.Split('#')[0]
            if (!$reference -or $reference -match '^[a-z]+:') { continue }
            if (!(Test-Path -LiteralPath (Join-Path $betaRoot $reference))) { throw "Broken beta link: $reference" }
        }
    }
    foreach ($file in @('content.js','preview-main.js','background.js','popup.js','editor.js','theme.js','transfer.js')) {
        if ((Get-FileHash -LiteralPath (Join-Path $betaRoot $file)).Hash -ne (Get-FileHash -LiteralPath (Join-Path $workspaceRoot "dist/$file")).Hash) { throw "Changed runtime: $file" }
    }
    $archivePath = Join-Path $releaseRoot "enhanced-youtube-plus-beta-$version.zip"
    if (Test-Path -LiteralPath $archivePath) { Remove-Item -LiteralPath $archivePath }
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [IO.Compression.ZipFile]::CreateFromDirectory($betaRoot,$archivePath)
    $zip = [IO.Compression.ZipFile]::OpenRead($archivePath)
    try { if ($zip.Entries.Count -ne $allowed.Count) { throw 'Wrong beta archive file count.' } } finally { $zip.Dispose() }
    $hash = (Get-FileHash -LiteralPath $archivePath -Algorithm SHA256).Hash.ToLowerInvariant()
    "$hash  $([IO.Path]::GetFileName($archivePath))" | Set-Content -LiteralPath (Join-Path $releaseRoot "SHA256-beta-$version.txt") -Encoding ascii
    Write-Output "PASS: beta allowlist, local links, unchanged runtime and archive ($($allowed.Count) files)."
    Get-Item -LiteralPath $archivePath | Select-Object FullName,Length
    Write-Output "Unpacked beta: $betaRoot"
} finally { Pop-Location }
