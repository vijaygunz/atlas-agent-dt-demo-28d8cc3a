import { useState } from 'react';
import { Link, useSearch } from '@tanstack/react-router';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { getSeaData } from '@/data/sea-seed';
export function SeaGlobalSearch(){
 const [query,setQuery]=useState('');const {seaFilters={}}=useSearch({from:'/sea'}),q=query.trim().toLowerCase(),d=getSeaData();
 const people=q?d.practitioners.filter(p=>`${p.name} ${p.id}`.toLowerCase().includes(q)).slice(0,5):[];
 const engagements=q?d.engagements.filter(e=>`${e.name} ${e.engagementCode} ${e.opportunityCode}`.toLowerCase().includes(q)).slice(0,5):[];
 return <div className="sea-search relative w-36 sm:w-64"><Search className="pointer-events-none absolute left-2 top-2.5 size-4 text-muted-foreground"/><Input aria-label="Search SEA people or engagements" placeholder="People or engagements" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')setQuery('');}} className="h-9 pl-8 text-xs"/>{q&&<div className="absolute left-0 top-10 z-50 max-h-96 w-80 max-w-[80vw] overflow-auto rounded-md border border-border bg-popover p-2 text-popover-foreground shadow-md">{people.map(p=><Link key={p.id} to="/sea/skill-search" search={{seaFilters:{...seaFilters,employee:[p.id]}}} onClick={()=>setQuery('')} className="block rounded px-2 py-2 text-xs hover:bg-accent"><span className="block font-medium">{p.name}</span><span className="text-muted-foreground">{p.id} · {p.country}</span></Link>)}{engagements.map(e=><Link key={e.id} to="/sea/master-schedule" search={{seaFilters:{...seaFilters,engagement:[e.id]}}} onClick={()=>setQuery('')} className="block rounded px-2 py-2 text-xs hover:bg-accent"><span className="block font-medium">{e.name}</span><span className="text-muted-foreground">{e.engagementCode}</span></Link>)}{!people.length&&!engagements.length&&<p className="p-3 text-xs">No matching people or engagements.</p>}</div>}</div>;
}