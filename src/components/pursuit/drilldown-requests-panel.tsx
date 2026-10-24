import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { decideDrilldown, drilldowns } from "@/data/capability-query";
import { useSession } from "@/data/session";

/** Practice Manager (Offering Lead) decides Pursuit Lead name drill-down requests. */
export function DrilldownRequestsPanel() {
  drilldowns.useVersion();
  const session = useSession();
  const pending = drilldowns.all().filter((r) => r.status === "pending");
  if (session?.id !== "practice-manager" || !pending.length) return null;
  return (
    <Card className="mb-5 shadow-card">
      <CardHeader>
        <CardTitle className="text-base">Name drill-down requests</CardTitle>
        <CardDescription>The Pursuit Lead sees counts only until you approve names for a capability.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {pending.map((r) => (
          <div key={r.id} className="flex flex-col gap-2 rounded-md border border-border p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm">
              <p className="font-medium">
                {r.capability} · {r.pursuitId}
              </p>
              <p className="text-muted-foreground">{r.reason}</p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => decideDrilldown(r.id, true, `${session.name} (${session.role})`)}>
                Approve
              </Button>
              <Button size="sm" variant="outline" onClick={() => decideDrilldown(r.id, false, `${session.name} (${session.role})`)}>
                Decline
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
