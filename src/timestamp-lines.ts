/** Natural timestamp lists; explicit extension blocks still use the strict parser. */
export function timestampLines(text:string):string[]{
 if(text.length>150_000)throw new Error('Разметка слишком большая.');
 const result:string[]=[];
 for(const line of text.split(/\r?\n/)){
  // Decoration and list numbering are common in real course descriptions.
  // Strip them only when followed by a timestamp, preserving ordinary titles.
  const natural=line.replace(/^[\s\p{S}\p{M}•*–—-]*(?:\d{1,3}[.):]\s+)?(?=[[(]?\s*\d{1,4}:\d{2})/u,'');
  const start=/^\s*[[(]?\s*(\d{1,4}:\d{2}(?::\d{2})?)\s*[\])]?\s+(?:[-–—|:]\s*)?(.+?)\s*$/.exec(natural);
  if(start){result.push(`${start[1]} ${start[2]}`);continue;}
  const end=/^\s*(?:[-*•]\s*)?(.+?)\s+(?:[-–—|]\s*)?[[(]?\s*(\d{1,4}:\d{2}(?::\d{2})?)\s*[\])]?\s*$/.exec(line);
  if(end)result.push(`${end[2]} ${end[1].replace(/\s*[-–—|]\s*$/,'')}`);
 }
 return result;
}
