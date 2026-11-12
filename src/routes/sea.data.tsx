import { createFileRoute,redirect } from '@tanstack/react-router';
import { SeaWorkspacePage } from '@/components/sea/workspace-page';
import { canAccessSeaPage } from '@/data/sea-workspace';
export const Route=createFileRoute('/sea/data')({
 beforeLoad:()=>{if(!canAccessSeaPage('data'))throw redirect({to:'/sea/dashboard',replace:true});},
 head:()=>({meta:[{title:'Data uploads and refresh · Atlas SEA'},{name:'description',content:'SEA source uploads, validation, reversible import history, refresh status and reporting datasets.'},{property:'og:title',content:'Data uploads and refresh · Atlas SEA'},{property:'og:description',content:'SEA source uploads, validation, reversible import history, refresh status and reporting datasets.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component:()=><SeaWorkspacePage page="data"/>,
});
