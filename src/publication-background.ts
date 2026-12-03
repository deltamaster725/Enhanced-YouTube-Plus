import {publicationServiceMessage} from './publication-errors';
import {PUBLICATION_KEY,endpointPermission,validatePublicationSettings,validatePublication,effectivePublicationSettings} from './publication-model';
import {storeBuild,releaseConfiguration} from './release-config';
import {loadChapters} from './chapters';
import {loadLocalization} from './localization';
const proofKey=(endpoint:string,id:string)=>`yte:author-token:v1:${endpoint}:${id}`;
type Proof={token:string;marker:string;expires:number};
export async function publicationRequest(message:Record<string,unknown>,trusted:boolean){
  const action=message.type;if(action!=='PUBLICATION_READ'&&!trusted)throw new Error('Эта операция доступна только из редактора расширения.');
  if(action==='PUBLICATION_CONFIGURE'){
    const safe=validatePublicationSettings(message.settings);
    if(storeBuild&&(!releaseConfiguration.publicationEndpoint||safe.endpoint!==releaseConfiguration.publicationEndpoint))throw new Error('В этой сборке доступен только настроенный сервис публикаций.');
    if(safe.enabled&&safe.endpoint&&!await chrome.permissions.contains({origins:[endpointPermission(safe.endpoint)]}))throw new Error('Нет разрешения на доступ к сервису.');
    await chrome.storage.local.set({[PUBLICATION_KEY]:safe});return {settings:safe};
  }
  const data=await chrome.storage.local.get(PUBLICATION_KEY);const settings=effectivePublicationSettings(data[PUBLICATION_KEY]);
  if(action==='PUBLICATION_SETTINGS')return {settings};
  if(storeBuild&&!releaseConfiguration.publicationEndpoint)throw new Error('Общий сервис публикаций пока недоступен. Проект можно сохранить и передать через JSON.');
  if(!settings.enabled||!settings.endpoint)throw new Error('Сервис публикаций выключен.');
  if(!await chrome.permissions.contains({origins:[endpointPermission(settings.endpoint)]}))throw new Error('Разреши доступ к адресу сервиса в настройках расширения.');
  const id=message.videoId;if(typeof id!=='string'||!/^[\w-]{11}$/.test(id))throw new Error('Открой конкретное видео.');
  const key=proofKey(settings.endpoint,id);
  async function request(method:string,path='',body?:unknown,proof?:Proof,revision?:unknown){
    const serialized=body===undefined?undefined:JSON.stringify(body);
    if(serialized&&new TextEncoder().encode(serialized).byteLength>1_000_000)throw new Error('Проект больше 1 МБ. Уменьши встроенные изображения или сохрани проект в JSON.');
    const response=await fetch(`${settings.endpoint}/v1/videos/${id}${path}`,{method,credentials:'omit',redirect:'error',signal:AbortSignal.timeout(12000),headers:{...(body?{'Content-Type':'application/json'}:{}),...(proof?{Authorization:`Bearer ${proof.token}`}:{}) ,...(revision===undefined?{}:{'If-Match':String(revision)})},...(body?{body:serialized}:{})});
    const reader=response.body?.getReader();let bytes=0;const chunks:Uint8Array[]=[];
    if(reader)try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.length;if(bytes>6_000_000)throw new Error('Ответ сервиса слишком большой.');chunks.push(value);}}finally{await reader.cancel();}
    const buffer=new Uint8Array(bytes);let offset=0;for(const chunk of chunks){buffer.set(chunk,offset);offset+=chunk.length;}
    let result;try{result=JSON.parse(new TextDecoder().decode(buffer));}catch{throw new Error('Сервис вернул некорректный JSON.');}
    if(response.status===404&&method==='GET')return {publication:null,revision:Number.isSafeInteger(result.revision)&&result.revision>=0?result.revision:0};
    if(!response.ok)throw new Error(publicationServiceMessage(response.status,result.error));
    return result;
  }
  if(action==='PUBLICATION_READ'){
    const result=await request('GET');if(result.publication===null)return result;
    const publication=validatePublication(result,id);return {publication,revision:publication.revision};
  }
  if(action==='PUBLICATION_PROOF'){
    const stored=(await chrome.storage.local.get(key))[key] as Proof|undefined;
    return {proof:stored&&stored.expires>Date.now()?{marker:stored.marker,expires:stored.expires}:null};
  }
  if(action==='PUBLICATION_CHALLENGE'){
    const proof=await request('POST','/challenge') as Proof;
    if(typeof proof.token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(proof.token)||typeof proof.marker!=='string'||!/^YT-ENHANCE-VERIFY:[A-Za-z0-9_-]{43}$/.test(proof.marker)||!Number.isSafeInteger(proof.expires)||proof.expires<=Date.now())throw new Error('Некорректный код подтверждения.');
    await chrome.storage.local.set({[key]:{token:proof.token,marker:proof.marker,expires:proof.expires}});return {proof:{marker:proof.marker,expires:proof.expires}};
  }
  if(action==='PUBLICATION_PUBLISH'||action==='PUBLICATION_DELETE'){
    const proof=(await chrome.storage.local.get(key))[key] as Proof|undefined;
    if(!proof||proof.expires<=Date.now())throw new Error('Сначала получи новый код подтверждения.');
    if(!Number.isSafeInteger(message.revision)||Number(message.revision)<0)throw new Error('Сначала проверь текущую ревизию.');
    const chapters=action==='PUBLICATION_PUBLISH'?await loadChapters(id):null,localization=action==='PUBLICATION_PUBLISH'?await loadLocalization(id):null;
    if(action==='PUBLICATION_PUBLISH'&&!chapters&&!localization)throw new Error('Сначала сохрани главы или локализацию.');
    return await request(action==='PUBLICATION_DELETE'?'DELETE':'PUT','',action==='PUBLICATION_PUBLISH'?{schemaVersion:1,videoId:id,chapters,localization}:undefined,proof,message.revision);
  }
  throw new Error('Неизвестная операция публикации.');
}
