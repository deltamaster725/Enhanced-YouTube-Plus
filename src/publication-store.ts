import {useSyncExternalStore} from 'react';
import type {Publication} from './publication-model';
let state:{publication:Publication|null;loading:boolean;error:string}={publication:null,loading:false,error:''};
const listeners=new Set<()=>void>();
const dataListeners=new Set<()=>void>();
export const getPublication=()=>state;
export const subscribePublication=(fn:()=>void)=>{listeners.add(fn);return()=>{listeners.delete(fn);};};
export const subscribePublicationData=(fn:()=>void)=>{dataListeners.add(fn);return()=>{dataListeners.delete(fn);};};
export const usePublication=()=>useSyncExternalStore(subscribePublication,getPublication);
export function updatePublication(patch:Partial<typeof state>){const previous=state.publication;state={...state,...patch};if(state.publication!==previous)dataListeners.forEach(fn=>fn());listeners.forEach(fn=>fn());}
