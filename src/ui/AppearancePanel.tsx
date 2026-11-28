import {useState} from 'react';
import {appearanceWorkspace,resetAppearance,setAppearance,useAppearance} from '../appearance';
import {defaultSiteTheme} from '../site-theme';
import {PresetsPanel} from './PresetsPanel';

export function AppearancePanel(){
 const appearance=useAppearance();const [error,setError]=useState(''),[notice,setNotice]=useState('');const workspace=appearanceWorkspace(appearance);
 const update=(patch:Partial<typeof appearance>)=>{setError('');void setAppearance({...appearance,...patch,skin:{...appearance.skin,site:{...(appearance.skin.site??defaultSiteTheme),enabled:true}}}).catch(reason=>setError(reason.message));};
 return <section className="appearance-panel" aria-label="Оформление">
  <button className="primary-button" onClick={()=>{void chrome.runtime.sendMessage({type:'OPEN_THEME_EDITOR'}).catch(()=>setError('Не удалось открыть редактор оформления.'));}}>Оформить весь YouTube ↗</button>
  <p className="helper">Цвета, фон, прозрачность, графика и размеры настраиваются в одном редакторе. Тема действует на YouTube и нашу панель одновременно.</p>
  <label className="toggle-setting"><span>Моё оформление</span><input type="checkbox" checked={appearance.enabled} onChange={event=>update({enabled:event.target.checked})}/></label>
  <details><summary>Рабочая область</summary>{([['dock','Главы и заметки рядом с видео'],['topics','Быстрые переходы между темами'],['hideRelated','Скрывать рекомендации при просмотре'],['hideComments','Скрывать комментарии'],['compact','Компактные отступы']] as const).map(([id,label])=><label className="toggle-setting" key={id}><span>{label}</span><input type="checkbox" checked={workspace[id]} onChange={event=>update({workspace:{...workspace,[id]:event.target.checked}})}/></label>)}</details>
  <details><summary>Для продвинутых</summary><details><summary>Сохранённые наборы и автоматические правила</summary><PresetsPanel/></details></details>
  <button className="text-button appearance-reset" onClick={()=>{void resetAppearance().then(()=>setNotice('Оформление выключено. Стандартный YouTube восстановлен, автоматические правила отключены. Личные данные сохранены.'),reason=>setError(reason.message));}}>Восстановить стандартный YouTube</button>
  {error&&<p className="error" role="alert">{error}</p>}{notice&&<p className="notice" role="status">{notice}</p>}
 </section>;
}