import { Link, useRouterState } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { useRmViewing } from '@/data/rm-viewing';
import { useDataStatus } from '@/data/remote/status';
import { displayWeek,weekTooltip } from '@/data/calendar';
import { workforceWarnings } from '@/data/workforce-review';
import { getBookMembers,getOwnershipBooks } from '@/data/books';
import { resolveViewing } from '@/data/rm-viewing';
import { allocations } from '@/data/seed';

export const RM_REPORT_TABS=[['partner','Partner View'],['availability','Availability Roster'],['summary','Summary'],['location-level','Location x Level'],['weekly-trend','Weekly Trend'],['streaks','Streak List'],['leavers','Leavers'],['checks','Data To Check'],['refresh','Data & refresh']] as const;
export function ownedWorkforceIds(){return new Set([...getOwnershipBooks().flatMap(b=>getBookMembers(b).map(p=>p.id)),...resolveViewing('rm-lisa','all',new Date().toISOString().slice(0,10)).people.map(p=>p.id)]);}
export function RmReportNavigation(){
 const v=useRmViewing(),status=useDataStatus(),path=useRouterState({select:s=>s.location.pathname});
 const warnings=workforceWarnings(v.people,allocations,ownedWorkforceIds()).length+Number(!!status.error)+Number(!!status.writeError);
 const run=status.state==='loading'?'Running':status.state==='error'?'Run failed':status.state==='ready'?(warnings?`Ran with ${warnings} warnings`:'Ran successfully'):'Not run';
 return <section className="mb-6 min-w-0 space-y-3" aria-label="RM reports"><nav aria-label="RM report tabs" className="flex overflow-x-auto border-b border-border pb-2"><Button asChild variant={path==='/dashboard'?'secondary':'ghost'} size="sm"><Link to="/dashboard" aria-current={path==='/dashboard'?'page':undefined}>Dashboard</Link></Button><Button asChild variant={path==='/scheduling'?'secondary':'ghost'} size="sm"><Link to="/scheduling" aria-current={path==='/scheduling'?'page':undefined}>Scheduling</Link></Button>{RM_REPORT_TABS.map(([tab,label])=><Button key={tab} asChild size="sm" variant={path===`/rm/${tab}`?'secondary':'ghost'}><Link to="/rm/$tab" params={{tab}} aria-current={path===`/rm/${tab}`?'page':undefined}>{label}</Link></Button>)}</nav><div aria-label="Report status" className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-border pb-3 text-xs text-muted-foreground"><span title={weekTooltip(0)}>Report week: <strong className="text-foreground">{displayWeek(0)}</strong></span><span>Last updated: {status.lastUpdated?new Date(status.lastUpdated).toLocaleString('en-SG'):'Not refreshed in this session'}</span><span role="status">{run}</span><span>Filters apply to every tab</span></div></section>;
}
export function EmployeePrivacyNote(){return <p className="mb-4 border-l-2 border-border pl-3 text-xs text-muted-foreground">Privacy: performance ratings and performance utilisation, compensation, visa status, notice periods, raw clearance levels, private notes, CVs and opted-out interests are deliberately excluded. Exact leaving dates are hidden from unauthorised roles. Excel exports use the same exclusions.</p>;}