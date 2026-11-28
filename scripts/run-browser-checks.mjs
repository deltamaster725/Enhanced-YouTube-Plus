import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createWriteStream} from 'node:fs';
import {spawn} from 'node:child_process';
import {resolve} from 'node:path';
// Offline fixtures only. Live YouTube checks run separately because availability varies.
const suite=['onboarding','settings-search','profiles','auto-chapters','zoom-modes','visual-effects','visual-notes','creator-workspace','appearance-recovery','native-navigation','form-colors','theme-history','launcher','feedback','studio'];
const tests=process.env.YTE_CHECKS?process.env.YTE_CHECKS.split(','):suite;
if(tests.some(name=>!suite.includes(name)))throw new Error('Unknown browser check.');
const channel=process.env.YTE_BROWSER||'msedge',folder=resolve('test-results/browser',channel);await mkdir(folder,{recursive:true});
const results=[];let cursor=0;
async function worker(){while(cursor<tests.length){const name='smoke-'+tests[cursor++]+'.mjs',log=resolve(folder,name.replace('.mjs','.log')),started=Date.now();const result=await new Promise(done=>{const output=createWriteStream(log),child=spawn(process.execPath,['scripts/'+name,...process.argv.slice(2)],{stdio:['ignore','pipe','pipe']});let error='';child.stdout.pipe(output,{end:false});child.stderr.pipe(output,{end:false});child.on('error',reason=>{error=reason.message;});child.on('close',(code,signal)=>output.end(()=>done({name,code,signal,error,elapsedMs:Date.now()-started,log})));});results.push(result);console.log(`${result.code===0?'PASS':'FAIL'} ${name} (${result.elapsedMs} ms)`);if(result.code!==0)console.log((await readFile(log,'utf8')).split(/\r?\n/).filter(line=>line.length<1800&&!line.includes('data:text/javascript')).slice(-14).join('\n'));}}
await Promise.all([worker(),worker()]);results.sort((a,b)=>a.name.localeCompare(b.name));const passed=results.filter(result=>result.code===0).length;await writeFile(resolve(folder,process.env.YTE_CHECKS?'report-selected-'+Date.now()+'.json':'report.json'),JSON.stringify({createdAt:new Date().toISOString(),channel,passed,total:tests.length,results},null,2));console.log(`TOTAL: ${passed}/${tests.length} passed.`);process.exitCode=passed===tests.length?0:1;
