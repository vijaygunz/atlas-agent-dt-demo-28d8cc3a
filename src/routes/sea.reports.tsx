import { createFileRoute,redirect } from '@tanstack/react-router';
import { SeaWorkspacePage } from '@/components/sea/workspace-page';
import { canAccessSeaPage } from '@/data/sea-workspace';
export const Route=createFileRoute('/sea/reports')({
 beforeLoad:()=>{if(!canAccessSeaPage('reports'))throw redirect({to:'/sea/dashboard',replace:true});},
 head:()=>({meta:[{title:'Reports · Atlas SEA'},{name:'description',content:'SEA standard reports with drill-down, Excel/CSV export and scheduled runs.'},{property:'og:title',content:'Reports · Atlas SEA'},{property:'og:description',content:'SEA standard reports with drill-down, Excel/CSV export and scheduled runs.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component:()=><SeaWorkspacePage page="reports"/>,
});
