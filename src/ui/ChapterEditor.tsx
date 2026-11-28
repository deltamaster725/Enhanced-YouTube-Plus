import { chapterTemplates, copyChapterProject, moveChapter, templateChapters } from '../creator-tools';
import { memo,useCallback,useEffect,useMemo,useState } from 'react';
import { chapterLines, descriptionBlock, flatten, fromDescription, loadChapters, parseChapterText, storeChapters, validateDocument, type Chapter, type ChapterDocument } from '../chapters';
import { formatTime, parseTime } from '../time';
import { ChapterTree } from './ChapterTree';
import {CreatorWorkspace} from './CreatorWorkspace';
import {ChapterMediaPreview} from './ChapterMediaPreview';

const ChapterOutlineRow=memo(function ChapterOutlineRow({chapter,depth,parentId,selected,collapsed,searching,dragging,onEdit,onMove,onDragChange,onToggle}:{chapter:Chapter;depth:number;parentId:string;selected:boolean;collapsed:boolean;searching:boolean;dragging:boolean;onEdit:(chapter:Chapter,parentId:string)=>void;onMove:(parentId:string)=>void;onDragChange:(id:string)=>void;onToggle:(id:string)=>void}){
 return <div className="editor-outline-row" style={{paddingLeft:depth*16}}>
  {chapter.children.length>0?<button className="tree-toggle" aria-label={(collapsed?'Раскрыть':'Свернуть')+' ветку '+chapter.title} aria-expanded={searching||!collapsed} disabled={searching} onClick={()=>onToggle(chapter.id)}>{!searching&&collapsed?'›':'⌄'}</button>:<span className="tree-spacer"/>}
  <button draggable onDragStart={event=>{onDragChange(chapter.id);event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('application/x-yte-chapter',chapter.id);}} onDragEnd={()=>onDragChange('')} onDragOver={event=>{if(dragging)event.preventDefault();}} onDrop={event=>{event.preventDefault();onMove(chapter.id);}} className={'editor-node '+(selected?'selected':'')} onClick={()=>onEdit(chapter,parentId)}><span className="timestamp">{formatTime(chapter.start)}</span><span>{chapter.title}</span></button>
 </div>;
});

