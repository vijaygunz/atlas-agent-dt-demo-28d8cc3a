import { createFileRoute,redirect } from '@tanstack/react-router';
import { SeaWorkspacePage } from '@/components/sea/workspace-page';
import { canAccessSeaPage } from '@/data/sea-workspace';
export const Route=createFileRoute('/sea/master-schedule')({
 beforeLoad:()=>{if(!canAccessSeaPage('master-schedule'))throw redirect({to:'/sea/dashboard',replace:true});},
 head:()=>({meta:[{title:'Master Schedule · Atlas SEA'},{name:'description',content:'Master Schedule for the SEA central scheduling workspace.'},{property:'og:title',content:'Master Schedule · Atlas SEA'},{property:'og:description',content:'Master Schedule for the SEA central scheduling workspace.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component:()=><SeaWorkspacePage page="master-schedule"/>,
});
