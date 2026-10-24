import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/layout/app-shell";
import { PersonLink } from "@/components/people/person-link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { openPursuits } from "@/data/capability-query";
import { getAvailableFrom } from "@/data/profile";
import { practitioners } from "@/data/seed";

export const Route = createFileRoute("/pursuit-team")({
  component: PursuitTeamPage,
  head: () => ({
    meta: [
      { title: "Pursuit Team · Atlas Resourcing" },
      { name: "description", content: "People already pencilled into each live bid team, with grade, market and availability." },
      { property: "og:title", content: "Pursuit Team · Atlas Resourcing" },
      { property: "og:description", content: "Proposed bid and delivery teams for live pursuits." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function PursuitTeamPage() {
  return (
    <AppShell title="Pursuit Team" description="People already named on each bid. Anyone else stays a count until names are approved.">
      <div className="grid gap-4 lg:grid-cols-2">
        {openPursuits().map((p) => {
          const team = p.proposedTeam.map((id) => practitioners.find((x) => x.id === id)).filter((x) => !!x);
          return (
            <Card key={p.id} className="shadow-card">
              <CardHeader>
                <CardTitle className="text-base">{p.name}</CardTitle>
                <CardDescription>
                  {p.id} · {p.client} · {p.stage} · due {p.submissionDate}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {team.length === 0 && <p className="text-sm text-muted-foreground">No one pencilled in yet.</p>}
                {team.map((m) => {
                  const a = getAvailableFrom(m!.id);
                  return (
                    <div key={m!.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-2 text-sm">
                      <span>
                        <PersonLink id={m!.id} from="direct">{m!.name}</PersonLink>
                        <span className="text-xs text-muted-foreground"> · {m!.grade} · {m!.capability} · {m!.country}</span>
                      </span>
                      {a && <Badge variant="outline">Free from {a.label} · {a.confidence}</Badge>}
                    </div>
                  );
                })}
                <div className="flex flex-wrap gap-1 pt-1">
                  {p.capabilityQueries.map((q) => <Badge key={q} variant="secondary">{q}</Badge>)}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </AppShell>
  );
}
