import { Link } from "@tanstack/react-router";
import { useMemo } from "react";

import { SharedPoolCard } from "@/components/operate/operate-view";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getOperateSummary, getSharedPool, isRun } from "@/data/operate";
import type { Engagement } from "@/data/types";

/** Engagement Manager portfolio: run-side demand for operate and hybrid accounts. */
export function OperatePortfolio({ engagements }: { engagements: Engagement[] }) {
  const run = engagements.filter(isRun);
  const rows = useMemo(() => run.map((e) => ({ e, s: getOperateSummary(e) })), [run]);
  const pool = useMemo(() => getSharedPool(run.map((e) => e.id)), [run]);
  if (!run.length) return null;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="shadow-card">
        <CardHeader>
          <CardTitle className="text-base">Operate and hybrid accounts</CardTitle>
          <CardDescription>Forecast need from tickets, changes and coverage, against what is booked.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {rows.map(({ e, s }) => (
            <Link key={e.id} to="/engagement" search={{ e: e.id, tab: "operate" }} className="block rounded-md border border-border p-3 text-sm hover:bg-muted/40">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">{e.client} · {e.name}</span>
                <Badge variant="outline">{e.deliveryModel}</Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Need {s.requiredFte} FTE · booked {s.bookedFte} · gap {s.gapFte > 0 ? "+" : ""}{s.gapFte} · {s.towers} towers · {s.keyPersonRisks} key-person risks
              </p>
            </Link>
          ))}
        </CardContent>
      </Card>
      <SharedPoolCard rows={pool} title="Shared operate pool" description="People split across several run accounts; more than 3 accounts triggers a context-switching warning." />
    </div>
  );
}
