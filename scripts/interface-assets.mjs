import {readdir,readFile} from 'node:fs/promises';
export async function interfaceAssets(){
 let names;try{names=await readdir('public/locales');}catch(error){if(error.code==='ENOENT')return [];throw error;}
 const result=[];
 for(const name of names){
  if(!/^[a-z]{2,3}\.json$/.test(name))continue;
  const data=JSON.parse(await readFile(`public/locales/${name}`,'utf8'));
  if(data.schemaVersion!==1||data.language!==name.slice(0,-5)||!data.messages||typeof data.messages!=='object'||Array.isArray(data.messages)||Object.values(data.messages).some(text=>typeof text!=='string'||!text.trim()))throw Error(`Invalid interface pack: ${name}`);
  result.push(`locales/${name}`);
 }
 return result.sort();
}
