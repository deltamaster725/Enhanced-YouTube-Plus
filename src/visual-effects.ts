export type EffectArea='header'|'panels'|'menus'|'cards'|'buttons';
export type GlassEffect={enabled:boolean;tint:string;tintStrength:number;shine:number;shadow:number;animate:boolean;areas:Record<EffectArea,number>};
export type OutlineEffect={enabled:boolean;color:string;width:number;opacity:number;glow:number;active:number};
export const defaultGlass:GlassEffect={enabled:false,tint:'#a5b4fc',tintStrength:.12,shine:.25,shadow:.3,animate:true,areas:{header:1,panels:1,menus:1,cards:.5,buttons:.25}};
export const defaultOutline:OutlineEffect={enabled:true,color:'#a5b4fc',width:1,opacity:.3,glow:0,active:.65};
const object=(value:unknown)=>{if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Некорректные настройки эффектов.');return value as Record<string,unknown>;};
const number=(value:unknown,min:number,max:number)=>{if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max)throw new Error(`Параметр эффекта должен быть от ${min} до ${max}.`);return value;};
const color=(value:unknown)=>{if(typeof value!=='string'||!/^#[a-f\d]{6}$/i.test(value))throw new Error('Цвет эффекта должен быть #RRGGBB.');return value;};
export function validateGlass(value:unknown):GlassEffect{const data={...defaultGlass,...object(value)};if(typeof data.enabled!=='boolean'||typeof data.animate!=='boolean')throw new Error('Некорректный переключатель стеклянного эффекта.');const source={...defaultGlass.areas,...object(data.areas)},areas={...defaultGlass.areas};for(const key of Object.keys(areas) as EffectArea[])areas[key]=number(source[key],0,1);return {enabled:data.enabled,animate:data.animate,tint:color(data.tint),tintStrength:number(data.tintStrength,0,1),shine:number(data.shine,0,1),shadow:number(data.shadow,0,1),areas};}
export function validateOutline(value:unknown):OutlineEffect{const data={...defaultOutline,...object(value)};if(typeof data.enabled!=='boolean')throw new Error('Некорректный переключатель обводок.');return {enabled:data.enabled,color:color(data.color),width:number(data.width,0,4),opacity:number(data.opacity,0,1),glow:number(data.glow,0,18),active:number(data.active,0,1)};}
export function effectSurface(surface:string,opacity:number,glass:GlassEffect|undefined,blur:number,reduced:boolean,area:EffectArea='panels'){
 const strength=glass?.enabled?(glass.areas[area]??1):0;const tint=strength?(glass!.tintStrength*strength*100):0;
 const base=tint?`color-mix(in srgb,${glass!.tint} ${tint}%,${surface})`:surface;
 const alpha=reduced?1:opacity;const background=`color-mix(in srgb,${base} ${alpha*100}%,transparent)`;
 const legacy=glass===undefined;const filter=reduced||(!legacy&&!strength)?'none':`blur(${blur*(legacy?1:strength)}px) saturate(${100+strength*35}%)`;
 return {background,filter,highlight:reduced?0:(glass?.enabled?glass.shine*strength:0),shadow:reduced?0:(glass?.enabled?glass.shadow*strength:0),animate:!reduced&&Boolean(glass?.enabled&&glass.animate)};
}
export function outlineCss(outline:OutlineEffect,accent:string,focus:string){const border=`color-mix(in srgb,${outline.color} ${outline.opacity*100}%,transparent)`;return {border:outline.enabled?`${outline.width}px solid ${border}`:'0 solid transparent',shadow:outline.enabled&&outline.glow?`0 0 ${outline.glow}px ${border}`:'none',hover:`color-mix(in srgb,${accent} ${outline.active*100}%,${outline.color})`,focus};}
