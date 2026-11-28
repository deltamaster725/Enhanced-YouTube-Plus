$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    & node node_modules/typescript/bin/tsc --noEmit
    if ($LASTEXITCODE -ne 0) { throw 'TypeScript: исправьте ошибки перед сборкой.' }
    & node scripts/build.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Сборка не завершена.' }
} finally {
    Pop-Location
}
