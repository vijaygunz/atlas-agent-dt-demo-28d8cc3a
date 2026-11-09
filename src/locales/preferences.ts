import { useSyncExternalStore } from 'react';
import { validLanguage, type LanguageCode } from './config';
import { setLanguage } from './i18n';
import { saveDemoRecord, type DemoRecordRow } from '@/data/remote/demo-records';

export type LanguageProfile = { language:LanguageCode; pseudo:boolean; languageChosen:boolean };
// v2 key: earlier shared rows seeded non-English persona defaults; every persona now starts in English.
const KEY = 'atlas-language-choices';
const defaults:LanguageProfile = {language:'en',pseudo:false,languageChosen:false};
let profiles:Record<string,LanguageProfile> = {};
let revision=0;
const listeners=new Set<()=>void>();
function persistProfiles() {
  // Layout testing is session-only; never restore it from a browser or shared demo profile.
  const saved=Object.fromEntries(Object.entries(profiles).map(([id,profile])=>[id,{...profile,pseudo:false}]));
  window.localStorage.setItem(KEY,JSON.stringify(saved));
}
export function loadLanguageProfiles() {
  try {
    const saved=JSON.parse(window.localStorage.getItem(KEY)??'{}') as Record<string,LanguageProfile>;
    profiles=Object.fromEntries(Object.entries(saved).map(([id,profile])=>[id,{...profile,pseudo:false}]));
  } catch { profiles={}; }
  persistProfiles();
  revision++;
  listeners.forEach(cb=>cb());
}
export function getLanguageProfile(userId:string):LanguageProfile {
  const profile=profiles[userId];
  return profile ? {...defaults,...profile,language:validLanguage(profile.language)} : {...defaults};
}
export function saveLanguageProfile(userId:string, patch:Partial<LanguageProfile>) {
  profiles={...profiles,[userId]:{...getLanguageProfile(userId),...patch,language:validLanguage(patch.language??getLanguageProfile(userId).language),pseudo:patch.language!==undefined?false:patch.pseudo??getLanguageProfile(userId).pseudo}};
  persistProfiles();
  revision++;
  listeners.forEach(cb=>cb());
  if(userId!=='first-run')saveDemoRecord('language-profile',`language-profile:${userId}`,{userId,...profiles[userId],pseudo:false});
}
export function prepareSignInLanguage(userId:string) {
  saveLanguageProfile(userId,{language:getLanguageProfile('first-run').language,pseudo:false,languageChosen:true});
}
// Shared persona rows never change a language: it changes only when this user picks one in the language menu.
export function hydrateLanguageProfiles(_rows:DemoRecordRow[]) { return; }
export function applyUserLanguage(userId:string) { const profile=getLanguageProfile(userId); return setLanguage(profile.language,profile.pseudo); }
export function useLanguageProfile(userId:string) {
  useSyncExternalStore(cb=>{listeners.add(cb);return()=>{listeners.delete(cb);};},()=>revision,()=>0);
  return getLanguageProfile(userId);
}