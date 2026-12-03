import {t} from '../interface-locale';
import {InterfaceLanguagePicker} from './InterfaceLanguagePicker';
import { useState } from 'react';
import { projectLanguages, saveLocalization, validateLocalization } from '../localization';
import { setLanguageSettings, useLocalizationChoice } from '../localization-runtime';
import { useVideoRuntime } from '../video-runtime';
import { useModules } from '../modules';
import { MediaTracksPanel } from './MediaTracksPanel';
import {useVisualNotes} from './useVisualNotes';

export function LanguagePanel(){
  const {project,settings,language,channel,audioLanguage,error:runtimeError}=useLocalizationChoice();const {player}=useVideoRuntime();const {settings:modules}=useModules();
  const notes=useVisualNotes(player.videoId);
  const [error,setError]=useState('');const [notice,setNotice]=useState('');const [busy,setBusy]=useState(false);
  const choices=[...new Set([...(project?projectLanguages(project):['ru','en']),...(!['auto','original'].includes(settings.language)?[settings.language]:[]),...Object.values(settings.channels).filter(item=>!['auto','original'].includes(item))])];
  const options=<><option value="auto">{t("Автоматически по языку браузера")}</option><option value="original">{t("Оригинал — без дополнительных элементов")}</option>{choices.map(code=><option key={code} value={code}>{code}</option>)}</>;
  const update=(patch:Partial<typeof settings>)=>{setError('');void setLanguageSettings({...settings,...patch}).catch(reason=>setError(reason.message));};
  async function importProject(file?:File){if(!file||!player.videoId)return;setBusy(true);setError('');try{if(file.size>5_000_000)throw new Error(t('Файл больше 5 МБ.'));const safe=validateLocalization(JSON.parse(await file.text()),player.videoId,player.duration);await saveLocalization(safe,player.duration);setNotice(t('Локализация сохранена для текущего видео.'));}catch(reason){setError((reason as Error).message);}finally{setBusy(false);}}
  if(!modules.localization)return <section aria-label={t("Языки видео")}><InterfaceLanguagePicker/><p className="helper">{t("Модуль локализации выключен. Включи его в разделе модулей, чтобы менять язык экранных элементов.")}</p><MediaTracksPanel/></section>;
  return <section aria-label={t("Язык визуальных элементов")}><InterfaceLanguagePicker/>
    {!modules.localization&&<p className="helper">{t("Модуль локализации выключен. Включи его в разделе модулей.")}</p>}
    <label className="appearance-field" htmlFor="visual-language">{t("Язык экранных элементов и глав")}</label><select id="visual-language" value={settings.language} onChange={event=>update({language:event.target.value,syncAudio:false})}>{options}</select>
    {channel&&<><label className="appearance-field" htmlFor="channel-language">{t("Для канала ")}{channel}</label><select id="channel-language" value={settings.channels[channel]??''} onChange={event=>{const channels={...settings.channels};if(event.target.value)channels[channel]=event.target.value;else delete channels[channel];update({channels,syncAudio:false});}}><option value="">{t("Общая настройка")}</option>{options}</select></>}
    <label className="toggle-setting"><span>{t("Использовать язык автора, если перевода нет")}</span><input type="checkbox" checked={settings.fallback} onChange={event=>update({fallback:event.target.checked})}/></label>
    {player.videoId&&<><label className="toggle-setting"><span>{t("Показывать визуальные вставки в этом видео")}</span><input type="checkbox" checked={notes.preferences.enabled} onChange={event=>{void notes.save({...notes.preferences,enabled:event.target.checked}).catch(reason=>setError(reason.message));}}/></label>{notes.preferences.dismissed.length>0&&<button className="text-button" onClick={()=>{void notes.save({enabled:true,dismissed:[]}).catch(reason=>setError(reason.message));}}>{t("Снова показать закрытые заметки (")}{notes.preferences.dismissed.length})</button>}</>}
    <label className="toggle-setting"><span>{t("Следовать языку озвучки, если плеер сообщает его")}</span><input type="checkbox" checked={settings.syncAudio} onChange={event=>update({syncAudio:event.target.checked})}/></label>
    <p className="helper">{t("Сейчас: ")}{language??t('оригинал')}. {settings.syncAudio?(audioLanguage?t("Плеер сообщает озвучку: {value0}.",{value0:String(audioLanguage)}):t('Язык озвучки недоступен; применяется ручной выбор или язык браузера.')):''}{t(" Субтитры и звуковая дорожка выбираются отдельно в YouTube.")}</p>
    {!project&&<p className="helper">{t("Для этого видео пока нет локального проекта локализации. Автор может подготовить его в редакторе.")}</p>}
    <MediaTracksPanel/>
    <details><summary>{t("Импорт проекта автора")}</summary><label className="file-label">{t("JSON локализации")}<input aria-label={t("Импорт локализации")} disabled={busy||!player.videoId} type="file" accept=".json,application/json" onChange={event=>{void importProject(event.target.files?.[0]);event.target.value='';}}/></label></details>
    {(error||runtimeError)&&<p className="error" role="alert">{t(error||runtimeError)}</p>}{notice&&<p className="notice">{t(notice)}</p>}
  </section>;
}
