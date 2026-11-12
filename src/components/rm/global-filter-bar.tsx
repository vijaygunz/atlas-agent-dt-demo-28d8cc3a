import {canAccessAdmin,canSeeField,usePolicyVersion} from '@/data/admin-policy';
import { Link,useNavigate,useSearch } from '@tanstack/react-router';
import { useEffect,useMemo,useState } from 'react';
import { Pin,RotateCcw,Save,Trash2,X,UserRound,SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog,DialogContent,DialogHeader,DialogTitle } from '@/components/ui/dialog';
import { useRmViewing,rmUsers,setViewing } from '@/data/rm-viewing';
import { getGlobalFilters,setGlobalFilters,parseGlobalFilters,FILTER_KEYS,FILTER_LABELS,savedFilterSets,pinFilterSet,type FilterKey,type GlobalFilters } from '@/data/rm-global-filters';
import { getApWorkforce } from '@/data/ap-workforce';
import { getSkillGroups,useTaxonomyVersion } from '@/data/skill-taxonomy';
import { FilterMultiSelect,type FilterOption } from './filter-multiselect';
import { Sheet,SheetContent,SheetHeader,SheetTitle } from '@/components/ui/sheet';
import { Popover,PopoverContent,PopoverTrigger } from '@/components/ui/popover';
import { usePresentationPreference } from '@/components/layout/presentation-settings';
import { workforceOfferings } from '@/data/workforce-org';
import { engagements } from '@/data/seed';
let optionCache:{key:string;value:Record<FilterKey,FilterOption[]>}|null=null;
function filterOptions(version:unknown):Record<FilterKey,FilterOption[]>{
 const key=`${String(version)}:${getApWorkforce().length}`;if(optionCache?.key===key)return optionCache.value;const value=buildFilterOptions();optionCache={key,value};return value;
}
function buildFilterOptions():Record<FilterKey,FilterOption[]>{
 const roster=getApWorkforce();const groups=getSkillGroups();
 const defs:Record<FilterKey,FilterOption[]>={engagementCode:engagements.flatMap(e=>e.engagementCode?[{value:e.engagementCode,label:`${e.engagementCode} · ${e.name}`,group:e.client}]:[]),opportunityCode:engagements.flatMap(e=>e.opportunityCode?[{value:e.opportunityCode,label:`${e.opportunityCode} · ${e.name}`,group:e.client}]:[]),portfolio:[],offering:[],subOffering:[],country:[],city:[],levelBand:[],levelGroup:[],rm:[],podLeader:[{value:'pod-leader',label:'Partner · GenAI + Databricks',group:'Pod leaders'}],skillGroup:groups.map(g=>({value:g.id,label:g.name,group:'Skill groupings'})),skill:groups.flatMap(g=>g.skills.map(s=>({value:s,label:s,group:g.name}))),employment:['permanent','contractor','secondee'].map(v=>({value:v,label:v,group:'Employment'})),fte:['1','0.8','0.6','0.4'].map(v=>({value:v,label:`${v} FTE`,group:'Contracted capacity'})),status:['active','starting','leaving'].map(v=>({value:v,label:v,group:'Workforce status'})),perf:['<50%','50–74%','75–89%','90%+'].map(v=>({value:v,label:v,group:'Estimated YTD utilisation · restricted'})),benchAge:['1–2 weeks','3–4 weeks','5–8 weeks','9+ weeks'].map(v=>({value:v,label:v,group:'Consecutive available weeks'}))};
 roster.forEach(p=>{defs.portfolio.push({value:p.offeringPortfolioId,label:p.offeringPortfolio,group:'Offering Portfolios'});defs.offering.push({value:p.offeringId,label:workforceOfferings.find(o=>o.id===p.offeringId)?.name??p.offeringId,group:p.offeringPortfolio});defs.subOffering.push({value:p.subOfferingId,label:p.subOffering,group:p.offeringPortfolio});defs.country.push({value:p.country,label:p.country,group:'Asia Pacific'});defs.city.push({value:p.city,label:p.city,group:p.country});defs.levelBand.push({value:p.levelBand,label:p.levelBand,group:p.levelGroup});defs.levelGroup.push({value:p.levelGroup,label:p.levelGroup,group:'Level groups'});defs.rm.push({value:p.resourceManager,label:p.resourceManager,group:'HR resource managers'});});
 rmUsers.filter(u=>u.role!=='pod-leader').forEach(u=>defs.rm.push({value:u.id,label:u.name,group:u.role==='floating-rm'?'Floating RMs':u.role==='rm-lead-director'?'Leadership':'Book owners'}));
 FILTER_KEYS.forEach(k=>defs[k]=[...new Map(defs[k].map(o=>[o.value,o])).values()].sort((a,b)=>a.group.localeCompare(b.group)||a.label.localeCompare(b.label)));
 return defs;
}
export function GlobalFilterBar(){
 usePolicyVersion(); const v=useRmViewing();const taxonomy=useTaxonomyVersion();savedFilterSets.useVersion();
 const search=useSearch({from:'__root__'});const navigate=useNavigate();
 const filters=parseGlobalFilters(search.rmFilters);const options=useMemo(()=>filterOptions(taxonomy),[taxonomy]);
 const [open,setOpen]=useState(false);const [name,setName]=useState('');const [appliedUser,setAppliedUser]=useState('');
 const [expanded,setExpanded]=usePresentationPreference('filters-open',false);
 const [draft,setDraft]=useState<GlobalFilters>(filters);
 const [chipLimit,setChipLimit]=useState(2);
 useEffect(()=>{const resize=()=>setChipLimit(window.innerWidth>=1600?5:window.innerWidth>=1000?3:0);resize();window.addEventListener('resize',resize);return()=>window.removeEventListener('resize',resize);},[]);
 const chips=FILTER_KEYS.flatMap(k=>(filters[k]??[]).map(value=>({k,value,label:options[k].find(o=>o.value===value)?.label??value})));
 const mine=savedFilterSets.all().filter(s=>s.userId===v.userId);
 const write=(next:GlobalFilters)=>{setGlobalFilters(next);void navigate({to:'.',search:prev=>({...prev,rmFilters:next}),replace:true});};
 useEffect(()=>{setGlobalFilters(filters);},[JSON.stringify(filters)]);
 useEffect(()=>{if(appliedUser===v.userId)return;setAppliedUser(v.userId);if(search.rmFilters!==undefined)return;const pinned=mine.find(s=>s.pinned);if(pinned)write(pinned.filters);},[v.userId]);
 if(!v.isRm)return null;
 return <section aria-label="Global RM filters" className="compact-filter-line grid h-10 min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
 <Button variant="outline" size="sm" onClick={()=>{setDraft(filters);setExpanded(!expanded);}} aria-expanded={expanded}><SlidersHorizontal className="size-3.5 shrink-0"/>Filters{chips.length>0&&<span className="tabular-nums">({chips.length})</span>}</Button>
 <div className="flex min-w-0 items-center gap-1 overflow-hidden">{chips.slice(0,chipLimit).map(({k,value,label})=><span key={`${k}-${value}`} className="inline-flex max-w-44 shrink-0 items-center gap-1 rounded border border-border bg-secondary pl-2 text-xs" title={`${FILTER_LABELS[k]}: ${label}`}><span className="min-w-0 truncate">{label}</span><Button variant="ghost" size="icon" className="size-6 shrink-0" aria-label={`Remove ${FILTER_LABELS[k]} ${value}`} onClick={()=>write({...filters,[k]:(filters[k]??[]).filter(x=>x!==value)})}><X className="size-3"/></Button></span>)}{chips.length>chipLimit&&<Button variant="ghost" size="sm" className="shrink-0 px-1 text-xs" onClick={()=>{setDraft(filters);setExpanded(true);}}>+{chips.length-chipLimit} more</Button>}<span data-testid="global-filter-count" className="hidden min-w-0 truncate text-xs text-muted-foreground min-[1100px]:inline">Showing {v.people.length.toLocaleString()} of {v.basePeople.length.toLocaleString()} people</span></div>
 <div className="flex shrink-0 items-center gap-1"><Button variant="ghost" size="sm" onClick={()=>write({})}><RotateCcw className="size-3.5 shrink-0"/><span className="hidden sm:inline">Reset</span></Button><Popover><PopoverTrigger asChild><Button variant="ghost" size="sm"><Save className="size-3.5 shrink-0"/>Saved views</Button></PopoverTrigger><PopoverContent align="end" className="w-80 max-w-[calc(100vw-24px)] space-y-2"><Button variant="outline" size="sm" onClick={()=>{setName('');setOpen(true);}}>Save filter set</Button><Button variant="ghost" size="sm" onClick={()=>{setViewing('today');write({});}}><UserRound className="size-3.5"/>My RM view</Button>{mine.map(s=><div key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-1"><Button size="sm" variant="ghost" className="min-w-0 justify-start" onClick={()=>write(s.filters)}><span className="truncate">{s.name}</span></Button><Button size="icon" variant="ghost" className="size-7" aria-label={`Pin ${s.name} as default`} onClick={()=>pinFilterSet(s.id,v.userId)}><Pin className={`size-3 ${s.pinned?'text-primary':'text-muted-foreground'}`}/></Button><Button size="icon" variant="ghost" className="size-7" aria-label={`Delete ${s.name}`} onClick={()=>savedFilterSets.set(savedFilterSets.all().filter(x=>x.id!==s.id))}><Trash2 className="size-3"/></Button></div>)}{!mine.length&&<p className="text-xs text-muted-foreground">No saved views.</p>}</PopoverContent></Popover></div>
 <Sheet open={expanded} onOpenChange={setExpanded}><SheetContent className="flex w-full flex-col sm:max-w-xl"><SheetHeader><SheetTitle>Filters</SheetTitle></SheetHeader><div className="min-h-0 flex-1 space-y-3 overflow-auto px-4"><div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{FILTER_KEYS.map(k=><FilterMultiSelect key={k} label={FILTER_LABELS[k]} options={options[k]} selected={draft[k]??[]} disabled={k==='perf'&&!canSeeField('perf util %')} onChange={values=>setDraft({...draft,[k]:values})}/>)}</div><p className="text-xs text-muted-foreground">Performance utilisation is restricted for Resource Managers. Bench age is reconstructed from recorded work and leave; utilisation is estimated.</p>{canAccessAdmin()&&<Button variant="link" asChild><Link to="/admin/$page" params={{page:'skill-groupings'}}>Skill groupings</Link></Button>}{!v.people.length&&<p role="status" className="text-xs text-muted-foreground">{v.removedBy?`${FILTER_LABELS[v.removedBy]} removed everyone from this view. Remove that filter or reset filters.`:'No people in the selected books. Choose a book or return to My RM view.'}</p>}</div><div className="flex justify-end gap-2 border-t border-border p-4"><Button variant="outline" onClick={()=>setExpanded(false)}>Cancel</Button><Button onClick={()=>{write(draft);setExpanded(false);}}>Apply filters</Button></div></SheetContent></Sheet>
 <Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>Save filter set</DialogTitle></DialogHeader><form className="space-y-3" onSubmit={e=>{e.preventDefault();if(!name.trim())return;savedFilterSets.set([{id:`filter-${Date.now()}`,userId:v.userId,name:name.trim(),filters:getGlobalFilters(),pinned:false},...savedFilterSets.all()]);setOpen(false);}}><Input aria-label="Filter set name" placeholder="SAP seniors in AU" value={name} onChange={e=>setName(e.target.value)} required/><Button type="submit">Save filter set</Button></form></DialogContent></Dialog>
 </section>;
}
