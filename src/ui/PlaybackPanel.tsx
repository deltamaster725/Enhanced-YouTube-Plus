import {t} from '../interface-locale';
import { useEffect, useState } from 'react';
import { defaultPlaybackSettings, eventChord, hotkeyActions, playbackSettingsWarning, readableChord, setPlaybackSettings, usePlaybackSettings, type HotkeyAction } from '../viewer-settings';
import { flatten } from '../chapters';
import { saveSpeedConfig, speedKey, validateSpeedConfig, type SpeedConfig } from '../speed-rules';
import { useLocalizedVideoRuntime as useVideoRuntime } from '../localization-runtime';
import { formatTime } from '../time';

const labels:Record<HotkeyAction,string>={panel:'Открыть / скрыть панель',bookmark:'Сохранить момент',note:'Новая заметка',markA:'Отметить A',markB:'Отметить B',loop:'Включить / остановить повтор',previousBookmark:'Предыдущая закладка',nextBookmark:'Следующая закладка',copyLink:'Ссылка на текущий момент'};
const rates=[.25,.5,.75,1,1.25,1.5,1.75,2,2.5,3];
export function PlaybackPanel(){
  const settings=usePlaybackSettings();const {player,chapters}=useVideoRuntime();const [error,setError]=useState('');const [config,setConfig]=useState<SpeedConfig|null>(null);const [edit,setEdit]=useState<HotkeyAction|null>(null);
  useEffect(()=>{let active=true;const id=player.videoId;setConfig(null);if(!id)return;void chrome.storage.local.get(speedKey(id)).then(data=>{if(active)setConfig(data[speedKey(id)]?validateSpeedConfig(data[speedKey(id)]):{videoId:id,rate:null,chapters:{}});}).catch(()=>setError(t('Не удалось загрузить скорость.')));return()=>{active=false;};},[player.videoId]);
  const update=(patch:Partial<typeof settings>)=>{setError('');void setPlaybackSettings({...settings,...patch}).catch(reason=>setError(reason.message));};
  const speed=(next:SpeedConfig)=>{setError('');void saveSpeedConfig(next).then(()=>setConfig(next)).catch(reason=>setError(reason.message));};
  return <section className="playback-settings" aria-label={t("Настройки воспроизведения")}>
    {playbackSettingsWarning()&&<p className="error" role="alert">{t(playbackSettingsWarning())}</p>}
    <label className="toggle-setting"><span>{t("Запоминать позицию просмотра")}</span><input type="checkbox" checked={settings.rememberPosition} onChange={event=>update({rememberPosition:event.target.checked})}/></label>
    <label className="appearance-field" htmlFor="resume-mode">{t("Возврат к сохранённому моменту")}</label><select id="resume-mode" value={settings.restorePosition} onChange={event=>update({restorePosition:event.target.value as typeof settings.restorePosition})}><option value="ask">{t("Предлагать продолжить")}</option><option value="auto">{t("Возвращать автоматически")}</option><option value="off">{t("Не предлагать")}</option></select>
    <p className="helper">{t("Позиция сохраняется локально во время просмотра и паузы. Ссылки с заданным временем открываются с него.")}</p>
    {config&&<details><summary>{t("Скорость этого видео · сейчас ")}{player.rate}×</summary><label className="appearance-field" htmlFor="video-rate">{t("Для всего видео")}</label><select id="video-rate" value={config.rate??''} onChange={event=>speed({...config,rate:event.target.value?Number(event.target.value):null})}><option value="">{t("Как в плеере")}</option>{rates.map(rate=><option key={rate} value={rate}>{rate}×</option>)}</select>
      <details><summary>{t("Скорость отдельных глав")}</summary><p className="helper">{t("Подглава наследует скорость родителя, если собственная не выбрана. Ручная смена в плеере действует до следующего правила.")}</p>{flatten(chapters).map(({chapter,depth})=><label className="speed-rule" key={chapter.id} style={{paddingLeft:depth*8}}><span>{formatTime(chapter.start)} · {chapter.title}</span><select aria-label={t("Скорость главы {value0}",{value0:String(chapter.title)})} value={config.chapters[chapter.id]??''} onChange={event=>{const rules={...config.chapters};if(event.target.value)rules[chapter.id]=Number(event.target.value);else delete rules[chapter.id];speed({...config,chapters:rules});}}><option value="">{t("Наследовать")}</option>{rates.map(rate=><option key={rate} value={rate}>{rate}×</option>)}</select></label>)}</details>
    </details>}
    <details><summary>{t("Горячие клавиши")}</summary><label className="toggle-setting"><span>{t("Включить комбинации")}</span><input aria-label={t("Включить комбинации")} type="checkbox" checked={settings.hotkeys} onChange={event=>update({hotkeys:event.target.checked})}/></label>
    <p className="helper">{t("Нажми поле и нужную комбинацию с Ctrl или Alt. Backspace очищает назначение. В полях ввода комбинации не срабатывают; зарезервированные браузером сочетания могут быть недоступны.")}</p>
    {hotkeyActions.map(action=><label className="hotkey-row" key={action}><span>{t(labels[action])}</span><input aria-label={t("Комбинация: {value0}",{value0:String(labels[action])})} readOnly value={edit===action?t('Нажми сочетание…'):readableChord(settings.bindings[action])} onFocus={()=>setEdit(action)} onBlur={()=>setEdit(null)} onKeyDown={event=>{event.preventDefault();event.stopPropagation();if(['ControlLeft','ControlRight','AltLeft','AltRight','ShiftLeft','ShiftRight'].includes(event.code))return;if(event.key==='Escape'){event.currentTarget.blur();return;}const chord=(!event.ctrlKey&&!event.altKey&&['Backspace','Delete'].includes(event.key))?'':eventChord(event.nativeEvent);void setPlaybackSettings({...settings,bindings:{...settings.bindings,[action]:chord}}).then(()=>{setError('');setEdit(null);}).catch(reason=>setError(reason.message));}}/></label>)}
    <button className="text-button" onClick={()=>update({bindings:defaultPlaybackSettings.bindings})}>{t("Стандартные комбинации")}</button></details>
    {error&&<p className="error" role="alert">{t(error)}</p>}
  </section>;
}
