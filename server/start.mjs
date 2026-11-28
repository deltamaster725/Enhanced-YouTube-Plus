import {mkdir} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {createPublicationService} from './service.mjs';
import {youtubeMetadata} from './youtube.mjs';
const database=resolve(process.env.YTE_DATABASE||'server/data/publications.sqlite');await mkdir(dirname(database),{recursive:true});
const service=createPublicationService({database,metadata:youtubeMetadata(process.env.YOUTUBE_API_KEY)});
service.server.listen(Number(process.env.PORT||8787),process.env.HOST||'127.0.0.1',()=>console.log('YT Enhance+ publication API listening.'));
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{void service.close().then(()=>process.exit(0));});
