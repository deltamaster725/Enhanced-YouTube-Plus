import {InterfaceLocaleBoundary} from './ui/InterfaceLocaleBoundary';
import {useInterfaceLocale} from './ui/InterfaceLanguagePicker';
import {t} from './interface-locale';
import {createRoot} from 'react-dom/client';import {startAppearance,useAppearance,skinStyles} from './appearance';import {DataPanel} from './ui/DataPanel';
startAppearance();
function Transfer(){useInterfaceLocale();const appearance=useAppearance(),colors=appearance.skin.colors;return <main className="editor-page" style={{background:appearance.enabled?colors.background:'#f5f7fb',color:appearance.enabled?colors.text:'#182238'}}><style>{skinStyles(appearance)}</style><div className="transfer-content"><header><strong>Enhanced YouTube+</strong><a href="privacy.html">{t("О данных")}</a></header><DataPanel migration/></div></main>;}
createRoot(document.getElementById('root')!).render(<InterfaceLocaleBoundary><Transfer/></InterfaceLocaleBoundary>);
