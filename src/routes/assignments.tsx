import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState, type FormEvent } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  CAPABILITIES,
  GRADES,
  RMP_COUNTRIES,
  type Capability,
  type Grade,
} from "@/data";
import { dateFromWeekIndex, defaultDraft, SKILL_LIST, weekIndexFromDate } from "@/data/request";
import { getAllHolds, submitRequest, useRequestVersion } from "@/data/request-store";
import { getOpenDemand, type OpenDemandRow } from "@/data/resource-manager";
import { PIPELINE_STAGES, type PipelineStage } from "@/data/rm-fields";
import { engagements } from "@/data/seed";
import { useSession } from "@/data/session";
import { cn } from "@/lib/utils";
import { getApplications, markApplicationReviewed, useSelfServiceVersion } from "@/data/practitioner-self";
import { opportunities, practitioners } from "@/data/seed";
import { useRmViewing } from '@/data/rm-viewing';
import { weekRange } from '@/data/calendar';
import { PersonLink } from '@/components/people/person-link';

export const Route = createFileRoute("/assignments")({
  component: AssignmentsPage,
  head: () => ({
    meta: [
      { title: "Assignments · Atlas Resourcing" },
      {
        name: "description",
        content:
          "Open demand by pipeline stage, ranked shortlists and guardrail-checked soft-bookings, plus manual role creation.",
      },
      { property: "og:title", content: "Assignments · Atlas Resourcing" },
      {
        property: "og:description",
        content: "Staff Sold and Verbally sold roles first, with the same guardrails as the rest of Atlas.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const STAGE_STYLE: Record<PipelineStage, string> = {
  Sold: "border-primary/40 bg-primary/10 text-primary",
  "Verbally sold": "border-[oklch(0.78_0.16_75)]/40 bg-[oklch(0.78_0.16_75)]/10 text-[oklch(0.55_0.13_75)]",
  Proposed: "border-border bg-secondary text-muted-foreground",
};

const STAGE_RANK: Record<PipelineStage, number> = { Sold: 0, "Verbally sold": 1, Proposed: 2 };

function StageBadge({ stage }: { stage: PipelineStage }) {
  return (
    <Badge variant="outline" className={cn("font-normal", STAGE_STYLE[stage])}>
      {stage}
    </Badge>
  );
}

function AssignmentsPage() {
  const viewing = useRmViewing();
  const navigate = useNavigate();
  const session = useSession();
  const version = useRequestVersion();
  const requester =
    session?.id === "project-manager"
      ? "Project Manager"
      : session?.id === "practice-manager"
        ? "Practice Manager"
        : "Resource Manager";

  const [stage, setStage] = useState<string>("all");
  const [country, setCountry] = useState<string>('all');

  const demand = getOpenDemand()
        .filter((d) => (stage === "all" ? true : d.opportunity.pipelineStage === stage))
        .filter((d) => (country === "all" ? true : d.opportunity.country === country))
        .sort(
          (a, b) =>
            STAGE_RANK[a.opportunity.pipelineStage] - STAGE_RANK[b.opportunity.pipelineStage] ||
            a.startWeek - b.startWeek,
        );
  const holds = getAllHolds().filter(h => !viewing.isRm || viewing.ids.has(h.practitionerId));

  function findCandidates(d: OpenDemandRow) {
    const base = defaultDraft();
    const req = submitRequest({
      ...base,
      title: `${d.opportunity.name} — ${d.grade} ${d.skillSet}`,
      client: d.opportunity.client,
      capability: d.opportunity.capability,
      grade: d.grade,
      skills: d.skills,
      startWeek: d.startWeek,
      endWeek: d.endWeek,
      effortPct: d.percent,
      requestedBy: requester,
    });
    void navigate({ to: "/shortlists", search: { request: req.id } });
  }

  // ---- manual role form
  const sgClients = [...new Set(engagements.filter((e) => e.country === "Singapore").map((e) => e.client))];
  const [title, setTitle] = useState("");
  const [client, setClient] = useState(sgClients[0] ?? "");
  const [capability, setCapability] = useState<Capability>("AI & Data");
  const [grade, setGrade] = useState<Grade>("Senior Consultant");
  const [skillText, setSkillText] = useState("");
  const [start, setStart] = useState(dateFromWeekIndex(1));
  const [end, setEnd] = useState(dateFromWeekIndex(8));
  const [effort, setEffort] = useState("80");
  const [formError, setFormError] = useState<string | null>(null);

  function createRole(e: FormEvent) {
    e.preventDefault();
    const typed = skillText.split(",").map((s) => s.trim()).filter(Boolean);
    const skills = typed
      .map((t) => SKILL_LIST.find((s) => s.toLowerCase() === t.toLowerCase()))
      .filter((s): s is string => Boolean(s));
    const unknown = typed.filter((t) => !SKILL_LIST.some((s) => s.toLowerCase() === t.toLowerCase()));
    const startWeek = weekIndexFromDate(start);
    const endWeek = weekIndexFromDate(end);
    const pct = Number(effort);
    if (!title.trim()) return setFormError("Give the role a name.");
    if (unknown.length) return setFormError(`Unknown skill: ${unknown.join(", ")}`);
    if (endWeek < startWeek) return setFormError("End date must be after the start date.");
    if (!(pct >= 10 && pct <= 100)) return setFormError("Effort must be between 10% and 100%.");
    setFormError(null);
    const req = submitRequest({
      ...defaultDraft(),
      title: title.trim().slice(0, 120),
      client,
      capability,
      grade,
      skills,
      startWeek,
      endWeek,
      effortPct: pct,
      requestedBy: requester,
    });
    void navigate({ to: "/shortlists", search: { request: req.id } });
  }

  return (
    <AppShell
      title="Assignments"
      description="Staff open demand with ranked shortlists. Every booking runs through the usual guardrails."
    >
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3 [&>*]:min-w-0">
        <Card className="xl:col-span-2">
          <CardHeader className="space-y-3">
            <div>
              <CardTitle>Open demand</CardTitle>
              <CardDescription>
                Sold roles first. Shortlists rank the Singapore roster with the same fit, independence,
                margin and client checks used everywhere else.
              </CardDescription>
            </div>
            {!viewing.isRm && <div className="flex flex-wrap items-center gap-2">
              <ToggleGroup type="single" variant="outline" size="sm" className="flex-wrap justify-start" value={stage} onValueChange={(v) => v && setStage(v)}>
                <ToggleGroupItem value="all">All stages</ToggleGroupItem>
                {PIPELINE_STAGES.map((s) => (
                  <ToggleGroupItem key={s} value={s}>{s}</ToggleGroupItem>
                ))}
              </ToggleGroup>
              <Select value={country} onValueChange={setCountry}>
                <SelectTrigger className="h-8 w-40" aria-label="Country"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Core AP</SelectItem>
                  {RMP_COUNTRIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>}
          </CardHeader>
          <CardContent>
            {demand.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No open roles at this stage.</p>
            ) : (
              <ul className="divide-y divide-border">
                {demand.map((d) => (
                  <li key={d.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium">{d.grade} · {d.skillSet}</p>
                        <StageBadge stage={d.opportunity.pipelineStage} />
                        <span className="text-xs text-muted-foreground">{d.opportunity.probabilityPct}%</span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {d.opportunity.name} · {d.opportunity.client} · {d.opportunity.country}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {d.count} × {d.percent}% · {weekRange(d.startWeek,d.endWeek)}
                        {d.skills.length ? ` · ${d.skills.join(", ")}` : ""}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant={d.opportunity.pipelineStage === "Proposed" ? "outline" : "default"}
                      disabled={d.opportunity.country !== 'Singapore' || (viewing.isRm && !viewing.canAct)}
                      title={d.opportunity.country !== "Singapore" ? "Shortlists cover the Singapore roster for now" : undefined}
                      onClick={() => findCandidates(d)}
                    >
                      Find candidates
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <ApplicationsCard onFind={findCandidates} />
          <Card>
            <CardHeader>
              <CardTitle>Create a role</CardTitle>
              <CardDescription>
                One role at a time, for Resource Managers, Engagement Partners and Offering Leads.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={createRole} className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="role-title">Role name</Label>
                  <Input id="role-title" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Data engineer for Bank A" />
                </div>
                <div className="space-y-1.5">
                  <Label>Engagement client</Label>
                  <Select value={client} onValueChange={setClient}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {sgClients.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Capability</Label>
                    <Select value={capability} onValueChange={(v) => setCapability(v as Capability)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {CAPABILITIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Grade</Label>
                    <Select value={grade} onValueChange={(v) => setGrade(v as Grade)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {GRADES.map((g) => <SelectItem key={g} value={g}>{g}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="role-skills">Skills (comma separated)</Label>
                  <Input id="role-skills" value={skillText} onChange={(e) => setSkillText(e.target.value)} placeholder={SKILL_LIST.slice(0, 2).join(", ")} list="role-skill-list" />
                  <datalist id="role-skill-list">
                    {SKILL_LIST.map((s) => <option key={s} value={s} />)}
                  </datalist>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="role-start">Start</Label>
                    <Input id="role-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="role-end">End</Label>
                    <Input id="role-end" type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="role-effort">Effort %</Label>
                  <Input id="role-effort" type="number" min={10} max={100} step={10} value={effort} onChange={(e) => setEffort(e.target.value)} />
                </div>
                {formError ? <p className="text-xs text-destructive">{formError}</p> : null}
                <Button type="submit" className="w-full" disabled={viewing.isRm && !viewing.canAct}>Create role and shortlist</Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Soft-bookings awaiting confirmation</CardTitle>
              <CardDescription>Confirmed through the normal approval chain.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {holds.length === 0 ? (
                <p className="text-sm text-muted-foreground">None yet — soft-book someone from a shortlist.</p>
              ) : (
                holds.slice(0, 6).map((h) => (
                  <div key={h.id} className="flex items-center justify-between gap-2 text-sm">
                    <span><PersonLink id={h.practitionerId}>{h.practitionerName}</PersonLink></span>
                    <span className="text-xs text-muted-foreground">
                      until {new Date(h.expiresAt).toLocaleDateString("en-SG", { day: "numeric", month: "short" })}
                    </span>
                  </div>
                ))
              )}
              <Button asChild variant="outline" size="sm" className="mt-2 w-full">
                <Link to="/holds">Manage soft-bookings</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}

function ApplicationsCard({ onFind }: { onFind: (d: OpenDemandRow) => void }) {
  const viewing = useRmViewing();
  const v = useSelfServiceVersion();
  void v;
  const apps = getApplications().filter(a => !viewing.isRm || viewing.ids.has(a.practitionerId));
  return (
    <Card>
      <CardHeader>
        <CardTitle>Practitioner-initiated applications</CardTitle>
        <CardDescription>People applying to open roles themselves. You decide whether to progress them through the normal shortlist flow.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {apps.length === 0 ? (
          <p className="text-sm text-muted-foreground">No applications yet.</p>
        ) : (
          apps.map((a) => {
            const p = practitioners.find((x) => x.id === a.practitionerId);
            const d = getOpenDemand().find((r) => r.opportunity.id === a.opportunityId && r.roleIndex === a.roleIndex);
            const o = opportunities.find((x) => x.id === a.opportunityId);
            return (
              <div key={a.id} className="space-y-2 rounded-md border border-border p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium"><PersonLink id={a.practitionerId}>{p?.name ?? a.practitionerId}</PersonLink></p>
                  <Badge variant={a.status === "pending" ? "outline" : "secondary"}>{a.status === "pending" ? "Pending" : "Reviewed"}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {p?.grade} · {p?.skillSet} → {o?.name ?? a.opportunityId}{d ? ` (${d.grade} ${d.skillSet})` : ""}
                </p>
                <div className="flex flex-wrap gap-2">
                  {d ? (
                    <Button size="sm" disabled={d.opportunity.country !== 'Singapore' || (viewing.isRm && !viewing.actIds.has(a.practitionerId))} onClick={() => { markApplicationReviewed(a.id); onFind(d); }}>
                      Review in shortlist
                    </Button>
                  ) : null}
                  {a.status === "pending" ? (
                    <Button size="sm" variant="outline" disabled={viewing.isRm && !viewing.actIds.has(a.practitionerId)} onClick={() => markApplicationReviewed(a.id)}>Mark reviewed</Button>
                  ) : null}
                </div>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
