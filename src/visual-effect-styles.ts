import type {Appearance} from './appearance-model';
import {contrastRatio,readableText} from './colors';
import {defaultOutline,effectSurface,outlineCss,type EffectArea} from './visual-effects';
const nativeAreas:Record<EffectArea,string>={header:'ytd-masthead #background,ytd-guide-renderer,ytd-guide-renderer #guide-content,ytd-mini-guide-renderer,ytcp-app #header',panels:'ytd-watch-metadata #description,ytd-playlist-panel-renderer #container,ytcp-card',menus:'ytd-popup-container tp-yt-paper-listbox,yt-multi-page-menu-renderer,yt-confirm-dialog-renderer,.ytp-popup,.ytp-settings-menu',cards:'ytd-rich-grid-media #details,yt-lockup-view-model .ytLockupMetadataViewModelHost,ytd-video-renderer #dismissible',buttons:'.ytSpecButtonShapeNextHost,yt-button-shape button,.yt-spec-button-shape-next,button.ytp-button'};
const ownAreas:Record<EffectArea,string>={header:'.enhance .header,.creator-panel-heading',panels:'.panel,.editor-card,.creator-panel',menus:'.more-menu,.pt-menu,.pt-hover-preview',cards:'.note-card,.saved-bookmark,.author-info-card',buttons:'.editor-page button,.enhance button,.floating-menu button,.pt-tools button,.pt-hover-preview button'};
export function visualEffectStyles(appearance:Appearance,native=false){if(!appearance.enabled)return '';const {skin}=appearance,site=skin.site;if(native&&!site?.enabled)return '';const outline={...defaultOutline,color:skin.colors.accent,...site?.outline,...(appearance.reduceEffects?{glow:0}:{})};const focus=contrastRatio(skin.colors.accent,skin.colors.surface)>=3?skin.colors.accent:readableText(skin.colors.surface);const decor=outlineCss(outline,skin.colors.accent,focus);let css='';const allSelectors:string[]=[];
 for(const area of Object.keys(ownAreas) as EffectArea[]){const selectors=native?nativeAreas[area]:ownAreas[area];const scoped=selectors.split(',').map(value=>`${value}:not(ytd-consent-bump-v2-lightbox *,ytm-consent-bump-v2-renderer *)`).join(',');const effect=effectSurface(skin.colors.surface,site?.surfaceOpacity??1,site?.glass,site?.blur??0,appearance.reduceEffects,area);const shadows=[effect.highlight?`inset 0 1px 0 rgb(255 255 255 / ${effect.highlight*.65})`:'',effect.shadow?`0 8px 28px rgb(0 0 0 / ${effect.shadow*.55})`:'',decor.shadow==='none'?'':decor.shadow].filter(Boolean).join(',')||'none';
  allSelectors.push(scoped);css+=`${scoped}{${area==='buttons'?'':`background-color:${effect.background}!important;`}backdrop-filter:${effect.filter}!important;border:${decor.border}!important;box-shadow:${shadows}!important;box-sizing:border-box;transition:${effect.animate?'background-color 140ms ease,border-color 140ms ease,box-shadow 140ms ease':'none'}!important}\n`;
 }
 // List rows already sit on a glass panel. Hundreds of independent backdrop
 // filters/shadows make scrolling and typing expensive without adding depth.
 if(!native)css+='.editor-page :is(.editor-node,.chapter-jump,.tree-toggle,.chapter-focus,.timeline-segment),.enhance :is(.editor-node,.chapter-jump,.tree-toggle,.chapter-focus,.timeline-segment){backdrop-filter:none!important;box-shadow:none!important}\n';
 const buttons=(native?nativeAreas.buttons:ownAreas.buttons).split(',').map(value=>`${value}:not(ytd-consent-bump-v2-lightbox *,ytm-consent-bump-v2-renderer *)`);
 css+=`${buttons.join(',')}{opacity:1}\n`;
 css+=`${buttons.map(value=>`${value}:not(:disabled,[aria-disabled=true]):hover`).join(',')}{border-color:${decor.hover}!important}\n`;
 css+=`${buttons.map(value=>`${value}:not(:disabled,[aria-disabled=true]):active`).join(',')}{box-shadow:inset 0 0 0 2px ${decor.hover}!important}\n`;
 css+=`${buttons.flatMap(value=>[`${value}[aria-pressed=true]`,`${value}[aria-selected=true]`]).join(',')}{border-color:${skin.colors.accent}!important;box-shadow:inset 0 -2px 0 ${skin.colors.accent}!important}\n`;
 css+=`${buttons.flatMap(value=>[`${value}:disabled`,`${value}[aria-disabled=true]`]).join(',')}{opacity:.45!important;cursor:not-allowed!important}\n`;
 const inputs=native?'ytd-app input:focus-visible,ytd-app select:focus-visible':'input:focus-visible,select:focus-visible,textarea:focus-visible,[role=slider]:focus-visible';
 css+=`${buttons.map(value=>`${value}:focus-visible`).join(',')},${inputs}{outline:3px solid ${focus}!important;outline-offset:2px!important}\n`;
 css+=`@media(prefers-reduced-motion:reduce){${allSelectors.join(',')}{transition:none!important}}`;
 return css;
}
