import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {createPublicationService,METADATA_MAX_AGE} from '../server/service.mjs';
import {youtubeMetadata} from '../server/youtube.mjs';
const dir=await mkdtemp(resolve(tmpdir(),'yte-api-'));const database=resolve(dir,'test.sqlite');
let time=Date.now(),description='',unavailable=false,channelId='UC_TEST',metadataCalls=0;const id='abcdefghijk',other='lmnopqrstuv';
const metadata=async()=>{metadataCalls++;if(unavailable)throw new Error('Unavailable');return {channelId,description,duration:20};};
let service;
async function start(){service=createPublicationService({database,metadata,now:()=>time,rateLimit:1000});await new Promise(resolve=>service.server.listen(0,'127.0.0.1',resolve));return `http://127.0.0.1:${service.server.address().port}`;}
let base=await start();
async function call(method,path,{token,revision,body}={}){const response=await fetch(`${base}${path}`,{method,headers:{...(token?{authorization:`Bearer ${token}`}:{}) ,...(revision===undefined?{}:{'if-match':String(revision)}),...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});return {status:response.status,data:await response.json()};}
const path=`/v1/videos/${id}`;
const project={schemaVersion:1,videoId:id,chapters:{schemaVersion:1,videoId:id,chapters:[{id:'root',start:0,title:'Topic',children:[]}]},notes:'DO NOT PUBLISH PRIVATE DATA'};
try{
  assert.equal((await call('GET',path)).status,404);
  const proof=(await call('POST',`${path}/challenge`)).data;assert.equal(proof.token.length,43);assert.notEqual(proof.marker,proof.token);
  assert.equal((await call('PUT',path,{body:project,revision:0})).status,401);
  assert.equal((await call('PUT',path,{token:proof.token,body:project})).status,428);
  assert.equal((await call('PUT',path,{token:proof.token,body:project,revision:0})).status,403);
  description=proof.marker;
  assert.equal((await call('PUT',`/v1/videos/${other}`,{token:proof.token,body:project,revision:0})).status,401);
  assert.equal((await call('PUT',path,{token:proof.token,body:null,revision:0})).status,400);
  assert.equal((await call('PUT',path,{token:proof.token,body:{...project,chapters:{...project.chapters,chapters:[{id:'bad',start:30,title:'Bad',children:[]}]}},revision:0})).status,400);
  const write=()=>call('PUT',path,{token:proof.token,body:project,revision:0});
  const concurrent=await Promise.all([write(),write()]);assert.deepEqual(concurrent.map(r=>r.status).sort(),[200,409]);
  let read=await call('GET',path);assert.equal(read.data.revision,1);assert.equal(read.data.channelId,'UC_TEST');assert.ok(!JSON.stringify(read).includes('DO NOT PUBLISH'));assert.ok(!JSON.stringify(read).includes(proof.token));assert.ok(!JSON.stringify(read).includes(proof.marker));
  await service.close();base=await start();read=await call('GET',path);assert.equal(read.data.chapters.chapters[0].title,'Topic');
  unavailable=true;assert.equal((await call('DELETE',path,{token:proof.token,revision:1})).status,503);assert.equal((await call('GET',path)).status,200);unavailable=false;
  description='marker removed';assert.equal((await call('DELETE',path,{token:proof.token,revision:1})).status,403);description=proof.marker;
  assert.equal((await call('DELETE',path,{token:proof.token,revision:1})).data.revision,2);
  {const inspection=new DatabaseSync(database);try{assert.equal(inspection.prepare('SELECT channelId FROM publications WHERE videoId=?').get(id).channelId,'');}finally{inspection.close();}}
  read=await call('GET',path);assert.equal(read.status,404);assert.equal(read.data.revision,2);
  assert.equal((await call('PUT',path,{token:proof.token,body:project,revision:0})).status,409);
  assert.equal((await call('PUT',path,{token:proof.token,body:project,revision:2})).data.revision,3);
  time=proof.expires+1;assert.equal((await call('DELETE',path,{token:proof.token,revision:3})).status,401);
  const beforeExpiry=(await call('GET',path)).data;
  time=beforeExpiry.updated+METADATA_MAX_AGE+1;unavailable=true;
  assert.equal((await call('GET',path)).status,503);
  {const inspection=new DatabaseSync(database);try{const row=inspection.prepare('SELECT * FROM publications WHERE videoId=?').get(id);assert.equal(row.channelId,'');assert.equal(row.metadataUpdated,0);assert.equal(row.revision,3);assert.equal(JSON.parse(row.payload).chapters.chapters[0].title,'Topic');}finally{inspection.close();}}
  unavailable=false;channelId='UC_REFRESHED';const callsBefore=metadataCalls;
  const refreshed=await Promise.all([call('GET',path),call('GET',path)]);assert.ok(refreshed.every(result=>result.status===200&&result.data.channelId==='UC_REFRESHED'));assert.equal(metadataCalls,callsBefore+1);
  assert.equal(refreshed[0].data.updated,beforeExpiry.updated);assert.equal(refreshed[0].data.revision,3);
  await service.close();base=await start();assert.equal((await call('GET',path)).data.channelId,'UC_REFRESHED');
  const provider=youtubeMetadata('test-key',async url=>{assert.equal(url.origin,'https://www.googleapis.com');assert.equal(url.searchParams.get('id'),id);return new Response(JSON.stringify({items:[{id,snippet:{channelId:'UC_TEST',description:'Test'},contentDetails:{duration:'PT1H2M3S'}}]}));});assert.equal((await provider(id)).duration,3723);
  {
    const legacyPath=resolve(dir,'legacy.sqlite'),legacy=new DatabaseSync(legacyPath);
    legacy.exec('CREATE TABLE publications(videoId TEXT PRIMARY KEY,revision INTEGER NOT NULL,channelId TEXT NOT NULL,updated INTEGER NOT NULL,payload TEXT)');
    const insert=legacy.prepare('INSERT INTO publications VALUES(?,?,?,?,?)');
    insert.run(id,1,'UC_OLD',time-METADATA_MAX_AGE-1,JSON.stringify({chapters:project.chapters,localization:null}));
    insert.run(other,1,'UC_RECENT',time,JSON.stringify({chapters:{...project.chapters,videoId:other},localization:null}));legacy.close();
    const migrated=createPublicationService({database:legacyPath,now:()=>time,metadata:async()=>{throw new Error('offline');}});
    try{
      await new Promise(resolve=>migrated.server.listen(0,'127.0.0.1',resolve));const address=`http://127.0.0.1:${migrated.server.address().port}`;
      assert.equal((await fetch(`${address}/v1/videos/${id}`)).status,503);
      assert.equal((await (await fetch(`${address}/v1/videos/${other}`)).json()).channelId,'UC_RECENT');
      const inspection=new DatabaseSync(legacyPath);try{assert.equal(inspection.prepare('SELECT channelId FROM publications WHERE videoId=?').get(id).channelId,'');}finally{inspection.close();}
    }finally{await migrated.close();}
  }
  console.log('PASS: metadata expiry/refresh, retained author payload, deletion clears channel metadata, unchanged revisions and migration of legacy databases.');
  console.log('PASS: HTTP publication, proof binding/expiry/revocation, trusted metadata failure, duration validation, concurrent revisions, deletion tombstones, SQLite restart persistence and private-data exclusion.');
}finally{await service.close();await rm(dir,{recursive:true,force:true});}
