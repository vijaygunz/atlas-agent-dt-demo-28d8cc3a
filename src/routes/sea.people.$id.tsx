import { createFileRoute, redirect, useLocation } from '@tanstack/react-router';
import { personSnapshot } from '@/data/sea-quick-ask';
import { resolveSeaNames } from '@/data/sea-ask';
import { canAccessSeaPage } from '@/data/sea-workspace';
import { PersonSnapshotCard } from '@/components/sea/quick-enquiries';
import { useEffect } from 'react';
import { SeaCvProfile } from '@/components/sea/cv-profile';
import { isSeaCvPerson, logSeaProfileView } from '@/data/sea-cv';
import { LoadingState, EmptyState } from '@/components/sea/standards';
import { seaSourceRows } from '@/data/sea-source-store';
import { seaBookingEdits } from '@/data/sea-history-store';
import { seaSettingsStore } from '@/data/sea-settings';
import { seaDayLeave, seaHoursProfiles } from '@/data/sea-bookings';
import { seaRemarkEdits } from '@/data/sea-capacity-bench';
import { seaActualEdits } from '@/data/sea-history';
export const Route=createFileRoute('/sea/people/$id')({
 beforeLoad:()=>{if(!canAccessSeaPage('master-schedule'))throw redirect({to:'/sea/dashboard'});},
 head:()=>({meta:[{title:'Practitioner CV & profile · Atlas SEA'},{name:'description',content:'Fictional SEA consulting experience, skills, qualifications and a 12-week schedule.'},{property:'og:title',content:'Practitioner CV & profile · Atlas SEA'},{property:'og:description',content:'SEA consulting experience, qualifications and schedule, with downloadable CV.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 pendingComponent:LoadingState,
 component:Profile,
});
function Profile(){seaSourceRows.useVersion();seaBookingEdits.useVersion();seaSettingsStore.useVersion();seaDayLeave.useVersion();seaHoursProfiles.useVersion();seaRemarkEdits.useVersion();seaActualEdits.useVersion();const hash=useLocation({select:location=>location.hash});const {id}=Route.useParams(),navigate=Route.useNavigate(),s=personSnapshot(id);useEffect(()=>{if(s)logSeaProfileView(id);},[id,!!s]);if(!s)return <EmptyState title="Person not found" message="This employee is not in the current SEA dataset."/>;return (isSeaCvPerson(id)||hash.startsWith('project-'))?<SeaCvProfile snapshot={s}/>:<section className="mx-auto max-w-4xl p-4"><h1 className="text-xl font-semibold">Person profile</h1><PersonSnapshotCard snapshot={s} summary={resolveSeaNames(s.summary)} onClose={()=>{}} onFindRole={()=>void navigate({to:'/sea/pipeline',search:{seaFilters:{level:[s.person.levelBand],country:[s.person.country]}}})}/></section>;}