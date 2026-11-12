import { createFileRoute,redirect } from '@tanstack/react-router';
import { SeaWorkspacePage } from '@/components/sea/workspace-page';
import { canAccessSeaPage } from '@/data/sea-workspace';
export const Route=createFileRoute('/sea/reports')({
 validateSearch:(s:Record<string,unknown>):{reportRange?:{from:string;to:string};reportId?:'utilisation'|'forecast-actual';reportDim?:'country'|'employee'|'project'}=>{let range=s['reportRange'];if(typeof range==='string'){try{range=JSON.parse(range);}catch{range=undefined;}}const r=range as {from?:unknown;to?:unknown}|undefined;return {...(typeof r?.from==='string'&&typeof r.to==='string'?{reportRange:{from:r.from,to:r.to}}:{}),...(s['reportId']==='forecast-actual'?{reportId:'forecast-actual' as const}:{}),...(s['reportDim']==='employee'||s['reportDim']==='project'?{reportDim:s['reportDim']}:{})};},
 beforeLoad:()=>{if(!canAccessSeaPage('reports'))throw redirect({to:'/sea/dashboard',replace:true});},
 head:()=>({meta:[{title:'Reports · Atlas SEA'},{name:'description',content:'SEA standard reports with drill-down, Excel/CSV export and scheduled runs.'},{property:'og:title',content:'Reports · Atlas SEA'},{property:'og:description',content:'SEA standard reports with drill-down, Excel/CSV export and scheduled runs.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component:()=><SeaWorkspacePage page="reports"/>,
});
