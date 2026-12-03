import {t} from '../interface-locale';
import { useState } from 'react';
import { moduleNames, setModules, useModules, type ModuleId } from '../modules';

export function ModulesPanel() {
  const { settings, ready, error } = useModules();
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);
  async function toggle(id: ModuleId, enabled: boolean) {
    setBusy(true); setFailure('');
    try { await setModules({ ...settings, [id]: enabled }); }
    catch { setFailure(t('Не удалось сохранить переключатель.')); }
    finally { setBusy(false); }
  }
  return <section aria-label={t("Модули расширения")}>
    <p className="helper">{t("Отключение останавливает инструмент. Сохранённые данные остаются на устройстве.")}</p>
    {(Object.keys(moduleNames) as ModuleId[]).map(id => <label className="toggle-setting" key={id}><span>{t(moduleNames[id])}</span><input type="checkbox" checked={settings[id]} disabled={!ready || busy} onChange={event => { void toggle(id, event.target.checked); }} /></label>)}
    {(error || failure) && <p className="error" role="alert">{t(failure || error)}</p>}
  </section>;
}
