import { beforeEach,afterEach,describe,expect,it,vi } from 'vitest';
vi.mock('@/data/remote/demo-records',()=>({saveDemoRecord:vi.fn()}));
import { getLanguageProfile,loadLanguageProfiles,saveLanguageProfile,hydrateLanguageProfiles,prepareSignInLanguage } from '@/locales/preferences';

const storage=new Map<string,string>();
beforeEach(()=>{
  storage.clear();
  vi.stubGlobal('window',{localStorage:{getItem:(key:string)=>storage.get(key)??null,setItem:(key:string,value:string)=>storage.set(key,value)}});
  loadLanguageProfiles();
});
afterEach(()=>vi.unstubAllGlobals());
describe('language preference regression',()=>{
  it('uses English selected at sign-in even for a previously Chinese persona',()=>{
    saveLanguageProfile('resource-manager',{language:'zh-CN',languageChosen:true});
    saveLanguageProfile('first-run',{language:'en',languageChosen:true});
    prepareSignInLanguage('resource-manager');
    expect(getLanguageProfile('resource-manager').language).toBe('en');
  });
  it('selecting English disables active pseudo mode',()=>{
    saveLanguageProfile('resource-manager',{pseudo:true});
    expect(getLanguageProfile('resource-manager').pseudo).toBe(true);
    saveLanguageProfile('resource-manager',{language:'en'});
    expect(getLanguageProfile('resource-manager').pseudo).toBe(false);
  });
  it('never restores legacy saved pseudo mode on reload',()=>{
    storage.set('atlas-language-choices',JSON.stringify({'resource-manager':{language:'en',pseudo:true,languageChosen:true}}));
    loadLanguageProfiles();
    expect(getLanguageProfile('resource-manager')).toEqual({language:'en',pseudo:false,languageChosen:true});
  });
  it('keeps a local English choice when stale shared preferences arrive',()=>{
    saveLanguageProfile('resource-manager',{language:'en',languageChosen:true});
    hydrateLanguageProfiles([{id:'language-profile:resource-manager',kind:'language-profile',payload:{userId:'resource-manager',language:'th',pseudo:true,languageChosen:true}}]);
    expect(getLanguageProfile('resource-manager')).toEqual({language:'en',pseudo:false,languageChosen:true});
  });
  it('persists the chosen language but not temporary pseudo mode',()=>{
    saveLanguageProfile('resource-manager',{language:'th',languageChosen:true});
    saveLanguageProfile('resource-manager',{pseudo:true});
    loadLanguageProfiles();
    expect(getLanguageProfile('resource-manager')).toEqual({language:'th',pseudo:false,languageChosen:true});
  });
});