import { createFileRoute,redirect } from '@tanstack/react-router';
import { SeaWorkspacePage } from '@/components/sea/workspace-page';
import { canAccessSeaPage } from '@/data/sea-workspace';
export const Route=createFileRoute('/sea/data')({
 beforeLoad:()=>{if(!canAccessSeaPage('data'))throw redirect({to:'/sea/dashboard',replace:true});},
 head:()=>({meta:[{title:'Data · Atlas SEA'},{name:'description',content:'Data for the SEA central scheduling workspace.'},{property:'og:title',content:'Data · Atlas SEA'},{property:'og:description',content:'Data for the SEA central scheduling workspace.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component:()=><SeaWorkspacePage page="data"/>,
});
