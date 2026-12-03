/** Interface language is independent from author-provided video translations. */
export const INTERFACE_LANGUAGE_KEY='yte:interface-language:v1';
export const interfaceLanguages='af am ar as az be bg bn bo br bs ca ceb co cs cy da de el en eo es et eu fa fi fil fo fr fy ga gd gl gu ha haw he hi hmn hr ht hu hy id ig is it ja jv ka kk km kn ko ku ky la lb lo lt lv mg mi mk ml mn mr ms mt my ne nl no ny oc or pa pl ps pt ro ru rw sd si sk sl sm sn so sq sr st su sv sw ta te tg th tk tr tt ug uk ur uz vi xh yi yo zh zu'.split(' ');
export type LanguagePreference='system'|string;
export function normalizeLanguagePreference(value:unknown):LanguagePreference{
 if(value==='system'||value===undefined||value===null)return 'system';
 if(typeof value!=='string')return 'system';
 try{const base=Intl.getCanonicalLocales(value)[0]?.split('-')[0];const code=base==='nb'||base==='nn'?'no':base;return interfaceLanguages.includes(code)?code:'system';}catch{return 'system';}
}
export function resolveInterfaceLanguage(preference:unknown,systemLanguages:readonly string[]):string{
 const selected=normalizeLanguagePreference(preference);if(selected!=='system')return selected;
 for(const language of systemLanguages){const code=normalizeLanguagePreference(language);if(code!=='system')return code;}
 return 'en';
}
export function languageDirection(language:string):'ltr'|'rtl'{return ['ar','fa','he','ps','sd','ug','ur','yi'].includes(language)?'rtl':'ltr';}
export function languageName(code:string,displayLanguage=code){
 try{return new Intl.DisplayNames([displayLanguage],{type:'language'}).of(code)||code;}catch{return code;}
}
export function interpolateMessage(message:string,values:Readonly<Record<string,string|number>>={}){
 return message.replace(/\{([A-Za-z][A-Za-z0-9_]*)\}/g,(original,key)=>Object.hasOwn(values,key)?String(values[key]):original);
}
export type MessageCatalog=Readonly<Record<string,string>>;
export function translateMessage(key:string,language:string,catalogs:Readonly<Record<string,MessageCatalog>>,values?:Readonly<Record<string,string|number>>){
 return interpolateMessage(catalogs[language]?.[key]??catalogs.en?.[key]??key,values);
}
