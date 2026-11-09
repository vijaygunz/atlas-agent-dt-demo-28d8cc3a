import { createFileRoute,redirect } from '@tanstack/react-router';
import { SeaWorkspacePage } from '@/components/sea/workspace-page';
import { canAccessSeaPage } from '@/data/sea-workspace';
export const Route=createFileRoute('/sea/capacity-bench')({
 beforeLoad:()=>{if(!canAccessSeaPage('capacity-bench'))throw redirect({to:'/sea/dashboard',replace:true});},
 head:()=>({meta:[{title:'Capacity & Bench · Atlas SEA'},{name:'description',content:'Capacity & Bench for the SEA central scheduling workspace.'},{property:'og:title',content:'Capacity & Bench · Atlas SEA'},{property:'og:description',content:'Capacity & Bench for the SEA central scheduling workspace.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component:()=><SeaWorkspacePage page="capacity-bench"/>,
});
