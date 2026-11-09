import { createFileRoute,redirect } from '@tanstack/react-router';
import { SeaWorkspacePage } from '@/components/sea/workspace-page';
import { canAccessSeaPage } from '@/data/sea-workspace';
export const Route=createFileRoute('/sea/utilisation-leakage')({
 beforeLoad:()=>{if(!canAccessSeaPage('utilisation-leakage'))throw redirect({to:'/sea/dashboard',replace:true});},
 head:()=>({meta:[{title:'Utilisation Leakage · Atlas SEA'},{name:'description',content:'Utilisation Leakage for the SEA central scheduling workspace.'},{property:'og:title',content:'Utilisation Leakage · Atlas SEA'},{property:'og:description',content:'Utilisation Leakage for the SEA central scheduling workspace.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component:()=><SeaWorkspacePage page="utilisation-leakage"/>,
});
