import { useTranslation } from 'react-i18next';
import { LANGUAGES } from '@/locales/config';
import { saveLanguageProfile, useLanguageProfile, applyUserLanguage } from '@/locales/preferences';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { hasTranslation, t } from '@/locales/i18n';

export function LanguageSettings({userId='first-run'}:{userId?:string}) {
  useTranslation();
  const profile=useLanguageProfile(userId);
  function save(patch:Parameters<typeof saveLanguageProfile>[1]) {
    try {
      saveLanguageProfile(userId,{...patch,languageChosen:true});
      void applyUserLanguage(userId);
    } catch { window.alert(t('language_save_error')); }
  }
  return <div className="space-y-3 p-2" onKeyDown={e=>e.stopPropagation()}>
    <Label htmlFor={`language-${userId}`}>{t('language_label')}</Label>
    <Select value={profile.language} onValueChange={language=>save({language:LANGUAGES.find(l=>l.code===language)?.code??'en'})}>
      <SelectTrigger id={`language-${userId}`} className="w-full" aria-label={t('language_label')}><SelectValue /></SelectTrigger>
      <SelectContent>{LANGUAGES.map(language=><SelectItem key={language.code} value={language.code}><span lang={language.code}>{language.label}</span></SelectItem>)}</SelectContent>
    </Select>
    {!hasTranslation(profile.language)&&<p className="text-xs text-muted-foreground">{t('language_fallback')}</p>}
    <div className="flex items-center justify-between gap-3"><Label htmlFor={`pseudo-${userId}`} className="min-w-0 flex-1 text-xs leading-relaxed">{t('language_pseudo')}</Label><Switch id={`pseudo-${userId}`} checked={profile.pseudo} onCheckedChange={pseudo=>save({pseudo})} /></div>
  </div>;
}