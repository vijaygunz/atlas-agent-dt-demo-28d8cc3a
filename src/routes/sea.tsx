import { createFileRoute, Outlet, redirect, retainSearchParams, useRouterState } from '@tanstack/react-router';
import { useEffect } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { SEA_PAGES, parseSeaFilters, type SeaFilters } from '@/data/sea-workspace';
import { getPersona, landingForProfile, useSession } from '@/data/session';
import { PageHeader, ExportMenu, ShortcutSheet, LoadingState, ErrorPanel } from '@/components/sea/standards';
import { seaScope, seaOffering } from '@/data/sea-workspace';
import { seaSettingsStore } from '@/data/sea-settings';
import { SeaWalkthrough } from '@/components/sea/walkthrough';
import { SeaScreenBoundary } from '@/components/sea/screen-boundary';
import { SeaMetricDefinitions } from '@/components/sea/metric-definitions';
import { seaImportBatches } from '@/data/sea-upload-apply';
import { seaSourceBatches } from '@/data/sea-source-upload';
import { seaSourceRows } from '@/data/sea-source-store';
export const Route=createFileRoute('/sea')({
 ssr:false,
 validateSearch:(search:Record<string,unknown>):{seaFilters?:SeaFilters}=>search['seaFilters']===undefined?{}:{seaFilters:parseSeaFilters(search['seaFilters'])},
 search:{middlewares:[retainSearchParams(['seaFilters'])]},
 beforeLoad:({location})=>{const viewer=getPersona();if(!viewer?.profileId?.startsWith('sea-'))throw redirect({to:viewer?'/dashboard':'/',replace:true});if(!location.pathname.startsWith('/sea/'))throw redirect({to:landingForProfile(viewer.profileId),replace:true});},
 component:SeaLayout,
 pendingComponent:LoadingState,
 errorComponent:({reset})=><ErrorPanel what="This SEA page could not load." where="The current workspace view is unavailable." fix="Try loading the view again. Your saved filters and settings are unchanged." onRetry={reset}/>,
});
function SeaLayout(){const {seaFilters={}}=Route.useSearch(),session=useSession();seaSettingsStore.useVersion();seaSourceRows.useVersion();seaImportBatches.useVersion();seaSourceBatches.useVersion();useEffect(()=>{try{sessionStorage.setItem('atlas-sea-active-filters',JSON.stringify(seaFilters));}catch{/* URL still works. */}},[JSON.stringify(seaFilters)]);const path=useRouterState({select:s=>s.location.pathname.split('/')[2]});const label=SEA_PAGES.find(p=>p.slug===path)?.label??'SEA workspace';const scope=seaScope(seaFilters);const sourceTimes=[...seaImportBatches.all().map(b=>b.time),...seaSourceBatches.all().filter(b=>b.status==='Applied'||b.status==='Warnings').map(b=>b.time)];const refreshed=sourceTimes.length?new Date(Math.max(...sourceTimes)).toISOString():undefined;return <AppShell title={label} description={session?.context??'SEA central scheduling team'}><PageHeader title={label} purpose={session?.context??'SEA central scheduling team'} {...(refreshed?{lastRefreshed:refreshed}:{})} actions={<><ExportMenu label="Export filtered people" rows={scope.people} filename={`atlas-sea-${path}`} columns={[{label:'Employee ID',value:p=>p.id},{label:'Name',value:p=>p.name},{label:'Country',value:p=>p.homeCountry},{label:'Level',value:p=>p.levelBand},{label:'Offering',value:p=>seaOffering(p.offeringId)},{label:'Contracted FTE',value:p=>p.contractedFte}]}/><ShortcutSheet/></>}/><SeaWalkthrough/><SeaMetricDefinitions page={path??'data'}/><SeaScreenBoundary key={path} page={label}><div className="space-y-6"><Outlet/></div></SeaScreenBoundary></AppShell>;}