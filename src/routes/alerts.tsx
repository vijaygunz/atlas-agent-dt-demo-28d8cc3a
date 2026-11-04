import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getAlerts, type Severity } from "@/data/alerts";
import { weeks } from "@/data/calendar";
import { DEMO_RESOURCE_MANAGER } from "@/data/rm-fields";
import { useRoleFillVersion } from "@/data/role-fill";
import { cn } from "@/lib/utils";
import { useRmViewing } from '@/data/rm-viewing';

export const Route = createFileRoute("/alerts")({
  component: AlertsPage,
  head: () => ({
    meta: [
      { title: "Alerts · Atlas Resourcing" },
      { name: "description", content: "Roll-offs, over-allocation, leave clashes and unstaffed starts flagged by Atlas." },
      { property: "og:title", content: "Alerts · Atlas Resourcing" },
      { property: "og:description", content: "Everything Atlas thinks needs a Resource Manager's attention." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const TONE: Record<Severity, string> = {
  High: "bg-destructive text-destructive-foreground",
  Medium: "bg-warning text-warning-foreground",
  Low: "bg-secondary text-secondary-foreground",
};

function AlertsPage() {
  const viewing = useRmViewing();
  useRoleFillVersion();
  const [mine, setMine] = useState(true);
  const alerts = getAlerts(viewing.isRm ? p => viewing.ids.has(p.id) : mine ? (p) => p.resourceManager === DEMO_RESOURCE_MANAGER : undefined);
  return (
    <AppShell title="Alerts" description="Atlas checks every booking, soft-booking and roll-off against availability. Nothing here changes on its own.">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {!viewing.isRm && <><Button size="sm" variant={mine ? "default" : "outline"} onClick={() => setMine(true)}>My resources</Button>
        <Button size="sm" variant={!mine ? "default" : "outline"} onClick={() => setMine(false)}>All Core AP</Button></>}
        <span className="ml-auto text-sm text-muted-foreground">
          {alerts.filter((a) => a.severity === "High").length} high · {alerts.length} total
        </span>
      </div>
      <p className="mb-4 text-xs text-muted-foreground">
        A roll-off is someone whose free days jump by 3 or more in a week with nothing booked for them afterwards.
      </p>
      <Card>
        <CardContent className="divide-y p-0">
          {alerts.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">No alerts.</p>}
          {alerts.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center gap-3 p-4 text-sm">
              <Badge className={cn("w-16 justify-center", TONE[a.severity])}>{a.severity}</Badge>
              <Badge variant="outline" className="font-normal">{a.kind}</Badge>
              <span className="min-w-0 flex-1">{a.text}</span>
              <span className="text-xs text-muted-foreground">{weeks[a.week]?.label}</span>
              <Button size="sm" variant="outline" asChild>
                <Link to={a.kind === "Unstaffed start" || a.kind === "Roll-off" ? "/role-fill" : "/scheduling"}>{a.action}</Link>
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </AppShell>
  );
}
