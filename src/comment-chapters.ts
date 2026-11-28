import {fromDescription,flatten,type ChapterDocument} from './chapters';
import {getVideoId} from './player';
import {renderedText} from './rendered-text';
export type CommentChapters={doc:ChapterDocument;author:string;owner:boolean;pinned:boolean;link:string};
function marker(node:Element|null){return Boolean(node&&!node.closest('[hidden]')&&(node.textContent?.trim()||node.hasAttribute('author-is-channel-owner')));}
export function readCommentChapters(videoId:string,duration=0):CommentChapters|null{
 if(getVideoId()!==videoId)return null;const candidates:CommentChapters[]=[];let budget=300_000;
 const threads=document.querySelectorAll('ytd-comments ytd-comment-thread-renderer,#comments ytd-comment-thread-renderer');
 for(const thread of Array.from(threads).slice(0,100)){
  const comment=thread.querySelector('ytd-comment-view-model,ytd-comment-renderer')??thread;
  const body=comment.querySelector('#content-text');if(!body||body.closest('#replies')||body.closest('[hidden]'))continue;
  if(Array.from(body.querySelectorAll<HTMLAnchorElement>('a[href]')).some(anchor=>{try{const url=new URL(anchor.href,location.href);return ['www.youtube.com','youtube.com'].includes(url.hostname)&&url.searchParams.has('v')&&url.searchParams.get('v')!==videoId&&(url.searchParams.has('t')||url.searchParams.has('start'));}catch{return false;}}))continue;
  const text=renderedText(body,Math.min(30_000,budget));budget-=text.length;if(budget<=0)break;
  let doc:ChapterDocument|null;try{doc=fromDescription(text,videoId,duration);}catch{continue;}if(!doc||flatten(doc.chapters).length<3)continue;
  const author=comment.querySelector('#author-text')?.textContent?.trim().slice(0,100)||'зритель';
  const owner=(comment.hasAttribute('author-is-channel-owner')&&comment.getAttribute('author-is-channel-owner')!=='false')||marker(comment.querySelector('ytd-author-comment-badge-renderer'));
  const pinned=marker(comment.querySelector('ytd-pinned-comment-badge-renderer'));
  let link='';for(const anchor of comment.querySelectorAll<HTMLAnchorElement>('a[href]')){try{const url=new URL(anchor.href,location.href),commentId=url.searchParams.get('lc');if(url.hostname!=='www.youtube.com'&&url.hostname!=='youtube.com')continue;if(url.searchParams.has('v')&&url.searchParams.get('v')!==videoId)continue;if(commentId&&commentId.length<=200){link=`https://www.youtube.com/watch?${new URLSearchParams({v:videoId,lc:commentId})}`;break;}}catch{}}
  candidates.push({doc,author,owner,pinned,link});
 }
 return candidates.sort((a,b)=>Number(b.owner)-Number(a.owner)||Number(b.pinned)-Number(a.pinned))[0]??null;
}
