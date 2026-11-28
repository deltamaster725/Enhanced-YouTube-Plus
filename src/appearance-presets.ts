import { validateAppearance, type Appearance } from './appearance-model';

export const PRESETS_KEY = 'yte:appearance-presets:v1';
export type AppearancePreset = { id: string; name: string; appearance: Appearance };
export type AppearanceRule = { scope: 'video' | 'channel'; target: string; presetId: string };
export type PresetLibrary = { schemaVersion: 1; enabled: boolean; presets: AppearancePreset[]; rules: AppearanceRule[] };
export const emptyLibrary: PresetLibrary = { schemaVersion: 1, enabled: true, presets: [], rules: [] };
export function canonicalChannel(path: string): string | null {
  const match = /^(\/@[\w.\-\p{L}\p{N}]{1,100}|\/channel\/UC[\w-]{22})\/?$/u.exec(path);
  return match ? match[1].startsWith('/@') ? match[1].toLowerCase() : match[1] : null;
}
export function validatePresetLibrary(value: unknown): PresetLibrary {
  if (!value || typeof value !== 'object') throw new Error('Некорректная библиотека пресетов.');
  const data = value as PresetLibrary;
  if (data.schemaVersion !== 1 || !Array.isArray(data.presets) || !Array.isArray(data.rules) || data.presets.length > 20 || data.rules.length > 1000) throw new Error('Допустимо до 20 пресетов и 1000 правил.');
  if(data.enabled!==undefined && typeof data.enabled!=='boolean')throw new Error('Некорректный переключатель правил.');
  const ids = new Set<string>();
  const presets = data.presets.map(item => {
    if (!item || typeof item.id !== 'string' || !/^[\w-]{1,80}$/.test(item.id) || ids.has(item.id) || typeof item.name !== 'string' || !item.name.trim() || item.name.length > 80) throw new Error('Проверь названия и ID пресетов.');
    ids.add(item.id);
    return { id: item.id, name: item.name.trim(), appearance: validateAppearance(item.appearance) };
  });
  const targets = new Set<string>();
  const rules = data.rules.map(item => {
    if (!item || !['video', 'channel'].includes(item.scope) || typeof item.target !== 'string' || !ids.has(item.presetId)) throw new Error('Правило ссылается на неизвестный пресет.');
    const target = item.scope === 'video' ? /^[\w-]{11}$/.test(item.target) ? item.target : null : canonicalChannel(item.target);
    if (!target || targets.has(`${item.scope}:${target}`)) throw new Error('Некорректное или повторяющееся правило.');
    targets.add(`${item.scope}:${target}`);
    return { scope: item.scope, target, presetId: item.presetId };
  });
  const result: PresetLibrary = { schemaVersion: 1, enabled: data.enabled??true, presets, rules };
  if (JSON.stringify(result).length > 4_000_000) throw new Error('Библиотека пресетов должна быть меньше 4 МБ.');
  return result;
}
export function resolveAppearanceRule(library: PresetLibrary, videoId: string | null, channel: string | null): AppearanceRule | null {
  if (!videoId || !library.enabled) return null;
  return library.rules.find(rule => rule.scope === 'video' && rule.target === videoId)
    ?? library.rules.find(rule => rule.scope === 'channel' && rule.target === channel) ?? null;
}
