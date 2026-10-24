import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/layout/app-shell";
import { PersonLink } from "@/components/people/person-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  getCoacheeOpportunities,
  getCoachPractitioners,
  getRecommendations,
  isRecommended,
  recommendToPracticeManager,
  useCoachVersion,
} from "@/data/coach";
import type { NextMove } from "@/data/people-page";
import type { Practitioner } from "@/data/types";

export const Route = createFileRoute("/opportunities")({
  component: OpportunitiesPage,
  head: () => ({
    meta: [
      { title: "Opportunities · Atlas Resourcing" },
      { name: "description", content: "Open roles and pursuits that match each coachee's interests and skills." },
      { property: "og:title", content: "Opportunities · Atlas Resourcing" },
      { property: "og:description", content: "Recommend coachees to the Practice Manager — no direct assignment." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function OpportunitiesPage() {
  useCoachVersion();
  const people = getCoachPractitioners();
  return (
    <AppShell
      title="Opportunities"
      description="Recommendations go to the Practice Manager as an approval. Nobody is assigned and the coachee isn't contacted."
    >
      <div className="space-y-4">
        {getRecommendations().length > 0 && (
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="text-base">Sent recommendations</CardTitle>
              <CardDescription>Pending Practice Manager review as "Coach recommendation" approvals.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              {getRecommendations().map((r) => (
                <p key={r.id}>
                  {people.find((p) => p.id === r.practitionerId)?.name ?? r.practitionerId} → {r.title}{" "}
                  <span className="text-xs text-muted-foreground">· {r.client} · pending review</span>
                </p>
              ))}
            </CardContent>
          </Card>
        )}
        {people.map((p) => {
          const moves = getCoacheeOpportunities(p);
          return (
            <Card key={p.id} className="shadow-card">
              <CardHeader>
                <CardTitle className="text-base">
                  <PersonLink id={p.id} from="direct">{p.name}</PersonLink>
                </CardTitle>
                <CardDescription>
                  {p.grade} · {p.capability}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {moves.length === 0 && <p className="text-sm text-muted-foreground">No matching open roles or pursuits right now.</p>}
                {moves.map((m, i) => (
                  <MoveRow key={`${m.title}-${i}`} p={p} move={m} />
                ))}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </AppShell>
  );
}

function MoveRow({ p, move }: { p: Practitioner; move: NextMove }) {
  const [note, setNote] = useState("");
  const done = isRecommended(p.id, move.title);
  return (
    <div className="rounded-md border border-border p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="font-medium">
            {move.title} <Badge variant="outline" className="ml-1">{move.kind}</Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            {move.client} · {move.detail}
          </p>
        </div>
        {done && <Badge variant="outline">Recommended · pending review</Badge>}
      </div>
      <p className="mt-2 text-sm">{move.reason}</p>
      {!done && (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional note for the Practice Manager" aria-label="Note" />
          <Button
            size="sm"
            className="shrink-0"
            onClick={() => {
              recommendToPracticeManager(p, move, note);
              toast.success("Recommendation sent for approval");
            }}
          >
            Recommend to Practice Manager
          </Button>
        </div>
      )}
    </div>
  );
}
