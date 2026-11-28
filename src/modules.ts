import { useSyncExternalStore } from 'react';

export const MODULES_KEY = 'yte:modules:v1';
export const moduleNames = {
  appearance: 'Оформление и акцент YouTube', navigation: 'Навигация: главы и полоса плеера',
  bookmarks: 'Закладки', notes: 'Заметки', range: 'Повтор A–B',
  position: 'Позиция просмотра', speed: 'Правила скорости', hotkeys: 'Горячие клавиши',
  localization:'Визуальная локализация',
  creator: 'Вход в редактор автора',
} as const;
export type ModuleId = keyof typeof moduleNames;
export type ModuleSettings = Record<ModuleId, boolean>;
export const defaultModules = Object.fromEntries(Object.keys(moduleNames).map(id => [id, true])) as ModuleSettings;
const disabled = Object.fromEntries(Object.keys(moduleNames).map(id => [id, false])) as ModuleSettings;
export function validateModules(value: unknown): ModuleSettings {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Некорректный список модулей.');
  const data = value as Record<string, unknown>;
  if (Object.keys(data).some(key => !Object.prototype.hasOwnProperty.call(moduleNames, key))) throw new Error('Неизвестный модуль.');
  const result = { ...defaultModules };
  for (const id of Object.keys(moduleNames) as ModuleId[]) {
    if (data[id] !== undefined && typeof data[id] !== 'boolean') throw new Error('Состояние модуля должно быть переключателем.');
    if (typeof data[id] === 'boolean') result[id] = data[id];
  }
  return result;
}
let snapshot: { settings: ModuleSettings; ready: boolean; error: string } = { settings: disabled, ready: false, error: '' };
const listeners = new Set<() => void>();
const publish = (settings: ModuleSettings, error = '') => { snapshot = { settings, ready: true, error }; listeners.forEach(fn => fn()); };
export const getModules = () => snapshot;
export function subscribeModules(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
export const useModules = () => useSyncExternalStore(fn => { listeners.add(fn); return () => { listeners.delete(fn); }; }, () => snapshot);
export async function setModules(value: ModuleSettings) {
  const safe = validateModules(value);
  await chrome.storage.local.set({ [MODULES_KEY]: safe });
  publish(safe);
}
export function startModules() {
  let active = true; let revision = 0;
  function accept(value: unknown) {
    try { publish(value === undefined ? defaultModules : validateModules(value)); }
    catch { publish(disabled, 'Настройки модулей не прочитаны. Сохрани нужные переключатели заново.'); }
  }
  const request = revision;
  void chrome.storage.local.get(MODULES_KEY).then(data => { if (active && request === revision) accept(data[MODULES_KEY]); }).catch(() => { if (active && request === revision) publish(disabled, 'Хранилище недоступно. Модули временно отключены.'); });
  const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area === 'local' && changes[MODULES_KEY]) { revision++; accept(changes[MODULES_KEY].newValue); }
  };
  chrome.storage.onChanged.addListener(listener);
  return () => { active = false; revision++; chrome.storage.onChanged.removeListener(listener); };
}
