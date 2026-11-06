import { useState } from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select,SelectContent,SelectItem,SelectTrigger,SelectValue } from '@/components/ui/select';
import { FilterMultiSelect } from '@/components/rm/filter-multiselect';
import { Badge } from '@/components/ui/badge';
import { engagements } from '@/data/seed';
import { getChangeRequests,changeRequests } from '@/data/change-requests';
import { offeringPortfolios, workforceOfferings, subOfferings } from '@/data/workforce-org';
import { GRADES, type Grade } from '@/data/types';
import type { RequestDraft } from '@/data/request';

export function RequestUpliftFields({draft,onChange}:{draft:RequestDraft;onChange:(draft:RequestDraft)=>void}){
 changeRequests.useVersion();
 const [newCr,setNewCr]=useState(false);
 const id=draft.engagementId??engagements.find(e=>e.client===draft.client&&e.country==='Singapore')?.id??'';
 const crs=getChangeRequests(id);
 const options=offeringPortfolios.flatMap(p=>[{value:p.id,label:p.name,group:p.name},...workforceOfferings.filter(o=>o.offeringPortfolioId===p.id).flatMap(o=>[{value:o.id,label:o.name,group:p.name},...subOfferings.filter(s=>s.offeringId===o.id).map(s=>({value:s.id,label:s.name,group:`${p.name} > ${o.name}`}))])]);
 const set=(patch:Partial<RequestDraft>)=>onChange({...draft,...patch});
 return <section className="space-y-3 border-b border-border pb-4"><div className="grid gap-3 sm:grid-cols-3"><div><Label>Engagement</Label><Select value={id} onValueChange={engagementId=>{const e=engagements.find(e=>e.id===engagementId);if(e){const {changeRequestId,newCr:discardNewCr,...rest}=draft;onChange({...rest,engagementId,client:e.client});setNewCr(false);}}}><SelectTrigger aria-label="Engagement for request"><SelectValue/></SelectTrigger><SelectContent>{engagements.filter(e=>e.country==='Singapore').map(e=><SelectItem key={e.id} value={e.id}>{e.engagementCode} · {e.name}</SelectItem>)}</SelectContent></Select></div>
 <div><Label>Linked to</Label><Select value={newCr?'new':draft.changeRequestId??'original'} onValueChange={value=>{setNewCr(value==='new');if(value==='original'||value==='new'){const {changeRequestId,newCr:discardNewCr,...rest}=draft;onChange({...rest,engagementId:id});}else {const {newCr:discardNewCr,...rest}=draft;onChange({...rest,changeRequestId:value});}}}><SelectTrigger aria-label="Linked to"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="original">Original scope</SelectItem>{crs.map(c=><SelectItem key={c.id} value={c.id}>{c.code} · {c.status}</SelectItem>)}<SelectItem value="new">New CR</SelectItem></SelectContent></Select></div>
 <div><Label>Upper level</Label><Select value={draft.gradeMax??draft.grade} onValueChange={gradeMax=>set({gradeMax:gradeMax as Grade})}><SelectTrigger aria-label="Upper level"><SelectValue/></SelectTrigger><SelectContent>{GRADES.filter(g=>GRADES.indexOf(g)>=GRADES.indexOf(draft.grade)).map(g=><SelectItem key={g} value={g}>{g}</SelectItem>)}</SelectContent></Select></div></div>
 {newCr&&<div className="grid gap-3 sm:grid-cols-3"><p className="text-sm">{`CR-${String(crs.length+1).padStart(2,'0')}`} · Draft on submission</p><div><Label htmlFor="cr-budget">Added budget (SGD)</Label><Input id="cr-budget" type="number" min="0" value={draft.newCr?.addedBudget??0} onChange={e=>set({newCr:{addedBudget:Number(e.target.value),addedHours:draft.newCr?.addedHours??0,description:draft.newCr?.description??''}})}/></div><div><Label htmlFor="cr-hours">Added hours</Label><Input id="cr-hours" type="number" min="0" value={draft.newCr?.addedHours??0} onChange={e=>set({newCr:{addedBudget:draft.newCr?.addedBudget??0,addedHours:Number(e.target.value),description:draft.newCr?.description??''}})}/></div><div className="sm:col-span-3"><Label htmlFor="cr-description">CR description</Label><Textarea id="cr-description" value={draft.newCr?.description??''} onChange={e=>set({newCr:{addedBudget:draft.newCr?.addedBudget??0,addedHours:draft.newCr?.addedHours??0,description:e.target.value}})}/></div></div>}
 <div className="grid gap-3 sm:grid-cols-2"><FilterMultiSelect label="Source from" options={options} selected={draft.sourceTeamIds??[]} onChange={sourceTeamIds=>set({sourceTeamIds})}/><div><Label>Project experience</Label><Select value={draft.projectExperience??'any'} onValueChange={value=>{if(value==='any'){const {projectExperience,...rest}=draft;onChange(rest);}else set({projectExperience:value});}}><SelectTrigger aria-label="Project experience"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="any">Any experience</SelectItem><SelectItem value="M&A">M&A experience</SelectItem></SelectContent></Select></div></div>
 <div className="flex flex-wrap gap-1">{(draft.sourceTeamIds??[]).map(id=><Badge key={id} variant="outline">{options.find(o=>o.value===id)?.label??id}</Badge>)}</div></section>;
}