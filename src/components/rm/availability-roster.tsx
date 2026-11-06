import {holidayStore} from '@/data/admin-calendar';
import { useEffect,useMemo,useRef,useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Download,ArrowDownWideNarrow } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PersonLink } from '@/components/people/person-link';
import { availabilityRoster,ROSTER_BANDS,rosterExportRows } from '@/data/availability-roster';
import { allocations } from '@/data/seed';
import { buildWeeks,weekRange,weekTooltip } from '@/data/calendar';
import { usePresentationPreference } from '@/components/layout/presentation-settings';
import type { Practitioner } from '@/data/types';

const styles={'Fully booked':'bg-roster-booked text-roster-ink','50-99%':'bg-roster-high text-roster-ink','Under 50%':'bg-roster-low text-roster-ink','Free':'bg-availability text-roster-ink','Leave':'bg-muted text-muted-foreground'};
export function AvailabilityRoster({people}:{people:readonly Practitioner[]}){
 const holidaysVersion=holidayStore.useVersion();
 const [least,setLeast]=useState(true),[exporting,setExporting]=useState(false),[error,setError]=useState('');
 const rows=useMemo(()=>availabilityRoster(people,allocations).sort((a,b)=>least?a.bookedPct-b.bookedPct||a.p.name.localeCompare(b.p.name):a.p.name.localeCompare(b.p.name)),[people,least,holidaysVersion]);
 const [density]=usePresentationPreference('density','compact');
 const rowHeight=density==='compact'?32:56;
 const viewport=useRef<HTMLDivElement>(null);
 const virtual=useVirtualizer({count:rows.length,getScrollElement:()=>viewport.current,estimateSize:()=>rowHeight,overscan:6});
 useEffect(()=>{virtual.measure();},[rowHeight,virtual]);
 async function exportExcel(){setExporting(true);setError('');try{
   const {default:ExcelJS}=await import('exceljs');const workbook=new ExcelJS.Workbook();const sheet=workbook.addWorksheet('Availability',{views:[{state:'frozen',xSplit:2,ySplit:1}]});
   sheet.addRow(['ID','Person','Country','City','Level band','Level group','Resource Manager','Contracted FTE','Working days','Employment type','13-week booked %',...buildWeeks().map(w=>`${w.label} (ISO ${w.isoWeek}, FY ${w.fyWeek})`)]);
   rosterExportRows(rows).forEach(row=>sheet.addRow(row));sheet.getRow(1).font={bold:true};sheet.columns.forEach(c=>c.width=22);sheet.autoFilter={from:'A1',to:'X1'};
   const bytes=await workbook.xlsx.writeBuffer();const url=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));const a=document.createElement('a');a.href=url;a.download='Atlas-availability-roster.xlsx';a.click();URL.revokeObjectURL(url);
 }catch{setError('Excel export could not be completed. Please try again.');}finally{setExporting(false);}}
 return <section aria-label="Availability Roster" className="space-y-4"><div className="flex flex-wrap justify-between gap-3"><div><h2 className="font-semibold">Availability Roster</h2><p className="text-xs text-muted-foreground">{weekRange()} · {rows.length} people</p></div><div className="flex gap-2"><Button variant="outline" size="sm" onClick={()=>setLeast(!least)}><ArrowDownWideNarrow className="size-4"/>{least?'Least booked first':'Name A–Z'}</Button><Button variant="outline" size="sm" disabled={exporting||!rows.length} onClick={exportExcel}><Download className="size-4"/>{exporting?'Exporting…':'Export to Excel'}</Button></div></div><div aria-label="Roster legend" className="flex flex-wrap gap-4 text-xs">{ROSTER_BANDS.map(b=><span key={b} className="flex items-center gap-2"><span className={`size-3 rounded-sm ${styles[b]}`}/>{b}</span>)}</div>{error&&<p role="alert" className="text-destructive">{error}</p>}
 <div ref={viewport} className="roster-viewport relative overflow-auto border border-border" role="table" aria-label="13-week availability" aria-rowcount={rows.length+1} aria-colcount={14}>
 <div className="min-w-[1228px]"><div role="row" className="roster-grid sticky top-0 z-30 border-b border-border bg-background text-xs"><div role="columnheader" className="sticky left-0 z-40 bg-background px-3 py-4 font-semibold">Person · 13-week booked</div>{buildWeeks().map(w=><div key={w.index} role="columnheader" title={weekTooltip(w.index)} className="px-2 py-4 text-center font-medium">{w.label}</div>)}</div>
 <div className="relative" style={{height:virtual.getTotalSize()}}>{virtual.getVirtualItems().map(item=>{const row=rows[item.index];if(!row)return null;return <div key={row.p.id} role="row" aria-rowindex={item.index+2} className="roster-grid absolute left-0 w-full border-b border-border" style={{height:item.size,transform:`translateY(${item.start}px)`}}><div role="cell" className="roster-person sticky left-0 z-20 border-r border-border bg-background px-3 text-xs"><div className="font-medium"><PersonLink id={row.p.id} from="schedule">{row.p.name}</PersonLink></div><span className="text-muted-foreground">{row.p.levelBand} · {Math.round(row.bookedPct)}% booked</span></div>{row.cells.map(c=><div role="cell" key={c.index} className={`flex items-center justify-center border-r border-border text-xs ${c.holidays.length?'holiday-pattern':''} ${c.workingDays?styles[c.band]:'bg-muted text-muted-foreground'}`} title={`${row.p.name} · ${weekTooltip(c.index)} · ${c.workingDays?`${c.band}, ${c.pct.toFixed(1)}% booked · ${c.freeDays.toFixed(1)} free / ${c.workingDays} working days`:'No working days'} · ${c.holidays.map(h=>h.name).join(', ')} · ${row.p.workingDays.join(', ')}`} aria-label={`${row.p.name}, ${c.label}, ${c.workingDays?c.band:'No working days'}`}>{!c.workingDays?'—':c.band==='Leave'?'Leave':`${Math.round(c.pct)}%`}</div>)}</div>;})}</div></div>
 </div>{!rows.length&&<p role="status" className="text-sm text-muted-foreground">No people match the current Viewing selection and filters.</p>}</section>;
}