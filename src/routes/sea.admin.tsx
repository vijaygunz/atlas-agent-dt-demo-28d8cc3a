import { createFileRoute,redirect } from '@tanstack/react-router';
import { SeaAdminPage } from '@/components/sea/admin-page';
import { canAccessSeaPage } from '@/data/sea-workspace';
export const Route=createFileRoute('/sea/admin')({
 beforeLoad:()=>{if(!canAccessSeaPage('admin'))throw redirect({to:'/sea/dashboard',replace:true});},
 head:()=>({meta:[{title:'Admin · Atlas SEA'},{name:'description',content:'Admin for the SEA central scheduling workspace.'},{property:'og:title',content:'Admin · Atlas SEA'},{property:'og:description',content:'Admin for the SEA central scheduling workspace.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component:()=><SeaAdminPage/>,
});
