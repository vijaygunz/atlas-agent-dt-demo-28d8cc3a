import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import { LANGUAGES, localeFor, validLanguage, type LanguageCode } from './config';
import { pseudoLocalize } from './pseudo';

export const i18n = createInstance();
const catalogueModules=import.meta.glob<{default:Record<string,unknown>}>('./*.json',{eager:true});
const resources:Record<string,{translation:Record<string,string>}>= {};
for(const [path,module] of Object.entries(catalogueModules)){
  const code=path.replace('./','').replace('.json','');
  const translation=Object.fromEntries(Object.entries(module.default).filter((entry):entry is [string,string]=>entry[0]!=='_meta'&&typeof entry[1]==='string'));
  resources[code]={translation};
  resources[`${code}-XA`]={translation:Object.fromEntries(Object.entries(translation).map(([key,value])=>[key,pseudoLocalize(value)]))};
}
export function hasTranslation(code:string){return Object.hasOwn(resources,code);}
const keysByCopy=new Map(Object.entries(en).map(([key,value])=>[value,key]));
/** Translate known presentation copy at rendering time, never unknown data values. */
export function translateCopy<T>(value:T):T|string {
  if(typeof value!=='string')return value;
  const key=keysByCopy.get(value);
  return key?t(key):value;
}
void i18n.use(initReactI18next).init({
  resources,
  lng: 'en', fallbackLng: 'en', supportedLngs: [...LANGUAGES.map(l=>l.code),...Object.keys(resources)],
  initAsync: false, interpolation: { escapeValue: false }, returnNull: false,
});
let language: LanguageCode = 'en';
const missing = new Set<string>();
const listeners = new Set<()=>void>();
export function missingKeys() { return [...missing]; }
export function subscribeMissing(cb:()=>void) { listeners.add(cb); return ()=>{listeners.delete(cb);}; }
export function t(key:string, values:Record<string,unknown> = {}):string {
  if (import.meta.env.DEV && !i18n.exists(key) && !missing.has(key)) {
    missing.add(key);
    queueMicrotask(()=>listeners.forEach(cb=>cb()));
    console.warn(`[Atlas i18n] Missing translation key: ${key}`);
  }
  const formatted=Object.fromEntries(Object.entries(values).map(([name,value])=>[name,typeof value==='number'?formatNumber(value):value]));
  return String(i18n.t(key, formatted));
}
export function getLocale() { return localeFor(language); }
export function getLanguage(): LanguageCode { return language; }
export async function setLanguage(code:unknown, pseudo=false) {
  language = validLanguage(code);
  await i18n.changeLanguage(pseudo ? `${hasTranslation(language)?language:'en'}-XA` : language);
  document.documentElement.lang = language;
  document.documentElement.dataset['pseudo'] = String(pseudo);
}
export function formatNumber(value:number, options:Intl.NumberFormatOptions={}) { return new Intl.NumberFormat(getLocale(),options).format(value); }
export function formatDate(value:Date|string|number, options:Intl.DateTimeFormatOptions={}) { return new Intl.DateTimeFormat(getLocale(),{timeZone:'UTC',...options}).format(new Date(value)); }
export function formatFte(value:number, digits=1) { return t('format_fte',{value:formatNumber(value,{minimumFractionDigits:digits,maximumFractionDigits:digits})}); }