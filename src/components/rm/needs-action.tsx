import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { claims, claimRmItem, useRmViewing } from '@/data/rm-viewing';
import { opportunities } from '@/data/seed';
import { weeks } from '@/data/calendar';
import { workforceOrgPath } from '@/data/workforce-org';
import { getDecision, useRoleFillVersion } from '@/data/role-fill';
import {portfolioPeople} from '@/data/rm-dashboard-metrics';
import {filterPeople,getGlobalFilters} from '@/data/rm-global-filters';

export function RmNeedsAction() {
  const v = useRmViewing(); useRoleFillVersion();
  const [error, setError] = useState('');
  const floating = v.user?.role === 'floating-rm';
  const people=floating?filterPeople(portfolioPeople(),getGlobalFilters(),v.date).people:v.people;
  const rows = opportunities.filter(o => workforceOrgPath({ capability: o.capability }).offeringPortfolioId === 'op-tt' && people.some(p => p.country === o.country && p.capability === o.capability))
    .flatMap(o => o.requiredRoles.map((r, i) => ({ o, r, id: `${o.id}-${i}` }))).filter(d => !getDecision(d.id));
  return <section className="mt-6 space-y-3" aria-label="Needs action queue"><h2 className="text-lg font-semibold">{floating ? 'Portfolio-wide needs action' : 'Needs action in this view'}</h2>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <ul className="divide-y border-y">{rows.slice(0, 20).map(d => { const claim = claims.all().find(c => c.id === d.id); return <li key={d.id} className="flex flex-wrap items-center gap-3 py-3 text-sm"><div className="min-w-0 flex-1"><p className="font-medium">{d.r.count}× {d.r.grade} · {d.o.name}</p><p className="text-xs text-muted-foreground">{d.o.country} · {weeks[d.o.expectedStartWeek]?.label} · {d.o.pipelineStage}</p></div>{claim ? <Badge variant="secondary">{claim.userId === v.userId ? 'Picked up by you' : 'Picked up'}</Badge> : <Button size="sm" variant="outline" disabled={!floating && !v.canAct} onClick={() => { try { claimRmItem(d.id); } catch(e) { setError(e instanceof Error ? e.message : 'Could not pick up item'); } }}>Pick up</Button>}<Button asChild size="sm" variant="ghost"><Link to="/role-fill">Open role</Link></Button></li>; })}</ul>
    {!rows.length && <p className="text-sm text-muted-foreground">No open staffing items in this view.</p>}
  </section>;
}