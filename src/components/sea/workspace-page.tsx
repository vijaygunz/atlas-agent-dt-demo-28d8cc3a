import { useSearch, useNavigate } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { seaScope, SEA_PAGES, type SeaPage } from '@/data/sea-workspace';
import { EmptyState } from './standards';
import { SeaHourCapacity } from './hour-capacity';
import { SeaRolePipeline } from './role-pipeline';
import { SeaScheduleUpload } from './schedule-upload';
import { SeaMasterGrid } from './master-grid';
import { SeaMassUpdate } from './mass-update';
import { SeaUploadHistory } from './upload-results';
import { getSeaAlerts } from '@/data/sea-alerts';
import { seaImportBatches } from '@/data/sea-upload-apply';
export function SeaWorkspacePage({page}:{page:SeaPage}) {
 seaImportBatches.useVersion();
 const {seaFilters={}}=useSearch({from:'/sea'}),navigate=useNavigate({from:'/sea'}),scope=seaScope(seaFilters);
 const label=SEA_PAGES.find(p=>p.slug===page)?.label??'SEA workspace';
 if(page==='master-schedule')return <SeaMasterGrid/>;
 if(page==='capacity-bench')return <SeaHourCapacity/>;
 if(page==='dashboard')return <section className="space-y-4"><div className="flex flex-wrap justify-end gap-2"><SeaMassUpdate/><SeaScheduleUpload/></div><h2 className="font-semibold">Alerts</h2><div className="max-h-[65vh] overflow-auto">{getSeaAlerts(p=>scope.people.some(person=>person.id===p.id)).map(a=><article key={a.id} className="border-b border-border py-3 text-sm"><strong>{a.severity} · {a.kind}</strong><p>{a.text}</p><p className="text-xs text-muted-foreground">{a.action}</p></article>)}</div></section>;
 if(page==='data')return <section className="space-y-4"><h2 className="font-semibold">Uploads</h2><div className="flex flex-wrap gap-2"><SeaScheduleUpload/><SeaScheduleUpload kind="roles"/></div><SeaUploadHistory/></section>;
 if(page==='pipeline-role-fill')return <><div className="mb-4 flex justify-end"><SeaScheduleUpload kind="roles"/></div><SeaRolePipeline/></>;
 return <EmptyState title={scope.people.length?`${label} — coming next`:'No matching people'} message={scope.people.length?'This module is not yet available. Your selected filters and saved sets remain ready.':'No people match these filters. Reset the filters or choose a different selection.'} action={!scope.people.length?<Button variant="outline" onClick={()=>void navigate({search:prev=>({...prev,seaFilters:{}}),replace:true})}>Reset filters</Button>:undefined}/>;
}
