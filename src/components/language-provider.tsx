import { useEffect, useState, type ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { ClientOnly } from '@tanstack/react-router';
import { useSession } from '@/data/session';
import { i18n, missingKeys, subscribeMissing, t } from '@/locales/i18n';
import { loadLanguageProfiles, applyUserLanguage,useLanguageProfile } from '@/locales/preferences';

export function LanguageProvider({children}:{children:ReactNode}) {
  const session=useSession();
  const profile=useLanguageProfile(session?.id??'first-run');
  const [version,setVersion]=useState(0);
  const [missing,setMissing]=useState<string[]>([]);
  useEffect(()=>{
    loadLanguageProfiles();
    void applyUserLanguage(session?.id??'first-run');
  },[session?.id]);
  useEffect(()=>{void applyUserLanguage(session?.id??'first-run');},[session?.id,profile.language,profile.pseudo]);
  useEffect(()=>{
    const refresh=()=>setVersion(v=>v+1);
    i18n.on('languageChanged',refresh);
    const unsubscribe=subscribeMissing(()=>setMissing(missingKeys()));
    return()=>{i18n.off('languageChanged',refresh);unsubscribe();};
  },[]);
  return <I18nextProvider i18n={i18n}>
    <ClientOnly fallback={<div className="min-h-screen bg-background" />}><div className="contents" data-language-revision={version}>{children}</div></ClientOnly>
    {import.meta.env.DEV&&missing.length>0&&<div role="alert" className="fixed bottom-2 left-2 z-50 max-w-sm break-words border border-warning bg-background p-3 text-xs text-foreground">{t('language_missing',{keys:missing.join(', ')})}</div>}
  </I18nextProvider>;
}