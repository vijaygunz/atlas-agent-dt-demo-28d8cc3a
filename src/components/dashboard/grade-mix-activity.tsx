import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { weeks } from "@/data/calendar";
import { getGradeMixByWeek } from "@/data/grade-mix";
import { auditEvents } from "@/data/seed";
import { cn } from "@/lib/utils";

export function GradeMixCard() {
  const mix = getGradeMixByWeek();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Grade mix — headcount by week</CardTitle>
        <CardDescription>Available people per grade (leave excluded), Singapore</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-xs">
            <thead>
              <tr className="text-muted-foreground">
                <th className="py-1 pr-2 text-left font-medium">Grade</th>
                {weeks.map((w) => <th key={w.index} className="px-1 py-1 font-medium">{w.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {mix.rows.map((r) => (
                <tr key={r.grade} className="border-t">
                  <td className="py-1 pr-2">{r.grade}</td>
                  {r.perWeek.map((n, i) => {
                    const dip = n < Math.max(...r.perWeek);
                    return <td key={i} className={cn("px-1 py-1 text-center", dip && "text-warning font-medium")}>{n}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="flex items-center gap-2 text-sm">
          <span className={cn("size-2 rounded-full", mix.belowPlan ? "bg-warning" : "bg-success")} />
          Grade pyramid: {mix.ratio}:1 junior-to-manager ratio vs plan of {mix.planRatio}:1
          {mix.belowPlan ? " — flagged by Atlas." : " — on plan."}
        </p>
      </CardContent>
    </Card>
  );
}

function ago(ts: string): string {
  const m = Math.max(0, Math.round((Date.now() - new Date(ts).getTime()) / 60000));
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} h ago`;
  return `${Math.round(m / 1440)} d ago`;
}

/** Latest agent and decision events, re-read every few seconds so new actions appear live. */
export function LiveAgentActivity({ limit = 8 }: { limit?: number }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => tick((n) => n + 1), 4000);
    return () => window.clearInterval(id);
  }, []);
  const events = [...auditEvents].sort((a, b) => b.timestamp.localeCompare(a.timestamp)).slice(0, limit);
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-75 motion-reduce:animate-none" />
            <span className="relative inline-flex size-2 rounded-full bg-primary" />
          </span>
          Live agent activity
        </CardTitle>
        <CardDescription>What agents and people did most recently</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {events.map((e) => (
          <div key={e.id} className="border-b pb-2 text-sm last:border-0">
            <div className="flex items-center justify-between gap-2">
              <Badge variant={e.humanOverride ? "secondary" : "outline"} className="font-normal">{e.agent}</Badge>
              <span className="text-xs text-muted-foreground">{ago(e.timestamp)}</span>
            </div>
            <p className="mt-1">{e.action}</p>
            <p className="text-xs text-muted-foreground">{e.outcome}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
