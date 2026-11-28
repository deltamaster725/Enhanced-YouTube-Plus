import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes,createHash} from 'node:crypto';
import {validateDocument,validateLocalization} from './generated/validators.mjs';
const hash=value=>createHash('sha256').update(value).digest('hex');
const secret=()=>randomBytes(32).toString('base64url');
const videoPattern=/^[\w-]{11}$/;
export const METADATA_MAX_AGE=29*24*60*60*1000;
class HttpError extends Error{constructor(status,message){super(message);this.status=status;}}
const fail=(status,message)=>{throw new HttpError(status,message);};
export function createPublicationService({database=':memory:',metadata,now=Date.now,rateLimit=60}){
  if(typeof metadata!=='function')throw new Error('A trusted metadata provider is required.');
  const db=new DatabaseSync(database);db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS proofs(tokenHash TEXT PRIMARY KEY,videoId TEXT NOT NULL,marker TEXT NOT NULL,expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS publications(videoId TEXT PRIMARY KEY,revision INTEGER NOT NULL,channelId TEXT NOT NULL,updated INTEGER NOT NULL,payload TEXT);`);
  if(!db.prepare('PRAGMA table_info(publications)').all().some(column=>column.name==='metadataUpdated')){
    db.exec('ALTER TABLE publications ADD COLUMN metadataUpdated INTEGER NOT NULL DEFAULT 0; UPDATE publications SET metadataUpdated=updated WHERE channelId <> \'\';');
  }
  let lastMaintenance=-Infinity;
  const clearExpiredMetadata=()=>{
    db.prepare("UPDATE publications SET channelId='',metadataUpdated=0 WHERE channelId <> '' AND (payload IS NULL OR metadataUpdated <= ?)").run(now()-METADATA_MAX_AGE);
    db.prepare('DELETE FROM proofs WHERE expires <= ?').run(now());
    lastMaintenance=now();
  };
  clearExpiredMetadata();
  const maintenance=setInterval(clearExpiredMetadata,60*60*1000);maintenance.unref();
  const refreshes=new Map();
  async function refreshedMetadata(id){
    if(!refreshes.has(id))refreshes.set(id,Promise.resolve().then(()=>metadata(id)).finally(()=>refreshes.delete(id)));
    return await refreshes.get(id);
  }
  const buckets=new Map();let active=0;
  const send=(res,status,body,extra={})=>{res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','access-control-allow-origin':'*',...extra});res.end(JSON.stringify(body));};
  async function body(req){let size=0;const chunks=[];for await(const chunk of req.iterator({destroyOnReturn:false})){size+=chunk.length;if(size>6_000_000){req.resume();fail(413,'Project exceeds 6 MB.');}chunks.push(chunk);}try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{fail(400,'Invalid JSON.');}}
  const server=createServer(async(req,res)=>{
    if(++active>100){active--;send(res,503,{error:'Busy; retry later.'});return;}
    try{
      const time=now();if(time-lastMaintenance>=60*60*1000)clearExpiredMetadata();for(const [key,value]of buckets)if(value.reset<=time)buckets.delete(key);
      const ip=req.socket.remoteAddress??'unknown';const bucket=buckets.get(ip)??{count:0,reset:time+60_000};buckets.set(ip,bucket);
      if(++bucket.count>rateLimit)fail(429,'Too many requests.');
      if(req.method==='OPTIONS'){res.writeHead(204,{'access-control-allow-origin':'*','access-control-allow-methods':'GET, POST, PUT, DELETE, OPTIONS','access-control-allow-headers':'Content-Type, Authorization, If-Match'});res.end();return;}
      const path=new URL(req.url,'http://localhost').pathname;
      if(path==='/health'&&req.method==='GET'){send(res,200,{ok:true,apiVersion:1});return;}
      const route=/^\/v1\/videos\/([\w-]{11})(\/challenge)?$/.exec(path);if(!route)fail(404,'Not found.');const id=route[1];
      if(!videoPattern.test(id))fail(400,'Invalid video ID.');
      if(route[2]&&req.method==='POST'){
        db.prepare('DELETE FROM proofs WHERE expires <= ?').run(time);
        if(db.prepare('SELECT COUNT(*) AS count FROM proofs').get().count>=10000)fail(503,'Verification capacity reached; retry later.');
        const token=secret(),marker=`YT-ENHANCE-VERIFY:${secret()}`,expires=time+86_400_000;
        db.prepare('INSERT INTO proofs VALUES(?,?,?,?)').run(hash(token),id,marker,expires);
        send(res,201,{videoId:id,token,marker,expires});return;
      }
      if(route[2])fail(405,'Method not allowed.');
      const read=()=>db.prepare('SELECT * FROM publications WHERE videoId=?').get(id);
      if(req.method==='GET'){
        let row=read();if(!row?.payload){send(res,404,{error:'No publication.',revision:row?.revision??0});return;}
        if(!row.channelId||row.metadataUpdated<=time-METADATA_MAX_AGE){
          db.prepare("UPDATE publications SET channelId='',metadataUpdated=0 WHERE videoId=? AND revision=?").run(id,row.revision);
          let info;try{info=await refreshedMetadata(id);}catch{fail(503,'YouTube metadata refresh unavailable; author project retained.');}
          if(typeof info?.channelId!=='string'||!info.channelId)fail(503,'YouTube channel unavailable; author project retained.');
          const current=read();
          if(!current?.payload){send(res,404,{error:'No publication.',revision:current?.revision??0});return;}
          if(current.revision===row.revision){
            db.prepare('UPDATE publications SET channelId=?,metadataUpdated=? WHERE videoId=? AND revision=?').run(info.channelId,now(),id,row.revision);
          }
          row=read();if(!row.channelId)fail(409,'Publication changed during metadata refresh; retry.');
        }
        send(res,200,{schemaVersion:1,videoId:id,revision:row.revision,channelId:row.channelId,updated:row.updated,...JSON.parse(row.payload)});return;
      }
      if(!['PUT','DELETE'].includes(req.method))fail(405,'Method not allowed.');
      if(req.method==='PUT'&&!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))fail(415,'Use application/json.');
      const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];if(!token)fail(401,'Author token required.');
      const proof=db.prepare('SELECT * FROM proofs WHERE tokenHash=? AND videoId=?').get(hash(token),id);
      if(!proof || proof.expires<=time)fail(401,'Author token expired or invalid.');
      const expected=/^"?(\d+)"?$/.exec(req.headers['if-match']??'');if(!expected)fail(428,'If-Match revision required.');
      const raw=req.method==='PUT'?await body(req):null;
      if(req.method==='PUT'&&(!raw||typeof raw!=='object'||Array.isArray(raw)))fail(400,'Project object required.');
      let info;try{info=await metadata(id);}catch{fail(503,'YouTube verification unavailable; nothing changed.');}
      if(proof.expires<=now())fail(401,'Author token expired.');
      if(!info.description.split(/\r?\n/).some(line=>line.trim()===proof.marker))fail(403,'Add the exact verification line to this video description.');
      let payload=null;
      if(raw){try{
        if(raw.schemaVersion!==1 || raw.videoId!==id)throw new Error('Invalid project version or video.');
        if(!raw.chapters&&!raw.localization)throw new Error('Empty project.');
        payload=JSON.stringify({chapters:raw.chapters?validateDocument(raw.chapters,id,info.duration):null,localization:raw.localization?validateLocalization(raw.localization,id,info.duration):null});
      }catch(error){fail(400,error.message);}}
      // Check after asynchronous verification: competing edits cannot silently overwrite.
      const previous=read();if((previous?.revision??0)!==Number(expected[1]))fail(409,'Revision changed; reload before publishing.');
      const revision=(previous?.revision??0)+1;
      db.prepare('INSERT INTO publications(videoId,revision,channelId,updated,payload,metadataUpdated) VALUES(?,?,?,?,?,?) ON CONFLICT(videoId) DO UPDATE SET revision=excluded.revision,channelId=excluded.channelId,updated=excluded.updated,payload=excluded.payload,metadataUpdated=excluded.metadataUpdated').run(id,revision,payload===null?'':info.channelId,now(),payload,payload===null?0:now());
      send(res,200,{ok:true,videoId:id,revision,deleted:payload===null});
    }catch(error){send(res,error.status??500,{error:error.status?error.message:'Internal service error.'});}finally{active--;}
  });
  server.requestTimeout=15000;server.headersTimeout=10000;server.keepAliveTimeout=5000;
  return {server,close:async()=>{clearInterval(maintenance);await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));db.close();}};
}
