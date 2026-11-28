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
  const options=<><option value="auto">Автоматически по языку браузера</option><option value="original">Оригинал — без дополнительных элементов</option>{choices.map(code=><option key={code} value={code}>{code}</option>)}</>;
  const update=(patch:Partial<typeof settings>)=>{setError('');void setLanguageSettings({...settings,...patch}).catch(reason=>setError(reason.message));};
  async function importProject(file?:File){if(!file||!player.videoId)return;setBusy(true);setError('');try{if(file.size>5_000_000)throw new Error('Файл больше 5 МБ.');const safe=validateLocalization(JSON.parse(await file.text()),player.videoId,player.duration);await saveLocalization(safe,player.duration);setNotice('Локализация сохранена для текущего видео.');}catch(reason){setError((reason as Error).message);}finally{setBusy(false);}}
  if(!modules.localization)return <section aria-label="Языки видео"><p className="helper">Модуль локализации выключен. Включи его в разделе модулей, чтобы менять язык экранных элементов.</p><MediaTracksPanel/></section>;
  return <section aria-label="Язык визуальных элементов">
    {!modules.localization&&<p className="helper">Модуль локализации выключен. Включи его в разделе модулей.</p>}
    <label className="appearance-field" htmlFor="visual-language">Язык экранных элементов и глав</label><select id="visual-language" value={settings.language} onChange={event=>update({language:event.target.value,syncAudio:false})}>{options}</select>
    {channel&&<><label className="appearance-field" htmlFor="channel-language">Для канала {channel}</label><select id="channel-language" value={settings.channels[channel]??''} onChange={event=>{const channels={...settings.channels};if(event.target.value)channels[channel]=event.target.value;else delete channels[channel];update({channels,syncAudio:false});}}><option value="">Общая настройка</option>{options}</select></>}
    <label className="toggle-setting"><span>Использовать язык автора, если перевода нет</span><input type="checkbox" checked={settings.fallback} onChange={event=>update({fallback:event.target.checked})}/></label>
    {player.videoId&&<><label className="toggle-setting"><span>Показывать визуальные вставки в этом видео</span><input type="checkbox" checked={notes.preferences.enabled} onChange={event=>{void notes.save({...notes.preferences,enabled:event.target.checked}).catch(reason=>setError(reason.message));}}/></label>{notes.preferences.dismissed.length>0&&<button className="text-button" onClick={()=>{void notes.save({enabled:true,dismissed:[]}).catch(reason=>setError(reason.message));}}>Снова показать закрытые заметки ({notes.preferences.dismissed.length})</button>}</>}
    <label className="toggle-setting"><span>Следовать языку озвучки, если плеер сообщает его</span><input type="checkbox" checked={settings.syncAudio} onChange={event=>update({syncAudio:event.target.checked})}/></label>
    <p className="helper">Сейчас: {language??'оригинал'}. {settings.syncAudio?(audioLanguage?`Плеер сообщает озвучку: ${audioLanguage}.`:'Язык озвучки недоступен; применяется ручной выбор или язык браузера.'):''} Субтитры и звуковая дорожка выбираются отдельно в YouTube.</p>
    {!project&&<p className="helper">Для этого видео пока нет локального проекта локализации. Автор может подготовить его в редакторе.</p>}
    <MediaTracksPanel/>
    <details><summary>Импорт проекта автора</summary><label className="file-label">JSON локализации<input aria-label="Импорт локализации" disabled={busy||!player.videoId} type="file" accept=".json,application/json" onChange={event=>{void importProject(event.target.files?.[0]);event.target.value='';}}/></label></details>
    {(error||runtimeError)&&<p className="error" role="alert">{error||runtimeError}</p>}{notice&&<p className="notice">{notice}</p>}
  </section>;
}
