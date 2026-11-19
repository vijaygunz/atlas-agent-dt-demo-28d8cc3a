import { projectAnchor } from '@/data/search-experience';
import {canSeeFieldLabel,roleForPersona,usePolicyVersion,hasPermission} from '@/data/admin-policy';
import { AVAILABILITY_STYLES, DEFINITIONS } from "@/data/definitions";
import { MetricInfo } from "@/components/rm/dashboard-tiles";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, ArrowLeft, Lock } from "lucide-react";
import { useEffect, useMemo } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { sensitiveFieldsFor } from "@/data/audit";
import { weeks } from "@/data/calendar";
import { getCoachPractitioners } from "@/data/coach";
import { canSeeRestricted, getNextMoves, logProfileView } from "@/data/people-page";
import {
  getAvailabilityForecast,
  getAvailableFrom,
  getProfile,
  PROFICIENCY_LABELS,
  type Confidence,
  type Proficiency,
  type SkillEvidence,
  type WeekStatus,
} from "@/data/profile";
import { allocations, engagements, practitioners } from "@/data/seed";
import { useSession } from "@/data/session";
import { cn } from "@/lib/utils";
import { getApWorkforce } from '@/data/ap-workforce';
import { WorkforceChips } from '@/components/people/workforce-chips';
import { weekTooltip } from '@/data/calendar';
import { canViewRfpName } from '@/data/rfp-teams';
import { drilldowns } from '@/data/capability-query';
import {WorkforceEditor} from '@/components/people/workforce-editor';
import {datedPatterns} from '@/data/workforce-patterns';
import {addedLeave} from '@/data/scenario-workflows';

