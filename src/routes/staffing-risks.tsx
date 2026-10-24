import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";

import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { actOnRisk, getStaffingRisks, hasAction, useEmVersion } from "@/data/em";

export const Route = createFileRoute("/staffing-risks")({
  component: StaffingRisksPage,
  head: () => ({
    meta: [
      { title: "Staffing Risks · Atlas Resourcing" },
      { name: "description", content: "Ranked staffing risks across your engagements with plain-language reasons and a suggested action." },
      { property: "og:title", content: "Staffing Risks · Atlas Resourcing" },
      { property: "og:description", content: "Roll-offs, single-person cover and margin-floor risks, ranked." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function StaffingRisksPage() {
  useEmVersion();
  const risks = getStaffingRisks();
  return (
    <AppShell
      title="Staffing Risks"
      description="Ranked worst first. Actions send a request to the Resource Manager or raise an approval — nothing changes bookings directly."
    >
      <ol className="space-y-3">
        {risks.map((r, i) => {
          const done = hasAction(r.id);
          return (
            <li key={r.id}>
              <Card className="shadow-card">
                <CardContent className="flex flex-col gap-3 pt-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex gap-3">
                    <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold tabular-nums">
                      {i + 1}
                    </span>
                    <div>
                      <p className="font-medium">{r.title}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{r.why}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{r.engagement.name}</p>
                    </div>
                  </div>
                  {done ? (
                    <Badge variant="outline" className="shrink-0">
                      {r.action.kind === "approval" ? "Approval raised" : "Request sent"}
                    </Badge>
                  ) : (
                    <Button
                      size="sm"
                      variant={r.action.kind === "approval" ? "default" : "outline"}
                      className="shrink-0"
                      onClick={() => {
                        actOnRisk(r);
                        toast.success(r.action.kind === "approval" ? "Approval raised with the Client Partner" : "Request sent to the Resource Manager");
                      }}
                    >
                      {r.action.label}
                    </Button>
                  )}
                </CardContent>
              </Card>
            </li>
          );
        })}
      </ol>
    </AppShell>
  );
}
