import { createFileRoute, redirect } from '@tanstack/react-router';
import { personSnapshot } from '@/data/sea-quick-ask';
import { resolveSeaNames } from '@/data/sea-ask';
import { canAccessSeaPage } from '@/data/sea-workspace';
import { PersonSnapshotCard } from '@/components/sea/quick-enquiries';
export const Route=createFileRoute('/sea/people/$id')({
 beforeLoad:()=>{if(!canAccessSeaPage('master-schedule'))throw redirect({to:'/sea/dashboard'});},
 head:()=>({meta:[{title:'Person profile · Atlas SEA'},{name:'description',content:'SEA person schedule, skills, utilisation and availability.'},{property:'og:title',content:'Person profile · Atlas SEA'},{property:'og:description',content:'SEA person schedule, skills, utilisation and availability.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component:Profile,
});
function Profile(){const {id}=Route.useParams(),navigate=Route.useNavigate(),s=personSnapshot(id);return <main className="mx-auto max-w-4xl p-4"><h1 className="text-xl font-semibold">Person profile</h1>{s?<PersonSnapshotCard snapshot={s} summary={resolveSeaNames(s.summary)} onClose={()=>{}} onFindRole={()=>void navigate({to:'/sea/pipeline',search:{seaFilters:{level:[s.person.levelBand],country:[s.person.country]}}})}/>:<p>Person not found.</p>}</main>;}