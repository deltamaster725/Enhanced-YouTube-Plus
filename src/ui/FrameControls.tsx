import {t} from '../interface-locale';
import {useState} from 'react';
import type {SiteTheme} from '../site-theme';
import {prepareSiteImage} from '../site-image';
import {frameBackground} from '../frame-background';
export function FrameControls({site,onChange}:{site:SiteTheme;onChange:(patch:Partial<SiteTheme>)=>void}){
 const frame=site.frame??{enabled:false,color:'#151923'};const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const change=(patch:Partial<typeof frame>)=>onChange({frame:{...frame,...patch}});
 async function upload(file?:File){if(!file)return;setBusy(true);setError('');try{change({enabled:true,image:await prepareSiteImage(file)});}catch(reason){setError((reason as Error).message);}finally{setBusy(false);}}
 return <details name="theme-options"><summary>{t("Полосы вокруг видео")}</summary>
  <label className="switch">{t("Оформить свободные полосы")}<input type="checkbox" checked={frame.enabled} onChange={e=>change({enabled:e.target.checked})}/></label>
  <label className="field">{t("Цвет полос")}<input type="color" aria-label={t("Цвет полос вокруг видео")} value={frame.color} onChange={e=>change({color:e.target.value})}/></label>
  <label className="switch">{t("Градиент")}<input type="checkbox" checked={Boolean(frame.gradient)} onChange={e=>change({gradient:e.target.checked?{color:'#465b96',angle:135}:undefined})}/></label>
  {frame.gradient&&<><label className="field">{t("Второй цвет")}<input type="color" value={frame.gradient.color} onChange={e=>change({gradient:{...frame.gradient!,color:e.target.value}})}/></label><label className="field">{t("Направление, °")}<input type="range" min="0" max="360" value={frame.gradient.angle} onChange={e=>change({gradient:{...frame.gradient!,angle:Number(e.target.value)}})}/><output>{frame.gradient.angle}°</output></label></>}
  <label className="upload">{t("Добавить рисунок на полосы")}<input aria-label={t("Рисунок полос вокруг видео")} disabled={busy} type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{void upload(e.target.files?.[0]);e.target.value='';}}/></label>
  {frame.image&&<button onClick={()=>change({image:undefined})}>{t("Убрать рисунок полос")}</button>}
  <div aria-label={t("Пример свободных полос")} style={{...frameBackground(frame),height:100,display:'grid',placeItems:'center',marginTop:12,borderRadius:8}}><span style={{width:'70%',height:'100%',display:'grid',placeItems:'center',background:'#101010',color:'#fff'}}>{t("Видеокадр")}</span></div>
  <p className="hint">{t("Заполняет только свободное место сверху, снизу или по бокам кадра. Видео не обрезается и не перекрывается. Если кадр заполняет плеер, полос не будет.")}</p>{error&&<p role="alert">{t(error)}</p>}
 </details>;
}
