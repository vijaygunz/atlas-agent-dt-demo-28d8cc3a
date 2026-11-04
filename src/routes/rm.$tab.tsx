import { createFileRoute,notFound } from '@tanstack/react-router';
import { useState } from 'react';
import { LineChart,Line,XAxis,YAxis,Tooltip,Legend,ResponsiveContainer } from 'recharts';
import { AppShell } from '@/components/layout/app-shell';
import { AvailabilityRoster } from '@/components/rm/availability-roster';
import { WorkforceTabs } from '@/components/rm/workforce-tabs';
import { EmployeePrivacyNote,RM_REPORT_TABS } from '@/components/rm/report-navigation';
import { PersonLink } from '@/components/people/person-link';
import { Button } from '@/components/ui/button';
import { useRmViewing } from '@/data/rm-viewing';
import { getBenchRows,getBenchTrend } from '@/data/bench';
import { commencingLabel,weekTooltip } from '@/data/calendar';

export const Route=createFileRoute('/rm/$tab')({
 loader:({params})=>{const entry=RM_REPORT_TABS.find(([tab])=>tab===params.tab);if(!entry)throw notFound();return {title:entry[1]};},
 head:({loaderData})=>{const title=`${loaderData?.title??'RM reports'} · Atlas Resourcing`;const description=`Book-scoped ${loaderData?.title??'workforce reports'} with shared Resource Manager filters.`;return {meta:[{title},{name:'description',content:description},{property:'og:title',content:title},{property:'og:description',content:description},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]};},
 component:RmReport,
});
function RmReport(){
 const {tab}=Route.useParams(),{title}=Route.useLoaderData(),v=useRmViewing();
 const [longest,setLongest]=useState(true);
 const employee=['availability','streaks','leavers','checks','refresh'].includes(tab);
 const placeholder=['partner','summary','location-level'].includes(tab);
 const streaks=tab==='streaks'?getBenchRows(v.people).sort((a,b)=>longest?b.ageWeeks-a.ageWeeks||a.practitioner.name.localeCompare(b.practitioner.name):a.practitioner.name.localeCompare(b.practitioner.name)):[];
 return <AppShell title={title} description="Resource Manager reports"><div className="min-w-0">{employee&&<EmployeePrivacyNote/>}
 {placeholder&&<section className="border-b border-border py-8"><h2 className="font-semibold">{title}</h2><p className="mt-2 text-sm text-muted-foreground">Coming next · {v.people.length} people in the current filtered view.</p></section>}
 {tab==='availability'&&<AvailabilityRoster people={v.people}/>}
 {['leavers','checks','refresh'].includes(tab)&&<WorkforceTabs people={v.people} activeTab={tab as 'leavers'|'checks'|'refresh'}/>}
 {tab==='weekly-trend'&&<section className="space-y-3"><h2 className="font-semibold">Bench heads and bench FTE</h2><p className="text-xs text-muted-foreground">Last 13 weeks: reconstructed from work and leave · Next 13 weeks: planned</p><div className="h-80 w-full"><ResponsiveContainer width="100%" height="100%"><LineChart data={getBenchTrend(v.people)} margin={{left:8,right:24,bottom:25}}><XAxis dataKey="label" tick={{fontSize:10}}/><YAxis yAxisId="heads"/><YAxis yAxisId="fte" orientation="right"/><Tooltip labelFormatter={(_,payload)=>weekTooltip(Number(payload[0]?.payload.week??0))}/><Legend/><Line yAxisId="heads" dataKey="heads" name="Bench heads" stroke="var(--primary)" dot={false}/><Line yAxisId="fte" dataKey="fte" name="Bench FTE" stroke="var(--availability)" dot={false}/></LineChart></ResponsiveContainer></div></section>}
 {tab==='streaks'&&<section className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Availability streaks · {streaks.length} people</h2><Button variant="outline" size="sm" onClick={()=>setLongest(!longest)}>{longest?'Longest streak first':'Name A–Z'}</Button></div><div className="max-h-[600px] overflow-auto"><table className="w-full min-w-[900px] text-sm"><thead className="sticky top-0 bg-background text-left text-xs text-muted-foreground"><tr><th className="py-3">Person</th><th>On bench since</th><th>Weeks</th><th>Resource Manager</th><th>Offering</th><th>What’s next</th></tr></thead><tbody>{streaks.map(r=><tr key={r.practitioner.id} className="border-b border-border"><td className="py-3 pr-4"><PersonLink id={r.practitioner.id} from="bench">{r.practitioner.name}</PersonLink></td><td>{r.since?commencingLabel(r.since):'—'}</td><td>{r.ageWeeks}{r.historyLimited?'+':''}</td><td>{r.practitioner.resourceManager}</td><td>{r.offeringName}</td><td className="max-w-80 py-3 text-xs">{r.work.length?r.work.map(w=><div key={`${w.kind}-${w.id}`}>{w.kind} · {w.title} · {commencingLabel(w.date)} · {w.probability===null?'Probability not rated':`${w.probability}%`}</div>):'No work in sight'}</td></tr>)}</tbody></table></div>{!streaks.length&&<p role="status" className="text-sm text-muted-foreground">No available people in this filtered view.</p>}</section>}
 </div></AppShell>;
}