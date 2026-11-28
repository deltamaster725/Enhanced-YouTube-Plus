// Необязательная проверка интеграции на контролируемой странице, не на живом YouTube.
// node scripts/smoke.mjs <путь-к-модулю-playwright>
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium } = require(process.argv[2] || 'playwright');
const profile = await mkdtemp(resolve(tmpdir(), 'yte-smoke-'));
const extension = resolve('dist');
let context;
try {
  context = await chromium.launchPersistentContext(profile, {
    channel: 'msedge', headless: true, viewport: { width: 1440, height: 1000 },
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  let publishedBlock = 'YT Enhance+ [v1]\n0:00 Начало\n  › 0:30 Знакомство\n2:00 Основная тема\nYT Enhance+ [/v1]';
  const fixture = `<!doctype html><html><head><meta charset="utf-8"><title>Controlled video fixture</title></head>
  <body style="margin:0;background:#0f0f0f;color:white;font:16px sans-serif;padding:40px">
  <ytd-watch-metadata><h1>Тестовый подкаст · длинное видео</h1></ytd-watch-metadata>
  <div id="movie_player" style="background:#191c25;width:850px;height:478px;display:grid;place-items:center"><video class="html5-main-video" preload="auto" src="/fixture.wav"></video><span>Контролируемая страница для проверки расширения</span></div>
  <div id="description-inline-expander" style="white-space:pre-wrap">CHAPTER_DESCRIPTION</div>
  </body></html>`;
  // Настоящий медиаэлемент: свойства JS-заглушки страницы не видны isolated world расширения.
  const wav = Buffer.alloc(44 + 180 * 8000, 128);
  wav.write('RIFF', 0); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(8000, 28); wav.writeUInt16LE(1, 32);
  wav.writeUInt16LE(8, 34); wav.write('data', 36); wav.writeUInt32LE(wav.length - 44, 40);
  await context.route('https://www.youtube.com/**', route => {
    if (!route.request().url().endsWith('/fixture.wav')) return route.fulfill({ contentType: 'text/html', body: fixture.replace('CHAPTER_DESCRIPTION', publishedBlock.replaceAll('&', '&amp;').replaceAll('<', '&lt;')) });
    const range = /bytes=(\d+)-(\d*)/.exec(route.request().headers().range || '');
    const start = range ? Number(range[1]) : 0;
    const end = range?.[2] ? Number(range[2]) : wav.length - 1;
    return route.fulfill({
      status: range ? 206 : 200, contentType: 'audio/wav', body: wav.subarray(start, end + 1),
      headers: { 'accept-ranges': 'bytes', ...(range ? { 'content-range': `bytes ${start}-${end}/${wav.length}` } : {}) },
    });
  });
  const page = context.pages()[0] || await context.newPage();
  context.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('https://www.youtube.com/watch?v=abcdefghijk');
  await page.getByRole('button', { name: 'Открыть YT Enhance+' }).click({ timeout: 15000 });
  await page.waitForFunction(() => document.querySelector('video').readyState === 4);
  await page.getByRole('button', { name: 'Раскрыть Начало', exact: true }).click();
  await page.getByRole('button', { name: '0:30 Знакомство', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('video').currentTime === 30);
  await page.getByRole('button', { name: 'Свернуть Начало', exact: true }).click();
  await page.getByRole('button', { name: '0:30 Знакомство', exact: true }).waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: 'Раскрыть Начало', exact: true }).click();
  await page.getByText('Действия с главами', { exact: true }).click();
  await page.getByRole('button', { name: 'Настроить дерево', exact: true }).click();
  await page.getByRole('button', { name: '＋ Новая глава', exact: true }).click();
  await page.getByLabel('Название главы', { exact: true }).fill('Новая подглава');
  await page.getByLabel('Начало', { exact: true }).fill('2:30');
  await page.getByLabel('Вложенность', { exact: true }).selectOption({ label: 'Внутри: Основная тема' });
  await page.getByRole('button', { name: 'Добавить главу', exact: true }).click();
  await page.getByRole('button', { name: 'Сохранить дерево', exact: true }).click();
  await page.getByText('Дерево сохранено на этом устройстве.', { exact: true }).waitFor();
  await page.getByRole('tab', { name: '3. Публикация', exact: true }).click();
  await page.getByRole('button', { name: 'Скопировать для описания', exact: true }).click();
  publishedBlock = await page.getByLabel('Блок для описания', { exact: true }).inputValue();
  assert.ok(publishedBlock.includes('› 2:30 Новая подглава'));
  await page.getByRole('button', { name: 'Закрыть редактор', exact: true }).click();
  await page.getByRole('button', { name: 'Раскрыть Основная тема', exact: true }).click();
  await page.getByRole('button', { name: '2:30 Новая подглава', exact: true }).waitFor();
  await mkdir('test-results', { recursive: true });
  await page.screenshot({ path: 'test-results/chapter-tree.png' });
  // Интеграция Focus Zoom с полосой самого плеера проверяется в smoke-player.mjs.
  async function view(name) {
    if (name === 'Главы') { await page.getByRole('button', { name: '← Главы', exact: true }).click(); return; }
    await page.getByRole('button', { name: 'Ещё', exact: true }).click();
    await page.getByRole('button', { name, exact: true }).click();
  }
  await view('Настройки зрителя');
  await page.getByText('Точная перемотка', { exact: true }).click();
  await page.locator('video').evaluate(video => { video.currentTime = 0; });
  await page.getByRole('button', { name: '+10 сек', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('video').currentTime === 10);
  await page.getByLabel('Время перехода', { exact: true }).fill('1:30');
  await page.getByRole('button', { name: 'Перейти к указанному времени' }).click();
  await page.waitForFunction(() => document.querySelector('video').currentTime === 90);
  await view('Закладки');
  await page.getByLabel('Название закладки', { exact: true }).fill('Сложная тема');
  await page.getByRole('button', { name: /^Сохранить \d/ }).click();
  await page.getByText('Закладка сохранена', { exact: true }).waitFor();
  await page.reload();
  await page.getByRole('button', { name: 'Открыть YT Enhance+' }).click();
  await page.waitForFunction(() => document.querySelector('video').readyState === 4);
  await page.getByRole('button', { name: 'Раскрыть Основная тема', exact: true }).click();
  await page.getByRole('button', { name: '2:30 Новая подглава', exact: true }).waitFor();
  await view('Закладки');
  await page.getByRole('button', { name: '1:30 Сложная тема' }).click();
  await page.waitForFunction(() => document.querySelector('video').currentTime === 90);
  await view('Заметки');
  await page.getByLabel('Текст заметки', { exact: true }).fill('Разобрать важный пример');
  await page.getByRole('button', { name: 'Сохранить заметку 1:30', exact: true }).click();
  await page.getByText('Заметка сохранена', { exact: true }).waitFor();
  await page.reload();
  await page.getByRole('button', { name: 'Открыть YT Enhance+' }).click();
  await view('Заметки');
  await page.getByText('Разобрать важный пример', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Изменить', exact: true }).click();
  await page.getByLabel('Текст заметки', { exact: true }).fill('Разобрать важный пример — исправлено');
  await page.getByRole('button', { name: 'Обновить заметку 1:30', exact: true }).click();
  await page.getByText('Разобрать важный пример — исправлено', { exact: true }).waitFor();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Экспорт заметок · Markdown', exact: true }).click();
  const download = await downloadPromise;
  await download.saveAs('test-results/notes-export.md');
  await page.getByRole('button', { name: 'Перейти к заметке 1:30', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('video').currentTime === 90);
  await page.getByRole('region', { name: 'YT Enhance+', exact: true }).screenshot({ path: 'test-results/v0.5-notes.png' });
  await view('Повтор фрагмента');
  await page.getByLabel('Начало A', { exact: true }).fill('0:01');
  await page.getByLabel('Конец B', { exact: true }).fill('0:03');
  await page.evaluate(() => {
    window.__rangeSeeks = [];
    document.querySelector('video').muted = true;
    document.querySelector('video').addEventListener('seeked', () => window.__rangeSeeks.push(document.querySelector('video').currentTime));
  });
  await page.getByRole('button', { name: 'Повторять фрагмент', exact: true }).click();
  await page.waitForFunction(() => window.__rangeSeeks.filter(time => time >= 1 && time < 1.2).length >= 2);
  await page.getByRole('region', { name: 'YT Enhance+', exact: true }).screenshot({ path: 'test-results/v0.5-repeat.png' });
  await page.getByRole('button', { name: 'Свернуть панель', exact: true }).click();
  await page.waitForFunction(() => window.__rangeSeeks.filter(time => time >= 1 && time < 1.2).length >= 3);
  await page.getByRole('button', { name: 'Остановить повтор', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('video').currentTime > 3.1);
  await page.locator('video').evaluate(video => video.pause());
  await page.getByRole('button', { name: 'Открыть YT Enhance+' }).click();
  await page.getByRole('button', { name: 'Повторять фрагмент', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('video').currentTime >= 1 && document.querySelector('video').currentTime < 3);
  await page.locator('video').evaluate(video => { video.currentTime = 30; });
  await page.getByRole('button', { name: 'Остановить повтор', exact: true }).waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: 'Повторять фрагмент', exact: true }).click();
  await page.getByRole('button', { name: 'Остановить повтор', exact: true }).waitFor();
  await page.evaluate(() => {
    document.querySelector('#movie_player').classList.add('ad-showing');
    document.querySelector('video').dispatchEvent(new Event('timeupdate'));
  });
  await page.getByRole('button', { name: 'Остановить повтор', exact: true }).waitFor({ state: 'hidden' });
  await page.evaluate(() => document.querySelector('#movie_player').classList.remove('ad-showing'));
  await page.locator('video').evaluate(video => video.pause());
  await view('Закладки');
  await page.getByRole('button', { name: '1:30 Сложная тема' }).click();
  await page.waitForFunction(() => document.querySelector('video').currentTime === 90);
  await page.evaluate(() => {
    history.pushState({}, '', '/watch?v=lmnopqrstuv');
    document.dispatchEvent(new Event('yt-navigate-finish'));
  });
  await page.getByText('Закладки этого видео появятся здесь.', { exact: true }).waitFor();
  assert.equal(await page.locator('#yt-enhance-plus-root').count(), 1);
  await view('Заметки');
  await page.getByText('Здесь будут заметки к этому видео.', { exact: true }).waitFor();
  await view('Закладки');
  await view('Главы');
  await page.getByRole('button', { name: 'Раскрыть Основная тема', exact: true }).click();
  await page.getByRole('button', { name: '2:30 Новая подглава', exact: true }).waitFor();
  await view('Закладки');
  await page.evaluate(() => {
    history.pushState({}, '', '/watch?v=abcdefghijk');
    document.dispatchEvent(new Event('yt-navigate-finish'));
  });
  await page.getByRole('button', { name: '1:30 Сложная тема' }).waitFor();
  await mkdir('test-results', { recursive: true });
  await page.screenshot({ path: 'test-results/alpha-panel.png' });
  await page.getByRole('button', { name: 'Удалить закладку «Сложная тема»' }).click();
  await page.getByText('Закладки этого видео появятся здесь.', { exact: true }).waitFor();
  await page.evaluate(() => {
    history.pushState({}, '', '/');
    document.dispatchEvent(new Event('yt-navigate-finish'));
  });
  await view('Главы');
  await page.getByText('Открой обычное видео YouTube, чтобы увидеть дерево глав.', { exact: true }).waitFor();
  await context.route('https://studio.youtube.com/**', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><meta charset="utf-8"><body>YouTube Studio fixture</body></html>' }));
  const studio = await context.newPage();
  await studio.goto('https://studio.youtube.com/video/abcdefghijk/edit');
  const editorPromise = context.waitForEvent('page');
  await studio.getByRole('button', { name: 'YT Enhance+ · Настроить таймкоды', exact: true }).click();
  const editor = await editorPromise;
  await editor.waitForLoadState();
  assert.ok(editor.url().endsWith('/editor.html?videoId=abcdefghijk'));
  await editor.getByRole('button', { name: '2:30 Новая подглава', exact: true }).waitFor();
  await editor.screenshot({ path: 'test-results/chapter-editor.png' });
  // Скриншоты новой функции на явно демонстрационной структуре.
  publishedBlock = 'YT Enhance+ [v1]\n0:00 Вступление\n  › 0:10 О чём это видео\n0:45 Основная тема\n  › 0:45 Разбор примера\n  › 1:00 Практика\n  ›› 1:05 Первый шаг\n  › 1:15 Частые вопросы\n  › 1:40 Выводы\n2:00 Итоги\nYT Enhance+ [/v1]';
  await page.setViewportSize({ width: 1440, height: 1450 });
  await page.goto('https://www.youtube.com/watch?v=demofocus01');
  await page.getByRole('button', { name: 'Открыть YT Enhance+' }).click();
  await page.getByRole('button', { name: 'Раскрыть Основная тема', exact: true }).click();
  await page.getByRole('button', { name: 'Раскрыть Практика', exact: true }).click();
  await page.getByRole('button', { name: '1:05 Первый шаг', exact: true }).waitFor();
  await page.locator('video').evaluate(video => { video.currentTime = 70; });
  await page.waitForFunction(() => document.querySelector('#yt-enhance-plus-root').shadowRoot.querySelector('.compact-clock').textContent.includes('1:10'));
  await page.getByRole('region', { name: 'YT Enhance+', exact: true }).screenshot({ path: 'test-results/current-panel.png' });
  await editor.getByText('Видео и длительность предпросмотра', { exact: true }).click();
  await editor.getByLabel('Длительность видео для предпросмотра · необязательно', { exact: true }).fill('3:00');
  await editor.getByRole('tab', { name: '2. Проверка', exact: true }).click();
  await editor.getByRole('button', { name: 'Масштабировать главу Основная тема', exact: true }).click();
  await editor.getByRole('button', { name: 'Перейти к главе Новая подглава, 2:30', exact: true }).click();
  await editor.locator('.editor-card').screenshot({ path: 'test-results/v0.3-author.png' });
  assert.deepEqual(errors, []);
  console.log('PASS: Edge, заметки после reload/правка/экспорт, изоляция по видео, реальные циклы A–B, работа со свёрнутой панелью, ручная остановка и выход за границы, блокировка на рекламе; навигация и редактор. Страница контролируемая.');
} finally {
  await context?.close();
  // Удаляется только временный профиль, созданный выше через mkdtemp.
  if (profile.startsWith(resolve(tmpdir(), 'yte-smoke-'))) await rm(profile, { recursive: true, force: true });
}
