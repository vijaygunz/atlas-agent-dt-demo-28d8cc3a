import { createFileRoute } from "@tanstack/react-router";
import { PersonLink } from "@/components/people/person-link";
import { useState } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { weeks } from "@/data/calendar";
import type { OpenDemandRow } from "@/data/resource-manager";
import {
  getCandidates,
  getDecision,
  getRoleQueue,
  getUpskillPlan,
  READY_THRESHOLD,
  recordDecision,
  undoDecision,
  useRoleFillVersion,
  type RoleCandidate,
} from "@/data/role-fill";
import { useSession } from "@/data/session";
import { cn } from "@/lib/utils";
import { useRmViewing } from '@/data/rm-viewing';

export const Route = createFileRoute("/role-fill")({
  component: RoleFillPage,
  head: () => ({
    meta: [
      { title: "Role Fill · Atlas Resourcing" },
      { name: "description", content: "Every open role in one queue, with matched candidates and upskill plans." },
      { property: "og:title", content: "Role Fill · Atlas Resourcing" },
      { property: "og:description", content: "Pick a candidate, request an external source or escalate." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const wk = (i: number) => weeks[i]?.label ?? `W${i + 1}`;

function RoleFillPage() {
  useRmViewing();
  useRoleFillVersion();
  const queue = getRoleQueue();
  const open = queue.filter((d) => !getDecision(d.id)).length;
  return (
    <AppShell title="Role Fill" description="Every open role in one queue — pick a candidate, request an external source or escalate.">
      <p className="mb-4 text-sm text-muted-foreground">
        {open} of {queue.length} roles still open. Candidates match at 60% or better on skills and grade. {READY_THRESHOLD}%+ can fill
        the role; 60–89% need an upskill plan reviewed first. Nothing is booked until confirmed.
      </p>
      <div className="space-y-4">
        {queue.map((d) => <RoleCard key={d.id} d={d} />)}
      </div>
    </AppShell>
  );
}

function RoleCard({ d }: { d: OpenDemandRow }) {
  const viewing = useRmViewing();
  const session = useSession();
  const by = session?.name ?? "Resource Manager";
  const decision = getDecision(d.id);
  const [expanded, setExpanded] = useState(false);
  const [planFor, setPlanFor] = useState<string | null>(null);
  const candidates = expanded ? getCandidates(d) : [];

  return (
    <Card>
      <CardHeader className="space-y-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <CardTitle className="text-base">{d.count}× {d.grade} · {d.skillSet}</CardTitle>
            <CardDescription>
              {d.opportunity.name} · {wk(d.startWeek)}–{wk(d.endWeek)} · {d.percent}% · {d.opportunity.probabilityPct}% chance
            </CardDescription>
          </div>
          {decision ? (
            <div className="flex items-center gap-2">
              <Badge variant="secondary">
                {decision.action === "proposed"
                  ? `Proposed ${decision.practitionerId}${decision.upskill ? " + upskill" : ""}`
                  : decision.action === "external" ? "External source requested" : "Escalated"}
              </Badge>
              <Button size="sm" variant="ghost" disabled={viewing.isRm && !viewing.canAct} onClick={() => undoDecision(d.id)}>Undo</Button>
            </div>
          ) : (
            <Button size="sm" variant="outline" onClick={() => setExpanded((v) => !v)}>
              {expanded ? "Hide candidates" : "Show candidates"}
            </Button>
          )}
        </div>
      </CardHeader>
      {expanded && !decision && (
        <CardContent className="space-y-3">
          {candidates.length === 0 && <p className="text-sm text-muted-foreground">No one in the market matches at 60% or better.</p>}
          {candidates.map((c) => (
            <CandidateRow
              key={c.practitioner.id}
              c={c}
              d={d}
              showPlan={planFor === c.practitioner.id}
              onTogglePlan={() => setPlanFor(planFor === c.practitioner.id ? null : c.practitioner.id)}
              onPick={() => recordDecision(d, "proposed", by, c)}
            />
          ))}
          <div className="flex flex-wrap gap-2 border-t pt-3">
            <Button size="sm" variant="outline" disabled={viewing.isRm && !viewing.canAct} onClick={() => recordDecision(d, "external", by)}>Request external source</Button>
            <Button size="sm" variant="outline" disabled={viewing.isRm && !viewing.canAct} onClick={() => recordDecision(d, "escalated", by)}>Escalate to Offering Lead</Button>
          </div>
        </CardContent>
      )}
    </Card>
  );
}

function CandidateRow({
  c, d, showPlan, onTogglePlan, onPick,
}: { c: RoleCandidate; d: OpenDemandRow; showPlan: boolean; onTogglePlan: () => void; onPick: () => void }) {
  const viewing = useRmViewing();
  const readOnly = viewing.isRm && !viewing.actIds.has(c.practitioner.id);
  const ready = c.match >= READY_THRESHOLD;
  const plan = !ready && showPlan ? getUpskillPlan(c.practitioner, d) : null;
  const available = c.weeksFree === c.totalWeeks;
  return (
    <div className="rounded-md border p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <PersonLink id={c.practitioner.id} from="rolefill" className="font-medium">{c.practitioner.name}</PersonLink>{" "}
          <span className="text-muted-foreground">· {c.practitioner.grade} · {c.practitioner.skillSet}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge className={cn(ready ? "bg-success text-success-foreground" : "bg-warning text-warning-foreground")}>{c.match}% match</Badge>
          <Badge variant="outline" className={cn("font-normal", !available && "text-destructive")}>
            Free {c.weeksFree}/{c.totalWeeks} wks
          </Badge>
          <Badge variant="outline" className="font-normal">Margin {c.marginPct}%</Badge>
          {ready ? (
            <Button size="sm" onClick={onPick} disabled={c.weeksFree === 0 || readOnly}>Propose</Button>
          ) : (
            <Button size="sm" variant="outline" onClick={onTogglePlan}>{showPlan ? "Hide upskill plan" : "Review upskill plan"}</Button>
          )}
        </div>
      </div>
      {c.missingSkills.length > 0 && (
        <p className="mt-1 text-xs text-muted-foreground">Gaps: {c.missingSkills.join(", ")}</p>
      )}
      {plan && (
        <div className="mt-3 space-y-2 rounded-md bg-secondary/60 p-3">
          <p className="text-xs font-medium">Upskill plan — {plan.totalDays} learning days</p>
          {plan.courses.map((co) => (
            <div key={co.title} className="flex justify-between text-xs"><span>{co.title}</span><span>{co.days} days</span></div>
          ))}
          <p className={cn("text-xs", plan.feasible === "not-feasible" ? "text-destructive" : "text-muted-foreground")}>
            {plan.feasible === "before-start"
              ? `Fits before the role starts (${plan.freeDaysBeforeStart} free days available).`
              : plan.feasible === "within-13-weeks"
                ? `Not enough free days before start (${plan.freeDaysBeforeStart}); fits within 13 weeks (${plan.freeDays13Weeks} free days) alongside the role.`
                : `Cannot be completed within 13 weeks at current availability (${plan.freeDays13Weeks} free days).`}
          </p>
          <Button size="sm" onClick={onPick} disabled={plan.feasible === 'not-feasible' || c.weeksFree === 0 || readOnly}>
            Propose with upskill plan
          </Button>
        </div>
      )}
    </div>
  );
}
