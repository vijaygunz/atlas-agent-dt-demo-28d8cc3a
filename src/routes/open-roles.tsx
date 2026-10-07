import { createFileRoute } from "@tanstack/react-router";
import { Check, Send } from "lucide-react";

import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { weeks } from "@/data/calendar";
import { applicationFor, applyToRole, getMyOpenRoles, getSelf, useSelfServiceVersion } from "@/data/practitioner-self";

export const Route = createFileRoute("/open-roles")({
  component: OpenRolesPage,
  head: () => ({
    meta: [
      { title: "Open Roles · Atlas Resourcing" },
      { name: "description", content: "Open roles that match your skill set and grade, with a plain-language fit explanation and an Apply button." },
      { property: "og:title", content: "Open Roles · Atlas Resourcing" },
      { property: "og:description", content: "See relevant open demand and apply — your Resource Manager decides next steps." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function OpenRolesPage() {
  const version = useSelfServiceVersion();
  void version;
  const p = getSelf();
  const roles = p ? getMyOpenRoles(p) : [];

  return (
    <AppShell title="Open Roles" description="Roles that match your skill set and grade. Applying sends it to your Resource Manager — it doesn't book you.">
      {!p ? (
        <p className="text-sm text-muted-foreground">Your profile could not be found.</p>
      ) : roles.length === 0 ? (
        <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">No open roles match your profile right now.</CardContent></Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {roles.map(({ demand: d, fitSummary, weeksFree, totalWeeks }) => {
            const applied = applicationFor(p.id, d.opportunity.id, d.roleIndex);
            return (
              <Card key={d.id} data-tour="open-role-card">
                <CardHeader className="space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <CardTitle className="text-base">{d.opportunity.name}</CardTitle>
                      <CardDescription>{d.opportunity.client} · {d.opportunity.capability}</CardDescription>
                    </div>
                    <Badge variant="outline" className="font-normal">{d.opportunity.pipelineStage}</Badge>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    <Badge variant="secondary" className="font-normal">{d.grade}</Badge>
                    <Badge variant="secondary" className="font-normal">{d.skillSet}</Badge>
                    <Badge variant="secondary" className="font-normal">{d.percent}% effort</Badge>
                    <Badge variant="secondary" className="font-normal">
                      {weeks[d.startWeek]?.label ?? `Week ${d.startWeek + 1}`} → {weeks[d.endWeek]?.label ?? `Week ${d.endWeek + 1}`}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="rounded-md bg-secondary/60 p-3">
                    <p className="mb-1 text-xs font-medium text-muted-foreground">Why this fits you · {weeksFree}/{totalWeeks} weeks clear</p>
                    <p className="text-sm leading-relaxed">{fitSummary}</p>
                  </div>
                  {applied ? (
                    <Button variant="outline" disabled className="w-full sm:w-auto">
                      <Check className="size-4" /> Applied · {applied.status === "pending" ? "Pending review" : "Reviewed"}
                    </Button>
                  ) : (
                    <Button className="w-full sm:w-auto" onClick={() => applyToRole(p.id, d.opportunity.id, d.roleIndex)}>
                      <Send className="size-4" /> Apply
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
