import {APPEARANCE_KEY,defaultAppearance,validateAppearance,type Appearance} from './appearance-model';
import {MODULES_KEY,defaultModules,validateModules,type ModuleSettings} from './modules';
import {NAVIGATION_KEY,defaultNavigationSettings,validateNavigationSettings,type NavigationSettings} from './navigation-settings';
export const ONBOARDING_KEY='yte:onboarding:v1',ONBOARDING_LOCK_KEY='yte:onboarding-lock:v1';
export const onboardingDataKeys=[ONBOARDING_KEY,APPEARANCE_KEY,MODULES_KEY,NAVIGATION_KEY,'yte:viewer-preferences'];
export const onboardingSteps=['Знакомство','Оформление','Навигация','Инструменты','Для автора','Готово'];
export type OnboardingDraft={schemaVersion:2;step:number;appearance:Appearance;modules:ModuleSettings;navigation:NavigationSettings};
export type OnboardingRecord={viewer:boolean;creator:boolean;schemaVersion:2;viewerDraft:OnboardingDraft|null};
export function validateOnboardingDraft(value:unknown):OnboardingDraft{const data=value as OnboardingDraft;if(!data||data.schemaVersion!==2||!Number.isInteger(data.step)||data.step<0||data.step>=onboardingSteps.length)throw new Error('Некорректный этап первоначальной настройки.');return {schemaVersion:2,step:data.step,appearance:validateAppearance(data.appearance),modules:validateModules(data.modules),navigation:validateNavigationSettings(data.navigation)};}
export function onboardingRecord(value:unknown):OnboardingRecord{const data=value&&typeof value==='object'?value as Record<string,unknown>:{};let viewerDraft:OnboardingDraft|null=null;if(data.viewerDraft)try{viewerDraft=validateOnboardingDraft(data.viewerDraft);}catch{/* Keep completion flags if an old draft is invalid. */}return {schemaVersion:2,viewer:data.viewer===true,creator:data.creator===true,viewerDraft};}
export function createOnboardingDraft(values:Record<string,unknown>):OnboardingDraft{
 const safe=<T>(value:unknown,validate:(value:unknown)=>T,fallback:T)=>{try{return value===undefined?structuredClone(fallback):validate(value);}catch{return structuredClone(fallback);}};
 const legacy=values['yte:viewer-preferences'] as {expandAll?:boolean}|undefined;
 return {schemaVersion:2,step:0,appearance:safe(values[APPEARANCE_KEY],validateAppearance,defaultAppearance),modules:safe(values[MODULES_KEY],validateModules,defaultModules),navigation:safe(values[NAVIGATION_KEY],validateNavigationSettings,{...defaultNavigationSettings,chapterMode:legacy?.expandAll?'expanded':'auto'})};
}
export function onboardingWrites(draft:OnboardingDraft,record:OnboardingRecord,apply:boolean):Record<string,unknown>{const safe=validateOnboardingDraft(draft);return {[ONBOARDING_KEY]:{...record,schemaVersion:2,viewer:true,viewerDraft:apply?null:safe},...(apply?{[APPEARANCE_KEY]:safe.appearance,[MODULES_KEY]:safe.modules,[NAVIGATION_KEY]:safe.navigation}:{})};}
