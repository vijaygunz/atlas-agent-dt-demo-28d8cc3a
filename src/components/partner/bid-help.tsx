import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { bidDefaults, bidCandidates, requestBidHelp, partnerPursuits, type BidDraft } from '@/data/partner';
import { getBenchRows } from '@/data/bench';
import { workforceOfferings } from '@/data/workforce-org';
import { formatNumber } from '@/locales/i18n';
import {isScenarioSandbox} from '@/data/scenario-mode';
import {getApWorkforce} from '@/data/ap-workforce';

export function BidHelp({pursuitId,onClose}:{pursuitId:string;onClose:()=>void}){
 const [draft,setDraft]=useState<BidDraft>(()=>bidDefaults(pursuitId));const [ids,setIds]=useState<string[]>([]);const [error,setError]=useState('');const [alternatives,setAlternatives]=useState(false);
 const result=useMemo(()=>{const result=bidCandidates(draft);if(!isScenarioSandbox())return result;const ids=new Set(getApWorkforce().filter(p=>p.country==='Singapore'&&p.offeringId==='off-finance'&&p.resourceManager==='Lisa').slice(0,2).map(p=>p.id));return {...result,exact:result.exact.filter(r=>ids.has(r.practitioner.id))};},[draft]);
 const work=useMemo(()=>new Map(getBenchRows([...result.exact,...result.alternatives].map(r=>r.practitioner)).map(r=>[r.practitioner.id,r.work])),[result]);
 const update=(patch:Partial<BidDraft>)=>{setDraft(d=>({...d,...patch}));setIds([]);setError('');};
 function submit(){try{const rows=requestBidHelp(draft,ids);const rms=[...new Set(rows.map(r=>r.rmName))];toast.success(`Sent to ${rms.join(' and ')} for approval (${rows.length} ${rows.length===1?'request':'requests'})`);onClose();}catch(e){setError(e instanceof Error?e.message:'Request failed');}}
 return <Dialog open onOpenChange={v=>!v&&onClose()}><DialogContent className="max-h-[90vh] w-[96vw] max-w-4xl overflow-y-auto"><DialogHeader><DialogTitle>Get bid help</DialogTitle><DialogDescription>{partnerPursuits.find(p=>p.id===pursuitId)?.name} · Non-chargeable pursuit support</DialogDescription></DialogHeader>
 <div className="grid gap-3 sm:grid-cols-3">
 <div><Label htmlFor="bid-count">Number of people</Label><Input id="bid-count" type="number" min={1} max={20} value={draft.count} onChange={e=>update({count:Number(e.target.value)})}/></div>
 <div><Label htmlFor="bid-start">Start date</Label><Input id="bid-start" type="date" value={draft.start} onChange={e=>update({start:e.target.value})}/></div>
 <div><Label htmlFor="bid-end">End date</Label><Input id="bid-end" type="date" value={draft.end} onChange={e=>update({end:e.target.value})}/></div>
 <div><Label>Offering</Label><Select value={draft.offeringId} onValueChange={v=>update({offeringId:v})}><SelectTrigger aria-label="Offering"><SelectValue/></SelectTrigger><SelectContent>{workforceOfferings.map(o=><SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>)}</SelectContent></Select></div>
 <div><Label htmlFor="bid-skills">Skills (optional)</Label><Input id="bid-skills" placeholder="Oracle Fusion, Financial Modelling" defaultValue={draft.skills.join(', ')} onChange={e=>update({skills:e.target.value.split(',').map(s=>s.trim()).filter(Boolean)})}/></div>
 <div><Label htmlFor="bid-effort">Effort % of own working days</Label><Input id="bid-effort" type="number" min={1} max={100} value={draft.percent} onChange={e=>update({percent:Number(e.target.value)})}/><p className="mt-1 text-xs text-muted-foreground">{formatNumber(draft.percent*8/100)} hours per working day</p></div>
 </div>
 <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3"><h3 className="font-semibold">{result.exact.length} available in this Offering</h3><span className="text-sm text-muted-foreground">{ids.length} / {draft.count} selected</span></div>
 {result.shortfall>0&&<div role="status" className="border-l-2 border-destructive bg-muted p-3 text-sm"><p>Short by {result.shortfall}: only {result.exact.length} people have enough capacity throughout these dates.</p><p className="mt-1 text-muted-foreground">{[...new Set(result.unavailable.flatMap(r=>r.reasons))].join(' · ')||'No eligible working days in this window.'}</p><Button variant="outline" size="sm" className="mt-2" onClick={()=>setAlternatives(v=>!v)}>Nearest options ({result.alternatives.length})</Button></div>}
 <div className="overflow-x-auto" data-scenario="bid-people"><table className="w-full min-w-[610px] text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="p-2">Select</th><th>Person</th><th>Bench age</th><th>Skill fit</th><th>Free days</th><th>What's next</th></tr></thead><tbody>{result.exact.map(r=><tr key={r.practitioner.id} className="border-b"><td className="p-2"><Checkbox aria-label={`Select ${r.practitioner.name}`} checked={ids.includes(r.practitioner.id)} disabled={!ids.includes(r.practitioner.id)&&ids.length>=draft.count} onCheckedChange={v=>setIds(list=>v?[...list,r.practitioner.id]:list.filter(id=>id!==r.practitioner.id))}/></td><td className="py-3"><p className="font-medium">{r.practitioner.name}</p><p className="text-xs text-muted-foreground">{r.practitioner.grade} · {r.practitioner.resourceManager}</p></td><td>{r.ageWeeks} {r.ageWeeks===1?'week':'weeks'}</td><td>{Math.round(r.skillFit*100)}%</td><td>{formatNumber(r.freeDays)} / {r.workingDays}</td><td className="max-w-48 text-xs">{work.get(r.practitioner.id)?.slice(0,2).map(w=>`${w.kind}: ${w.title} · ${w.date}`).join('; ')||'No work in sight'}</td></tr>)}</tbody></table></div>
 {alternatives&&<div className="space-y-2"><h3 className="font-semibold">Nearest options</h3>{result.alternatives.slice(0,12).map(r=><div key={r.practitioner.id} className="flex flex-wrap items-center justify-between gap-2 border-b py-2 text-sm"><div><p className="font-medium">{r.practitioner.name} · {workforceOfferings.find(o=>o.id===r.practitioner.offeringId)?.name}</p><p className="text-xs text-muted-foreground">{r.ownOffering?'Partial availability / available later':'Adjacent Offering'} · {formatNumber(r.freeDays)} free days · {r.minFreePct}% minimum free · {r.reasons.join('; ')}</p></div>{r.eligible?<Checkbox aria-label={`Select alternative ${r.practitioner.name}`} checked={ids.includes(r.practitioner.id)} disabled={!ids.includes(r.practitioner.id)&&ids.length>=draft.count} onCheckedChange={v=>setIds(list=>v?[...list,r.practitioner.id]:list.filter(id=>id!==r.practitioner.id))}/>:<Button variant="outline" size="sm" disabled={r.minFreePct<=0&&!r.availableFrom} onClick={()=>update(r.minFreePct>0?{percent:r.minFreePct}:r.availableFrom?{start:r.availableFrom}:{} )}>{r.minFreePct>0?`Use ${r.minFreePct}% effort`:`Available from ${r.availableFrom??'not in window'}`} </Button>}</div>)}</div>}
 {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
 <div className="flex justify-end gap-2 border-t pt-3"><Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={ids.length!==draft.count} onClick={submit}>Request pursuit support</Button></div>
 </DialogContent></Dialog>;
}
