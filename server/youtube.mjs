export function youtubeMetadata(apiKey, fetcher=fetch){
  if(!apiKey)throw new Error('Set YOUTUBE_API_KEY on the server.');
  return async videoId=>{
    const url=new URL('https://www.googleapis.com/youtube/v3/videos');
    url.search=new URLSearchParams({part:'snippet,contentDetails',id:videoId,key:apiKey}).toString();
    const response=await fetcher(url,{signal:AbortSignal.timeout(10000),redirect:'manual'});
    if(!response.ok){
      let reason='unknown';try{const error=await response.json();const code=error.error?.errors?.[0]?.reason;if(typeof code==='string'&&/^[A-Za-z0-9_]{1,80}$/.test(code))reason=code;}catch{}
      console.warn('YouTube metadata request failed',response.status,reason);
      throw new Error('YouTube metadata unavailable.');
    }
    const data=await response.json();const item=data.items?.find(item=>item.id===videoId);
    if(!item?.snippet?.channelId || typeof item.snippet.description!=='string')throw new Error('Video is not publicly readable.');
    const match=/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(item.contentDetails?.duration??'');
    return {channelId:item.snippet.channelId,description:item.snippet.description,duration:match?Number(match[1]||0)*3600+Number(match[2]||0)*60+Number(match[3]||0):0};
  };
}
