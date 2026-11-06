import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { toast } from 'sonner';
import { Save, CalendarDays } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { TalentFilters } from '@/data/talent-search';
import { dateToForecastWeek } from '@/data/relative-dates';
import { commencingLabel, weekAt, weeks } from '@/data/calendar';
import { saveRfpTeam } from '@/data/rfp-teams';

export function RfpDateChip({ filters, onChange }: { filters: TalentFilters; onChange: (f: TalentFilters) => void }) {
  if (filters.availableFromWeek === null) return null;
  const from = filters.availableFromWeek;
  const base = new Date(weeks[0]?.startDate ?? '2026-11-02');
  const date = weekAt(from, base).startDate;
  const end = weekAt(from + filters.forWeeks - 1, base).startDate;
  return <Popover><PopoverTrigger asChild><Button variant="outline" size="sm" className="h-auto max-w-full whitespace-normal text-left"><CalendarDays className="size-4 shrink-0"/>{commencingLabel(date,true)} – {commencingLabel(end,true)} · {filters.forWeeks} weeks · {filters.atPercent}%</Button></PopoverTrigger>
    <PopoverContent className="w-72 space-y-3"><p className="text-xs text-muted-foreground">{filters.dateWindow?.source ?? 'Selected date'} → Monday of the containing week</p>
      <Label className="block space-y-1">Week commencing<Input aria-label="RFP week commencing" type="date" value={date} onChange={e => { if(e.target.value) onChange({...filters,availableFromWeek:dateToForecastWeek(e.target.value),dateWindow:null}); }}/></Label>
      <Label className="block space-y-1">Duration in weeks<Input aria-label="RFP duration" type="number" min={1} max={52} value={filters.forWeeks} onChange={e=>onChange({...filters,forWeeks:Math.max(1,Math.min(52,Number(e.target.value)||1))})}/></Label>
      <Label className="block space-y-1">Required availability %<Input aria-label="RFP availability percent" type="number" min={1} max={100} value={filters.atPercent} onChange={e=>onChange({...filters,atPercent:Math.max(1,Math.min(100,Number(e.target.value)||50))})}/></Label>
      {(from<0 || from+filters.forWeeks>52)&&<p className="text-xs text-destructive">Outside the 52-week forecast. Choose an earlier or shorter window.</p>}
    </PopoverContent></Popover>;
}
export function SaveRfpTeam({ ids, filters }: { ids:string[]; filters:TalentFilters }) {
  const navigate=useNavigate();
  const [open,setOpen]=useState(false); const [name,setName]=useState(''); const [client,setClient]=useState(filters.client??'');
  return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button size="sm" disabled={!ids.length||filters.availableFromWeek===null}><Save className="size-4"/>Save as RFP team ({ids.length})</Button></DialogTrigger>
    <DialogContent><DialogHeader><DialogTitle>Save as RFP team</DialogTitle></DialogHeader>
      <form className="space-y-4" onSubmit={e=>{e.preventDefault();try{const p=saveRfpTeam(name,client,ids,filters);toast.success('Indicative team saved — no bookings or holds');setOpen(false);void navigate({to:'/pursuit-team',search:{p:p.id}});}catch(error){toast.error(error instanceof Error?error.message:'Could not save team');}}}>
        <Label className="block space-y-1">Pursuit name<Input required aria-label="RFP pursuit name" value={name} onChange={e=>setName(e.target.value)}/></Label>
        <Label className="block space-y-1">Client<Input required aria-label="RFP client" value={client} onChange={e=>setClient(e.target.value)}/></Label>
        <p className="text-sm text-muted-foreground">{ids.length} indicative people · No capacity reserved · Weekly booking-change digest to the Engagement Manager</p>
        <Button type="submit"><Save className="size-4"/>Create pursuit</Button>
      </form>
    </DialogContent></Dialog>;
}