import { createFileRoute,redirect } from '@tanstack/react-router';
import { SeaWorkspacePage } from '@/components/sea/workspace-page';
import { canAccessSeaPage } from '@/data/sea-workspace';
import type { SeaSkillFilters } from '@/data/sea-skill-search';
export const Route=createFileRoute('/sea/skill-search')({
 validateSearch:(s:Record<string,unknown>):{skillQuery?:SeaSkillFilters}=>{let q=s['skillQuery'];if(typeof q==='string'){try{q=JSON.parse(q);}catch{return {};}}if(!q||typeof q!=='object')return {};const v=q as SeaSkillFilters;return Array.isArray(v.terms)&&typeof v.from==='string'&&typeof v.to==='string'?{skillQuery:v}:{};},
 beforeLoad:()=>{if(!canAccessSeaPage('skill-search'))throw redirect({to:'/sea/dashboard',replace:true});},
 head:()=>({meta:[{title:'Skill Search · Atlas SEA'},{name:'description',content:'Skill Search for the SEA central scheduling workspace.'},{property:'og:title',content:'Skill Search · Atlas SEA'},{property:'og:description',content:'Skill Search for the SEA central scheduling workspace.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component:()=><SeaWorkspacePage page="skill-search"/>,
});
