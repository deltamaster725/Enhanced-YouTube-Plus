import { useState } from 'react';
import { moduleNames, setModules, useModules, type ModuleId } from '../modules';

export function ModulesPanel() {
  const { settings, ready, error } = useModules();
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);
  async function toggle(id: ModuleId, enabled: boolean) {
    setBusy(true); setFailure('');
    try { await setModules({ ...settings, [id]: enabled }); }
    catch { setFailure('Не удалось сохранить переключатель.'); }
    finally { setBusy(false); }
  }
  return <section aria-label="Модули расширения">
    <p className="helper">Отключение останавливает инструмент. Сохранённые данные остаются на устройстве.</p>
    {(Object.keys(moduleNames) as ModuleId[]).map(id => <label className="toggle-setting" key={id}><span>{moduleNames[id]}</span><input type="checkbox" checked={settings[id]} disabled={!ready || busy} onChange={event => { void toggle(id, event.target.checked); }} /></label>)}
    {(error || failure) && <p className="error" role="alert">{failure || error}</p>}
  </section>;
}
