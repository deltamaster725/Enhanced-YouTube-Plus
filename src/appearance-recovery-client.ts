import {validateAppearance,type Appearance} from './appearance-model';
export async function recoveryRequest(type:string,extra:Record<string,unknown>={}){const result=await chrome.runtime.sendMessage({type,...extra});if(!result?.ok)throw new Error(result?.error??'Не удалось изменить оформление.');return result;}
export async function restoreStandardAppearance(){const result=await recoveryRequest('APPEARANCE_RESET');return {appearance:validateAppearance(result.appearance),warning:String(result.warning??'')};}
export async function applyAppearanceWithRecovery(appearance:Appearance,expected:Appearance){return recoveryRequest('APPEARANCE_APPLY',{appearance,expected});}
