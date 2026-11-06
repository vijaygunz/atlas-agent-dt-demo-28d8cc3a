import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { useRmViewing } from '@/data/rm-viewing';
import { getFilteredPractitioners } from '@/data/selectors';
import { DEMAND_SCOPES, demandSplit, getDefinedDemand, getDemandScope, setDemandScope, useDemandScopeVersion } from '@/data/open-demand';
import { DEFINITIONS } from '@/data/definitions';
import { weekAt } from '@/data/calendar';
import { Select,SelectContent,SelectItem,SelectTrigger,SelectValue } from '@/components/ui/select';
import { pricingVersions } from '@/data/pricing-import';
import { stageOverrides } from '@/data/pursuit-holds';
export function DefinedDemand({compact=false}:{compact?:boolean}){
 const v=useRmViewing();useDemandScopeVersion();pricingVersions.useVersion();stageOverrides.useVersion();const scope=getDemandScope(v.userId);
 const rows=getDefinedDemand(v.isRm?v.people:getFilteredPractitioners(),scope);const split=demandSplit(rows);
 return <section className="min-w-0 space-y-3" aria-label="Open demand scope">{compact?<Select value={scope} onValueChange={id=>setDemandScope(v.userId,id as keyof typeof DEMAND_SCOPES)}><SelectTrigger className="h-7 w-full text-xs" aria-label="Demand scope"><SelectValue/></SelectTrigger><SelectContent>{Object.entries(DEMAND_SCOPES).map(([id,label])=><SelectItem key={id} value={id}>{label}</SelectItem>)}</SelectContent></Select>:<div className="flex flex-wrap gap-1" role="group" aria-label="Demand scope">{Object.entries(DEMAND_SCOPES).map(([id,label])=><Button key={id} size="sm" variant={scope===id?'default':'outline'} onClick={()=>setDemandScope(v.userId,id as keyof typeof DEMAND_SCOPES)}>{label}</Button>)}</div>}
 <p className={compact?'text-xl font-semibold tabular-nums':'text-3xl font-semibold tabular-nums'}>{split.total.toFixed(1)} <span className="text-sm font-normal text-muted-foreground">average weekly open FTE</span></p>
 <div className="flex h-4 w-full overflow-hidden rounded-sm bg-muted" aria-label={`Sold ${split.sold.toFixed(2)} FTE, pipeline ${split.pipeline.toFixed(2)} FTE`}><span className="bg-primary" style={{width:`${split.total?split.sold/split.total*100:0}%`}}/><span className="bg-chart-2" style={{width:`${split.total?split.pipeline/split.total*100:0}%`}}/></div>
 <div className="flex flex-wrap gap-3 text-xs text-muted-foreground"><span className="flex items-center gap-1"><span className="size-2 bg-primary"/>Sold {split.sold.toFixed(1)} FTE</span><span className="flex items-center gap-1"><span className="size-2 bg-chart-2"/>Pipeline {split.pipeline.toFixed(1)} FTE</span></div>
 {!compact&&<><p className="text-xs text-muted-foreground">{DEFINITIONS.openDemand.definition} · {weekAt(0).label} – {weekAt(12).label}. Table figures apply while the role is live.</p><div className="overflow-x-auto border-y border-border"><table className="w-full min-w-[860px] text-sm"><thead><tr className="text-left text-xs text-muted-foreground">{['Role','Engagement','Start','Probability','Weighted FTE','Matching people in my book','Status'].map(h=><th key={h} className="py-3 pr-4">{h}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.id} className="border-t border-border"><td className="py-3 pr-4">{r.grade} · {r.skills.join(', ')}<span className="block text-xs text-muted-foreground">{r.count} unfilled × {r.percent}%</span></td><td className="py-3 pr-4">{r.engagementName}</td><td className="py-3 pr-4 whitespace-nowrap">{weekAt(r.startWeek).weekCommencing}</td><td className="py-3 pr-4">{r.probability}%</td><td className="py-3 pr-4 tabular-nums">{r.weightedFte.toFixed(2)}</td><td className="py-3 pr-4">{r.matchingPeople}</td><td className="py-3 pr-4">{r.source} · {r.status}</td></tr>)}</tbody></table></div>{!rows.length&&<p className="text-sm text-muted-foreground">No unfilled roles in this demand scope and filter selection.</p>}</>}
 {compact&&<Link to="/demand" className="text-xs font-medium text-primary underline underline-offset-4">View unfilled roles</Link>}
 </section>;
}