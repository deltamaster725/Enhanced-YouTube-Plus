import {t} from '../interface-locale';
import {useState} from 'react';
import {appearanceWorkspace,resetAppearance,setAppearance,useAppearance} from '../appearance';
import {defaultSiteTheme} from '../site-theme';
import {PresetsPanel} from './PresetsPanel';

export function AppearancePanel(){
 const appearance=useAppearance();const [error,setError]=useState(''),[notice,setNotice]=useState('');const workspace=appearanceWorkspace(appearance);
 const update=(patch:Partial<typeof appearance>)=>{setError('');void setAppearance({...appearance,...patch,skin:{...appearance.skin,site:{...(appearance.skin.site??defaultSiteTheme),enabled:true}}}).catch(reason=>setError(reason.message));};
 return <section className="appearance-panel" aria-label={t("Оформление")}>
  <button className="primary-button" onClick={()=>{void chrome.runtime.sendMessage({type:'OPEN_THEME_EDITOR'}).catch(()=>setError(t('Не удалось открыть редактор оформления.')));}}>{t("Оформить весь YouTube ↗")}</button>
  <p className="helper">{t("Цвета, фон, прозрачность, графика и размеры настраиваются в одном редакторе. Тема действует на YouTube и нашу панель одновременно.")}</p>
  <label className="toggle-setting"><span>{t("Моё оформление")}</span><input type="checkbox" checked={appearance.enabled} onChange={event=>update({enabled:event.target.checked})}/></label>
  <details><summary>{t("Рабочая область")}</summary>{([['dock',t('Главы и заметки рядом с видео')],['topics',t('Быстрые переходы между темами')],['hideRelated',t('Скрывать рекомендации при просмотре')],['hideComments',t('Скрывать комментарии')],['compact',t('Компактные отступы')]] as const).map(([id,label])=><label className="toggle-setting" key={id}><span>{label}</span><input type="checkbox" checked={workspace[id]} onChange={event=>update({workspace:{...workspace,[id]:event.target.checked}})}/></label>)}</details>
  <details><summary>{t("Для продвинутых")}</summary><details><summary>{t("Сохранённые наборы и автоматические правила")}</summary><PresetsPanel/></details></details>
  <button className="text-button appearance-reset" onClick={()=>{void resetAppearance().then(()=>setNotice(t('Оформление выключено. Стандартный YouTube восстановлен, автоматические правила отключены. Личные данные сохранены.')),reason=>setError(reason.message));}}>{t("Восстановить стандартный YouTube")}</button>
  {error&&<p className="error" role="alert">{t(error)}</p>}{notice&&<p className="notice" role="status">{t(notice)}</p>}
 </section>;
}