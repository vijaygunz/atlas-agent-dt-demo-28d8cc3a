import { useState } from 'react';
import { useSearch } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { seaScope } from '@/data/sea-workspace';
import { seaWeeklyCapacity,seaDayLeave } from '@/data/sea-bookings';
import { startOfWeek } from '@/data/calendar';
import { getRegionProfile } from '@/config/regions';
import { formatNumber, formatDate } from '@/locales/i18n';
import { EmptyState, HoursCell, MetricInfo, StatusChip, VirtualList } from './standards';
import { practitionerRemarks } from '@/data/sea-opportunities';
import { seaSettingsStore } from '@/data/sea-settings';
import { seaBookingEdits } from '@/data/sea-history-store';

export function SeaHourCapacity() {
 seaBookingEdits.useVersion();
 seaSettingsStore.useVersion();
 seaDayLeave.useVersion();
 const {seaFilters={}}=useSearch({from:'/sea'}),scope=seaScope(seaFilters);
 const [week,setWeek]=useState(()=>startOfWeek(new Date()).toISOString().slice(0,10)),[selected,setSelected]=useState<string|null>(null);
 const offset=Math.round((new Date(week).getTime()-startOfWeek(new Date()).getTime())/604800000);
 const person=scope.people.find(p=>p.id===selected),detail=person?seaWeeklyCapacity(person,offset,scope.bookings):undefined;
 const profile=getRegionProfile('SEA'),remarks=person?practitionerRemarks(person.id):undefined;
 return <section className="space-y-4">
  <div className="flex flex-wrap items-end justify-between gap-3"><h2 className="text-base font-semibold">Weekly hours</h2><label className="space-y-1 text-xs">Week commencing<Input aria-label="Week commencing" type="date" value={week} onChange={e=>{if(e.target.value)setWeek(startOfWeek(new Date(e.target.value)).toISOString().slice(0,10));}} className="w-44"/></label></div>
  {!scope.people.length?<EmptyState title="No matching people" message="Choose another filter selection to view booked and remaining hours."/>:<>
   <div className="overflow-x-auto"><div className="min-w-[760px]">
    <div className="grid h-9 grid-cols-[minmax(200px,1fr)_100px_140px_120px_140px] items-center border-y border-border text-xs font-medium"><span>Person</span>{['Capacity','Booked','Remaining'].map(label=><span key={label} className="flex items-center justify-end">{label}<MetricInfo label={label} definition={`${label} hours in the selected week.`} threshold={`${profile.standardWeekHours} h standard week; ${profile.fullDayLeaveHours} h full day.`} calculation="Capacity uses effective daily patterns, holidays and employment dates. Booked hours sum all selected activity types and statuses without probability weighting. Remaining = capacity − leave − bookings, minimum zero."/></span>)}<span className="text-right">Strongest status</span></div>
    <VirtualList items={scope.people} label="SEA weekly hour capacity" renderRow={p=>{const h=seaWeeklyCapacity(p,offset,scope.bookings);return <div className="grid h-9 grid-cols-[minmax(200px,1fr)_100px_140px_120px_140px] items-center text-xs"><Button variant="link" size="sm" className="min-w-0 justify-start truncate px-0" onClick={()=>setSelected(p.id)}>{p.name}</Button><HoursCell hours={h.capacityHours} label="Capacity hours"/><HoursCell hours={h.bookedHours} capacityHours={h.capacityHours}/><HoursCell hours={h.remainingHours} label="Remaining hours"/><span className="text-right">{h.bookingStatus}</span></div>;}}/>
   </div></div>
  </>}
  <Sheet open={!!person} onOpenChange={open=>{if(!open)setSelected(null);}}><SheetContent className="overflow-y-auto"><SheetHeader><SheetTitle>{person?.name}</SheetTitle><SheetDescription>{person?.id} · w/c {formatDate(week)}</SheetDescription></SheetHeader>{detail&&<div className="space-y-5 p-4">
   <dl className="grid grid-cols-2 gap-2 text-sm">{[['Capacity',detail.capacityHours],['Booked',detail.bookedHours],['Remaining',detail.remainingHours],['Leave',detail.leaveHours]].map(([label,hours])=><div key={label} className="flex justify-between gap-2"><dt>{label}</dt><dd className="tabular-nums">{formatNumber(Number(hours))} h</dd></div>)}</dl>
   <h3 className="text-sm font-semibold">Activity breakdown</h3>{detail.breakdown.length?detail.breakdown.map(b=><div key={b.activityType} className="flex justify-between border-b border-border py-2 text-sm"><span>{b.activityType}</span><HoursCell hours={b.hours} label={`${b.activityType} hours`}/></div>):<p className="text-sm text-muted-foreground">No booking</p>}
   <h3 className="text-sm font-semibold">Booking lines</h3>{detail.lines.map(({booking,hours})=><article key={booking.id} className="space-y-2 border-b border-border py-3 text-xs"><p className="font-medium">{booking.engagementCode} · {booking.role}</p><p>{booking.activityType} · {formatNumber(hours)} h</p><StatusChip status={booking.bookingStatus}/><p className="text-muted-foreground">{booking.remarks}</p></article>)}
   {remarks&&<section className="space-y-2"><h3 className="text-sm font-semibold">Practitioner remarks</h3><p className="text-xs">{remarks.preferences}</p><p className="text-xs">{remarks.feedback}</p><p className="text-xs">{remarks.conflicts}</p></section>}
   <h3 className="text-sm font-semibold">Daily schedule</h3>{detail.days.map(d=><div key={d.date} className="space-y-1 border-b border-border py-2 text-xs"><div className="flex justify-between"><span>{d.day}{d.holiday?' · Public holiday':''}</span><span className="tabular-nums">{formatNumber(d.bookedHours)} h booked · {formatNumber(d.availableHours)} h available</span></div>{d.removedHours>0&&<p className="text-muted-foreground">{formatNumber(d.removedHours)}h removed: {d.removalReason}</p>}{(d.holidayHours>0&&d.holidayHours<8||d.approvedLeaveHours>0&&d.approvedLeaveHours<8)&&d.bookedHours>d.availableHours&&<p role="alert" className="text-sea-over">Leave or public holiday clash</p>}</div>)}
   {detail.overallocatedHours>0&&<p role="alert" className="text-sm text-sea-over">Over capacity by {formatNumber(detail.overallocatedHours)} h in this week. Reduce booking hours or move work to an available week.</p>}
  </div>}</SheetContent></Sheet>
 </section>;
}