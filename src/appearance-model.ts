import { defaultSiteTheme,validateSiteTheme, type SiteTheme } from './site-theme';
export const APPEARANCE_KEY = 'yte:appearance:v1';
export const profiles = ['Classic+', 'Glass', 'Minimal', 'Cinema', 'Podcast', 'Study', 'Custom'] as const;
export type Profile = typeof profiles[number];
export interface Skin {
  schemaVersion: 1;
  name: string;
  author?: string;
  colors: { accent: string; surface: string; text: string; muted: string; background: string };
  layout: { panelWidth: number; rowHeight: number; controlSize: number; timelineHeight: number; radius: number; scale: number; side: 'left' | 'right'; openOn?:'click'|'hover' };
  assets?: Partial<Record<'panel' | 'timeline' | 'playhead' | 'bookmark' | 'close' | 'zoom' | 'chevron' | 'youtubeLogo' | 'youtubeMenu' | 'youtubeSearch' | 'youtubeLike' | 'youtubeSubscribe', string>>;
  css?: string;
  youtubeCss?: string;
  site?: SiteTheme;
  effects?: { surfaceOpacity:number; blur:number };
}
export const nativeArtSlots={youtubeLogo:'Логотип YouTube',youtubeMenu:'Иконка бокового меню',youtubeSearch:'Иконка поиска',youtubeLike:'Иконка лайка',youtubeSubscribe:'Текстура кнопки подписки'} as const;
export const customTools = {bookmarks:'Закладки',notes:'Заметки',range:'Повтор A–B',creator:'Кнопки автора',metadata:'Название видео и часы'} as const;
export type CustomTools = Record<keyof typeof customTools, boolean>;
export const defaultCustomTools:CustomTools={bookmarks:true,notes:true,range:true,creator:true,metadata:true};
export type Workspace={dock:boolean;topics:boolean;hideRelated:boolean;hideComments:boolean;compact:boolean};
export const defaultWorkspace:Workspace={dock:false,topics:false,hideRelated:false,hideComments:false,compact:false};
export interface Appearance { tools?: CustomTools; workspace?:Workspace;enabled: boolean; youtubeAccent: boolean; reduceEffects: boolean; profile: Profile; skin: Skin }
export function appearanceWorkspace(value:Appearance):Workspace{return value.workspace??{...defaultWorkspace,dock:value.profile==='Study',topics:value.profile==='Podcast',hideRelated:['Minimal','Cinema'].includes(value.profile),hideComments:['Minimal','Cinema'].includes(value.profile),compact:['Classic+','Minimal','Cinema'].includes(value.profile)};}
export const defaultSkin: Skin = {
  schemaVersion: 1, name: 'Enhanced YouTube · Default',
  colors: { accent: '#a5b4fc', surface: '#161820', text: '#edf0f9', muted: '#929eb5', background: '#0f0f0f' },
  layout: { panelWidth: 350, rowHeight: 38, controlSize: 28, timelineHeight: 6, radius: 14, scale: 1, side: 'right' },
};
export const defaultAppearance: Appearance = { enabled: true, youtubeAccent: true, reduceEffects: false, profile: 'Custom',workspace:defaultWorkspace,skin:{...defaultSkin,site:{...defaultSiteTheme,enabled:true}} };
export const standardAppearance:Appearance={...defaultAppearance,enabled:false};
const record = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Нужен объект оформления.');
  return value as Record<string, unknown>;
};
const color = (value: unknown): string => { if (typeof value !== 'string' || !/^#[a-f\d]{6}$/i.test(value)) throw new Error('Цвет должен иметь формат #RRGGBB.'); return value; };
const number = (value: unknown, min: number, max: number): number => { if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) throw new Error(`Размер должен быть от ${min} до ${max}.`); return value; };
function checkImageHeader(url: string) {
  const bytes = Uint8Array.from(atob(url.split(',')[1].slice(0, 128)), character => character.charCodeAt(0));
  const view = new DataView(bytes.buffer); let width = 0; let height = 0;
  if (url.startsWith('data:image/png')) {
    if (bytes.length < 24) throw new Error('Повреждён PNG.');
    width = view.getUint32(16); height = view.getUint32(20);
  } else {
    const type = String.fromCharCode(...bytes.slice(12,16));
    if (String.fromCharCode(...bytes.slice(8,12)) !== 'WEBP' || bytes.length < 30) throw new Error('Повреждён WebP.');
    if (type === 'VP8X') { width = 1 + bytes[24] + (bytes[25]<<8) + (bytes[26]<<16); height = 1 + bytes[27] + (bytes[28]<<8) + (bytes[29]<<16); }
    else if (type === 'VP8 ') { width = view.getUint16(26,true) & 0x3fff; height = view.getUint16(28,true) & 0x3fff; }
    else if (type === 'VP8L') { const bits = view.getUint32(21,true); width = (bits & 0x3fff) + 1; height = ((bits>>>14) & 0x3fff) + 1; }
    else throw new Error('Неизвестный вариант WebP.');
  }
  if (width < 1 || height < 1 || width > 2048 || height > 2048) throw new Error('Размер рисунка UI — не больше 2048×2048.');
}
export function validateSiteRaster(value:unknown,maxLength=900_000):string {
  if(typeof value!=='string'||value.length>maxLength||!/^data:image\/(png|webp);base64,[a-z\d+/]+=*$/i.test(value))throw new Error('Изображение оформления: встроенный PNG/WebP, уменьшенный редактором.');
  const payload=value.split(',')[1];if(value.startsWith('data:image/png')?!payload.startsWith('iVBORw0KGgo'):!payload.startsWith('UklGR'))throw new Error('Формат изображения не совпадает с содержимым.');
  checkImageHeader(value);return value;
}
export function validateSkin(value: unknown): Skin {
  const data = record(value); const colors = record(data.colors); const layout = record(data.layout);
  if (data.schemaVersion !== 1 || typeof data.name !== 'string' || !data.name.trim() || data.name.length > 80) throw new Error('Проверь версию и название UI-пакета.');
  if (!['left', 'right'].includes(String(layout.side))) throw new Error('Сторона панели: left или right.');
  if(layout.openOn!==undefined&&!['click','hover'].includes(String(layout.openOn)))throw new Error('Открытие панели: click или hover.');
  const safe: Skin = {
    schemaVersion: 1, name: data.name.trim(),
    colors: { accent: color(colors.accent), surface: color(colors.surface), text: color(colors.text), muted: color(colors.muted), background: color(colors.background) },
    layout: { panelWidth: number(layout.panelWidth, 280, 560), rowHeight: number(layout.rowHeight, 30, 64), controlSize: number(layout.controlSize, 24, 48), timelineHeight: number(layout.timelineHeight, 4, 16), radius: number(layout.radius, 0, 28), scale: number(layout.scale, .8, 1.5), side: layout.side === 'left' ? 'left' : 'right' },
  };
  if(layout.openOn!==undefined)safe.layout.openOn=layout.openOn as 'click'|'hover';
  if (data.author !== undefined) { if (typeof data.author !== 'string' || data.author.length > 120) throw new Error('Некорректное имя автора UI.'); safe.author = data.author; }
  if (data.assets !== undefined) {
    const assets = record(data.assets); safe.assets = {};
    for (const [slot, url] of Object.entries(assets)) {
      if (!['panel', 'timeline', 'playhead', 'bookmark', 'close', 'zoom', 'chevron','youtubeLogo','youtubeMenu','youtubeSearch','youtubeLike','youtubeSubscribe'].includes(slot)) throw new Error(`Неизвестный слот: ${slot}`);
      if (typeof url !== 'string' || url.length > 600_000 || !/^data:image\/(png|webp);base64,[a-z\d+/]+=*$/i.test(url)) throw new Error('Рисунки UI: встроенные PNG/WebP до 450 КБ каждый.');
      const payload = url.split(',')[1];
      if (url.startsWith('data:image/png') ? !payload.startsWith('iVBORw0KGgo') : !payload.startsWith('UklGR')) throw new Error('Содержимое рисунка не соответствует формату.');
      checkImageHeader(url);
      safe.assets[slot as keyof NonNullable<Skin['assets']>] = url;
    }
  }
  for(const field of ['css','youtubeCss'] as const)if(data[field]!==undefined) {
    if (typeof data[field] !== 'string' || data[field].length > 100_000) throw new Error('CSS должен быть текстом до 100 КБ.');
    const css = data[field].replace(/\/\*[\s\S]*?\*\//g, '');
    if (/\\|@import|@font-face|@namespace|\burl\s*\(|image-set\s*\(|\bimage\s*\(|\bpaint\s*\(|\bsrc\s*\(|https?:|data:|javascript:|expression\s*\(|-moz-binding|behavior\s*:/i.test(css)) throw new Error('CSS UI не должен загружать внешние ресурсы или исполняемый код. Рисунки добавляются через assets.');
    safe[field] = css;
  }
  if(data.site!==undefined)safe.site=validateSiteTheme(data.site,validateSiteRaster);
  if(data.effects!==undefined){const effects=record(data.effects);safe.effects={surfaceOpacity:number(effects.surfaceOpacity,.35,1),blur:number(effects.blur,0,32)};}
  if (JSON.stringify(safe).length > 2_000_000) throw new Error('UI-пакет должен быть меньше 2 МБ.');
  return safe;
}
export function validateAppearance(value: unknown): Appearance {
  const data = record(value);
  if (typeof data.enabled !== 'boolean' || typeof data.youtubeAccent !== 'boolean' || typeof data.reduceEffects !== 'boolean' || !profiles.includes(data.profile as Profile)) throw new Error('Некорректные настройки оформления.');
  let tools:CustomTools|undefined;
  if(data.tools!==undefined){
    const values=record(data.tools);tools={...defaultCustomTools};
    for(const id of Object.keys(customTools) as (keyof CustomTools)[]){if(typeof values[id]!=='boolean')throw new Error('Некорректный набор элементов Custom.');tools[id]=values[id];}
  }
  const legacy={...defaultWorkspace,dock:data.profile==='Study',topics:data.profile==='Podcast',hideRelated:['Minimal','Cinema'].includes(String(data.profile)),hideComments:['Minimal','Cinema'].includes(String(data.profile)),compact:['Classic+','Minimal','Cinema'].includes(String(data.profile))};
  const workspace={...legacy};if(data.workspace!==undefined){const source=record(data.workspace);for(const name of Object.keys(defaultWorkspace) as (keyof Workspace)[]){if(source[name]!==undefined){if(typeof source[name]!=='boolean')throw new Error('Некорректная настройка рабочей области.');workspace[name]=source[name];}}}
  const skin=validateSkin(data.skin);skin.site={...(skin.site??defaultSiteTheme),enabled:true};
  if(!('site' in record(data.skin))&&data.profile==='Glass'){skin.site.surfaceOpacity=skin.effects?.surfaceOpacity??.86;skin.site.blur=skin.effects?.blur??18;}
  return { ...(tools?{tools}:{}),workspace,enabled:data.enabled,youtubeAccent:true,reduceEffects:data.reduceEffects,profile:'Custom',skin };
}
