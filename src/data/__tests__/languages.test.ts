import { afterEach,describe,expect,it } from 'vitest';
import { LANGUAGES,localeFor,validLanguage } from '@/locales/config';
import { pseudoLocalize } from '@/locales/pseudo';
import { formatNumber,formatDate,i18n,translateCopy } from '@/locales/i18n';
import en from '@/locales/en.json';
afterEach(()=>i18n.changeLanguage('en'));
describe('language framework',()=>{
 it('defaults to English and exposes the ten requested AP languages',()=>{
   expect(validLanguage(undefined)).toBe('en');
   expect(LANGUAGES.map(l=>l.label)).toEqual(['English','简体中文','繁體中文','日本語','한국어','Bahasa Indonesia','Bahasa Melayu','ไทย','Tiếng Việt','Filipino']);
 });
 it('maps chosen languages to native formatting locales',()=>{expect(localeFor('th')).toBe('th-TH');expect(localeFor('id')).toBe('id-ID');expect(localeFor('zh-TW')).toBe('zh-TW');});
 it('loads Malay and Thai copy from their complete catalogues',async()=>{await i18n.changeLanguage('ms');expect(i18n.t('language_label')).toBe('Bahasa');await i18n.changeLanguage('th');expect(i18n.t('language_label')).toBe('ภาษา');});
 it('pseudo copy is accented and forty percent longer',()=>{expect(pseudoLocalize('Available')).toBe('Áváïláblëːːːː');expect(pseudoLocalize('Available').length).toBeGreaterThanOrEqual(Math.ceil('Available'.length*1.4));});
 it('expands CJK copy by forty percent without changing interpolation',()=>{expect(pseudoLocalize('资源 {{person}}')).toBe('资源 ːː{{person}}');});
 it('does not accent or lengthen interpolated names and skills',()=>{expect(pseudoLocalize('Hello {{person}}, skill {{skill}}')).toContain('{{person}}');expect(pseudoLocalize('Hello {{person}}, skill {{skill}}')).toContain('{{skill}}');expect(translateCopy('Jane')).toBe('Jane');expect(translateCopy('Bank A')).toBe('Bank A');expect(translateCopy('MuleSoft')).toBe('MuleSoft');});
 it('English formatting keeps working-day numbers and dates stable',()=>{expect(formatNumber(1234.6,{maximumFractionDigits:1})).toBe('1,234.6');expect(formatDate('2026-11-02',{day:'numeric',month:'short'})).toBe('2 Nov');});
 it('the English catalogue has no empty translations',()=>{expect(Object.values(en).filter(v=>!v.trim())).toEqual([]);expect(Object.keys(en).length).toBeGreaterThan(2000);});
});