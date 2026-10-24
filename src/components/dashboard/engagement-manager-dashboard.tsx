import { useState } from "react";
import { Info } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useDataVersion } from "@/data/remote/bus";
import { explain } from "@/data/provenance";
import { getPortfolioSummary } from "@/data/portfolio";

const MODEL_LABEL = { project: "Project", operate: "Operate", hybrid: "Hybrid" } as const;

export function EngagementManagerDashboard({ name }: { name: string }) {
  useDataVersion();
  const rows = getPortfolioSummary();
  const [showHow, setShowHow] = useState(false);
  const how = explain("portfolio.engagements");
  const team = rows.reduce((s, r) => s + r.teamSize, 0);
  const soft = rows.reduce((s, r) => s + r.softBooked, 0);
  const rolling = rows.reduce((s, r) => s + r.rollingOff, 0);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Good to see you, {name}</h2>
        <p className="text-sm text-muted-foreground">
          You run {rows.length} engagements with {team} people on them today.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Engagements", rows.length],
          ["People staffed", team],
          ["Soft-booked", soft],
          ["Rolling off in 5 weeks", rolling],
        ].map(([label, value]) => (
          <Card key={label} className="shadow-card">
            <CardContent className="pt-4">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="shadow-card">
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
          <CardTitle className="text-base">My portfolio</CardTitle>
          <Button variant="ghost" size="sm" onClick={() => setShowHow((v) => !v)}>
            <Info className="size-4" /> How was this calculated?
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {showHow && (
            <div className="rounded-md border bg-muted/40 p-3 text-xs text-muted-foreground">
              <p>{how.method}</p>
              <p>Sources: {how.sourceEntities.join(", ")} · Filters: {how.filtersApplied.join(", ") || "none"} · As of {how.asOf}</p>
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3">Engagement</th>
                  <th className="py-2 pr-3">Country</th>
                  <th className="py-2 pr-3">Model</th>
                  <th className="py-2 pr-3 text-right">Team</th>
                  <th className="py-2 pr-3 text-right">Avg load</th>
                  <th className="py-2 pr-3 text-right">Sold / floor</th>
                  <th className="py-2">Service scope</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.engagement.id} className="border-t">
                    <td className="py-2 pr-3">
                      <p className="font-medium">{r.engagement.name}</p>
                      <p className="text-xs text-muted-foreground">{r.engagement.client}</p>
                    </td>
                    <td className="py-2 pr-3">{r.engagement.country}</td>
                    <td className="py-2 pr-3">
                      <Badge variant="secondary">{MODEL_LABEL[r.engagement.deliveryModel ?? "project"]}</Badge>
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">{r.teamSize}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{r.avgAllocationPct}%</td>
                    <td className="py-2 pr-3 text-right tabular-nums">
                      {r.engagement.soldMarginPct}% / {r.engagement.marginFloorPct}%
                    </td>
                    <td className="py-2 text-xs text-muted-foreground">
                      {r.engagement.serviceScope
                        ? `${r.engagement.serviceScope.slaTier} · ${r.engagement.serviceScope.coverageHours}`
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
