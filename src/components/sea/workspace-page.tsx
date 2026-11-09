import { useState } from 'react';
import { useSearch } from '@tanstack/react-router';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { seaScope, seaOffering, seaBookingBand, type SeaPage } from '@/data/sea-workspace';
import { getRegionProfile } from '@/config/regions';
import { seaSettingsStore } from '@/data/sea-settings';
import { weekAt } from '@/data/calendar';
import { formatNumber } from '@/locales/i18n';

export function SeaWorkspacePage({page}:{page:SeaPage}){
 const {seaFilters={}}=useSearch({from:'/sea'});seaSettingsStore.useVersion();
 const scope=seaScope(seaFilters),profile=getRegionProfile('SEA'),[query,setQuery]=useState('');
 const hours=new Map<string,number>();scope.bookings.filter(a=>a.startWeek<=0&&a.endWeek>=0).forEach(a=>hours.set(a.practitionerId,(hours.get(a.practitionerId)??0)+(a.hoursPerWeek??0)));
 const benched=scope.people.filter(p=>!(hours.get(p.id)??0)),alerts=scope.people.filter(p=>(hours.get(p.id)??0)>profile.overallocationHours);
 const kpis=[['People',scope.people.length],['Engagements',scope.engagements.length],['On bench now',benched.length],['Over-allocation alerts',alerts.length]] as const;
 const titleRow=(cells:string[])=><thead className="sticky top-0 bg-muted"><tr>{cells.map(c=><th key={c} className="whitespace-nowrap px-3 py-2 text-left text-xs font-medium">{c}</th>)}</tr></thead>;
 const peopleTable=(list:typeof scope.people)=><div className="max-h-[60vh] overflow-auto border-y border-border"><table className="w-full text-xs">{titleRow(['Employee','Country','Level','Offering','FTE','Booked hours this week'])}<tbody>{list.slice(0,200).map(p=><tr key={p.id} className="border-t border-border"><td className="px-3 py-2"><span className="block font-medium">{p.name}</span><span className="text-muted-foreground">{p.id}</span></td><td className="px-3 py-2">{p.homeCountry}</td><td className="px-3 py-2">{p.levelBand}</td><td className="px-3 py-2">{seaOffering(p.offeringId)}</td><td className="px-3 py-2">{formatNumber(p.contractedFte)}</td><td className="px-3 py-2">{formatNumber(hours.get(p.id)??0)}</td></tr>)}</tbody></table>{list.length>200&&<p className="p-3 text-xs text-muted-foreground">First 200 of {formatNumber(list.length)} people</p>}</div>;
 if(!scope.people.length)return <p role="status" className="py-12 text-center text-sm text-muted-foreground">No people match the current filters.</p>;
 return <div className="space-y-5">
  <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{kpis.map(([label,value])=><div key={label} className="border-b-2 border-primary py-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-semibold">{formatNumber(value)}</p></div>)}</div>
  {(page==='dashboard'||page==='overview'||page==='reports')&&<>
    <div className="flex items-center justify-between"><h2 className="font-semibold">{page==='dashboard'?'Alerts':'Country overview'}</h2><span className="text-xs text-muted-foreground">{profile.forecastWeeks} weeks · {weekAt(0).label}</span></div>
    {page==='dashboard'?peopleTable(alerts):<div className="overflow-auto"><table className="w-full text-sm">{titleRow(['Country','People','On bench','Over-allocation'])}<tbody>{[...new Set(scope.people.map(p=>p.country))].map(country=><tr key={country} className="border-t border-border"><td className="px-3 py-3">{country}</td><td className="px-3">{formatNumber(scope.people.filter(p=>p.country===country).length)}</td><td className="px-3">{formatNumber(benched.filter(p=>p.country===country).length)}</td><td className="px-3">{formatNumber(alerts.filter(p=>p.country===country).length)}</td></tr>)}</tbody></table></div>}
  </>}
  {(page==='capacity-bench'||page==='utilisation-leakage'||page==='data'||page==='skill-search')&&<>
    <div className="flex flex-wrap items-center gap-3"><h2 className="font-semibold">{page==='capacity-bench'?'Bench':page==='utilisation-leakage'?'People with unbooked hours':page==='data'?'Workforce':'Skill Search'}</h2>{page==='skill-search'&&<Input aria-label="Search SEA skills" placeholder="Search skills" value={query} onChange={e=>setQuery(e.target.value)} className="max-w-72"/>}</div>
    {peopleTable(page==='capacity-bench'?benched:scope.people.filter(p=>page==='utilisation-leakage'?(hours.get(p.id)??0)<p.contractedFte*profile.standardWeekHours:page==='skill-search'?p.skills.some(s=>s.toLowerCase().includes(query.toLowerCase())):true))}
  </>}
  {page==='pipeline-role-fill'&&<div className="max-h-[60vh] overflow-auto"><table className="w-full text-sm">{titleRow(['Opportunity','Country','Win band','Unfilled roles','Start'])}<tbody>{scope.opportunities.map(o=><tr key={o.id} className="border-t border-border"><td className="px-3 py-3"><span className="block font-medium">{o.name}</span><span className="text-xs text-muted-foreground">{o.id}</span></td><td className="px-3">{o.country}</td><td className="px-3">{Object.entries(profile.winBands).find(([,v])=>v===o.probabilityPct)?.[0]??`${o.probabilityPct}%`}</td><td className="px-3">{o.requiredRoles.reduce((s,r)=>s+Math.max(0,r.count-(r.filledCount??0)),0)}</td><td className="whitespace-nowrap px-3">{weekAt(o.expectedStartWeek).label}</td></tr>)}</tbody></table></div>}
  {page==='master-schedule'&&<div className="max-h-[60vh] overflow-auto"><table className="w-full text-xs">{titleRow(['Employee','Engagement','Booking status',...Array.from({length:profile.forecastWeeks},(_,i)=>weekAt(i).label)])}<tbody>{scope.bookings.filter(a=>a.endWeek>=0).slice(0,200).map(a=>{const p=scope.people.find(p=>p.id===a.practitionerId),e=scope.engagements.find(e=>e.id===a.engagementId);return <tr key={a.id} className="border-t border-border"><td className="min-w-40 px-3 py-2">{p?.name}</td><td className="min-w-48 px-3 py-2">{e?.engagementCode??a.engagementId}</td><td className="px-3 py-2"><Badge variant="secondary">{seaBookingBand(a)}</Badge></td>{Array.from({length:profile.forecastWeeks},(_,i)=><td key={i} className="min-w-24 border-l border-border px-3 py-2">{i>=a.startWeek&&i<=a.endWeek?<span className="block rounded bg-secondary px-2 py-1 text-center">{formatNumber(a.hoursPerWeek??0)}h</span>:'—'}</td>)}</tr>;})}</tbody></table></div>}
 </div>;
}