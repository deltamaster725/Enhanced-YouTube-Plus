import {copyFile,readFile} from 'node:fs/promises';
import {bundleExtension} from './extension-bundle.mjs';
import './licenses.mjs';
const manifest=JSON.parse(await readFile('public/manifest.json','utf8'));
const metadata=JSON.parse(await readFile('package.json','utf8'));
if(manifest.version!==metadata.version)throw new Error('Версии package.json и manifest.json должны совпадать.');
await bundleExtension('dist',manifest);
await copyFile('docs/UI-GUIDE.md', 'dist/UI-GUIDE.md');
await copyFile('docs/INSTALL.md', 'dist/INSTALL.md');
await copyFile('docs/DATA-GUIDE.md', 'dist/DATA-GUIDE.md');
await copyFile('docs/PROFILES.md', 'dist/PROFILES.md');
await copyFile('docs/CREATOR-GUIDE.md', 'dist/CREATOR-GUIDE.md');
await copyFile('docs/YOUTUBE-THEME.md', 'dist/YOUTUBE-THEME.md');
await copyFile('docs/ui-slots.svg', 'dist/ui-slots.svg');
console.log('Готово: dist/ — загрузите эту папку как распакованное расширение.');

await copyFile('docs/LOCALIZATION.md', 'dist/LOCALIZATION.md');

await copyFile('docs/PUBLICATION-SERVER.md','dist/PUBLICATION-SERVER.md');

await copyFile('docs/COMPATIBILITY.md','dist/COMPATIBILITY.md');
await copyFile('docs/IMPLEMENTATION.md','dist/IMPLEMENTATION.md');
// User package gets the current compatibility/status summary, not the internal historical log.
await copyFile('docs/COMPATIBILITY.md','dist/STATUS.md');
await copyFile('docs/SPEC-2026-11-27.md','dist/SPEC-2026-11-27.md');
await copyFile('docs/TEST-CHECKLIST.md','dist/TEST-CHECKLIST.md');
