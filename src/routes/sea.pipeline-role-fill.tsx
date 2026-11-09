import { createFileRoute,redirect } from '@tanstack/react-router';
import { SeaWorkspacePage } from '@/components/sea/workspace-page';
import { canAccessSeaPage } from '@/data/sea-workspace';
export const Route=createFileRoute('/sea/pipeline-role-fill')({
 beforeLoad:()=>{if(!canAccessSeaPage('pipeline-role-fill'))throw redirect({to:'/sea/dashboard',replace:true});},
 head:()=>({meta:[{title:'Pipeline & Role fill · Atlas SEA'},{name:'description',content:'Pipeline & Role fill for the SEA central scheduling workspace.'},{property:'og:title',content:'Pipeline & Role fill · Atlas SEA'},{property:'og:description',content:'Pipeline & Role fill for the SEA central scheduling workspace.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component:()=><SeaWorkspacePage page="pipeline-role-fill"/>,
});
