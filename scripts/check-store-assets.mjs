import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const metadata=JSON.parse(await readFile('store/assets/manifest.json','utf8'));
const version=JSON.parse(await readFile('package.json','utf8')).version;
assert.equal(metadata.version,version,'Asset version differs from package');
assert.equal(metadata.personalData,false);
assert.equal(metadata.ownerApprovalPending,true,'Visual acceptance must remain explicit');
const names=new Set();
for(const item of metadata.files){
 assert.match(item.file,/^[a-z0-9-]+\.png$/);
 assert.ok(!names.has(item.file),'Duplicate asset');names.add(item.file);
 const bytes=await readFile('store/assets/'+item.file);
 assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 assert.equal(bytes.readUInt32BE(16),item.width);assert.equal(bytes.readUInt32BE(20),item.height);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),item.sha256,'Asset bytes changed since capture');
 assert.ok(item.origin);
}
assert.ok(metadata.files.some(x=>x.kind==='icon'&&x.width===128&&x.height===128));
assert.ok(metadata.files.some(x=>x.kind==='promotional-tile'&&x.width===440&&x.height===280));
assert.ok(metadata.files.some(x=>x.kind==='product-screenshot'&&x.width===1280&&x.height===800));
console.log('PASS: asset provenance, version, PNG dimensions and SHA256; owner visual acceptance remains pending.');
