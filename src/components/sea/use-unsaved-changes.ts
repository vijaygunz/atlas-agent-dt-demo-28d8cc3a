import { useCallback,useEffect,useState } from 'react';
import { useBlocker } from '@tanstack/react-router';
export function useUnsavedChanges<T>(initial:T){
 const [state,setState]=useState(()=>({past:[] as T[],present:initial,future:[] as T[],baseline:initial}));
 const dirty=JSON.stringify(state.present)!==JSON.stringify(state.baseline);
 const set=useCallback((next:T)=>setState(s=>({ ...s,past:[...s.past,s.present],present:next,future:[]})),[]);
 const undo=useCallback(()=>setState(s=>{const previous=s.past.at(-1);return previous===undefined?s:{...s,past:s.past.slice(0,-1),present:previous,future:[s.present,...s.future]};}),[]);
 const redo=useCallback(()=>setState(s=>{const next=s.future[0];return next===undefined?s:{...s,past:[...s.past,s.present],present:next,future:s.future.slice(1)};}),[]);
 const reset=useCallback((next?:T)=>setState(s=>({past:[],present:next??s.baseline,future:[],baseline:next??s.baseline})),[]);
 const blocker=useBlocker({shouldBlockFn:()=>dirty,enableBeforeUnload:dirty,withResolver:true});
 useEffect(()=>{const listener=(e:KeyboardEvent)=>{if(!(e.ctrlKey||e.metaKey)||e.key.toLowerCase()!=='z')return;const target=e.target as HTMLElement;if(target.closest('input,textarea,[contenteditable="true"]'))return;e.preventDefault();if(e.shiftKey)redo();else undo();};window.addEventListener('keydown',listener);return()=>window.removeEventListener('keydown',listener);},[undo,redo]);
 return {value:state.present,set,undo,redo,reset,dirty,canUndo:state.past.length>0,canRedo:state.future.length>0,blocker};
}