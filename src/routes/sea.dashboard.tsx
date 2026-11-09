import { createFileRoute,redirect } from '@tanstack/react-router';
import { SeaWorkspacePage } from '@/components/sea/workspace-page';
import { canAccessSeaPage } from '@/data/sea-workspace';
export const Route=createFileRoute('/sea/dashboard')({
 beforeLoad:()=>{if(!canAccessSeaPage('dashboard'))throw redirect({to:'/sea/dashboard',replace:true});},
 head:()=>({meta:[{title:'Dashboard & Alerts · Atlas SEA'},{name:'description',content:'Dashboard & Alerts for the SEA central scheduling workspace.'},{property:'og:title',content:'Dashboard & Alerts · Atlas SEA'},{property:'og:description',content:'Dashboard & Alerts for the SEA central scheduling workspace.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component:()=><SeaWorkspacePage page="dashboard"/>,
});
