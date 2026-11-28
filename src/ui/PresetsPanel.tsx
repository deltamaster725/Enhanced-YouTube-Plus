import { useState } from 'react';
import { resumeAppearanceRules, setAppearance, setPresetLibrary, useAppearance, useAppearancePresets } from '../appearance';
import type { AppearanceRule, PresetLibrary } from '../appearance-presets';

export function PresetsPanel() {
  const appearance=useAppearance();
  const {library,context,rule,manual,error}=useAppearancePresets();
  const [selected,setSelected]=useState('');
  const [name,setName]=useState('');
  const [busy,setBusy]=useState(false);
  const [failure,setFailure]=useState('');
  const preset=library.presets.find(item=>item.id===selected);
  async function commit(next:PresetLibrary){
    setBusy(true);setFailure('');
    try{await setPresetLibrary(next);return true;}catch(reason){setFailure((reason as Error).message);return false;}finally{setBusy(false);}
  }
  async function save(){
    if(!name.trim()){setFailure('Дай пресету имя.');return;}
    const id=crypto.randomUUID();
    if(await commit({...library,presets:[...library.presets,{id,name:name.trim(),appearance}]})){setSelected(id);setName('');}
  }
  function attach(scope:AppearanceRule['scope']){
    const target=scope==='video'?context.videoId:context.channel;
    if(!preset || !target)return;
    void commit({...library,enabled:true,rules:[...library.rules.filter(item=>item.scope!==scope || item.target!==target),{scope,target,presetId:preset.id}]});
  }
  return <section aria-label="Пресеты и правила">
    <label className="toggle-setting"><span>Автоматические правила</span><input type="checkbox" checked={library.enabled} disabled={busy} onChange={event=>{void commit({...library,enabled:event.target.checked});}}/></label>
    <p className="helper">Сохрани оформление целиком: профиль, цвета, размеры, рисунки и CSS. Правило видео имеет приоритет над правилом канала.</p>
    {rule&&<p className="helper">{manual?'Ручное оформление до смены видео.':'Автоматически:'} {library.presets.find(item=>item.id===rule.presetId)?.name} · {rule.scope==='video'?'это видео':rule.target}</p>}
    {manual&&rule&&<button className="text-button" onClick={resumeAppearanceRules}>Вернуться к автоматическому правилу</button>}
    <label className="appearance-field" htmlFor="preset-name">Название пресета</label><input id="preset-name" maxLength={80} value={name} onChange={event=>setName(event.target.value)} placeholder="Например, Учёба — фиолетовый"/>
    <button className="secondary-button" disabled={busy} onClick={()=>{void save();}}>Сохранить текущий вид как пресет</button>
    <label className="appearance-field" htmlFor="saved-preset">Сохранённый пресет</label><select id="saved-preset" value={preset?.id??''} onChange={event=>setSelected(event.target.value)}><option value="">Выбрать…</option>{library.presets.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select>
    {preset&&<>
      <div className="button-row"><button className="secondary-button" disabled={busy} onClick={()=>{setFailure('');void setAppearance(preset.appearance).catch(reason=>setFailure(reason.message));}}>Применить пресет</button><button className="secondary-button" disabled={busy} onClick={()=>{void commit({...library,presets:library.presets.map(item=>item.id===preset.id?{...item,appearance}:item)});}}>Обновить из текущего вида</button></div>
      <div className="button-row"><button className="text-button" disabled={busy||!name.trim()} onClick={()=>{void commit({...library,presets:library.presets.map(item=>item.id===preset.id?{...item,name:name.trim()}:item)});}}>Переименовать</button><button className="text-button" disabled={busy} onClick={()=>{void commit({...library,presets:library.presets.filter(item=>item.id!==preset.id),rules:library.rules.filter(item=>item.presetId!==preset.id)});}}>Удалить пресет и его правила</button></div>
      <div className="button-row"><button className="secondary-button" disabled={busy||!context.videoId} onClick={()=>attach('video')}>Для этого видео</button><button className="secondary-button" disabled={busy||!context.channel} onClick={()=>attach('channel')}>Для этого канала</button></div>
      {!context.channel&&<p className="helper">Канал пока не определён по ссылке автора под текущим видео.</p>}
    </>}
    {library.rules.length>0&&<details><summary>Автоматические правила · {library.rules.length}</summary>{library.rules.map(item=><div className="preset-rule" key={`${item.scope}:${item.target}`}><span>{item.scope==='video'?'Видео':'Канал'} {item.target} → {library.presets.find(p=>p.id===item.presetId)?.name}</span><button className="text-button" disabled={busy} aria-label={`Удалить правило ${item.target}`} onClick={()=>{void commit({...library,rules:library.rules.filter(rule=>rule!==item)});}}>×</button></div>)}</details>}
    {(failure||error)&&<p className="error" role="alert">{failure||error}</p>}
    <p className="helper">Ручная смена вида действует до перехода к другому ролику. Сами пресеты обновляются только отдельной кнопкой. Удаление пресета удаляет и его правила. Все данные входят в резервную копию.</p>
  </section>;
}
