import {validateDocument,validateLocalization} from '../generated/validators.mjs';
import {youtubeMetadata} from '../youtube.mjs';
const AGE=29*86400000,MAX_BODY=1000000;
const headers={'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','access-control-allow-origin':'*'};
const json=(status,body)=>new Response(JSON.stringify(body),{status,headers});
class HttpError extends Error{constructor(status,message){super(message);this.status=status;}}
const fail=(status,message)=>{throw new HttpError(status,message);};
const secret=()=>{const bytes=crypto.getRandomValues(new Uint8Array(32));return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');};
const hash=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');
async function body(request){
 if(Number(request.headers.get('content-length'))>MAX_BODY)fail(413,'Project exceeds 1 MB.');
 const reader=request.body?.getReader();if(!reader)fail(400,'Project object required.');let size=0;const chunks=[];
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>MAX_BODY){await reader.cancel();fail(413,'Project exceeds 1 MB.');}chunks.push(value);}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
 try{return JSON.parse(new TextDecoder().decode(bytes));}catch{fail(400,'Invalid JSON.');}
}
export async function maintenance(env){const time=Date.now();await env.DB.batch([env.DB.prepare('DELETE FROM proofs WHERE expires <= ?').bind(time),env.DB.prepare("UPDATE publications SET channelId='',metadataUpdated=0 WHERE channelId <> '' AND (payload IS NULL OR metadataUpdated <= ?)").bind(time-AGE)]);}
export function createWorker({metadataProvider,now=Date.now}={}){return {
 async scheduled(_event,env,ctx){ctx.waitUntil(maintenance(env));},
 async fetch(request,env){try{
 const url=new URL(request.url),method=request.method,time=now();
 if(method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,'access-control-allow-methods':'GET, POST, PUT, DELETE, OPTIONS','access-control-allow-headers':'Content-Type, Authorization, If-Match'}});
 if(url.pathname==='/health'&&method==='GET'){await env.DB.prepare('SELECT 1').first();return json(200,{ok:true,apiVersion:1});}
 if(method!=='GET'){if(!env.WRITE_LIMITER&&!metadataProvider)fail(503,'Write protection is not configured.');if(env.WRITE_LIMITER&&!(await env.WRITE_LIMITER.limit({key:request.headers.get('CF-Connecting-IP')||'unknown'})).success)fail(429,'Too many requests.');}
 const route=/^\/v1\/videos\/([\w-]{11})(\/challenge)?$/.exec(url.pathname);if(!route)fail(404,'Not found.');const id=route[1];
 // Refuse writes until verification is configured; never publish unverified projects.
 const metadata=metadataProvider||(env.YOUTUBE_API_KEY?youtubeMetadata(env.YOUTUBE_API_KEY):null);
 if(route[2]){
 if(method!=='POST')fail(405,'Method not allowed.');if(!metadata)fail(503,'Author verification is not configured.');
 await env.DB.prepare('DELETE FROM proofs WHERE expires <= ?').bind(time).run();
 const count=await env.DB.prepare('SELECT COUNT(*) AS count FROM proofs').first();if(count.count>=10000)fail(503,'Verification capacity reached.');
 const token=secret(),marker='YT-ENHANCE-VERIFY:'+secret(),expires=time+86400000;
 await env.DB.prepare('INSERT INTO proofs VALUES(?,?,?,?)').bind(await hash(token),id,marker,expires).run();return json(201,{videoId:id,token,marker,expires});
 }
 const read=()=>env.DB.prepare('SELECT * FROM publications WHERE videoId=?').bind(id).first();
 if(method==='GET'){
 let row=await read();if(!row?.payload)return json(404,{error:'No publication.',revision:row?.revision??0});
 if(!row.channelId||row.metadataUpdated<=time-AGE){
 await env.DB.prepare("UPDATE publications SET channelId='',metadataUpdated=0 WHERE videoId=? AND revision=?").bind(id,row.revision).run();
 if(!metadata)fail(503,'YouTube metadata refresh unavailable; author project retained.');
 let info;try{info=await metadata(id);}catch{fail(503,'YouTube metadata refresh unavailable; author project retained.');}
 if(!info?.channelId)fail(503,'YouTube channel unavailable.');
 await env.DB.prepare('UPDATE publications SET channelId=?,metadataUpdated=? WHERE videoId=? AND revision=? AND payload IS NOT NULL').bind(info.channelId,now(),id,row.revision).run();row=await read();
 if(!row?.payload)return json(404,{error:'No publication.',revision:row?.revision??0});if(!row.channelId)fail(409,'Publication changed; retry.');
 }
 return json(200,{schemaVersion:1,videoId:id,revision:row.revision,channelId:row.channelId,updated:row.updated,...JSON.parse(row.payload)});
 }
 if(!['PUT','DELETE'].includes(method))fail(405,'Method not allowed.');if(!metadata)fail(503,'Author verification is not configured.');
 if(method==='PUT'&&!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||''))fail(415,'Use application/json.');
 const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(request.headers.get('authorization')||'')?.[1];if(!token)fail(401,'Author token required.');
 const proof=await env.DB.prepare('SELECT * FROM proofs WHERE tokenHash=? AND videoId=?').bind(await hash(token),id).first();if(!proof||proof.expires<=time)fail(401,'Author token expired or invalid.');
 const expected=/^"?(\d+)"?$/.exec(request.headers.get('if-match')||'');if(!expected||!Number.isSafeInteger(Number(expected[1])))fail(428,'If-Match revision required.');const revision=Number(expected[1]);
 const raw=method==='PUT'?await body(request):null;if(method==='PUT'&&(!raw||typeof raw!=='object'||Array.isArray(raw)))fail(400,'Project object required.');
 let info;try{info=await metadata(id);}catch{fail(503,'YouTube verification unavailable; nothing changed.');}
 if(proof.expires<=now())fail(401,'Author token expired.');if(!info.description.split(/\r?\n/).some(line=>line.trim()===proof.marker))fail(403,'Add the exact verification line to this video description.');
 let payload=null;if(raw){try{if(raw.schemaVersion!==1||raw.videoId!==id||(!raw.chapters&&!raw.localization))throw Error('Invalid project.');payload=JSON.stringify({chapters:raw.chapters?validateDocument(raw.chapters,id,info.duration):null,localization:raw.localization?validateLocalization(raw.localization,id,info.duration):null});}catch(error){fail(400,error.message);}}
 // One conditional SQL statement makes concurrent publishes atomic across Worker instances.
 const result=await env.DB.prepare(`INSERT INTO publications(videoId,revision,channelId,updated,payload,metadataUpdated) SELECT ?,?,?,?,?,? WHERE (?=0 OR EXISTS(SELECT 1 FROM publications WHERE videoId=?)) ON CONFLICT(videoId) DO UPDATE SET revision=publications.revision+1,channelId=?,updated=?,payload=?,metadataUpdated=? WHERE publications.revision=?`).bind(id,1,payload===null?'':info.channelId,now(),payload,payload===null?0:now(),revision,id,payload===null?'':info.channelId,now(),payload,payload===null?0:now(),revision).run();
 if(!result.meta.changes)fail(409,'Revision changed; reload before publishing.');return json(200,{ok:true,videoId:id,revision:revision+1,deleted:payload===null});
 }catch(error){return json(error.status||500,{error:error.status?error.message:'Internal service error.'});}}
};}
export default createWorker();
