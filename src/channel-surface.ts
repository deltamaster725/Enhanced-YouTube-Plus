import type {Appearance} from './appearance-model';
import {defaultGlass,effectSurface} from './visual-effects';
export function channelSurface(appearance:Appearance){
 const site=appearance.skin.site,channel=site?.channel;if(!channel?.enabled)return null;
 return effectSurface(channel.color,channel.opacity,channel.effects?site?.glass:defaultGlass,site?.blur??0,appearance.reduceEffects,'panels');
}
