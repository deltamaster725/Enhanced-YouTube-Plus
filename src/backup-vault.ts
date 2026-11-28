import { makeBackup, planImport, validateBackup, type Backup } from './backup';

interface VaultRecord {id:string;createdAt:number;label:string;backup:Backup}
const database=()=>new Promise<IDBDatabase>((resolve,reject)=>{
  const request=indexedDB.open('yt-enhance-vault',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('backups',{keyPath:'id'});
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
});
async function records():Promise<VaultRecord[]> {
  const db=await database();
  try{return await new Promise((resolve,reject)=>{const tx=db.transaction('backups','readonly');const request=tx.objectStore('backups').getAll();request.onsuccess=()=>resolve(request.result as VaultRecord[]);request.onerror=()=>reject(request.error);});}
  finally{db.close();}
}
async function archive(backup:Backup,label:string){
  const previous=await records();const db=await database();
  try{await new Promise<void>((resolve,reject)=>{
    const tx=db.transaction('backups','readwrite');const store=tx.objectStore('backups');
    const record:VaultRecord={id:crypto.randomUUID(),createdAt:Date.now(),label,backup};store.put(record);
    previous.sort((a,b)=>b.createdAt-a.createdAt).slice(4).forEach(item=>store.delete(item.id));
    tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error??new Error('Не удалось сохранить локальную копию.'));
  });}finally{db.close();}
}
let queue:Promise<unknown>=Promise.resolve();
function serialize<T>(action:()=>Promise<T>):Promise<T>{const next=queue.then(action,action);queue=next.catch(()=>{});return next;}
export async function backupRequest(message:Record<string,unknown>):Promise<unknown>{
  if(message.type==='BACKUP_PREVIEW'){const backup=validateBackup(message.backup),current=await chrome.storage.local.get(null);const {added,replaced,kept}=planImport(backup,current,message.overwrite===true);return {added,replaced,kept};}
  if(message.type==='BACKUP_EXPORT')return serialize(async()=>{const backup=makeBackup(await chrome.storage.local.get(null));try{await archive(backup,'Экспорт');return {backup};}catch{return {backup,warning:'Файл готов; локальную историю копий сохранить не удалось.'};}});
  if(message.type==='BACKUP_LIST')return {copies:(await records()).sort((a,b)=>b.createdAt-a.createdAt).map(({id,createdAt,label,backup})=>({id,createdAt,label,count:Object.keys(backup.entries).length}))};
  if(message.type==='BACKUP_READ'){
    const record=(await records()).find(record=>record.id===message.id);if(!record)throw new Error('Копия не найдена.');return {backup:validateBackup(record.backup)};
  }
  if(message.type==='BACKUP_IMPORT')return serialize(async()=>{
    const backup=validateBackup(message.backup);const current=await chrome.storage.local.get(null);
    const plan=planImport(backup,current,message.overwrite===true);
    if(Object.keys(plan.writes).length){await archive(makeBackup(current),'Перед импортом');await chrome.storage.local.set(plan.writes);}
    return {added:plan.added,replaced:plan.replaced,kept:plan.kept};
  });
  throw new Error('Неизвестная операция резервного копирования.');
}
