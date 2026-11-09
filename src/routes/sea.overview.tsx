import { createFileRoute,redirect } from '@tanstack/react-router';
import { SeaWorkspacePage } from '@/components/sea/workspace-page';
import { canAccessSeaPage } from '@/data/sea-workspace';
export const Route=createFileRoute('/sea/overview')({
 beforeLoad:()=>{if(!canAccessSeaPage('overview'))throw redirect({to:'/sea/dashboard',replace:true});},
 head:()=>({meta:[{title:'SEA overview · Atlas SEA'},{name:'description',content:'SEA overview for the SEA central scheduling workspace.'},{property:'og:title',content:'SEA overview · Atlas SEA'},{property:'og:description',content:'SEA overview for the SEA central scheduling workspace.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component:()=><SeaWorkspacePage page="overview"/>,
});
