import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { weeks } from "@/data/calendar";
import {
  decideScheduleRequest,
  getScheduleRequests,
  useScheduleRequestsVersion,
  type ScheduleChangeRequest,
} from "@/data/schedule-requests";
import { practitioners } from "@/data/seed";
import { decideSkill, getSkillSubmissions, useSkillSubmissionsVersion } from "@/data/practitioner-extras";
import { useSession } from "@/data/session";
import { useRmViewing } from '@/data/rm-viewing';

export const Route = createFileRoute("/requests")({
  component: RequestsPage,
  head: () => ({
    meta: [
      { title: "Requests · Atlas Resourcing" },
      { name: "description", content: "Schedule change requests from practitioners, decided with a written rationale." },
      { property: "og:title", content: "Requests · Atlas Resourcing" },
      { property: "og:description", content: "Approve or decline practitioner schedule changes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const wk = (i: number) => weeks[i]?.label ?? `W${i + 1}`;
export const TYPE_LABEL = { add: "Add booking", edit: "Edit dates or days", remove: "Request removal" } as const;

function RequestsPage() {
  const viewing = useRmViewing();
  useScheduleRequestsVersion();
  useSkillSubmissionsVersion();
  const session = useSession();
  const skillSubs = getSkillSubmissions().filter((x) => x.state === 'pending' && (!viewing.isRm || viewing.ids.has(x.practitionerId)));
  const all = getScheduleRequests().filter(r => !viewing.isRm || viewing.ids.has(r.practitionerId));
  const pending = all.filter((r) => r.state === "pending");
  const decided = all.filter((r) => r.state !== "pending");
  return (
    <AppShell title="Requests" description="Schedule changes raised by practitioners. Every decision needs a written rationale and is audited.">
      <div className="space-y-4">
        {pending.length === 0 && skillSubs.length === 0 && (
          <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">No pending requests.</CardContent></Card>
        )}
        {pending.map((r) => <PendingCard key={r.id} r={r} />)}
        {skillSubs.length > 0 && (
          <Card>
            <CardHeader><CardTitle className="text-base">Skill and profile verification</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              {skillSubs.map((x) => (
                <div key={x.id} className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 last:border-0">
                  <div className="min-w-0">
                    <div className="font-medium">{x.id} · {nameOf(x.practitionerId)} · {x.kind === "skill" ? `${x.skill} (${x.level})` : "Profile update"}</div>
                    <div className="text-xs text-muted-foreground">Evidence: {x.evidence}</div>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" disabled={viewing.isRm && !viewing.actIds.has(x.practitionerId)} onClick={() => decideSkill(x.id, true, session?.name ?? "Resource Manager")}>Verify</Button>
                    <Button size="sm" variant="outline" disabled={viewing.isRm && !viewing.actIds.has(x.practitionerId)} onClick={() => decideSkill(x.id, false, session?.name ?? "Resource Manager")}>Decline</Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
        {decided.length > 0 && (
          <Card>
            <CardHeader><CardTitle className="text-base">Decided requests</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {decided.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 last:border-0">
                  <span>{r.id} · {nameOf(r.practitionerId)} · {TYPE_LABEL[r.type]} — {r.label}</span>
                  <span className="text-xs text-muted-foreground">
                    <Badge variant={r.state === "approved" ? "secondary" : "destructive"} className="mr-2">{r.state}</Badge>
                    {r.decidedBy}: “{r.decisionRationale}”
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}

function nameOf(id: string) {
  return practitioners.find((p) => p.id === id)?.name ?? id;
}

function PendingCard({ r }: { r: ScheduleChangeRequest }) {
  const session = useSession();
  const [why, setWhy] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const decide = (approve: boolean) => setErr(decideScheduleRequest(r.id, approve, why, session?.name ?? "Resource Manager"));
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{TYPE_LABEL[r.type]} — {r.label}</CardTitle>
        <CardDescription>
          {r.id} · {nameOf(r.practitionerId)} · {wk(r.fromWeek)}–{wk(r.toWeek)} · {r.daysPerWeek} days/week · raised {new Date(r.raisedAt).toLocaleDateString()}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="rounded-md bg-secondary/60 p-2 text-sm">“{r.reason}”</p>
        <Textarea value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Decision rationale (required)" maxLength={400} />
        {err && <p className="text-xs text-destructive">{err}</p>}
        <div className="flex gap-2">
          <Button size="sm" onClick={() => decide(true)}>Approve</Button>
          <Button size="sm" variant="outline" onClick={() => decide(false)}>Decline</Button>
        </div>
      </CardContent>
    </Card>
  );
}
