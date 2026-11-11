import { useSearch, useNavigate } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { seaScope, SEA_PAGES, type SeaPage } from '@/data/sea-workspace';
import { EmptyState } from './standards';
import { SeaCapacityBench } from './capacity-bench';
import { SeaOverview } from './overview';
import { SeaLeakage } from './leakage';
import { SeaSkillSearch } from './skill-search';
import { SeaPipeline } from './pipeline';
import { SeaScheduleUpload } from './schedule-upload';
import { SeaMasterGrid } from './master-grid';
import { SeaAlertsDashboard } from './alerts-dashboard';
import { SeaUploadHistory } from './upload-results';
import { seaImportBatches } from '@/data/sea-upload-apply';
export function SeaWorkspacePage({page}:{page:SeaPage}) {
 seaImportBatches.useVersion();
 const {seaFilters={}}=useSearch({from:'/sea'}),navigate=useNavigate({from:'/sea'}),scope=seaScope(seaFilters);
 const label=SEA_PAGES.find(p=>p.slug===page)?.label??'SEA workspace';
 if(page==='master-schedule')return <SeaMasterGrid/>;
 if(page==='capacity-bench')return <SeaCapacityBench/>;
 if(page==='dashboard')return <SeaAlertsDashboard/>;
 if(page==='data')return <section className="space-y-4"><h2 className="font-semibold">Uploads</h2><div className="flex flex-wrap gap-2"><SeaScheduleUpload/><SeaScheduleUpload kind="roles"/></div><SeaUploadHistory/></section>;
 if(page==='pipeline')return <SeaPipeline/>;
 if(page==='skill-search')return <SeaSkillSearch/>;
 if(page==='overview')return <SeaOverview/>;
 if(page==='utilisation-leakage')return <SeaLeakage/>;
 return <EmptyState title={scope.people.length?`${label} — coming next`:'No matching people'} message={scope.people.length?'This module is not yet available. Your selected filters and saved sets remain ready.':'No people match these filters. Reset the filters or choose a different selection.'} action={!scope.people.length?<Button variant="outline" onClick={()=>void navigate({search:prev=>({...prev,seaFilters:{}}),replace:true})}>Reset filters</Button>:undefined}/>;
}
