import {useInterfaceLocale} from './InterfaceLanguagePicker';
import {t} from '../interface-locale';
import {useEffect,useRef,useState} from 'react';
import {ONBOARDING_KEY,onboardingRecord} from '../onboarding-model';
import {ViewerOnboarding} from './ViewerOnboarding';
import {WizardShell} from './WizardShell';

export function GettingStarted({kind}:{kind:'viewer'|'creator'}){return kind==='viewer'?<ViewerOnboarding/>:<CreatorTutorial/>;}
function CreatorTutorial(){
 useInterfaceLocale();
 const creatorSteps=[
  [t('Выбери видео'),t('Если ролик ещё загружается, начни с «Черновика нового ролика». Когда YouTube покажет ссылку, вставь её в разделе «Видео и длительность предпросмотра» и нажми «Сохранить черновик и привязать к видео». Для готового ролика сразу укажи ссылку или ID. Длительность поможет проверять границы.')],
  [t('Собери главы'),t('Нажми «Новая глава», введи название и начало. Выбери основную главу или родительский раздел для подглавы. Нажми «Добавить главу»; после редактирования — «Применить правку». Соседние начала идут по возрастанию, подглавы находятся внутри родителя. Конец можно оставить автоматическим.')],
  [t('Посмотри глазами зрителя'),t('Во вкладке «Проверка» попробуй переходы, раскрытие дерева и зум. В дереве доступны поиск и сворачивание веток. На самом видео подглавы появляются в верхней шкале при наведении; старый зум можно закрепить.')],
  [t('Добавь подписи и языки — по желанию'),t('Открой «Визуальную локализацию», загрузи локальное видео или кадр. Добавь подпись, изображение, маску или пояснение. Перетащи область, задай начало и конец. Добавь язык для элемента или всего проекта и переведи тексты вручную. Для текста, изображения или пояснения выбери «Размещение заметки»: поверх кадра, слева или справа. Включи «Как зритель», проверь момент показа, каждый язык и закрытие карточки.')],
  [t('Сохрани и подготовь публикацию'),t('Нажми «Сохранить весь проект» и экспортируй полный JSON через «Мои проекты и перенос». Для глав без сервера: «3. Публикация → Скопировать для описания», вставь блок в описание Studio и сохрани его. Для передачи глав и визуальных элементов другим устройствам нужен настроенный сервис, код в описании для подтверждения прав и кнопка публикации в редакторе.')],
  [t('Проверь результат'),t('Открой ролик с того же устройства и профиля браузера: проверь главы, подписи, ru/en, начало/конец показа и полный экран. Для проверки описания раскрой его на YouTube. Локальная разметка сама не появится у других зрителей: используй сервер или перенос JSON. Этот помощник всегда доступен по кнопке «Как подготовить видео».')],
];
 const anchor=useRef<HTMLButtonElement>(null);const [open,setOpen]=useState(false),[step,setStep]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{let active=true;void chrome.storage.local.get(ONBOARDING_KEY).then(data=>{if(active&&!onboardingRecord(data[ONBOARDING_KEY]).creator)setOpen(true);}).catch(()=>{});return()=>{active=false;};},[]);
 async function close(){setBusy(true);setError('');try{const response=await chrome.runtime.sendMessage({type:'ONBOARDING_CREATOR_DONE'});if(!response?.ok)throw new Error();setOpen(false);}catch{setError(t('Не удалось сохранить прохождение помощника.'));}finally{setBusy(false);}}
 return <><button ref={anchor} className="text-button" onClick={()=>{setStep(0);setError('');setOpen(true);}}>{t("Как подготовить видео")}</button>{open&&<WizardShell anchor={anchor} label={t("Как подготовить видео")} title={creatorSteps[step][0]} step={step} steps={creatorSteps.map(row=>row[0])} busy={busy} onClose={()=>{void close();}} footer={<><button disabled={busy} onClick={()=>{void close();}}>{t("Пропустить")}</button><div className="ob-footer-actions"><button disabled={busy||step===0} onClick={()=>setStep(value=>value-1)}>{t("Назад")}</button>{step<creatorSteps.length-1?<button className="ob-primary" disabled={busy} onClick={()=>setStep(value=>value+1)}>{t("Дальше")}</button>:<button className="ob-primary" disabled={busy} onClick={()=>{void close();}}>{t("Понятно, начнём")}</button>}</div></>}><section><h2>{creatorSteps[step][0]}</h2><div className="ob-info-card"><p>{creatorSteps[step][1]}</p></div><p>{t("Настройки и данные твоего проекта этот помощник не меняет. Его можно открыть повторно в любой момент.")}</p>{error&&<p className="error" role="alert">{t(error)}</p>}</section></WizardShell>}</>;
}