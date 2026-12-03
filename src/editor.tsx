import {InterfaceLocaleBoundary} from './ui/InterfaceLocaleBoundary';
import {useInterfaceLocale} from './ui/InterfaceLanguagePicker';
import {t} from './interface-locale';
import { LocalizationEditor } from './ui/LocalizationEditor';
import {GettingStarted} from './ui/GettingStarted';
import {AuthorProjects} from './ui/AuthorProjects';
import {validateAuthorProject,type AuthorProject} from './author-project';
import {PublicationPanel} from './ui/PublicationPanel';
import {storeBuild} from './release-config';
import { startModules, useModules } from './modules';
import { ModuleBoundary } from './ui/ModuleBoundary';
import { useCallback,useEffect,useRef,useState } from 'react';
import { createRoot } from 'react-dom/client';
import {chapterKey,loadChapters,validateDocument,type ChapterDocument} from './chapters';
import {localizationKey,validateLocalization,type LocalizationProject} from './localization';
import { ChapterEditor } from './ui/ChapterEditor';
import styles from './ui/styles.css';
import { parseTime } from './time';
import { skinStyles, startAppearance, useAppearance } from './appearance';
const style = document.createElement('style');
style.textContent = styles + `body{margin:0;background:#10121a;color:#edf1ff;font:14px/1.6 "Segoe UI",sans-serif} .editor-page{max-width:1840px;margin:20px auto;padding:0 24px 60px}.editor-page h1{font-size:28px;margin:0}.editor-page .intro{color:#959fb6}.editor-card{padding:24px;border:1px solid #ffffff18;border-radius:18px;background:#1a1e29;margin-top:24px}.editor-page input,.editor-page select,.editor-page textarea{font-size:14px}.editor-page .chapter-title{white-space:normal}.video-picker{display:flex;gap:8px}.video-picker input{flex:1}.editor-page .primary-button{max-width:300px}.editor-page .editor-outline{max-height:380px}.editor-page .editor-node{font-size:14px}.editor-page .helper{font-size:13px}.editor-page .transfer textarea{min-height:200px}`;
document.head.append(style);
startAppearance();
startModules();
function editorVideoId(value:string){
  let id=value.trim();
  if(id.startsWith('https://')){
    try{const url=new URL(id);if(!['youtube.com','www.youtube.com','m.youtube.com','studio.youtube.com','youtu.be'].includes(url.hostname))throw new Error();id=url.hostname==='youtu.be'?url.pathname.slice(1):url.searchParams.get('v')||/^\/video\/([\w-]{11})(?:\/|$)/.exec(url.pathname)?.[1]||'';}catch{throw new Error(t('Вставь ссылку на видео YouTube или его ID.'));}
  }
  if(id!=='draft'&&!/^[\w-]{11}$/.test(id))throw new Error(t('ID видео должен содержать 11 символов.'));
  return id;
}
function EditorAppearance() {
  const appearance = useAppearance();
  const {settings: modules}=useModules();
  useEffect(() => {
    if (!appearance.enabled || !modules.appearance) return;
    const css = document.createElement('style');
    css.textContent = `body{background:${appearance.skin.colors.background};color:${appearance.skin.colors.text}}.editor-card{background:${appearance.skin.colors.surface}}.editor-page{--creator-surface:${appearance.skin.colors.surface};--creator-accent:${appearance.skin.colors.accent};zoom:${appearance.skin.site?.uiScale??appearance.skin.layout.scale}}` + skinStyles(appearance).replaceAll(':host', ':root');
    document.head.append(css); return () => css.remove();
  }, [appearance,modules.appearance]);
  return null;
}
function EditorPage() {useInterfaceLocale();
  const queryId = new URLSearchParams(location.search).get('videoId') || '';
  const [videoId, setVideoId] = useState(/^[\w-]{11}$/.test(queryId) ? queryId : 'draft');
  const [input, setInput] = useState(videoId === 'draft' ? '' : videoId);
  const [doc, setDoc] = useState<ChapterDocument | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [section,setSection]=useState<'chapters'|'visual'>('chapters');
  const [imported,setImported]=useState<AuthorProject|null>(null);
  const [projectRevision,setProjectRevision]=useState(0);
  const [savedRevision,setSavedRevision]=useState(0);
  const [saving,setSaving]=useState(false);const [saveNotice,setSaveNotice]=useState('');
  const chapterDraft=useRef<{doc:ChapterDocument;dirty:boolean;busy:boolean}|null>(null);
  const visualDraft=useRef<{doc:LocalizationProject;dirty:boolean;busy:boolean;ready:boolean}|null>(null);
  const acceptChapters=useCallback((doc:ChapterDocument,dirty:boolean,busy:boolean)=>{chapterDraft.current={doc,dirty,busy};},[]);
  const acceptVisual=useCallback((doc:LocalizationProject,dirty:boolean,busy:boolean,ready:boolean)=>{visualDraft.current={doc,dirty,busy,ready};},[]);
  const [previewLength, setPreviewLength] = useState('');
  const previewDuration = parseTime(previewLength) ?? 0;
  useEffect(() => {
    let active = true; setLoading(true); setError('');
    void loadChapters(videoId).then(value => { if (active) setDoc(value || { schemaVersion: 1, videoId, chapters: [] }); }).catch(reason => { if (active) setError(t("Не удалось загрузить дерево: {value0}",{value0:String(reason.message)})); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [videoId]);
  async function saveWholeProject(){
    if(saving)return;setError('');setSaveNotice('');
    const chapters=chapterDraft.current,visual=visualDraft.current;
    if(!chapters||!visual?.ready||chapters.doc.videoId!==videoId||visual.doc.videoId!==videoId){setError(t('Дождись загрузки обоих разделов проекта.'));return;}
    if(chapters.busy||visual.busy){setError(t('Дождись завершения загрузки или сохранения в редакторе.'));return;}
    setSaving(true);
    try{
      const values:Record<string,unknown>={};
      if(chapters.dirty||chapters.doc.chapters.length)values[chapterKey(videoId)]=validateDocument(chapters.doc,videoId,previewDuration);
      if(visual.dirty||visual.doc.elements.length||Object.keys(visual.doc.chapters).length)values[localizationKey(videoId)]=validateLocalization(visual.doc,videoId,previewDuration);
      if(!Object.keys(values).length){setSaveNotice(t('В проекте пока нет данных для сохранения.'));return;}
      await chrome.storage.local.set(values);setSavedRevision(value=>value+1);setSaveNotice(t('Главы и локализация проекта сохранены на устройстве.'));
    }catch(reason){setError(t("Проект не сохранён: {value0}",{value0:String((reason as Error).message)}));}finally{setSaving(false);}
  }
  function chooseVideo(value=input) {
    let id:string;try{id=editorVideoId(value);}catch(reason){setError((reason as Error).message);return;}
    if (id === videoId) { setError(''); return; }
    chapterDraft.current=null;visualDraft.current=null;setSavedRevision(0);setSaveNotice('');setImported(null);setInput(id==='draft'?'':id);setPreviewLength('');setDoc(null); setVideoId(id); setError(''); history.replaceState({}, '', `?videoId=${id}`);
  }
  async function bindDraft(){
    if(saving||videoId!=='draft')return;setError('');setSaveNotice('');
    const chapters=chapterDraft.current,visual=visualDraft.current;
    if(!chapters||!visual?.ready||chapters.busy||visual.busy||chapters.doc.videoId!=='draft'||visual.doc.videoId!=='draft'){setError(t('Дождись загрузки и завершения операций в обоих редакторах.'));return;}
    setSaving(true);
    try{
      const target=editorVideoId(input);if(target==='draft')throw new Error(t('Вставь ID или ссылку на новый ролик.'));
      const hasChapters=chapters.dirty||chapters.doc.chapters.length>0,hasVisual=visual.dirty||visual.doc.elements.length>0||Object.keys(visual.doc.chapters).length>0;
      if(!hasChapters&&!hasVisual)throw new Error(t('Сначала добавь главы или экранные элементы в черновик.'));
      const source=validateAuthorProject({product:'YT Enhance+ Author Project',schemaVersion:1,videoId:'draft',chapters:hasChapters?chapters.doc:null,localization:hasVisual?visual.doc:null},'draft',previewDuration);
      const project=validateAuthorProject(source,target,previewDuration);
      const keys=[chapterKey(target),localizationKey(target)],existing=await chrome.storage.local.get(keys);
      if(keys.some(key=>Object.prototype.hasOwnProperty.call(existing,key)))throw new Error(t('Для этого видео уже есть локальный проект. Открой его и используй «Мои проекты и перенос», если хочешь заменить его черновиком.'));
      const values:Record<string,unknown>={};
      if(source.chapters)values[chapterKey('draft')]=source.chapters;
      if(source.localization)values[localizationKey('draft')]=source.localization;
      if(project.chapters)values[chapterKey(target)]=project.chapters;
      if(project.localization)values[localizationKey(target)]=project.localization;
      await chrome.storage.local.set(values);chooseVideo(target);setPreviewLength(previewLength);setSaveNotice(t('Черновик сохранён и привязан к видео. Оригинал остаётся в проекте «Новый ролик». Публикация выполняется отдельно.'));
    }catch(reason){setError(t("Не удалось привязать черновик: {value0}",{value0:String((reason as Error).message)}));}finally{setSaving(false);}
  }
  function importAuthorProject(project:AuthorProject){chapterDraft.current=null;visualDraft.current=null;setSavedRevision(0);setSaveNotice('');setImported(project);setDoc(project.chapters??{schemaVersion:1,videoId,chapters:[]});setProjectRevision(value=>value+1);}
  return <main className="editor-page" lang="ru">
    <header className="creator-page-header"><div><span className="section-label">{t("ENHANCED YOUTUBE+ · ДЛЯ АВТОРА")}</span><h1>{section==='chapters'?t('Главы видео'):t('Визуальная локализация')}</h1><p className="intro">{section==='chapters'?t('Собери структуру. Проверь. Добавь в описание.'):t('Размести элементы в кадре. Добавь языки. Проверь время показа.')}</p></div><div className="creator-page-actions"><GettingStarted kind="creator"/><button className="primary-button" disabled={saving||loading} onClick={()=>{void saveWholeProject();}}>{saving?t('Сохраняем проект…'):t('Сохранить весь проект')}</button></div></header>
    {saveNotice&&<p className="notice" role="status">{saveNotice}</p>}{error&&<p className="error" role="alert">{t(error)}</p>}
    <fieldset className="author-workspace" disabled={saving}>
    <div className="creator-project-tools"><details className="video-details"><summary>{t("Видео и длительность предпросмотра")}</summary>
    <label htmlFor="video-id">{t("Видео для редактирования")}</label><div className="video-picker"><input id="video-id" value={input} onChange={event => setInput(event.target.value)} placeholder={t("Ссылка на видео или ID")} /><button className="secondary-button" onClick={()=>chooseVideo()}>{t("Открыть")}</button></div>
    {videoId==='draft'&&<><button className="primary-button" disabled={saving||loading||!input.trim()} onClick={()=>{void bindDraft();}}>{t("Сохранить черновик и привязать к видео")}</button><p className="helper">{t("Когда у загруженного ролика появится ссылка, вставь её в поле выше. Главы, переводы и экранные элементы перенесутся вместе; существующий проект не заменяется.")}</p></>}
    <p className="helper">{videoId === 'draft' ? t('Новый ролик: работаешь в общем локальном черновике. Блок глав для описания не требует ID и подходит для загрузки нового видео. Для просмотра локализации открой проект с ID опубликованного ролика.') : t("Видео: {value0}. Локальная разметка будет доступна при просмотре этого ролика.",{value0:String(videoId)})}{t(" Перед переключением на другой ролик сохрани главы и локализацию. Черновик нового ролика остаётся отдельно.")}</p>
    {error && <p className="error" role="alert">{t(error)}</p>}
    <label htmlFor="preview-duration">{t("Длительность видео для предпросмотра · необязательно")}</label><input id="preview-duration" value={previewLength} onChange={event => setPreviewLength(event.target.value)} placeholder={t("Например: 2:14:18")} style={{ maxWidth: 240, display: 'block', marginTop: 6 }} />
    {previewLength && !previewDuration && <p className="error">{t("Введи длительность: 3:00 или 1:02:30.")}</p>}
    </details>
    {!loading&&<AuthorProjects videoId={videoId} duration={previewDuration} onOpen={chooseVideo} onImport={importAuthorProject}/>}</div>
    <nav className="editor-sections" aria-label={t("Разделы редактора")}><button aria-pressed={section==='chapters'} onClick={()=>setSection('chapters')}>{t("Главы видео")}</button><button aria-pressed={section==='visual'} onClick={()=>setSection('visual')}>{t("Визуальная локализация")}</button></nav>
    <div className="editor-card" hidden={section!=='chapters'}>{loading ? t('Загружаем…') : doc && <ChapterEditor key={`${videoId}-${projectRevision}`} videoId={videoId} initial={doc.chapters} initialDirty={Boolean(imported)} duration={previewDuration} studio active={section==='chapters'} onDraftChange={acceptChapters} savedRevision={savedRevision}/>}</div>
    <div className="editor-card" hidden={section!=='visual'}><ModuleBoundary key={`visual-${videoId}-${projectRevision}`} name={t("Редактор локализации")}><LocalizationEditor key={`${videoId}-${projectRevision}`} videoId={videoId} initialChapters={imported?doc?.chapters:undefined} initialProject={imported?imported.localization??{schemaVersion:1,videoId,defaultLanguage:'ru',aspect:16/9,elements:[],chapters:{}}:undefined} duration={previewDuration} active={section==='visual'} onDraftChange={acceptVisual} savedRevision={savedRevision}/></ModuleBoundary></div>
    <details className="editor-card"><summary>{storeBuild?t('Передать разметку зрителям'):t('Публикация через сервер')}</summary><ModuleBoundary name={t("Публикация")}><PublicationPanel key={videoId} videoId={videoId} duration={previewDuration} onImport={importAuthorProject}/></ModuleBoundary></details>
    </fieldset>
  </main>;
}
createRoot(document.getElementById('editor-root')!).render(<InterfaceLocaleBoundary><><ModuleBoundary name="Оформление" quiet><EditorAppearance /></ModuleBoundary><ModuleBoundary name="Редактор автора"><EditorPage /></ModuleBoundary></></InterfaceLocaleBoundary>);
