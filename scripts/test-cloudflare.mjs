import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFile} from 'node:fs/promises';import {createWorker} from '../server/cloudflare/worker.mjs';
const db=new DatabaseSync(':memory:');db.exec(await readFile('server/cloudflare/migrations/0001_publications.sql','utf8'));
const DB={prepare(sql){let args=[];return {bind(...values){args=values;return this;},async first(){return db.prepare(sql).get(...args)||null;},async run(){return {meta:{changes:db.prepare(sql).run(...args).changes}};}};},async batch(statements){return Promise.all(statements.map(s=>s.run()));}};
let description='',time=Date.now();const worker=createWorker({now:()=>time,metadataProvider:async()=>({description,channelId:'UC_TEST',duration:20})}),id='abcdefghijk',path='/v1/videos/'+id;
async function call(method,url=path,{token,revision,body}={}){const response=await worker.fetch(new Request('https://example.test'+url,{method,headers:{...(token?{authorization:'Bearer '+token}:{}),...(revision===undefined?{}:{'if-match':String(revision)}),...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})}),{DB});return {status:response.status,data:await response.json()};}
try{
assert.equal((await call('GET','/health')).status,200);assert.equal((await call('GET')).status,404);
const proof=(await call('POST',path+'/challenge')).data;const project={schemaVersion:1,videoId:id,chapters:{schemaVersion:1,videoId:id,chapters:[{id:'a',start:0,title:'Topic',children:[]}]},notes:'PRIVATE'};
assert.equal((await call('PUT',path,{body:project,revision:0})).status,401);
assert.equal((await call('PUT',path,{body:project,revision:0,token:proof.token})).status,403);description=proof.marker;
const publish=revision=>call('PUT',path,{body:project,revision,token:proof.token});
assert.deepEqual((await Promise.all([publish(0),publish(0)])).map(r=>r.status).sort(),[200,409]);
assert.equal((await publish(1)).data.revision,2);assert.equal((await publish(0)).status,409);
const read=await call('GET');assert.equal(read.data.revision,2);assert.ok(!JSON.stringify(read).includes('PRIVATE'));assert.ok(!JSON.stringify(read).includes(proof.token));
assert.equal((await call('DELETE',path,{token:proof.token,revision:2})).data.revision,3);assert.equal((await call('GET')).data.revision,3);assert.equal((await publish(3)).data.revision,4);
time=proof.expires+1;assert.equal((await publish(4)).status,401);
assert.equal((await createWorker().fetch(new Request('https://example.test'+path+'/challenge',{method:'POST'}),{DB})).status,503);
assert.equal((await worker.fetch(new Request('https://example.test'+path+'/challenge',{method:'POST'}),{DB,WRITE_LIMITER:{limit:async()=>({success:false})}})).status,429);
console.log('PASS: Worker/D1 SQL health, proof ownership, concurrent creation, revision updates/conflicts, delete/recreate, private data stripping, expiry and fail-closed configuration.');
}finally{db.close();}

