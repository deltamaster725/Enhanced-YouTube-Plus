import assert from 'node:assert/strict';
import {build} from 'esbuild';
const bundle=await build({stdin:{contents:"export * from './src/settings-search';",resolveDir:process.cwd()},bundle:true,format:'esm',write:false});const api=await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
for(const [query,text] of [['стекло','Прозрачность панелей'],['границы','Обводки'],['лупа','Масштаб'],['подсветка','Ambient mode'],['wallpaper','Фон страницы'],['таймкоды','Главы видео'],['заметки','Пояснения автора'],['сброс','Восстановить стандартный YouTube']])assert.ok(api.matchesSetting(query,text),`${query}: ${text}`);
assert.ok(!api.matchesSetting('неттакойнастройки','Цвет'));assert.equal(api.normalizedSetting('  ЁЛКА: ФОН!  '),'елка фон');assert.ok(api.matchesSetting('горячие клавиши','Настройки → Горячие клавиши'));
console.log('PASS: setting search synonyms, multiword query, case and ё normalization, unmatched query.');
