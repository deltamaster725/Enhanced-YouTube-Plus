import {useEffect,useRef,useState} from 'react';
import {defaultVisualNotes,validateVisualNotes,visualNoteKey,type VisualNotePreferences} from '../visual-note-preferences';
export function useVisualNotes(videoId:string|null){
 const [state,setState]=useState<{id:string|null;value:VisualNotePreferences}>({id:null,value:defaultVisualNotes});
 const revision=useRef(0),currentVideo=useRef(videoId);currentVideo.current=videoId;
 useEffect(()=>{let disposed=false;const initialRevision=++revision.current;setState({id:videoId,value:defaultVisualNotes});if(!videoId)return;const key=visualNoteKey(videoId);
 const apply=(value:unknown)=>{try{setState({id:videoId,value:value===undefined?defaultVisualNotes:validateVisualNotes(value)});}catch{setState({id:videoId,value:defaultVisualNotes});}};
 void chrome.storage.local.get(key).then(data=>{if(!disposed&&revision.current===initialRevision)apply(data[key]);}).catch(()=>{});
 const listener=(changes:Record<string,chrome.storage.StorageChange>,area:string)=>{if(area==='local'&&changes[key]){revision.current++;apply(changes[key].newValue);}};chrome.storage.onChanged.addListener(listener);return()=>{disposed=true;chrome.storage.onChanged.removeListener(listener);};
 },[videoId]);
 const value=state.id===videoId?state.value:defaultVisualNotes;
 const save=async(next:VisualNotePreferences)=>{if(!videoId)return;const safe=validateVisualNotes(next),previous=value,ticket=++revision.current;setState({id:videoId,value:safe});try{await chrome.storage.local.set({[visualNoteKey(videoId)]:safe});}catch(error){if(currentVideo.current===videoId&&revision.current===ticket)setState({id:videoId,value:previous});throw error;}};
 return {preferences:value,save,dismiss:(id:string)=>save({...value,dismissed:[...new Set([...value.dismissed,id])].slice(-300)})};
}
