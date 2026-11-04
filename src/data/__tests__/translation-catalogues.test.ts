import { describe,expect,it } from 'vitest';
import en from '@/locales/en.json';
import { i18n } from '@/locales/i18n';

const catalogues=import.meta.glob<{default:Record<string,unknown>}>('../../locales/*.json',{eager:true});
const languages=['zh-CN','zh-TW','ja','ko','id','ms','th','vi','fil'];
const placeholders=(value:string)=>(value.match(/\{\{[^}]+\}\}/g)??[]).sort();
describe('review-pending translated catalogues',()=>{
 for(const language of languages){
  it(`${language} explicitly tracks completeness and preserves all translated placeholders`,()=>{
   const catalogue=catalogues[`../../locales/${language}.json`]?.default;
   expect(catalogue).toBeDefined();
   if(!catalogue)return;
   expect(catalogue['_meta']).toMatchObject({language,status:'needs review',reviewed:false});
   const translatedKeys=Object.keys(catalogue).filter(key=>key!=='_meta');
   expect(catalogue['_meta']).toMatchObject({complete:true,translatedKeys:Object.keys(en).length,totalKeys:Object.keys(en).length});
   expect(translatedKeys.sort()).toEqual(Object.keys(en).sort());
   for(const key of translatedKeys){
    const value=en[key as keyof typeof en];
    expect(value,key).toBeDefined();
    const translated=catalogue[key];
    expect(typeof translated,key).toBe('string');
    if(typeof translated!=='string')continue;
    expect(translated.trim().length,key).toBeGreaterThan(0);
    expect(placeholders(translated),key).toEqual(placeholders(value));
   }
  });
 }
 it('loads the requested native language labels rather than English fallback',()=>{
  expect(i18n.getResource('zh-CN','translation','language_label')).toBe('语言');
  expect(i18n.getResource('zh-TW','translation','language_label')).toBe('語言');
  expect(i18n.getResource('ja','translation','language_label')).toBe('言語');
  expect(i18n.getResource('ko','translation','language_label')).toBe('언어');
  expect(i18n.getResource('id','translation','language_label')).toBe('Bahasa');
 });
});