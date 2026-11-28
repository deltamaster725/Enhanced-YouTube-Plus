import {defaultAppearance,validateAppearance,type Appearance} from './appearance-model';
import {defaultSiteTheme} from './site-theme';
export const appearanceGroups={colors:'Цвета',background:'Фон и изображения',effects:'Стекло и обводки',layout:'Размеры интерфейса',frame:'Полосы вокруг видео',channel:'Шапка канала',art:'Рисунки кнопок',css:'Пользовательский CSS'} as const;
export type AppearanceGroup=keyof typeof appearanceGroups;
export function resetAppearanceGroup(value:Appearance,group:AppearanceGroup):Appearance{
 if(!Object.hasOwn(appearanceGroups,group))throw new Error('Неизвестная группа оформления.');
 const next=structuredClone(validateAppearance(value)),site=next.skin.site!,defaults=defaultAppearance.skin;
 if(group==='colors')next.skin.colors={...defaults.colors};
 if(group==='background')for(const key of ['backgroundImage','character','fit','backgroundX','backgroundY','backgroundScale','backgroundOpacity','characterX','characterY','characterWidth','characterRotation','characterOpacity'] as const){delete site[key];Object.assign(site,{[key]:defaultSiteTheme[key]});}
 if(group==='effects'){site.surfaceOpacity=defaultSiteTheme.surfaceOpacity;site.blur=defaultSiteTheme.blur;delete site.glass;delete site.outline;delete next.skin.effects;next.reduceEffects=false;next.skin.layout.radius=defaults.layout.radius;}
 if(group==='layout'){const radius=next.skin.layout.radius;next.skin.layout={...defaults.layout,radius};site.uiScale=defaultSiteTheme.uiScale;site.density=defaultSiteTheme.density;site.sidebarWidth=defaultSiteTheme.sidebarWidth;}
 if(group==='frame')delete site.frame;
 if(group==='channel')delete site.channel;
 if(group==='art')delete next.skin.assets;
 if(group==='css'){delete next.skin.css;delete next.skin.youtubeCss;}
 return validateAppearance(next);
}
