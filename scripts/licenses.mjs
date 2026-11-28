import {createRequire} from 'node:module';
import {readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
const require=createRequire(import.meta.url);
const reactPath=require.resolve('react/package.json'),domPath=require.resolve('react-dom/package.json');
const schedulerPath=require.resolve('scheduler/package.json',{paths:[dirname(domPath)]});
const notices=['YT Enhance+ — third-party runtime components\n\nProject source is under LICENSE. User-imported images/UI packages retain their own authors’ terms.\n'];
for(const path of [reactPath,domPath,schedulerPath]){const pkg=JSON.parse(await readFile(path,'utf8'));if(pkg.license!=='MIT')throw new Error(`Review license for ${pkg.name}`);const license=await readFile(resolve(dirname(path),'LICENSE'),'utf8');notices.push(`\n===== ${pkg.name} ${pkg.version} — ${pkg.license} =====\n\n${license}`);}
await writeFile('THIRD-PARTY-NOTICES.txt',notices.join('\n'));
