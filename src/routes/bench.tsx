import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { ArrowUpDown } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AppShell } from '@/components/layout/app-shell';
import { PersonLink } from '@/components/people/person-link';
import { BenchProposalCard } from '@/components/pm/bench-proposal-card';
import { DecisionLog } from '@/components/pm/decision-log';
import { MetricInfo } from '@/components/rm/dashboard-tiles';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { getFilteredPractitioners } from '@/data/selectors';
import { getBenchRows, benchAgeChart, getBenchTrend, type BenchSegment, type WorkAhead } from '@/data/bench';
import { useSessionVersion } from '@/data/store';
import { teamStore, stageOverrides } from '@/data/pursuit-holds';
import { useRequestVersion } from '@/data/request-store';
import { useRmViewing, rmScopeFilter } from '@/data/rm-viewing';
import { DEFINITIONS } from '@/data/definitions';
import { GRADE_KPI, getYtdUtilisation } from '@/data/practitioner-extras';
import { workforceSettings,getWorkforceSettings,saveWorkforceSettings } from '@/data/workforce-settings';
import { weekTooltip, displayWeek } from '@/data/calendar';

export const Route = createFileRoute('/bench')({
 component:BenchPage,
 head:()=>({meta:[{title:'Bench ageing & work ahead | Atlas Resourcing'},{name:'description',content:'Consecutive availability streaks, six-week work-ahead segments and dated bench headcount and FTE trends.'},{property:'og:title',content:'Bench ageing & work ahead | Atlas Resourcing'},{property:'og:description',content:'Book-scoped bench ageing, upcoming work and 26-week availability trends.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]})
});
const dateLabel=(date:string)=>new Date(date).toLocaleDateString('en-SG',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
function WhatsNext({work}:{work:WorkAhead[]}) {
 return <div className="min-w-64 space-y-2">{work.length?work.map(w=><div key={w.id} className="border-l-2 border-border pl-2"><div className="flex flex-wrap gap-2"><Badge variant={w.kind==='Confirmed'?'default':'secondary'} className="text-[10px]">{w.kind}</Badge><span className="text-xs tabular-nums text-muted-foreground">{w.probability===null?'Probability not rated':`${w.probability}%`}</span></div><p className="mt-1 text-xs font-medium">{w.title}</p><p className="text-xs text-muted-foreground">w/c {dateLabel(w.date)}{w.startWeek<0?' · in progress':''}</p></div>):<span className="text-muted-foreground">No work recorded</span>}</div>;
}
function BenchPage(){
 workforceSettings.useVersion();const settings=getWorkforceSettings();
 const viewing=useRmViewing();useSessionVersion();useRequestVersion();teamStore.useVersion();stageOverrides.useVersion();
 const [segment,setSegment]=useState('All');const [tab,setTab]=useState('people');const [onlyUnplanned,setOnlyUnplanned]=useState(false);
 const [sort,setSort]=useState<{key:'age'|'name'|'rm'|'offering'|'fte';desc:boolean}>({key:'age',desc:true});
 const people=getFilteredPractitioners(viewing.isRm?rmScopeFilter():undefined);
 const rows=getBenchRows(people);const eligible=rows.filter(r=>!onlyUnplanned||!r.bookingsPlanned);
 const shown=eligible.filter(r=>segment==='All'||r.segment===segment).sort((a,b)=>{const key=sort.key;const av=key==='age'?a.ageWeeks:key==='fte'?a.fte:key==='name'?a.practitioner.name:key==='rm'?a.practitioner.resourceManager:a.offeringName;const bv=key==='age'?b.ageWeeks:key==='fte'?b.fte:key==='name'?b.practitioner.name:key==='rm'?b.practitioner.resourceManager:b.offeringName;const result=typeof av==='number'&&typeof bv==='number'?av-bv:String(av).localeCompare(String(bv));return (sort.desc?-1:1)*result;});
 const trendPeople=onlyUnplanned||segment!=='All'?people.filter(p=>shown.some(r=>r.practitioner.id===p.id)):people;
 const trend=getBenchTrend(trendPeople);const bands=benchAgeChart(shown);
 const totalFte=shown.reduce((s,r)=>s+r.fte,0);
 const sortBy=(key:typeof sort.key)=>setSort({key,desc:sort.key===key?!sort.desc:key==='age'||key==='fte'});
 const sortHead=(label:string,key:typeof sort.key)=><Button variant="ghost" size="sm" className="h-auto px-0 text-xs" onClick={()=>sortBy(key)}>{label}<ArrowUpDown className="size-3" /></Button>;
 const segments:BenchSegment[]=['No work in sight','Work coming','Proposed only'];
 return <AppShell title="Bench" description="Availability ageing and upcoming work">
  <label className="mb-4 flex items-center gap-2 text-sm"><Switch aria-label="Include contractors in bench" checked={settings.benchContractors} onCheckedChange={benchContractors=>saveWorkforceSettings({benchContractors})}/>Include contractors in bench</label>
  <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
   <div className="flex flex-wrap gap-8"><div><p className="text-3xl font-semibold tabular-nums">{shown.length}</p><p className="text-xs text-muted-foreground">bench heads</p></div><div><p className="text-3xl font-semibold tabular-nums">{totalFte.toFixed(1)}</p><p className="text-xs text-muted-foreground">bench FTE this week</p></div><div><p className="text-3xl font-semibold tabular-nums">{shown.some(r=>r.historyLimited)?'≥':''}{shown.length?(shown.reduce((s,r)=>s+r.ageWeeks,0)/shown.length).toFixed(1):'0'}</p><p className="text-xs text-muted-foreground">average streak · weeks</p></div></div>
   <MetricInfo id="rm.bench" definition={DEFINITIONS.bench.definition}/>
  </div>
  <div className="mb-5 flex flex-wrap items-center justify-between gap-4"><Tabs value={segment} onValueChange={setSegment}><TabsList className="h-auto flex flex-wrap justify-start"><TabsTrigger value="All">All ({eligible.length})</TabsTrigger>{segments.map(s=><TabsTrigger value={s} key={s}>{s} ({eligible.filter(r=>r.segment===s).length})</TabsTrigger>)}</TabsList></Tabs><label className="flex items-center gap-2 text-sm"><Switch checked={onlyUnplanned} onCheckedChange={setOnlyUnplanned} aria-label="Show only people with no bookings planned"/>Show only people with no bookings planned</label></div>
  <p className="mb-5 text-xs text-muted-foreground">Showing {shown.length} of {rows.length} available people · Work ahead: next 6 weeks</p>
  <div className="grid min-w-0 gap-8 xl:grid-cols-[1fr_2fr]">
   <section className="min-w-0" aria-label="Bench age bands"><div className="mb-3 flex items-center justify-between"><h2 className="text-base font-semibold">Bench ageing</h2><MetricInfo id="rm.ageing" definition="Consecutive available weeks, including this week."/></div><ResponsiveContainer width="100%" height={240}><BarChart data={bands} margin={{left:-20,right:10,top:10,bottom:10}}><CartesianGrid stroke="var(--border)" vertical={false}/><XAxis dataKey="band" fontSize={11} tickLine={false}/><YAxis allowDecimals={false} fontSize={11}/><Tooltip contentStyle={{background:'var(--card)',border:'1px solid var(--border)',borderRadius:6}}/><Bar dataKey="heads" name="People" isAnimationActive={false} fill="var(--availability)" radius={[3,3,0,0]}/></BarChart></ResponsiveContainer></section>
   <section className="min-w-0" aria-label="Bench trend"><div className="mb-3 flex items-center justify-between"><h2 className="text-base font-semibold">Bench trend · 13 weeks back / 13 ahead</h2><MetricInfo id="rm.bench" definition={DEFINITIONS.bench.definition}/></div><ResponsiveContainer width="100%" height={240}><LineChart data={trend} margin={{left:-12,right:0,top:10,bottom:10}}><CartesianGrid stroke="var(--border)" vertical={false}/><XAxis dataKey="label" fontSize={10} interval={4} tickLine={false}/><YAxis yAxisId="heads" allowDecimals={false} fontSize={11}/><YAxis yAxisId="fte" orientation="right" fontSize={11}/><Tooltip contentStyle={{background:'var(--card)',border:'1px solid var(--border)',borderRadius:6}} labelFormatter={(_,payload)=>{const row=payload[0]?.payload;return row?`w/c ${dateLabel(row.date)} · ${row.period}`:'';}}/><Legend wrapperStyle={{fontSize:12}}/><ReferenceLine x={trend[13]?.label ?? ""} yAxisId="heads" stroke="var(--muted-foreground)" strokeDasharray="4 4" label={{value:'This week',fill:'var(--muted-foreground)',fontSize:10}}/><Line yAxisId="heads" dataKey="heads" name="Bench heads (left)" stroke="var(--availability)" strokeWidth={2} dot={false} isAnimationActive={false}/><Line yAxisId="fte" dataKey="fte" name="Bench FTE (right)" stroke="var(--primary)" strokeWidth={2} dot={false} isAnimationActive={false}/></LineChart></ResponsiveContainer><p className="text-xs text-muted-foreground">History reconstructed from recorded bookings and leave; future weeks reflect planned capacity, not probability-weighted proposals.{segment!=='All'||onlyUnplanned?' Trend follows the selected people.':''}</p></section>
  </div>
  <section className="mt-8 border-t border-border pt-5"><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><Tabs value={tab} onValueChange={setTab}><TabsList><TabsTrigger value="people">People ({shown.length})</TabsTrigger><TabsTrigger value="streak">Streak list ({shown.length})</TabsTrigger><TabsTrigger value="proposals">Atlas proposals ({shown.filter(r=>r.work.some(w=>w.kind==='Bench proposal')).length})</TabsTrigger></TabsList></Tabs><Button variant="link" asChild className="h-auto p-0"><Link to="/definitions">Definitions</Link></Button></div>
  {tab==='proposals'?<div className="space-y-4">{shown.filter(r=>r.work.some(w=>w.kind==='Bench proposal')).map((r,i)=><div key={r.practitioner.id}><BenchProposalCard entry={r} index={people.findIndex(p=>p.id===r.practitioner.id)}/><div className="mt-2 border-l-2 border-border pl-4"><p className="mb-2 text-sm font-semibold">What’s next</p><WhatsNext work={r.work}/></div></div>)}{!shown.some(r=>r.work.some(w=>w.kind==='Bench proposal'))&&<p className="py-8 text-center text-sm text-muted-foreground">No open Bench Agent proposals in this view.</p>}</div>:<div className="overflow-x-auto"><table className="w-full min-w-[900px] text-sm"><thead><tr className="border-b border-border text-left text-muted-foreground"><th className="py-2 pr-4" aria-sort={sort.key==='name'?(sort.desc?'descending':'ascending'):'none'}>{sortHead('Person','name')}</th><th className="pr-4">{sortHead('Available streak','age')}</th><th className="pr-4">{sortHead('RM','rm')}</th><th className="pr-4">{sortHead('Offering','offering')}</th>{tab==='people'&&<th className="pr-4">YTD / target</th>}<th className="pr-4">{sortHead('Free FTE','fte')}</th><th className="min-w-64 py-2">What’s next</th></tr></thead><tbody>{shown.map((r,i)=><tr key={r.practitioner.id} className="border-b border-border align-top"><td className="py-4 pr-4"><p className="font-medium">{tab==='streak'&&<span className="mr-2 text-muted-foreground">{i+1}.</span>}<PersonLink id={r.practitioner.id} from="bench">{r.practitioner.name}</PersonLink></p><p className="mt-1 text-xs text-muted-foreground">{r.practitioner.grade} · {r.practitioner.country}</p><Badge className="mt-2 text-[10px]" variant="secondary">{r.segment}</Badge></td><td className="py-4 pr-4"><p className="font-medium tabular-nums">{r.ageWeeks}{r.historyLimited?'+':''} {r.ageWeeks===1?'week':'weeks'}</p><p className="mt-1 text-xs text-muted-foreground">{r.historyLimited?'available since at least':'on bench since'} w/c {r.since?dateLabel(r.since):'—'}</p></td><td className="py-4 pr-4">{r.practitioner.resourceManager}</td><td className="py-4 pr-4">{r.offeringName}</td>{tab==='people'&&<td className="py-4 pr-4 tabular-nums">{getYtdUtilisation(r.practitioner)}% / {GRADE_KPI[r.practitioner.grade]}%</td>}<td className="py-4 pr-4 tabular-nums">{r.fte.toFixed(1)}</td><td className="py-4"><WhatsNext work={r.work}/></td></tr>)}</tbody></table>{!shown.length&&<p role="status" className="py-12 text-center text-sm text-muted-foreground">No available people match this segment and filters.</p>}</div>}
  </section>
  {!viewing.isRm&&<div className="mt-6"><DecisionLog/></div>}
 </AppShell>;
}
