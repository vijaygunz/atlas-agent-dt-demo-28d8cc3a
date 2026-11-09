import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';
import { useEffect } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { SEA_PAGES, parseSeaFilters, type SeaFilters } from '@/data/sea-workspace';
import { getPersona, landingForProfile, useSession } from '@/data/session';
export const Route=createFileRoute('/sea')({
 ssr:false,
 validateSearch:(search:Record<string,unknown>):{seaFilters?:SeaFilters}=>search.seaFilters===undefined?{}:{seaFilters:parseSeaFilters(search.seaFilters)},
 search:{middlewares:[({search,next})=>{let filters=search.seaFilters;if(filters===undefined&&typeof window!=='undefined'){try{filters=parseSeaFilters(JSON.parse(sessionStorage.getItem('atlas-sea-active-filters')??'{}'));}catch{filters={};}}return next({...search,seaFilters:filters??{}});}]},
 beforeLoad:({location})=>{const viewer=getPersona();if(!viewer?.profileId?.startsWith('sea-'))throw redirect({to:viewer?'/dashboard':'/',replace:true});if(!location.pathname.startsWith('/sea/'))throw redirect({to:landingForProfile(viewer.profileId),replace:true});},
 component:SeaLayout,
});
function SeaLayout(){const {seaFilters={}}=Route.useSearch(),session=useSession();useEffect(()=>{try{sessionStorage.setItem('atlas-sea-active-filters',JSON.stringify(seaFilters));}catch{/* URL still works. */}},[JSON.stringify(seaFilters)]);const path=typeof window==='undefined'?'dashboard':window.location.pathname.split('/')[2];const label=SEA_PAGES.find(p=>p.slug===path)?.label??'SEA workspace';return <AppShell title={label} description={session?.context??'SEA central scheduling team'}><Outlet/></AppShell>;}