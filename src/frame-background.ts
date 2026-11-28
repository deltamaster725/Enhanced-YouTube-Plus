import type {SiteTheme} from './site-theme';
export function frameBackground(frame:NonNullable<SiteTheme['frame']>){
 const layers=[frame.image?`url("${frame.image}")`:'',frame.gradient?`linear-gradient(${frame.gradient.angle}deg,${frame.color},${frame.gradient.color})`:''].filter(Boolean);
 return {backgroundColor:frame.color,backgroundImage:layers.join(',')||'none',backgroundSize:'cover',backgroundPosition:'center'};
}