export function ChapterEditor({ videoId, initial, duration, time = 0, connected = false, onSaved,initialDirty=false,onDraftChange,savedRevision=0,studio=false,active=true }: {
  videoId: string; initial: Chapter[]; duration: number; time?: number; connected?: boolean; onSaved?: (doc: ChapterDocument) => void;initialDirty?:boolean;
  onDraftChange?:(doc:ChapterDocument,dirty:boolean,busy:boolean)=>void;savedRevision?:number;studio?:boolean;active?:boolean;
}) {
  const [chapters, setChapters] = useState<Chapter[]>(initial);
  const [selected, setSelected] = useState('');
  const [title, setTitle] = useState('');
  const [start, setStart] = useState(formatTime(time));
  const [end,setEnd]=useState('');
  const [description,setDescription]=useState('');
  const [undo,setUndo]=useState<Chapter[][]>([]);
  const [redo,setRedo]=useState<Chapter[][]>([]);
  const [dragged,setDragged]=useState('');
  const [copyId,setCopyId]=useState('');
  const [copyFile,setCopyFile]=useState(false);
  const [template,setTemplate]=useState<keyof typeof chapterTemplates>('lecture');
  const [parent, setParent] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [transfer, setTransfer] = useState('');
  const [dirty, setDirty] = useState(initialDirty);
  const [previewTime, setPreviewTime] = useState(0);
  const [step, setStep] = useState<'edit' | 'preview' | 'publish'>('edit');
  const [formOpen, setFormOpen] = useState(initial.length === 0);
  const [outlineQuery,setOutlineQuery]=useState('');const [collapsed,setCollapsed]=useState<Record<string,boolean>>({});const [outlineSearch,setOutlineSearch]=useState(false);
  useEffect(()=>{onDraftChange?.({schemaVersion:1,videoId,chapters},dirty,busy);},[chapters,videoId,dirty,busy,onDraftChange]);
  useEffect(()=>{if(savedRevision>0){setDirty(false);setNotice('Проект сохранён на этом устройстве.');}},[savedRevision]);
  const nodes = useMemo(()=>flatten(chapters),[chapters]);
  const selectedNode = nodes.find(node => node.chapter.id === selected)?.chapter;
  const blocked = useMemo(()=>new Set(selectedNode ? flatten([selectedNode]).map(node => node.chapter.id) : []),[selectedNode]);
  const parentOptions=useMemo(()=>nodes.filter(node=>!blocked.has(node.chapter.id)&&node.depth<3).map(({chapter,depth})=><option key={chapter.id} value={chapter.id}>{depth ? '—'.repeat(depth) + ' ' : ''}Внутри: {chapter.title}</option>),[nodes,blocked]);
  const normalizedQuery=outlineQuery.trim().toLocaleLowerCase();
  function matchesOutline(chapter:Chapter):boolean{return `${chapter.title} ${chapter.description??''} ${formatTime(chapter.start)}`.toLocaleLowerCase().includes(normalizedQuery)||chapter.children.some(matchesOutline);}
  function outlineRows(items:Chapter[],depth=0,parentId=''):{chapter:Chapter;depth:number;parentId:string}[]{return items.filter(chapter=>!normalizedQuery||matchesOutline(chapter)).flatMap(chapter=>[{chapter,depth,parentId},...((normalizedQuery||!collapsed[chapter.id])?outlineRows(chapter.children,depth+1,chapter.id):[])]);}
  const visibleNodes=useMemo(()=>outlineRows(chapters),[chapters,normalizedQuery,collapsed]);

  const getDocument = () => validateDocument({ schemaVersion: 1, videoId, chapters }, videoId, duration);
  function resetForm() { setSelected(''); setTitle(''); setParent(''); setStart(formatTime(studio?previewTime:time));setEnd('');setDescription(''); }
  const edit=useCallback((chapter:Chapter,parentId:string)=>{if(studio)setPreviewTime(chapter.start);setSelected(chapter.id);setTitle(chapter.title);setStart(formatTime(chapter.start));setEnd(chapter.end===undefined?'':formatTime(chapter.end));setDescription(chapter.description??'');setParent(parentId);setError('');setFormOpen(true);},[studio]);
  const toggleCollapsed=useCallback((id:string)=>setCollapsed(previous=>({...previous,[id]:!previous[id]})),[]);
  function updateTree() {
    const seconds = parseTime(start);
    if (seconds === null || !title.trim()) { setError('Укажи название и корректное время.'); return; }
    const finish=end.trim()?parseTime(end):undefined;
    if(finish===null){setError('Укажи корректный конец главы или оставь поле пустым.');return;}
    const node: Chapter = { id: selected || crypto.randomUUID(), title: title.trim(), start: seconds, ...(finish===undefined?{}:{end:finish}), ...(description.trim()?{description:description.trim()}:{}), children: structuredClone(selectedNode?.children ?? []) };
    function remove(items: Chapter[]): Chapter[] { return items.filter(item => item.id !== selected).map(item => ({ ...item, children: remove(item.children) })); }
    const next = remove(chapters);
    function insert(items: Chapter[]) {
      if (!parent) { items.push(node); return; }
      for (const item of items) { if (item.id === parent) { item.children.push(node); return; } insertInto(item.children); }
    }
    function insertInto(items: Chapter[]) {
      for (const item of items) { if (item.id === parent) { item.children.push(node); return; } insertInto(item.children); }
    }
    insert(next);
    function sort(items: Chapter[]) { items.sort((a, b) => a.start - b.start); items.forEach(item => sort(item.children)); }
    sort(next);
    try {
      const doc = validateDocument({ schemaVersion: 1, videoId, chapters: next }, videoId, duration);
      replaceTree(doc.chapters,'Изменения в черновике. Нажми «Сохранить дерево».');
    } catch (reason) { setError((reason as Error).message); }
  }
  function removeSelected() {
    function remove(items: Chapter[]): Chapter[] { return items.filter(item => item.id !== selected).map(item => ({ ...item, children: remove(item.children) })); }
    replaceTree(remove(chapters),'Глава и её подглавы удалены из черновика.');
  }
  async function save() {
    setBusy(true); setError('');
    try { const doc = getDocument(); await storeChapters(doc, duration); setDirty(false); setNotice('Дерево сохранено на этом устройстве.'); onSaved?.(doc); }
    catch (reason) { setError(`Не удалось сохранить: ${(reason as Error).message}`); }
    finally { setBusy(false); }
  }
  function exportJson() {
    try {
      const blob = new Blob([JSON.stringify(getDocument(), null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a'); link.href = url; link.download = `enhanced-youtube-chapters-${videoId}.json`; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (reason) { setError((reason as Error).message); }
  }
  async function copyDescription() {
    setTransfer('');setError('');
    try {
      const text = descriptionBlock(getDocument().chapters);
      setTransfer(text);
      try { await navigator.clipboard.writeText(text); setNotice('Блок скопирован. Вставь его в описание видео перед публикацией.'); }
      catch { setNotice('Выдели и скопируй блок ниже, затем вставь в описание видео.'); }
    } catch (reason) { setError((reason as Error).message); }
  }
  async function importFile(file?: File) {
    if (!file) return;
    try {
      if (file.size > 1_500_000) throw new Error('Файл больше 1,5 МБ.');
      const raw=JSON.parse(await file.text());
      const doc = copyFile?copyChapterProject(raw,videoId,duration):validateDocument(raw, videoId, duration);
      replaceTree(doc.chapters,'Импортировано в черновик. Сохрани дерево.');
    } catch (reason) { setError(`Ошибка импорта: ${(reason as Error).message}`); }
  }

  function replaceTree(next:Chapter[],message:string){
    const safe=validateDocument({schemaVersion:1,videoId,chapters:next},videoId,duration);
    setUndo(items=>[...items.slice(-19),chapters]);setRedo([]);setChapters(safe.chapters);setDirty(true);resetForm();setFormOpen(false);setError('');setNotice(message);
  }
  const move=useCallback((parentId:string)=>{
    try{if(!dragged)return;replaceTree(moveChapter(chapters,dragged,parentId,videoId,duration),'Вложенность изменена; время сохранено. Проверь и сохрани дерево.');}
    catch(reason){setError((reason as Error).message);}finally{setDragged('');}
  },[chapters,dragged,videoId,duration,studio,previewTime,time]);
  async function copyProject(){
    setBusy(true);setError('');
    try{let id=copyId.trim();if(id.startsWith('https://')){const url=new URL(id);if(!['www.youtube.com','youtube.com','youtu.be','studio.youtube.com'].includes(url.hostname))throw new Error('Нужна ссылка YouTube.');id=url.hostname==='youtu.be'?url.pathname.slice(1):url.searchParams.get('v') || /^\/video\/([\w-]{11})/.exec(url.pathname)?.[1] || '';}
      if(id!=='draft'&&!/^[\w-]{11}$/.test(id))throw new Error('Укажи ID, ссылку на видео или draft.');
      const source=await loadChapters(id);if(!source)throw new Error('На этом устройстве нет сохранённого проекта этого видео.');
      replaceTree(copyChapterProject(source,videoId,duration).chapters,'Проект скопирован в черновик с новыми ID глав. Проверь время и сохрани.');
    }catch(reason){setError((reason as Error).message);}finally{setBusy(false);}
  }
  async function importPage(){
    setBusy(true);setError('');
    try{const result=await chrome.runtime.sendMessage({type:'READ_VIDEO_CHAPTERS',videoId});if(!result?.ok || !result.doc)throw new Error(result?.error || 'Главы не найдены.');replaceTree(validateDocument(result.doc,videoId,duration).chapters,'Главы со страницы прочитаны в черновик. Проверь и сохрани.');}
    catch(reason){setError((reason as Error).message);}finally{setBusy(false);}
  }
  const outlinePanel=<>    <div className="editor-root-drop" onDragOver={event=>{if(dragged)event.preventDefault();}} onDrop={event=>{event.preventDefault();move('');}}>Перетащи сюда, чтобы сделать основной главой</div>
    <div className="button-row"><button className="text-button" aria-expanded={outlineSearch} onClick={()=>{setOutlineSearch(value=>!value);setOutlineQuery('');}}>Найти главу</button><button className="text-button" disabled={!nodes.length} onClick={()=>setCollapsed(Object.fromEntries(nodes.filter(node=>node.chapter.children.length).map(node=>[node.chapter.id,true])))}>Свернуть ветки</button><button className="text-button" disabled={!nodes.length} onClick={()=>setCollapsed({})}>Раскрыть ветки</button></div>
    {outlineSearch&&<label className="appearance-field">Поиск в структуре<input aria-label="Найти главу в редакторе" type="search" value={outlineQuery} onChange={event=>setOutlineQuery(event.target.value)} placeholder="Название, описание или время"/></label>}
    <div className="editor-outline">{visibleNodes.map(({chapter,depth,parentId})=><ChapterOutlineRow key={chapter.id} chapter={chapter} depth={depth} parentId={parentId} selected={selected===chapter.id} collapsed={Boolean(collapsed[chapter.id])} searching={Boolean(normalizedQuery)} dragging={Boolean(dragged)} onEdit={edit} onMove={move} onDragChange={setDragged} onToggle={toggleCollapsed}/>)}</div>
    {normalizedQuery&&!visibleNodes.length&&<p className="helper">Главы по этому запросу не найдены.</p>}
</>;
  const propertiesPanel=<>    {formOpen && <div className="editor-fields">
      <label>Название главы<input value={title} maxLength={120} onChange={event => setTitle(event.target.value)} placeholder="Например: Первый день" /></label>
      <div className="editor-time"><label>Начало<input value={start} maxLength={12} onChange={event => setStart(event.target.value)} placeholder="0:00" /></label>{(connected||studio) && <button className="secondary-button" type="button" onClick={() => setStart(formatTime(studio?previewTime:time))}>Текущее время</button>}</div>
      <details className="chapter-extra"><summary>Описание и конец главы</summary><label>Описание главы<textarea value={description} maxLength={2000} onChange={event=>setDescription(event.target.value)} rows={3}/></label><label>Конец главы<input value={end} maxLength={12} placeholder="Автоматически до следующей главы" onChange={event=>setEnd(event.target.value)}/></label><p className="helper">Пустой конец — до следующей главы или границы родителя. Явный конец оставляет промежуток без этой главы.</p></details>
      <label htmlFor="yte-parent">Вложенность</label><select id="yte-parent" value={parent} onChange={event => setParent(event.target.value)}><option value="">Основная глава</option>{parentOptions}</select>
      <div className="button-row"><button className="secondary-button" type="button" onClick={updateTree}>{selected ? 'Применить правку' : 'Добавить главу'}</button><button className="secondary-button" onClick={() => setFormOpen(false)}>Отмена</button>{selected && <button className="secondary-button danger" onClick={removeSelected}>Удалить с подглавами</button>}</div>
    </div>}
{!formOpen&&<p className="helper">Выбери главу в дереве или нажми «Новая глава».</p>}</>;
  // Disabling a native fieldset can leave this container-query subtree without
  // layout after import in Edge. Inert blocks edits without changing its layout.
  return <div className="chapter-editor"><div inert={busy} aria-busy={busy} className="editor-workspace">
    <div className="editor-tabs" role="tablist" aria-label="Настройка автором"><button role="tab" aria-selected={step === 'edit'} onClick={() => setStep('edit')}>1. Главы</button><button role="tab" aria-selected={step === 'preview'} onClick={() => setStep('preview')}>2. Проверка</button><button role="tab" aria-selected={step === 'publish'} onClick={() => setStep('publish')}>3. Публикация</button></div>
    {step === 'edit' && <>
    <div className="editor-topline"><button className="secondary-button" onClick={() => { resetForm(); setFormOpen(true); }}>＋ Новая глава</button><button className="primary-button" disabled={busy} onClick={() => { void save(); }}>{busy ? 'Сохраняем…' : 'Сохранить дерево'}</button></div>
    <details className="editor-operations"><summary>Шаблоны, копирование и импорт</summary>
      <label htmlFor="chapter-template">Шаблон структуры</label><select id="chapter-template" value={template} onChange={event=>setTemplate(event.target.value as typeof template)}>{Object.entries(chapterTemplates).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select><button className="secondary-button" onClick={()=>{try{replaceTree(templateChapters(template,videoId,duration).chapters,duration?'Шаблон в черновике. Проверь названия, время и сохрани.':'Шаблон рассчитан на 10 минут. Укажи настоящую длительность и проверь время.');}catch(reason){setError((reason as Error).message);}}}>Применить шаблон</button>
      <label htmlFor="copy-project-id">Из сохранённого проекта</label><input id="copy-project-id" value={copyId} onChange={event=>setCopyId(event.target.value)} placeholder="ID, ссылка на видео или draft"/><button className="secondary-button" onClick={()=>{void copyProject();}}>Копировать проект в черновик</button>
      <button className="secondary-button" disabled={videoId==='draft'} onClick={()=>{void importPage();}}>Импорт глав из открытого YouTube</button>
      <p className="helper">Открой соответствующее видео и раскрой описание, список глав YouTube или комментарии с таймкодами. Новая структура заменит черновик; доступна отмена.</p>
    </details>
    <div className="button-row"><button className="text-button" disabled={!undo.length} onClick={()=>{setRedo(items=>[chapters,...items].slice(0,20));setChapters(undo[undo.length-1]);setUndo(items=>items.slice(0,-1));setDirty(true);resetForm();setFormOpen(false);setError('');}}>Отменить изменение</button><button className="text-button" disabled={!redo.length} onClick={()=>{setUndo(items=>[...items,chapters].slice(-20));setChapters(redo[0]);setRedo(items=>items.slice(1));setDirty(true);resetForm();setFormOpen(false);setError('');}}>Повторить изменение</button></div>
    {studio?<CreatorWorkspace name="chapters" leftTitle="Дерево глав" rightTitle="Настройки главы" revealRightKey={selected||(formOpen?'new':'')} left={outlinePanel} center={<ChapterMediaPreview chapters={chapters} duration={duration} time={previewTime} onTime={setPreviewTime} active={active&&step==='edit'}/>} right={propertiesPanel}/>:<>{outlinePanel}{propertiesPanel}</>}
    </>}
    {dirty && <p className="helper">Есть несохранённые изменения.</p>}
    <div className="messages" aria-live="polite">{error && <p className="error" role="alert">{error}</p>}{notice && <p className="notice">{notice}</p>}</div>
    {step === 'publish' && <section className="publication-step">
      <h3>Поделись структурой видео</h3><p className="helper">Скопируй блок и вставь в описание ролика в YouTube Studio. Затем сохрани видео обычной кнопкой YouTube.</p>
      <button className="primary-button" onClick={() => { void copyDescription(); }}>Скопировать для описания</button>
      {transfer && <><label htmlFor="publication-output">Блок для описания</label><textarea id="publication-output" readOnly value={transfer} className="publication-output" /></>}
      <details className="transfer"><summary>Импорт и экспорт</summary><button className="secondary-button" onClick={exportJson}>Экспорт JSON</button>
      <label className="toggle-setting"><span>Копировать JSON другого видео в этот проект</span><input type="checkbox" checked={copyFile} onChange={event=>setCopyFile(event.target.checked)}/></label>
      <label className="file-label">Импорт JSON<input type="file" accept=".json,application/json" onChange={event => { void importFile(event.target.files?.[0]); event.target.value = ''; }} /></label>
      <p className="helper">Простой текст содержит только названия и начала. Для переноса описаний и концов используй JSON или блок v2.</p>
      <label htmlFor="yte-transfer">Текст глав</label><textarea id="yte-transfer" value={transfer} onChange={event => setTransfer(event.target.value)} placeholder={'0:00 Вступление\n  › 0:30 Знакомство\n1:00 Основная тема'} />
      <div className="button-row"><button className="secondary-button" onClick={() => setTransfer(chapterLines(chapters))}>Показать текст дерева</button><button className="secondary-button" onClick={() => {
        try {
          const imported=/YT Enhance\+ \[v[12]\]/.test(transfer)?fromDescription(transfer,videoId,duration):parseChapterText(transfer,videoId,duration);
          if(!imported)throw new Error('Главы не найдены.');
          replaceTree(imported.chapters,'Текст прочитан. Проверь дерево и сохрани.');
        } catch (reason) { setError((reason as Error).message); }
      }}>Прочитать текст</button></div>
    </details>
    </section>}
    {step === 'preview' && <section className="preview-step"><p className="helper">Проверь переходы и увеличение глав — так зритель увидит структуру.</p><ChapterTree chapters={chapters} time={previewTime} duration={duration} onSeek={setPreviewTime} /></section>}
  </div></div>;
}
