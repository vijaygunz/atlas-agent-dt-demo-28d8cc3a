import { useDemandScopeVersion } from '@/data/open-demand';
import { ragSettings, freeDaysRag } from '@/data/definitions';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { leadershipRows, dashboardMetrics } from '@/data/rm-dashboard-metrics';
import { useRmViewing, openLeadershipView, closeLeadershipView } from '@/data/rm-viewing';
import { DashboardTiles, MetricInfo } from './dashboard-tiles';
import { getApWorkforce } from '@/data/ap-workforce';
export function LeadershipDashboard() {
 useDemandScopeVersion();ragSettings.useVersion();
 const v=useRmViewing(); const rows=leadershipRows(v.userId,v.date);
 const ids=new Set(rows.flatMap(r=>r.people.map(p=>p.id)));
 const totals=dashboardMetrics(getApWorkforce().filter(p=>ids.has(p.id)),v.date);
 const strained=[...new Map(rows.filter(r=>r.strain.rising || r.strain.unmatched.length).map(r=>[r.book.id,r])).values()];
 return <div className="space-y-6"><div><h2 className="text-2xl font-semibold">Book leadership</h2><p className="mt-1 text-sm text-muted-foreground">{v.user?.name} · {new Set(rows.map(r=>r.book.id)).size} books · shared books counted once in totals</p></div><DashboardTiles userId={v.userId} role="rm-lead-director" metrics={totals} /><section className="space-y-3"><h2 className="text-lg font-semibold">RM / book roll-up</h2><div className="overflow-x-auto border-y border-border"><table className="w-full min-w-[1050px] text-sm"><thead><tr className="text-left text-xs text-muted-foreground">{['Resource Manager / book','Headcount','Bench heads','Availability FTE','Open demand FTE','Needs action','Average free days','Data issues'].map(h=><th key={h} className="py-3 pr-4 font-medium">{h}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.id} className="border-t border-border"><td className="py-3 pr-4"><Button variant="ghost" className="h-auto max-w-80 whitespace-normal px-0 text-left" onClick={()=>openLeadershipView(r.rmId,r.book.id)}><span><span className="block font-semibold">{r.rmName}</span><span className="block text-xs text-muted-foreground">{r.book.name}</span></span><ArrowUpRight className="size-4 shrink-0" /></Button></td>{[r.metrics.resources,r.metrics.bench,r.metrics.availabilityFte,r.metrics.demand,r.metrics.actions,r.metrics.freeDays,r.dataIssues].map((n,i)=><td key={i} className={`py-3 pr-4 tabular-nums ${i===5?(freeDaysRag(Number(n))==='green'?'text-success':freeDaysRag(Number(n))==='amber'?'text-warning':'text-destructive'):''}`}>{n}</td>)}</tr>)}</tbody></table></div></section><section className="space-y-3"><div className="flex items-center gap-2"><h2 className="text-lg font-semibold">Books under strain</h2><MetricInfo id="rm.strain" definition="Rising bench estimate or open demand with no available matching candidate." /></div>{strained.length?strained.map(r=><div key={r.book.id} className="border-l-2 border-warning py-2 pl-4"><p className="font-semibold">{r.book.name}</p>{r.strain.rising && <p className="text-sm text-muted-foreground">Bench rising three weeks in a row · market-weighted estimate</p>}{r.strain.unmatched.length>0 && <p className="text-sm text-muted-foreground">{r.strain.unmatched.length} open role lines with no available candidate at 60%+ match</p>}{r.strain.rising && <p className="text-xs text-muted-foreground">{r.strain.series.map(([date,n])=>`${date}: ${Math.round(n)} bench days`).join(' · ')}</p>}</div>):<p className="text-sm text-muted-foreground">No books currently meet the strain rules.</p>}</section></div>;
}
export function LeadershipReadOnlyBanner() {
 const v=useRmViewing(); if(!v.readOnly)return null;
 return <div role="status" className="flex flex-wrap items-center justify-between gap-3 border-y border-border py-3"><div><Badge variant="outline">Read-only leadership view</Badge><p className="mt-1 text-sm">{v.user?.name} · {v.books.map(b=>b.book.name).join(', ')}</p></div><Button variant="outline" size="sm" onClick={closeLeadershipView}><ArrowLeft className="size-4" />Back to leadership</Button></div>;
}
