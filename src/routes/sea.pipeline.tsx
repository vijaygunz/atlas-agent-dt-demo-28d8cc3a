import { createFileRoute,redirect } from '@tanstack/react-router';
import { SeaWorkspacePage } from '@/components/sea/workspace-page';
import { canAccessSeaPage } from '@/data/sea-workspace';
export const Route=createFileRoute('/sea/pipeline')({
 beforeLoad:()=>{if(!canAccessSeaPage('pipeline'))throw redirect({to:'/sea/dashboard',replace:true});},
 head:()=>({meta:[{title:'Pipeline & Role fill · Atlas SEA'},{name:'description',content:'SEA engagements by win band, open roles and hour-based role fill.'},{property:'og:title',content:'Pipeline & Role fill · Atlas SEA'},{property:'og:description',content:'SEA engagements by win band, open roles and hour-based role fill.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component:()=><SeaWorkspacePage page="pipeline"/>,
});
