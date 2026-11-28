import {getVideoSnapshot,subscribeVideoRuntime} from './video-runtime';
import {getModules,subscribeModules} from './modules';
import {PUBLICATION_KEY,defaultPublicationSettings,validatePublication,effectivePublicationSettings,type PublicationSettings} from './publication-model';
import {getPublication,updatePublication} from './publication-store';
let refreshPublication:()=>void=()=>{};
export const requestPublicationRefresh=()=>refreshPublication();
export function startPublicationRuntime(){
  let disposed=false,revision=0,settings:PublicationSettings=defaultPublicationSettings,signature='',contextKey='';
  async function tick(force=false){
    const id=getVideoSnapshot().player.videoId,m=getModules().settings;
    const next=JSON.stringify([id,settings,m.navigation,m.speed,m.localization]);if(!force&&next===signature)return;signature=next;
    const current=++revision;
    const nextContext=JSON.stringify([id,settings.endpoint,settings.enabled]);
    const previous=nextContext===contextKey?getPublication().publication:null;contextKey=nextContext;
    if(!id||!settings.enabled||!(m.navigation||m.speed||m.localization)){updatePublication({publication:null,error:'',loading:false});return;}
    updatePublication({publication:previous,error:''});
    updatePublication({loading:true});
    try{const result=await chrome.runtime.sendMessage({type:'PUBLICATION_READ',videoId:id});if(disposed||current!==revision)return;if(!result?.ok)throw new Error(result?.error??'Сервис недоступен.');const publication=result.publication?validatePublication(result.publication,id,getVideoSnapshot().player.duration):null;updatePublication({publication:JSON.stringify(publication)===JSON.stringify(previous)?previous:publication,loading:false});}
    catch(reason){if(!disposed&&current===revision)updatePublication({loading:false,error:(reason as Error).message});}
  }
  let settingsRevision=0;
  function load(value:unknown){try{settings=effectivePublicationSettings(value);}catch{settings=defaultPublicationSettings;}void tick();}
  const initial=settingsRevision;void chrome.storage.local.get(PUBLICATION_KEY).then(data=>{if(!disposed&&initial===settingsRevision)load(data[PUBLICATION_KEY]);}).catch(()=>{});
  const changed=(changes:Record<string,chrome.storage.StorageChange>,area:string)=>{if(area==='local'&&changes[PUBLICATION_KEY]){settingsRevision++;load(changes[PUBLICATION_KEY].newValue);}};
  refreshPublication=()=>{void tick(true);};
  const stopVideo=subscribeVideoRuntime(()=>{void tick();}),stopModules=subscribeModules(()=>{void tick();});chrome.storage.onChanged.addListener(changed);
  return()=>{disposed=true;revision++;settingsRevision++;stopVideo();stopModules();chrome.storage.onChanged.removeListener(changed);refreshPublication=()=>{};updatePublication({publication:null,loading:false,error:''});};
}