export const Route = createFileRoute("/people/$id")({
  validateSearch: (s: Record<string, unknown>) => ({ from: typeof s["from"] === "string" ? (s["from"] as string) : "direct" }),
  component: PersonPage,
  notFoundComponent: () => <p className="p-6">Practitioner not found.</p>,
  head: () => ({
    meta: [
      { title: "Practitioner Profile · Atlas Resourcing" },
      { name: "description", content: "Availability, graded skills, certifications, project history and next moves for one practitioner." },
      { property: "og:title", content: "Practitioner Profile · Atlas Resourcing" },
      { property: "og:description", content: "One practitioner's availability, skills, experience and interests in one place." },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const STATUS_STYLE: Record<WeekStatus, string> = {
  confirmed: "bg-primary",
  "soft-hold": "bg-warning",
  pipeline: "bg-chart-3",
  leave: "bg-muted-foreground/50",
  free: "bg-secondary border border-border",
};
const STATUS_LABEL: Record<WeekStatus, string> = {
  confirmed: "Confirmed",
  "soft-hold": "Soft-booked",
  pipeline: "Pipeline",
  leave: "Leave",
  free: "Free",
};
const CONF_STYLE: Record<Confidence, string> = {
  high: "border-success/40 bg-success/10 text-success",
  medium: "border-warning/40 bg-warning/10 text-warning",
  low: "border-border bg-muted text-muted-foreground",
};
const EVIDENCE_LABEL: Record<SkillEvidence, string> = {
  certified: "Certified",
  "manager-validated": "Manager-validated",
  "project-evidenced": "Project-evidenced",
  "self-declared": "Self-declared",
};
const PIE_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

const TODAY = Date.parse(weeks[0]?.startDate ?? "2026-10-26");
const DAY = 864e5;

function ConfidenceChip({ c }: { c: Confidence }) {
  return <span className={cn("rounded-full border px-2 py-0.5 text-xs font-medium first-letter:uppercase", CONF_STYLE[c])}>{c} confidence</span>;
}

function PersonPage() {
  const { id } = Route.useParams();
  const { from } = Route.useSearch();
  const session = useSession();usePolicyVersion();
  drilldowns.useVersion();
  datedPatterns.useVersion();addedLeave.useVersion();
  const exists = practitioners.some((p) => p.id === id) || getApWorkforce().some(p => p.id === id);

  useEffect(() => {
    if (session && exists) logProfileView(id, session, from, `${id}-${session.id}-${from}`);
  }, [id, session, from, exists]);

  const profile = useMemo(() => (exists ? (getCoachPractitioners(), getProfile(id, session?.name)) : undefined), [id, session?.name, exists]);
  if (!profile) {
    return (
      <AppShell title="Practitioner Profile" description="No practitioner with that ID.">
        <p className="text-sm text-muted-foreground">We couldn't find practitioner {id}.</p>
      </AppShell>
    );
  }
  const p = profile.practitioner;
  if(!canViewRfpName(p.capability,session?.id??null))return <AppShell title="Practitioner Profile" description="Approved name access"><p className="text-sm text-muted-foreground">Name drill-down approval is required for this Offering.</p></AppShell>;
  const forecast = getAvailabilityForecast(id);
  const availableFrom = getAvailableFrom(id);
  const current = allocations.find((a) => a.practitionerId === id && a.startWeek <= 0 && a.endWeek >= 0);
  const currentEng = current ? engagements.find((e) => e.id === current.engagementId) : undefined;
  const cleared = canSeeRestricted(session);
  const isCoach = session?.name === p.careerCoach;
  const moves = getNextMoves(id);

  const byLevel = ([4, 3, 2, 1] as Proficiency[])
    .map((lvl) => ({ lvl, skills: profile.skills.filter((s) => s.proficiency === lvl) }))
    .filter((g) => g.skills.length);

  return (
    <AppShell title={p.name} description="Practitioner profile — availability, skills, experience and interests.">
      <div className="space-y-6">
        <Link to="/dashboard" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Back to dashboard
        </Link>

        {/* Header */}
        <Card className="shadow-card">
          <CardContent className="grid gap-4 pt-6 md:grid-cols-[1fr_auto]">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-2xl font-semibold tracking-tight">{p.name}</h2>
                <Badge variant="secondary">{p.grade}</Badge>
                <Badge variant="outline">{p.capability}</Badge>
                <WorkforceChips person={p}/>
              </div>
              <p className="text-sm text-muted-foreground">
                {p.city}, {p.homeCountry}
              </p>
              <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                <div><dt className="inline text-muted-foreground">Current engagement: </dt><dd className="inline">{currentEng ? `${currentEng.name} (${currentEng.client}) · ${current!.percent}%` : "None — on the bench"}</dd></div>
                <div><dt className="inline text-muted-foreground">Coach: </dt><dd className="inline">{p.careerCoach}</dd></div>
                <div><dt className="inline text-muted-foreground">Practice Manager: </dt><dd className="inline">{p.practiceManager}</dd></div>
                <div><dt className="inline text-muted-foreground">Resource Manager: </dt><dd className="inline">{p.resourceManager}</dd></div>
              </dl>
            </div>
            <div className="rounded-lg border bg-muted/30 p-4 md:min-w-56">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Available from</p>
              <p className="mt-1 text-xl font-semibold">{availableFrom ? `${availableFrom.label}` : "Not in next 52 weeks"}</p>
              {availableFrom?.startDate && <p className="text-xs text-muted-foreground">week of {availableFrom.startDate}</p>}
              {availableFrom && <div className="mt-2"><ConfidenceChip c={availableFrom.confidence} /></div>}
            </div>
          </CardContent>
        </Card>

        <WorkforceEditor person={p}/>
        {/* Availability */}
        <Card className="shadow-card">
          <CardHeader>
            <div className="flex items-center gap-2"><CardTitle className="text-base">Availability — next 52 weeks</CardTitle><MetricInfo id="availability.forecast" definition={DEFINITIONS.availability.definition}/></div>
            <CardDescription>Beyond confirmed bookings: Low confidence — pipeline and expected roll-offs only.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <div className="flex min-w-[1664px] gap-1">
                {forecast.map((w) => (
                  <div key={w.week} className="flex flex-1 flex-col items-center gap-1" title={`${weekTooltip(w.week)}: ${w.availability.state}, ${w.availability.freeDays.toFixed(1)} free days / ${w.availability.workingDays} working days, ${w.availability.availabilityFte.toFixed(2)} availability FTE, ${w.confidence} confidence`}>
                    <div className="flex h-20 w-full flex-col justify-end rounded-sm bg-muted/40">
                      <div
                        className={cn("w-full rounded-sm", AVAILABILITY_STYLES[w.availability.state])}
                        style={{ height: `${Math.max(8,w.availablePct)}%` }}
                      />
                    </div>
                    <div className={cn("h-1.5 w-full rounded-full", w.confidence === "high" ? "bg-success" : w.confidence === "medium" ? "bg-warning" : "bg-border")} />
                    <span className="text-[10px] text-muted-foreground">{w.week % 2 === 0 ? w.label.replace(/^W/, "") : ""}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted-foreground">
              {Object.entries(AVAILABILITY_STYLES).map(([s,style]) => (
                <span key={s} className="inline-flex items-center gap-1"><span className={cn("size-3 rounded-sm", style)} />{s}</span>
              ))}
              <span className="inline-flex items-center gap-1"><span className="h-1.5 w-4 rounded-full bg-success" />High</span>
              <span className="inline-flex items-center gap-1"><span className="h-1.5 w-4 rounded-full bg-warning" />Medium</span>
              <span className="inline-flex items-center gap-1"><span className="h-1.5 w-4 rounded-full bg-border" />Low confidence</span>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Skills */}
          <Card className="shadow-card">
            <CardHeader><CardTitle className="text-base">Skills</CardTitle><CardDescription>Grouped by level. Amber dot = not validated in over 18 months.</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              {byLevel.map((g) => (
                <div key={g.lvl}>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{PROFICIENCY_LABELS[g.lvl]}</p>
                  <ul className="space-y-2">
                    {g.skills.map((s) => {
                      const stale = TODAY - Date.parse(s.lastValidated) > 548 * DAY;
                      return (
                        <li key={s.name} className="flex flex-wrap items-center gap-2 text-sm">
                          {stale && <span className="size-2 rounded-full bg-warning" aria-label="Stale skill" />}
                          <span className="font-medium">{s.name}</span>
                          <Badge variant="outline" className="text-xs">{EVIDENCE_LABEL[s.evidence]}</Badge>
                          <span className="text-xs text-muted-foreground">last validated {s.lastValidated}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Certifications */}
          <Card className="shadow-card">
            <CardHeader><CardTitle className="text-base">Certifications</CardTitle></CardHeader>
            <CardContent>
              {profile.certifications.length === 0 ? (
                <p className="text-sm text-muted-foreground">No certifications on record.</p>
              ) : (
                <ul className="space-y-3">
                  {profile.certifications.map((c) => {
                    const days = c.expires ? Math.round((Date.parse(c.expires) - TODAY) / DAY) : null;
                    const expired = days !== null && days < 0;
                    const soon = days !== null && days >= 0 && days <= 90;
                    return (
                      <li key={c.name} className="text-sm">
                        <p className="font-medium">{c.name}</p>
                        <p className="text-xs text-muted-foreground">{c.issuer} · issued {c.issued} · {c.expires ? `expires ${c.expires}` : "no expiry"}</p>
                        {(soon || expired) && (
                          <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-warning">
                            <AlertTriangle className="size-3" /> {expired ? "Expired" : `Expires in ${days} days`}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Project experience */}
        <Card className="shadow-card">
          <CardHeader><CardTitle className="text-base">Project experience</CardTitle></CardHeader>
          <CardContent className="grid gap-6 lg:grid-cols-[1fr_220px]">
            <ol className="relative space-y-4 border-l pl-5">
              {profile.projectHistory.map((h, i) => (
                <li key={i} id={projectAnchor(i)} className="relative scroll-mt-24">
                  <span className="absolute -left-[25px] top-1.5 size-2.5 rounded-full bg-primary" />
                  <p className="text-sm font-medium">{h.engagementName} · {h.client}</p>
                  <p className="text-xs text-muted-foreground">{h.industry} · {h.role} · {h.start} – {h.end} · {h.deliveryModel}</p>
                  <div className="mt-1 flex flex-wrap gap-1">{h.skillsUsed.map((s) => <Badge key={s} variant="secondary" className="text-xs">{s}</Badge>)}</div>
                </li>
              ))}
            </ol>
            <div>
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Years by industry</p>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={profile.industryExperience} dataKey="years" nameKey="industry" innerRadius={40} outerRadius={70} paddingAngle={2}>
                      {profile.industryExperience.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={(v) => `${v} yrs`} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="space-y-1 text-xs">
                {profile.industryExperience.map((x, i) => (
                  <li key={x.industry} className="flex items-center gap-2">
                    <span className="size-2.5 rounded-sm" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                    {x.industry} <span className="ml-auto tabular-nums text-muted-foreground">{x.years} yrs</span>
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Interests */}
          <Card className="shadow-card">
            <CardHeader><CardTitle className="text-base">Interests and aspirations</CardTitle></CardHeader>
            <CardContent>
              {profile.interests ? (
                <dl className="space-y-2 text-sm">
                  {isCoach && !profile.interests.shareWithStaffing && <p className="text-xs text-muted-foreground">Visible to you as Coach only.</p>}
                  <div><dt className="text-xs text-muted-foreground">Preferred roles</dt><dd>{profile.interests.preferredRoles.join(", ")}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Preferred industries</dt><dd>{profile.interests.preferredIndustries.join(", ")}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Skills to grow</dt><dd>{profile.interests.skillsToGrow.join(", ")}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Mobility</dt><dd className="first-letter:uppercase">{profile.interests.mobility}</dd></div>
                </dl>
              ) : (
                <p className="inline-flex items-center gap-2 text-sm text-muted-foreground"><Lock className="size-4" /> Shared with Coach only</p>
              )}
            </CardContent>
          </Card>

          {/* Restricted */}
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="text-base">Restricted people data</CardTitle>
              <CardDescription>{cleared ? "Visible because your role is cleared for restricted fields." : "Masked for your role."}</CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-2 text-sm sm:grid-cols-2">
                {sensitiveFieldsFor(p).map((f) => (
                  <div key={f.label}><dt className="text-xs text-muted-foreground">{f.label}</dt><dd className={cn(!canSeeFieldLabel(f.label,roleForPersona(session)) && "text-muted-foreground")}>{canSeeFieldLabel(f.label,roleForPersona(session)) ? f.value : "•••••• restricted"}</dd></div>
                ))}
              </dl>
            </CardContent>
          </Card>
        </div>

        {/* Next moves */}
        <Card className="shadow-card">
          <CardHeader><CardTitle className="text-base">Good next moves</CardTitle><CardDescription>Open roles or bids that match both skills and interests. Suggestions only — nothing is booked.</CardDescription></CardHeader>
          <CardContent>
            {moves.length === 0 ? (
              <p className="text-sm text-muted-foreground">No open roles or bids match right now.</p>
            ) : (
              <ul className="grid gap-3 md:grid-cols-3">
                {moves.map((m, i) => (
                  <li key={i} className="rounded-lg border p-3">
                    <Badge variant={m.kind === "Pursuit" ? "outline" : "secondary"} className="mb-2">{m.kind}</Badge>
                    <p className="text-sm font-medium">{m.title}</p>
                    <p className="text-xs text-muted-foreground">{m.client} · {m.detail}</p>
                    <p className="mt-2 text-sm">{m.reason}</p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
