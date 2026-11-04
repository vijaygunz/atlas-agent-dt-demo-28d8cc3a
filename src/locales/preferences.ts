import { useSyncExternalStore } from 'react';
import { validLanguage, type LanguageCode } from './config';
import { setLanguage } from './i18n';

export type LanguageProfile = { language:LanguageCode; pseudo:boolean; languageChosen:boolean };
const KEY = 'atlas-user-profiles';
const defaults:LanguageProfile = {language:'en',pseudo:false,languageChosen:false};
let profiles:Record<string,LanguageProfile> = {};
let revision=0;
const listeners=new Set<()=>void>();
export function loadLanguageProfiles() {
  try { profiles=JSON.parse(window.localStorage.getItem(KEY)??'{}'); } catch { profiles={}; }
}
export function getLanguageProfile(userId:string):LanguageProfile {
  const profile=profiles[userId];
  return profile ? {...defaults,...profile,language:validLanguage(profile.language)} : {...defaults};
}
export function saveLanguageProfile(userId:string, patch:Partial<LanguageProfile>) {
  profiles={...profiles,[userId]:{...getLanguageProfile(userId),...patch,language:validLanguage(patch.language??getLanguageProfile(userId).language)}};
  window.localStorage.setItem(KEY,JSON.stringify(profiles));
  revision++;
  listeners.forEach(cb=>cb());
}
export function applyUserLanguage(userId:string) { const profile=getLanguageProfile(userId); return setLanguage(profile.language,profile.pseudo); }
export function useLanguageProfile(userId:string) {
  useSyncExternalStore(cb=>{listeners.add(cb);return()=>{listeners.delete(cb);};},()=>revision,()=>0);
  return getLanguageProfile(userId);
}