import { Link, useRouterState } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { useRmViewing } from '@/data/rm-viewing';
import { useDataStatus } from '@/data/remote/status';
import { displayWeek,weekTooltip } from '@/data/calendar';
import { workforceWarnings } from '@/data/workforce-review';
import { getBookMembers,getOwnershipBooks } from '@/data/books';
import { resolveViewing } from '@/data/rm-viewing';
import { allocations } from '@/data/seed';
import { useEffect, useState } from 'react';
import { LayoutDashboard, CalendarRange, Users, Table2, FileText, MapPin, TrendingUp, Timer, UserMinus, ShieldCheck, RefreshCw, MoreHorizontal, Info } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';

export const RM_REPORT_TABS=[['partner','Partner View'],['availability','Availability Roster'],['summary','Summary'],['location-level','Location x Level'],['weekly-trend','Weekly Trend'],['streaks','Streak List'],['leavers','Leavers'],['checks','Data To Check'],['refresh','Data & refresh']] as const;
const icons = [LayoutDashboard, CalendarRange, Users, Table2, FileText, MapPin, TrendingUp, Timer, UserMinus, ShieldCheck, RefreshCw];
const purposes = ['Your book, priorities and next actions', 'Plan bookings across people and clients', 'Pod capacity and roles to staff', 'Who is free, week by week', 'The week’s capacity and staffing picture', 'Compare availability by location and level', 'Workforce and capacity over time', 'Continuous availability and what comes next', 'Departures and bookings to review', 'Records needing attention', 'Source freshness and refresh health'];
export function ownedWorkforceIds(){return new Set([...getOwnershipBooks().flatMap(b=>getBookMembers(b).map(p=>p.id)),...resolveViewing('rm-lisa','all',new Date().toISOString().slice(0,10)).people.map(p=>p.id)]);}
export function RmReportNavigation(){
 const v=useRmViewing(),status=useDataStatus(),path=useRouterState({select:s=>s.location.pathname});
 const [limit,setLimit]=useState(4);
 useEffect(()=>{const resize=()=>setLimit(window.innerWidth>=1800?11:window.innerWidth>=1200?6:window.innerWidth>=800?4:2);resize();window.addEventListener('resize',resize);return()=>window.removeEventListener('resize',resize);},[]);
 const tabs=[['dashboard','Dashboard'],['scheduling','Scheduling'],...RM_REPORT_TABS];
 const active=tabs.findIndex(([key])=>path===(key==='dashboard'?'/dashboard':key==='scheduling'?'/scheduling':`/rm/${key}`));
 const visible=tabs.map((t,i)=>({...{key:t[0],label:t[1]},i})).filter(t=>t.i<limit||t.i===active);
 const hidden=tabs.map((t,i)=>({key:t[0],label:t[1],i})).filter(t=>!visible.some(x=>x.i===t.i));
 const warnings=workforceWarnings(v.people,allocations,ownedWorkforceIds()).length+Number(!!status.error)+Number(!!status.writeError);
 const run=status.state==='loading'?'Running':status.state==='error'?'Run failed':status.state==='ready'?(warnings?`Ran with ${warnings} warnings`:'Ran successfully'):'Not run';
 const tabLink=(t:typeof visible[number],menu=false)=>{const Icon=icons[t.i]??FileText;const content=<><Icon className="size-3.5 shrink-0"/><span className="min-w-0 whitespace-normal">{t.label}</span></>;const cls=menu?'flex items-center gap-2':'rm-underline-tab inline-flex min-w-0 items-center gap-1.5 border-b-2 px-2 py-1.5 text-xs '+(active===t.i?'border-primary font-semibold text-foreground':'border-transparent text-muted-foreground');return t.key==='dashboard'||t.key==='scheduling'?<Link to={t.key==='dashboard'?'/dashboard':'/scheduling'} className={cls} aria-current={active===t.i?'page':undefined}>{content}</Link>:<Link to="/rm/$tab" params={{tab:t.key}} className={cls} aria-current={active===t.i?'page':undefined}>{content}</Link>;};
 return <section className="min-w-0" aria-label="RM reports"><div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1"><div aria-label="Report status" className="flex min-w-0 items-center gap-2 text-[11px] text-muted-foreground"><span className={`size-1.5 shrink-0 rounded-full ${status.state==='error'?'bg-destructive':status.state==='ready'?'bg-success':'bg-warning'}`}/><span title={weekTooltip(0)} className="shrink-0">{displayWeek(0)}</span><span className="min-w-0 truncate" title={status.lastUpdated?new Date(status.lastUpdated).toLocaleString():'Not refreshed in this session'}>Last updated: {status.lastUpdated?new Date(status.lastUpdated).toLocaleTimeString():'Not refreshed'} · {run}</span></div><Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon" className="size-6" aria-label="Report scope and privacy"><Info className="size-3.5"/></Button></TooltipTrigger><TooltipContent className="max-w-80"><p>Filters apply to every tab</p><EmployeePrivacyNote/></TooltipContent></Tooltip></div><nav aria-label="RM report tabs" className="flex min-w-0 items-end gap-0.5">{visible.map(t=><span className="min-w-0" key={t.key}>{tabLink(t)}</span>)}{!!hidden.length&&<DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="sm" className="shrink-0 px-2 text-xs"><MoreHorizontal className="size-3.5"/>More</Button></DropdownMenuTrigger><DropdownMenuContent align="end">{hidden.map(t=><DropdownMenuItem asChild key={t.key}>{tabLink(t,true)}</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu>}</nav>{active>=0&&<p className="rm-purpose pb-1 text-xs text-muted-foreground">{purposes[active]}</p>}</section>;
}
export function EmployeePrivacyNote(){return <p className="text-xs text-muted-foreground">Privacy: performance ratings and performance utilisation, compensation, visa status, notice periods, raw clearance levels, private notes, CVs and opted-out interests are deliberately excluded. Exact leaving dates are hidden from unauthorised roles. Excel exports use the same exclusions.</p>;}