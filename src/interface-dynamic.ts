import {englishDynamicMessages} from './interface-messages';
const patterns=Object.keys(englishDynamicMessages).map(key=>{
 const names:string[]=[];
 const expression=key.split(/(\{value\d+\})/).map(part=>{
  if(/^\{value\d+\}$/.test(part)){names.push(part.slice(1,-1));return '([\\s\\S]*?)';}
  return part.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 }).join('');
 return {key,names,expression:new RegExp('^'+expression+'$')};
});
/** Localize known diagnostics without translating user names or chapter titles. */
export function matchDynamicInterfaceMessage(source:string){
 for(const pattern of patterns){
  const match=pattern.expression.exec(source);
  if(match)return {key:pattern.key,values:Object.fromEntries(pattern.names.map((name,index)=>[name,match[index+1]]))};
 }
 return null;
}
