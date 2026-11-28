import {createRoot} from 'react-dom/client';import {startAppearance,useAppearance,skinStyles} from './appearance';import {DataPanel} from './ui/DataPanel';
startAppearance();
function Transfer(){const appearance=useAppearance(),colors=appearance.skin.colors;return <main className="editor-page" style={{background:appearance.enabled?colors.background:'#f5f7fb',color:appearance.enabled?colors.text:'#182238'}}><style>{skinStyles(appearance)}</style><div className="transfer-content"><header><strong>Enhanced YouTube+</strong><a href="privacy.html">О данных</a></header><DataPanel migration/></div></main>;}
createRoot(document.getElementById('root')!).render(<Transfer/>);
