import {defaultVisualStyle,languageCode,visualStyle,type LocalizationProject,type VisualElement} from './localization';

export function copyVisualStyle(element:VisualElement,sourceLanguage:string,targetLanguages:string[]):VisualElement{
 const source=element.variants[languageCode(sourceLanguage)];if(!source)throw new Error('У элемента нет выбранной исходной языковой версии.');
 const result=structuredClone(element),style=visualStyle(element,source);
 for(const language of targetLanguages){const target=languageCode(language);if(!result.variants[target])throw new Error('Сначала добавь целевую языковую версию.');result.variants[target].style=structuredClone(style);}
 return result;
}

export const visualTemplates={lowerThird:'Подпись внизу кадра',term:'Определение термина',correction:'Исправление автора',arrow:'Стрелка-указатель',mask:'Подложка для перевода'} as const;
export type VisualTemplate=keyof typeof visualTemplates;
export function templateElement(template:VisualTemplate,language:string,time:number,duration=0):VisualElement {
  const lang=languageCode(language);const start=Math.max(0,Math.min(time,duration>0?Math.max(0,duration-.1):604790));const end=Math.min(duration||604800,start+10);
  if(end<=start)throw new Error('Нет доступного интервала для элемента.');
  const base:VisualElement={id:crypto.randomUUID(),kind:'text',start,end,x:.1,y:.8,width:.8,height:.13,style:{...defaultVisualStyle,fontSize:.035},variants:{[lang]:{text:'Подпись автора'}}};
  if(template==='term')return {...base,kind:'card',x:.65,y:.1,width:.3,height:.18,variants:{[lang]:{text:'Термин — добавь краткое объяснение.'}}};
  if(template==='correction')return {...base,kind:'card',x:.1,y:.65,width:.65,height:.2,style:{...base.style,borderColor:'#facc15',borderWidth:.003},variants:{[lang]:{text:'Исправление: укажи уточнение автора.'}}};
  if(template==='arrow')return {...base,kind:'shape',x:.4,y:.4,width:.2,height:.2,style:{...base.style,backgroundOpacity:0,fontSize:.12,color:'#facc15'},variants:{[lang]:{text:'→'}}};
  if(template==='mask')return {...base,kind:'mask',x:.1,y:.1,width:.4,height:.15,variants:{[lang]:{}}};
  return base;
}

export function duplicateVisualElement(project:LocalizationProject,id:string):{project:LocalizationProject;id:string} {
  if(project.elements.length>=300)throw new Error('Допустимо до 300 элементов.');
  const source=project.elements.find(element=>element.id===id);if(!source)throw new Error('Выбери элемент для копирования.');
  const element=structuredClone(source);element.id=crypto.randomUUID();
  element.x=Math.min(Math.max(0,1-element.width),Math.max(0,element.x+.02));element.y=Math.min(Math.max(0,1-element.height),Math.max(0,element.y+.02));
  const index=project.elements.indexOf(source);const elements=[...project.elements];elements.splice(index+1,0,element);
  return {project:{...project,elements},id:element.id};
}

export function createProjectLanguage(project:LocalizationProject,sourceLanguage:string,targetLanguage:string):LocalizationProject {
  const source=languageCode(sourceLanguage),target=languageCode(targetLanguage);
  if(source===target)throw new Error('Выбери другой язык для копии.');
  const next=structuredClone(project);
  for(const element of next.elements){
    const original=element.variants[source]??element.variants[project.defaultLanguage];
    if(!element.variants[target]&&original){if(Object.keys(element.variants).length>=30)throw new Error('Допустимо до 30 языков элемента.');element.variants[target]=structuredClone(original);}
  }
  for(const versions of Object.values(next.chapters)){
    const original=versions[source]??versions[project.defaultLanguage];
    if(!versions[target]&&original){if(Object.keys(versions).length>=30)throw new Error('Допустимо до 30 языков главы.');versions[target]=structuredClone(original);}
  }
  return next;
}
