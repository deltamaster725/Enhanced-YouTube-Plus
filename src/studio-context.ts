export function studioVideoFromUrl(value:string):string|null {
  try{
    const url=new URL(value,location.href);
    if(!['studio.youtube.com','www.youtube.com','youtube.com','youtu.be'].includes(url.hostname)||url.protocol!=='https:')return null;
    const id=url.hostname==='youtu.be'?url.pathname.slice(1):url.hostname==='studio.youtube.com'?/^\/video\/([\w-]{11})(?:\/|$)/.exec(url.pathname)?.[1]:url.pathname==='/watch'?url.searchParams.get('v'):null;
    return id&&/^[\w-]{11}$/.test(id)?id:null;
  }catch{return null;}
}

export function readStudioContext():{ids:string[];upload:boolean}{
  const visible=(node:HTMLElement)=>node.getClientRects().length>0&&!node.closest('[hidden],[aria-hidden="true"]')&&getComputedStyle(node).visibility!=='hidden';
  const dialogs=[...document.querySelectorAll<HTMLElement>('ytcp-video-upload-dialog,ytcp-uploads-dialog')].filter(visible);
  // Read links presented in the upload dialog, without inspecting Studio's
  // private state, intercepted requests, or unpublished internal APIs.
  if(dialogs.length){
    const ids=new Set<string>();
    for(const dialog of dialogs)for(const link of dialog.querySelectorAll<HTMLAnchorElement>('a[href]')){
      if(!visible(link))continue;
      const id=studioVideoFromUrl(link.href);if(id)ids.add(id);
    }
    return {ids:[...ids].sort(),upload:true};
  }
  const id=studioVideoFromUrl(location.href);return {ids:id?[id]:[],upload:false};
}
