import {t} from '../interface-locale';
import type {SiteTheme} from '../site-theme';
export function ChannelControls({site,color,onChange}:{site:SiteTheme;color:string;onChange:(patch:Partial<SiteTheme>)=>void}){
 const channel=site.channel??{enabled:false,color,opacity:.94,effects:true};
 const change=(patch:Partial<typeof channel>)=>onChange({channel:{...channel,...patch}});
 return <details name="theme-options"><summary>{t("Шапка канала")}</summary><label className="switch">{t("Отдельная подложка")}<input type="checkbox" checked={channel.enabled} onChange={e=>change({enabled:e.target.checked})}/></label><label className="field">{t("Цвет подложки")}<input type="color" value={channel.color} onChange={e=>change({color:e.target.value})}/></label><label className="field">{t("Непрозрачность подложки")}<input type="range" min="0" max="1" step=".01" value={channel.opacity} onChange={e=>change({opacity:Number(e.target.value)})}/></label><label className="switch">{t("Использовать общие эффекты стекла")}<input type="checkbox" checked={channel.effects} onChange={e=>change({effects:e.target.checked})}/></label><p className="hint">{t("Подложка меняет область с названием и информацией о канале. Оригинальный баннер сохраняется. Результат можно посмотреть на вкладке «Канал» в предпросмотре.")}</p></details>;
}
