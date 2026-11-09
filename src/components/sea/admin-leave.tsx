import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select,SelectTrigger,SelectValue,SelectContent,SelectItem } from '@/components/ui/select';
import { SEA_LEAVE_TYPES,type SeaDayLeave } from '@/data/sea-bookings';
import { getSeaData } from '@/data/sea-seed';
import { parseSeaLeaveCsv } from '@/data/sea-leave';
import { formatDate } from '@/locales/i18n';
export function SeaAdminLeave({rows,onChange,onMessage}:{rows:SeaDayLeave[];onChange:(rows:SeaDayLeave[])=>void;onMessage:(s:string)=>void}){
 const [entry,setEntry]=useState({employeeId:'',date:'',hours:8,type:'Annual' as typeof SEA_LEAVE_TYPES[number],status:'approved' as 'approved'|'pending'|'rejected'});
 const people=new Map(getSeaData().practitioners.map(p=>[p.employeeId,p.name]));
 return <section className="space-y-3 border-t border-border pt-4"><h2 className="font-semibold">Leave</h2>
 <div className="flex flex-wrap items-end gap-2">
 <label className="text-xs">Employee ID<Input aria-label="Leave employee ID" value={entry.employeeId} onChange={e=>setEntry({...entry,employeeId:e.target.value})} className="w-40"/></label>
 <label className="text-xs">Date<Input aria-label="Leave date" type="date" value={entry.date} onChange={e=>setEntry({...entry,date:e.target.value})} className="w-40"/></label>
 <label className="text-xs">Hours<Input aria-label="Leave hours" type="number" min={0.5} max={8} step={0.5} value={entry.hours} onChange={e=>setEntry({...entry,hours:Number(e.target.value)})} className="w-20"/></label>
 <Select value={entry.type} onValueChange={value=>{const type=SEA_LEAVE_TYPES.find(t=>t===value);if(type)setEntry({...entry,type});}}><SelectTrigger aria-label="Leave type" className="w-32"><SelectValue/></SelectTrigger><SelectContent>{SEA_LEAVE_TYPES.map(type=><SelectItem key={type} value={type}>{type}</SelectItem>)}</SelectContent></Select>
 <Select value={entry.status} onValueChange={status=>{if(status==='approved'||status==='pending'||status==='rejected')setEntry({...entry,status});}}><SelectTrigger aria-label="Leave status" className="w-32"><SelectValue/></SelectTrigger><SelectContent>{['approved','pending','rejected'].map(s=><SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select>
 <Button variant="outline" disabled={!people.has(entry.employeeId)||!entry.date||entry.hours<=0||entry.hours>8} onClick={()=>{onChange([...rows,{...entry,id:crypto.randomUUID()}]);onMessage('Leave ready to save.');}}>Add leave</Button>
 <label className="text-xs">Import CSV<Input aria-label="Import SEA leave CSV" type="file" accept=".csv" onChange={async e=>{const f=e.target.files?.[0];if(!f)return;try{const incoming=parseSeaLeaveCsv(await f.text()),map=new Map(rows.map(r=>[`${r.employeeId}:${r.date}:${r.type}`,r]));incoming.forEach(r=>map.set(`${r.employeeId}:${r.date}:${r.type}`,r));onChange([...map.values()]);onMessage('Leave import ready to save.');}catch(error){onMessage(error instanceof Error?error.message:'Leave import failed.');}}}/></label>
 </div><div className="max-h-64 overflow-auto">{rows.map(r=><div key={r.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-border py-2 text-xs"><span>{people.get(r.employeeId)??r.employeeId} · {formatDate(r.date)} · {r.hours} h · {r.type??'Annual'} · {r.status??'approved'}</span><Button size="sm" variant="ghost" onClick={()=>onChange(rows.filter(x=>x.id!==r.id))}>Remove</Button></div>)}</div></section>;
}