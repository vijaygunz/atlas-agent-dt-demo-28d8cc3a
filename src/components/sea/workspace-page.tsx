import { useSearch, useNavigate } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { seaScope, SEA_PAGES, type SeaPage } from '@/data/sea-workspace';
import { EmptyState } from './standards';
import { SeaHourCapacity } from './hour-capacity';
import { SeaRolePipeline } from './role-pipeline';
export function SeaWorkspacePage({page}:{page:SeaPage}) {
 const {seaFilters={}}=useSearch({from:'/sea'}),navigate=useNavigate({from:'/sea'}),scope=seaScope(seaFilters);
 const label=SEA_PAGES.find(p=>p.slug===page)?.label??'SEA workspace';
 if(page==='capacity-bench'||page==='master-schedule')return <SeaHourCapacity/>;
 if(page==='pipeline-role-fill')return <SeaRolePipeline/>;
 return <EmptyState title={scope.people.length?`${label} — coming next`:'No matching people'} message={scope.people.length?'This module is not yet available. Your selected filters and saved sets remain ready.':'No people match these filters. Reset the filters or choose a different selection.'} action={!scope.people.length?<Button variant="outline" onClick={()=>void navigate({search:prev=>({...prev,seaFilters:{}}),replace:true})}>Reset filters</Button>:undefined}/>;
}
