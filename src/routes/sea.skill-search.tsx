import { createFileRoute,redirect } from '@tanstack/react-router';
import { SeaWorkspacePage } from '@/components/sea/workspace-page';
import { canAccessSeaPage } from '@/data/sea-workspace';
export const Route=createFileRoute('/sea/skill-search')({
 beforeLoad:()=>{if(!canAccessSeaPage('skill-search'))throw redirect({to:'/sea/dashboard',replace:true});},
 head:()=>({meta:[{title:'Skill Search · Atlas SEA'},{name:'description',content:'Skill Search for the SEA central scheduling workspace.'},{property:'og:title',content:'Skill Search · Atlas SEA'},{property:'og:description',content:'Skill Search for the SEA central scheduling workspace.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component:()=><SeaWorkspacePage page="skill-search"/>,
});
