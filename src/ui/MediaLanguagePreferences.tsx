import {t} from '../interface-locale';
import { useEffect, useState } from 'react';
import { defaultMediaLanguages, type MediaLanguageRule } from '../localization';
import { setLanguageSettings, useLocalizationChoice } from '../localization-runtime';

function RuleForm({value,channel,choices,onSave}:{value:MediaLanguageRule;channel:boolean;choices:string[];onSave:(rule:MediaLanguageRule)=>Promise<void>}){
  const [draft,setDraft]=useState(value);const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [notice,setNotice]=useState('');
  useEffect(()=>{setDraft(value);setError('');setNotice('');},[value.audio,value.subtitles]);
  const prefix=channel?'channel':'global';
  return <form onSubmit={event=>{event.preventDefault();if(busy)return;setBusy(true);setError('');setNotice('');void onSave({audio:draft.audio.trim(),subtitles:draft.subtitles.trim()}).then(()=>setNotice(t('Языковые предпочтения сохранены.'))).catch(reason=>setError((reason as Error).message)).finally(()=>setBusy(false));}}>
    <label className="appearance-field" htmlFor={`${prefix}-audio-preference`}>{t("Язык озвучки")}</label><input id={`${prefix}-audio-preference`} list={`${prefix}-audio-options`} value={draft.audio} maxLength={35} disabled={busy} placeholder={channel?t('Пусто — общая настройка'):'player, ru, en, pt-BR'} onChange={event=>setDraft({...draft,audio:event.target.value})}/>
    <datalist id={`${prefix}-audio-options`}><option value="player">{t("Как выбрано в YouTube")}</option>{choices.map(code=><option key={code} value={code}/>)}</datalist>
    <label className="appearance-field" htmlFor={`${prefix}-subtitle-preference`}>{t("Язык субтитров")}</label><input id={`${prefix}-subtitle-preference`} list={`${prefix}-subtitle-options`} value={draft.subtitles} maxLength={35} disabled={busy} placeholder={channel?t('Пусто — общая настройка'):'player, off, ru, en, pt-BR'} onChange={event=>setDraft({...draft,subtitles:event.target.value})}/>
    <datalist id={`${prefix}-subtitle-options`}><option value="player">{t("Как выбрано в YouTube")}</option><option value="off">{t("Выключить субтитры")}</option>{choices.map(code=><option key={code} value={code}/>)}</datalist>
    <p className="helper">{t("Код языка: ru, en, pt-BR. Значение player оставляет выбор YouTube, off выключает субтитры.")}{channel?t(' Пустое поле наследует общую настройку.'):''}</p>
    <button className="secondary-button" disabled={busy}>{t("Сохранить ")}{channel?t('для канала'):t('для всех видео')}</button>
    {error&&<p className="error" role="alert">{t(error)}</p>}{notice&&<p className="notice" role="status">{t(notice)}</p>}
  </form>;
}

export function MediaLanguagePreferences({available}:{available:string[]}){
  const {settings,channel}=useLocalizationChoice();const media=settings.media??defaultMediaLanguages;
  const choices=[...new Set(['ru','en',...available,...navigator.languages])].filter(Boolean);
  return <details><summary>{t("Запоминать языки субтитров и озвучки")}</summary>
    <RuleForm value={media} channel={false} choices={choices} onSave={async rule=>{await setLanguageSettings({...settings,media:{...media,...rule}});}}/>
    {channel&&<details><summary>{t("Отдельно для канала ")}{channel}</summary><RuleForm key={channel} value={{audio:media.channels[channel]?.audio??'',subtitles:media.channels[channel]?.subtitles??''}} channel choices={choices} onSave={async rule=>{const channels={...media.channels};if(!rule.audio&&!rule.subtitles)delete channels[channel];else channels[channel]={...(rule.audio?{audio:rule.audio}:{}),...(rule.subtitles?{subtitles:rule.subtitles}:{})};await setLanguageSettings({...settings,media:{...media,channels}});}}/></details>}
    <p className="helper">{t("Правило применяется к доступным дорожкам при открытии видео. Если языка нет, текущая дорожка сохраняется. Ручной выбор в плеере действует до смены видео, списка дорожек или правила.")}</p>
  </details>;
}
