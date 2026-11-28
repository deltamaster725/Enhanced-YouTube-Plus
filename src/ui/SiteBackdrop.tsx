import type { SiteTheme } from '../site-theme';

export function SiteBackdrop({site,color}:{site:SiteTheme;color:string}){
  return <div data-yte-scene="background" style={{position:'absolute',inset:0,overflow:'hidden',background:color,pointerEvents:'none'}}>
    {site.backgroundImage&&<img data-yte-layer="background" src={site.backgroundImage} alt="" draggable={false} style={{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:site.fit,opacity:site.backgroundOpacity,transform:`translate(${(site.backgroundX-.5)*100}%,${(site.backgroundY-.5)*100}%) scale(${site.backgroundScale})`}}/>}
    {site.character&&<img data-yte-layer="character" src={site.character} alt="" draggable={false} style={{position:'absolute',left:`${site.characterX*100}%`,top:`${site.characterY*100}%`,width:`${site.characterWidth*100}%`,height:'auto',opacity:site.characterOpacity,transform:`translate(-50%,-50%) rotate(${site.characterRotation}deg)`}}/>}
  </div>;
}
