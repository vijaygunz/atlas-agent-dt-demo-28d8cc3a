import { useState,useMemo } from 'react';
import { useNavigate, useSearch,useRouterState } from '@tanstack/react-router';
import { Save, RotateCcw, X } from 'lucide-react';
import { FilterMultiSelect } from '@/components/rm/filter-multiselect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SEA_FILTER_KEYS, seaFilterOptions, seaScope, seaSavedFilters, type SeaFilters, type SeaFilterKey } from '@/data/sea-workspace';
import { getPersona } from '@/data/session';
import { seaSettingsStore } from '@/data/sea-settings';
import { MetricInfo } from './standards';
const labels:Record<SeaFilterKey,string>={country:'Country',level:'Level',offering:'Offering',employee:'Employee',engagement:'Engagement',bookingStatus:'Booking status',activityType:'Activity type'};
export function SeaFilterBar(){
  const {seaFilters={}}=useSearch({from:'/sea'}); const navigate=useNavigate({from:'/sea'});
  const path=useRouterState({select:s=>s.location.pathname});
  seaSavedFilters.useVersion();const settingsVersion=seaSettingsStore.useVersion();
  const [name,setName]=useState(''),options=useMemo(()=>seaFilterOptions(),[settingsVersion]),scope=seaScope(seaFilters),user=getPersona()?.profileId??'';
  const set=(filters:SeaFilters)=>void navigate({...(path==='/sea/master-schedule'?{to:'/sea/master-schedule' as const}:{}),search:prev=>({...prev,seaFilters:filters}),replace:true});
  const saved=seaSavedFilters.all().filter(s=>s.user===user);
  return <section aria-label="SEA global filters" className="border-t border-border px-3 py-2 sm:px-4">
    <div className="grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-7">{SEA_FILTER_KEYS.map(key=><FilterMultiSelect key={key} label={labels[key]} options={options[key]} selected={seaFilters[key]??[]} onChange={values=>set({...seaFilters,[key]:values})}/>)}</div>
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <div className="mr-auto flex items-center gap-1"><strong data-testid="sea-people-count" className="text-xs font-medium tabular-nums">Showing {scope.people.length.toLocaleString()} of {scope.total.toLocaleString()} people</strong><MetricInfo label="Filtered people" definition="People matching every active SEA filter." threshold="SEA workforce only; filters apply across all SEA modules." calculation="Count distinct employee IDs after intersecting Country, Level, Offering, Employee, Engagement, Booking status and Activity type filters."/></div>
      <Select value="" onValueChange={id=>{const item=saved.find(s=>s.id===id);if(item)set(item.filters);}}><SelectTrigger aria-label="Saved SEA filter sets" className="h-8 w-40 text-xs"><SelectValue placeholder="Saved filter sets"/></SelectTrigger><SelectContent>{saved.length?saved.map(s=><SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>):<SelectItem value="none" disabled>No saved sets</SelectItem>}</SelectContent></Select>
      <Input aria-label="Filter set name" placeholder="Filter set name" className="h-8 w-36 text-xs" value={name} onChange={e=>setName(e.target.value)}/>
      <Button variant="outline" size="icon" className="size-8" title="Save filter set" aria-label="Save filter set" disabled={!name.trim()} onClick={()=>{seaSavedFilters.set([{id:crypto.randomUUID(),user,name:name.trim(),filters:seaFilters},...seaSavedFilters.all()]);setName('');}}><Save className="size-3.5"/></Button>
      <Button variant="ghost" size="sm" className="h-8" onClick={()=>set({})}><RotateCcw className="size-3.5"/>Reset</Button>
    </div>
    <div className="flex flex-wrap gap-1">{SEA_FILTER_KEYS.flatMap(key=>(seaFilters[key]??[]).map(value=><Button key={`${key}:${value}`} variant="secondary" size="sm" className="mt-2 h-7 max-w-full text-xs" aria-label={`Remove ${labels[key]} ${options[key].find(o=>o.value===value)?.label??value}`} onClick={()=>set({...seaFilters,[key]:(seaFilters[key]??[]).filter(v=>v!==value)})}><span className="truncate">{labels[key]}: {options[key].find(o=>o.value===value)?.label??value}</span><X className="size-3 shrink-0"/></Button>))}</div>
  </section>;
}