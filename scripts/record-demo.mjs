// Запись работающего расширения на демонстрационной странице; настоящий аккаунт YouTube не используется.
// node scripts/record-demo.mjs <модуль-playwright> <ffmpeg.exe>
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { mkdir, mkdtemp, readFile, copyFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';

const require = createRequire(import.meta.url);
const { chromium } = require(process.argv[2] || 'playwright');
const ffmpeg = resolve(process.argv[3]);
const output = resolve('release/demo');
await mkdir(output, { recursive: true });
await copyFile('C:/Windows/Fonts/segoeui.ttf', `${output}/font.ttf`);
const nativeVideo = resolve(output, 'lesson.mp4');
const generated = spawnSync(ffmpeg, ['-y', '-f', 'lavfi', '-i', 'color=c=0x172332:s=960x540:r=12:d=180', '-vf', "drawgrid=w=80:h=80:t=1:c=0x24344a,drawtext=fontfile=font.ttf:text='YT ENHANCE +':fontsize=44:fontcolor=0xb9cbff:x=80:y=170,drawtext=fontfile=font.ttf:text='DEMO LESSON':fontsize=20:fontcolor=0x8094b8:x=83:y=235,drawtext=fontfile=font.ttf:text='%{pts\\:hms}':fontsize=30:fontcolor=white:x=80:y=300", '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '25', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', nativeVideo], { cwd: output, encoding: 'utf8' });
if (generated.status !== 0) throw new Error(generated.stderr.slice(-3000));
const media = await readFile(nativeVideo);
const profile = await mkdtemp(resolve(tmpdir(), 'yte-record-'));
const extension = resolve('dist');
const context = await chromium.launchPersistentContext(profile, {
  channel: 'msedge', headless: true, viewport: { width: 1440, height: 960 },
  recordVideo: { dir: `${output}/raw`, size: { width: 1440, height: 960 } },
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`, '--autoplay-policy=no-user-gesture-required'],
});
context.setDefaultTimeout(15000);
let block = 'YT Enhance+ [v1]\n0:00 Вступление\n0:45 Основная тема\n  › 1:00 Практика\n  › 1:30 Ответы на вопросы\n2:00 Итоги\nYT Enhance+ [/v1]';
const fixture = () => `<!doctype html><html lang="ru"><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;background:#101218;color:#e4e9f3;font:15px/1.6 'Segoe UI',sans-serif;padding:32px}.demo-top{font-size:12px;letter-spacing:2px;color:#7889aa;margin-bottom:26px}.watch{width:1000px;max-width:72vw}video{width:100%;display:block;background:#172332;border-radius:16px}h1{font-size:23px;font-weight:550;margin:20px 0 6px}.channel{color:#91a1bc;font-size:13px}.description{background:#191e28;border-radius:12px;padding:16px;margin-top:20px;max-height:160px;overflow:auto;white-space:pre-wrap;color:#8b9ab5;font-size:12px}</style><body><div class="demo-top">YT ENHANCE+ · ДЕМОНСТРАЦИОННАЯ СТРАНИЦА</div><main class="watch"><div id="movie_player"><video class="html5-main-video" controls muted preload="auto" src="/lesson.mp4"></video></div><ytd-watch-metadata><h1>Как устроены главы видео — демоурок</h1></ytd-watch-metadata><div class="channel">Пример для демонстрации расширения · 3 минуты</div><div class="description" id="description-inline-expander">${block.replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</div></main></body></html>`;
await context.route('https://www.youtube.com/**', route => {
  if (!route.request().url().endsWith('/lesson.mp4')) return route.fulfill({ contentType: 'text/html', body: fixture() });
  const range = /bytes=(\d+)-(\d*)/.exec(route.request().headers().range || '');
  const start = range ? Number(range[1]) : 0;
  const end = range?.[2] ? Math.min(Number(range[2]), media.length - 1) : media.length - 1;
  return route.fulfill({ status: range ? 206 : 200, contentType: 'video/mp4', body: media.subarray(start, end + 1), headers: { 'accept-ranges': 'bytes', ...(range ? { 'content-range': `bytes ${start}-${end}/${media.length}` } : {}) } });
});
await context.addInitScript(() => {
  document.addEventListener('DOMContentLoaded', () => {
    const css = document.createElement('style'); css.textContent = `#demo-caption{position:fixed;left:28px;bottom:26px;width:870px;z-index:2147483647;background:#111923f5;border:1px solid #afc5ff35;border-radius:16px;padding:18px 24px;box-shadow:0 12px 50px #0005;font:16px/1.5 'Segoe UI',sans-serif;pointer-events:none;color:#e4ebfa}#demo-caption small{display:block;font-size:11px;letter-spacing:2px;color:#9db4ec;margin-bottom:5px}#demo-caption strong{display:block;font-size:24px;font-weight:550;margin-bottom:4px}#demo-caption span{color:#a7b6d0;font-size:15px}#demo-cursor{position:fixed;left:-100px;top:-100px;width:18px;height:18px;border:2px solid #c2d2ff;background:#adc7ff36;border-radius:50%;pointer-events:none;z-index:2147483647;transform:translate(-50%,-50%);box-shadow:0 0 12px #adbdff60}`;
    document.head.append(css);
    const caption = document.createElement('div'); caption.id = 'demo-caption'; document.body.append(caption);
    const cursor = document.createElement('div'); cursor.id = 'demo-cursor'; document.body.append(cursor);
    document.addEventListener('mousemove', event => { cursor.style.left = `${event.clientX}px`; cursor.style.top = `${event.clientY}px`; });
    document.addEventListener('mousedown', () => { cursor.style.background = '#d6e1ff'; });
    document.addEventListener('mouseup', () => { cursor.style.background = '#adc7ff36'; });
    window.__caption = (label, title, text) => { caption.replaceChildren(); for (const [tag, value] of [['small',label],['strong',title],['span',text]]) { const element = document.createElement(tag); element.textContent = value; caption.append(element); } };
  });
});
const page = context.pages()[0] || await context.newPage();
const recording = page.video();
const id = 'demovideo01';
const pause = ms => page.waitForTimeout(ms);
async function caption(label, title, text, hold = 2500) { console.log(`${label}: ${title}`); await page.evaluate(([a,b,c]) => window.__caption(a,b,c), [label,title,text]); await pause(hold); }
async function click(locator) { await locator.scrollIntoViewIfNeeded(); const rect = await locator.boundingBox(); if (rect) await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2, { steps: 12 }); await pause(350); await locator.click(); await pause(600); }
async function type(label, value) { const input = page.getByLabel(label, { exact: true }); await click(input); await input.fill(''); await input.pressSequentially(value, { delay: 60 }); await pause(400); }
async function menu(name) { await click(page.getByRole('button', { name: 'Ещё', exact: true })); await click(page.getByRole('button', { name, exact: true })); }
async function addChapter(title, start, parent = '') {
  if (!(await page.getByLabel('Название главы', { exact: true }).isVisible())) await click(page.getByRole('button', { name: '＋ Новая глава', exact: true }));
  await type('Название главы', title); await type('Начало', start);
  if (parent) await page.getByLabel('Вложенность', { exact: true }).selectOption({ label: `Внутри: ${parent}` });
  await click(page.getByRole('button', { name: 'Добавить главу', exact: true }));
}
try {
  await page.goto(`https://www.youtube.com/watch?v=${id}`);
  await caption('ЗРИТЕЛЬ · 01', 'Главы, без лишних приборов', 'Настоящее расширение 0.4.0 на демонстрационной странице. Сначала — просмотр, затем — настройка автором.');
  await click(page.getByRole('button', { name: 'Открыть YT Enhance+', exact: true }));
  await caption('ЗРИТЕЛЬ · 02', 'В основном окне — только навигация', 'Таймлайн и три основных раздела. Подглавы свернуты, остальные инструменты спрятаны в меню.');
  await click(page.getByRole('button', { name: 'Раскрыть Основная тема', exact: true }));
  await click(page.getByRole('button', { name: '1:00 Практика', exact: true }));
  await page.locator('video').evaluate(video => video.play());
  await caption('ЗРИТЕЛЬ · 03', 'Нажал на тему — видео перешло к ней', 'Текущая глава выделяется во время воспроизведения.');
  await click(page.getByRole('button', { name: 'Масштабировать главу Основная тема', exact: true }));
  await caption('ЗРИТЕЛЬ · 04', 'Приближаем один раздел', 'Focus Zoom растягивает выбранную главу. Кнопка «Всё видео» возвращает общую шкалу.');
  await click(page.getByRole('button', { name: '← Всё видео', exact: true }));
  await menu('Настройки зрителя');
  await caption('ЗРИТЕЛЬ · НАСТРОЙКИ', 'Два понятных переключателя', 'Можно скрыть таймлайн и автоматически раскрывать подглавы. Настройки сохраняются на устройстве.');
  await click(page.getByLabel('Показывать таймлайн', { exact: true }));
  await click(page.getByRole('button', { name: '← Главы', exact: true }));
  await pause(1800);
  await menu('Настройки зрителя');
  await click(page.getByLabel('Показывать таймлайн', { exact: true }));
  await click(page.getByRole('button', { name: '← Главы', exact: true }));
  await click(page.getByRole('button', { name: 'Сохранить момент', exact: true }));
  await menu('Закладки');
  await caption('ЗРИТЕЛЬ · ЗАКЛАДКИ', 'Момент сохраняется одной кнопкой', 'Закладки открываются из меню, а не занимают место рядом с главами.');
  const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
  const editorUrl = worker.url().replace('background.js', `editor.html?videoId=${id}`);
  await page.goto(editorUrl);
  await caption('АВТОР · 01', 'Теперь создаём собственную структуру', 'Редактор разделён на три шага: главы, проверка и публикация. Здесь начинаем с пустого дерева.');
  await addChapter('Вступление', '0:00');
  await addChapter('Основная тема', '0:45');
  await caption('АВТОР · 02', 'Добавляем подглаву', 'Для вложенной темы выбираем родительский раздел в поле «Вложенность».', 1600);
  await addChapter('Практика', '1:00', 'Основная тема');
  await addChapter('Ответы на вопросы', '1:30', 'Основная тема');
  await addChapter('Итоги', '2:00');
  await click(page.getByRole('button', { name: 'Сохранить дерево', exact: true }));
  await caption('АВТОР · 03', 'Дерево сохранено локально', 'Пока его видит только этот браузер. Для зрителей структуру нужно перенести в описание ролика.');
  await click(page.getByText('Видео и длительность предпросмотра', { exact: true }));
  await type('Длительность видео для предпросмотра · необязательно', '3:00');
  await click(page.getByText('Видео и длительность предпросмотра', { exact: true }));
  await click(page.getByRole('tab', { name: '2. Проверка', exact: true }));
  await click(page.getByRole('button', { name: 'Масштабировать главу Основная тема', exact: true }));
  await click(page.getByRole('button', { name: 'Перейти к главе Практика, 1:00', exact: true }));
  await caption('АВТОР · 04', 'Проверяем то, что увидит зритель', 'Это интерактивный предпросмотр дерева и масштабирования. Настоящим видео он не управляет.');
  await click(page.getByRole('tab', { name: '3. Публикация', exact: true }));
  await click(page.getByRole('button', { name: 'Скопировать для описания', exact: true }));
  block = await page.getByLabel('Блок для описания', { exact: true }).inputValue();
  await caption('АВТОР · 05', 'Копируем блок в описание', 'Автор вставляет этот текст в YouTube Studio и сохраняет видео обычной кнопкой YouTube. Автоматической публикации пока нет.', 4000);
  await worker.evaluate(async videoId => { await chrome.storage.local.remove(`yte:chapters:v1:${videoId}`); }, id);
  await page.goto(`https://www.youtube.com/watch?v=${id}`);
  await caption('РЕЗУЛЬТАТ ДЛЯ ЗРИТЕЛЯ', 'Авторская разметка — из описания', 'Локальное дерево удалено из тестового профиля. Теперь расширение читает блок автора из описания демонстрационного видео.', 3500);
  await click(page.getByRole('button', { name: 'Открыть YT Enhance+', exact: true }));
  await click(page.getByRole('button', { name: 'Раскрыть Основная тема', exact: true }));
  await click(page.getByRole('button', { name: '1:30 Ответы на вопросы', exact: true }));
  await page.locator('video').evaluate(video => video.play());
  await click(page.getByRole('button', { name: 'Масштабировать главу Основная тема', exact: true }));
  await caption('ГОТОВО', 'Автор настроил — зритель пользуется', 'Запись работающего UI. Реальный ролик и аккаунт YouTube в этой демонстрации не публиковались и не изменялись.', 4500);
  await page.screenshot({ path: `${output}/preview.png` });
} finally { await context.close(); }
const raw = await recording.path();
console.log(`RECORDED: ${raw}`);
const encoded = spawnSync(ffmpeg, ['-y', '-i', raw, '-c:v', 'libx264', '-preset', 'fast', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `${output}/yt-enhance-plus-0.4-demo.mp4`], { encoding: 'utf8' });
if (encoded.status !== 0) throw new Error(encoded.stderr.slice(-3000));
console.log(`DONE: ${output}/yt-enhance-plus-0.4-demo.mp4`);
