import {useReducer,useRef,type SetStateAction} from 'react';
type State<T>={value:T;past:T[];future:T[];group:string|null};
type Action<T>={type:'edit';value:SetStateAction<T>;group:string|null}|{type:'reset'|'sync';value:T}|{type:'undo'|'redo'};
export function useUndoState<T>(initial:T,limit=20){
  const group=useRef<{id:string;key:unknown}|null>(null),sequence=useRef(0);
  const [state,dispatch]=useReducer((state:State<T>,action:Action<T>):State<T>=>{
    if(action.type==='reset')return {value:action.value,past:[],future:[],group:null};
    if(action.type==='sync')return {...state,value:action.value,group:null};
    if(action.type==='undo'){if(!state.past.length)return state;return {value:state.past.at(-1)!,past:state.past.slice(0,-1),future:[state.value,...state.future].slice(0,limit),group:null};}
    if(action.type==='redo'){if(!state.future.length)return state;return {value:state.future[0],past:[...state.past,state.value].slice(-limit),future:state.future.slice(1),group:null};}
    if(action.type!=='edit')return state;
    const next=typeof action.value==='function'?(action.value as (value:T)=>T)(state.value):action.value;
    if(next===state.value)return state;
    return {value:next,past:action.group&&state.group===action.group?state.past:[...state.past,state.value].slice(-limit),future:[],group:action.group};
  },{value:initial,past:[],future:[],group:null});
  return {value:state.value,setValue:(value:SetStateAction<T>)=>dispatch({type:'edit',value,group:group.current?.id??null}),
    reset:(value:T)=>{group.current=null;dispatch({type:'reset',value});},sync:(value:T)=>{group.current=null;dispatch({type:'sync',value});},
    begin:(key:unknown=null)=>{if(group.current===null||group.current.key!==key)group.current={id:`gesture-${++sequence.current}`,key};},end:(key?:unknown)=>{if(key===undefined||group.current?.key===key)group.current=null;},
    undo:()=>{group.current=null;dispatch({type:'undo'});},redo:()=>{group.current=null;dispatch({type:'redo'});},previous:state.past.at(-1),next:state.future[0],canUndo:state.past.length>0,canRedo:state.future.length>0};
}
