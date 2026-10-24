import { createFileRoute } from "@tanstack/react-router";
import { ClearanceDisclaimer } from "@/components/pm/clearance-disclaimer";
import { AlertTriangle, Check, Send, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";

import { AppShell } from "@/components/layout/app-shell";
import { MarginWaterfall } from "@/components/pm/margin-waterfall";
import { ReasoningTrace } from "@/components/pm/reasoning-trace";
import { getEngagementFinancials } from "@/data/engagement-financials";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { engagements } from "@/data/seed";
import { getEmEngagements } from "@/data/em";
import { useSession } from "@/data/session";
import {
  buildChangeProposal,
  getEngagementEconomics,
  isActionSent,
  marginImpact,
  recordMarginDecision,
  sendRampForApproval,
  useEconomicsVersion,
  type ChangeKind,
  type EngagementEconomics,
} from "@/data/economics";
import { GRADES, type Grade } from "@/data/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/economics")({
  validateSearch: (s: Record<string, unknown>): { e?: string } => (typeof s["e"] === "string" ? { e: s["e"] } : {}),
  component: EconomicsPage,
  head: () => ({
    meta: [
      { title: "Economics & guardrails · Atlas Resourcing" },
      {
        name: "description",
        content:
          "Projected margin against the sold margin and the Client Partner-approved floor, client constraint checks and change-management actions.",
      },
      { property: "og:title", content: "Economics & guardrails · Atlas Resourcing" },
      {
        property: "og:description",
        content: "Margin gauge, client constraint chips and ramp-up or ramp-down proposals.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const singaporeEngagements = engagements.filter((engagement) => engagement.country === "Singapore");

function MarginGauge({ eco, projected }: { eco: EngagementEconomics; projected: number }) {
  const max = 60;
  const clamp = (v: number) => Math.max(0, Math.min(max, v));
  const breach = projected < eco.floorPct;
  const data = [
    { name: "margin", value: clamp(projected) },
    { name: "rest", value: max - clamp(projected) },
  ];

  return (
    <div className="relative">
      <ResponsiveContainer width="100%" height={200}>
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            startAngle={180}
            endAngle={0}
            cx="50%"
            cy="85%"
            innerRadius={70}
            outerRadius={100}
            stroke="none"
            isAnimationActive={false}
          >
            <Cell fill={breach ? "var(--destructive)" : "var(--primary)"} />
            <Cell fill="var(--muted)" />
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-x-0 bottom-4 text-center">
        <p className={cn("text-3xl font-semibold", breach ? "text-destructive" : "text-foreground")}>
          {projected}%
        </p>
        <p className="text-xs text-muted-foreground">projected margin</p>
      </div>
    </div>
  );
}

function EconomicsPage() {
  useEconomicsVersion();
  const session = useSession();
  const { e: requested } = Route.useSearch();
  // Engagement Managers see their own portfolio; other personas keep the Singapore list.
  const options = session?.id === "engagement-manager" ? getEmEngagements() : singaporeEngagements;
  const initial = options.find((x) => x.id === requested)?.id ?? options[0]!.id;
  const [engagementId, setEngagementId] = useState(initial);
  const eco = getEngagementEconomics(engagementId)!;

  const [grade, setGrade] = useState<Grade>("Manager");
  const [weeksToAdd, setWeeksToAdd] = useState(6);
  const [rationale, setRationale] = useState("");
  const [decision, setDecision] = useState<string | null>(null);

  const impact = useMemo(
    () => marginImpact(eco, grade, weeksToAdd, 80),
    [eco, grade, weeksToAdd],
  );

  const [changeKind, setChangeKind] = useState<ChangeKind>("Scope");
  const [magnitude, setMagnitude] = useState(20);
  const proposal = useMemo(
    () => buildChangeProposal(eco, changeKind, magnitude),
    [eco, changeKind, magnitude],
  );

  return (
    <AppShell
      title="Economics"
      description="Margin guardrail, client constraints and the change-management envelope for each engagement."
    >
      <div className="mb-6 max-w-sm">
        <Label className="mb-1.5 block text-xs text-muted-foreground">Engagement</Label>
        <Select value={engagementId} onValueChange={(v) => { setEngagementId(v); setDecision(null); }}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {options.map((e) => (
              <SelectItem key={e.id} value={e.id}>
                {e.name} · {e.client}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="shadow-[var(--shadow-card)]">
          <CardHeader>
            <CardTitle className="text-base">Margin vs floor</CardTitle>
          </CardHeader>
          <CardContent>
            <MarginGauge eco={eco} projected={impact.projectedMarginPct} />
            <div className="grid grid-cols-3 gap-2 text-center text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Sold</p>
                <p className="font-semibold">{eco.soldMarginPct}%</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Current</p>
                <p className="font-semibold">{eco.projectedMarginPct}%</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Client Partner floor</p>
                <p className="font-semibold text-destructive">{eco.floorPct}%</p>
              </div>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              {eco.headcount} people allocated · SGD {eco.weeklyCostSgd.toLocaleString("en-SG")} per
              week at rate card.
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-[var(--shadow-card)] lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Test an allocation against the floor</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label className="mb-1.5 block text-xs text-muted-foreground">Grade to add</Label>
                <Select value={grade} onValueChange={(v) => { setGrade(v as Grade); setDecision(null); }}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {GRADES.map((g) => (
                      <SelectItem key={g} value={g}>
                        {g}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="mb-1.5 block text-xs text-muted-foreground">
                  Duration · {weeksToAdd} weeks at 80%
                </Label>
                <Slider
                  value={[weeksToAdd]}
                  min={1}
                  max={13}
                  step={1}
                  onValueChange={([v]) => { setWeeksToAdd(v ?? 1); setDecision(null); }}
                />
              </div>
            </div>

            <div
              className={cn(
                "rounded-lg border p-3 text-sm",
                impact.breachesFloor
                  ? "border-destructive/40 bg-destructive/5"
                  : "border-primary/30 bg-primary/5",
              )}
            >
              <p className="font-medium">
                {impact.breachesFloor
                  ? `Blocked — projected margin ${impact.projectedMarginPct}% falls below the ${eco.floorPct}% Client Partner floor.`
                  : `Within guardrail — projected margin ${impact.projectedMarginPct}% stays above the ${eco.floorPct}% floor.`}
              </p>
              <p className="text-muted-foreground">
                Adds SGD {impact.costSgd.toLocaleString("en-SG")} of delivery cost at rate card.
              </p>
            </div>

            <ReasoningTrace
              label="How did Atlas check this allocation?"
              steps={[
                {
                  label: "Calculated added delivery cost",
                  detail: `${grade} for ${weeksToAdd} weeks at 80% adds SGD ${impact.costSgd.toLocaleString("en-SG")} at rate card.`,
                },
                {
                  label: "Margin check",
                  detail: `${impact.projectedMarginPct}% projected margin against the ${eco.floorPct}% Client Partner-approved floor.`,
                  status: impact.breachesFloor ? "failed" : "passed",
                },
                ...eco.constraints.map((constraint) => ({
                  label: `${constraint.label} check`,
                  detail: constraint.detail,
                  status: constraint.passed ? ("passed" as const) : ("failed" as const),
                })),
                {
                  label: "Result",
                  detail: impact.breachesFloor
                    ? "Blocked pending a Client Partner override with a written rationale."
                    : "The allocation is inside the margin floor; the existing client constraints remain visible below.",
                  status: impact.breachesFloor ? ("failed" as const) : ("passed" as const),
                },
              ]}
            />

            {impact.breachesFloor ? (
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">
                  Client Partner override rationale (required)
                </Label>
                <Textarea
                  value={rationale}
                  onChange={(e) => setRationale(e.target.value)}
                  placeholder="Why is the practice accepting a margin below the floor?"
                  rows={3}
                />
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-3">
              <Button
                disabled={impact.breachesFloor && rationale.trim().length < 10}
                onClick={() => {
                  recordMarginDecision({
                    eco,
                    grade,
                    projectedMarginPct: impact.projectedMarginPct,
                    override: impact.breachesFloor,
                    rationale: impact.breachesFloor ? rationale.trim() : "Within the approved floor.",
                    decidedBy: impact.breachesFloor ? eco.engagement.partner : eco.engagement.projectManager,
                  });
                  setDecision(
                    impact.breachesFloor
                      ? `Client Partner override recorded by ${eco.engagement.partner}.`
                      : "Allocation approved inside the guardrail.",
                  );
                  setRationale("");
                }}
              >
                {impact.breachesFloor ? `Override as ${eco.engagement.partner}` : "Approve allocation"}
              </Button>
              {decision ? <p className="text-sm text-primary">{decision}</p> : null}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6 shadow-[var(--shadow-card)]">
        <CardHeader>
          <CardTitle className="text-base">Sold margin to projected margin</CardTitle>
        </CardHeader>
        <CardContent>
          <MarginWaterfall steps={getEngagementFinancials(engagementId)!.waterfall} />
          <p className="mt-2 text-xs text-muted-foreground">
            Each step shows what moved margin away from the sold position: scope change, rate mix and
            over-servicing.
          </p>
        </CardContent>
      </Card>

      <Card className="mt-6 shadow-[var(--shadow-card)]">
        <CardHeader>
          <CardTitle className="text-base">Client constraints</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {eco.constraints.map((c) => (
            <div
              key={c.label}
              className={cn(
                "rounded-lg border p-3",
                c.passed ? "border-primary/30 bg-primary/5" : "border-destructive/40 bg-destructive/5",
              )}
            >
              <div className="flex items-center gap-2">
                {c.passed ? (
                  <Check className="size-4 text-primary" />
                ) : (
                  <X className="size-4 text-destructive" />
                )}
                <p className="text-sm font-medium">{c.label}</p>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{c.detail}</p>
            </div>
          ))}
          <ClearanceDisclaimer />
        </CardContent>
      </Card>

      <Card className="mt-6 shadow-[var(--shadow-card)]">
        <CardHeader>
          <CardTitle className="text-base">Change management</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label className="mb-1.5 block text-xs text-muted-foreground">What changed</Label>
              <Select value={changeKind} onValueChange={(v) => setChangeKind(v as ChangeKind)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(["Scope", "Timeline", "Budget"] as ChangeKind[]).map((k) => (
                    <SelectItem key={k} value={k}>
                      {k}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="mb-1.5 block text-xs text-muted-foreground">
                Magnitude · {magnitude}%
              </Label>
              <Slider
                value={[magnitude]}
                min={-40}
                max={40}
                step={5}
                onValueChange={([v]) => setMagnitude(v ?? 0)}
              />
            </div>
          </div>

          <div className="rounded-lg border border-border bg-secondary/40 p-4 text-sm">
            <div className="flex flex-wrap items-center gap-4">
              <span>
                Team envelope <strong>{proposal.currentFte} FTE</strong> →{" "}
                <strong>{proposal.revisedFte} FTE</strong>
              </span>
              <Badge variant="secondary" className="font-normal">
                Margin after: {proposal.marginAfterPct}%
              </Badge>
              {proposal.marginAfterPct < eco.floorPct ? (
                <Badge variant="destructive" className="font-normal">
                  <AlertTriangle className="size-3" /> Below floor
                </Badge>
              ) : null}
            </div>
            <p className="mt-2 text-muted-foreground">{proposal.narrative}</p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {proposal.actions.map((a) => {
              const sent = isActionSent(a.id);
              return (
                <div key={a.id} className="rounded-lg border border-border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={a.kind === "Ramp-up" ? "default" : "secondary"} className="font-normal">
                      {a.kind}
                    </Badge>
                    <span className="text-xs text-muted-foreground">from week {a.fromWeek}</span>
                  </div>
                  <p className="mt-2 text-sm">{a.detail}</p>
                  <Button
                    size="sm"
                    variant={sent ? "secondary" : "outline"}
                    className="mt-3"
                    disabled={sent}
                    onClick={() => sendRampForApproval(eco, a)}
                  >
                    <Send className="size-3.5" /> {sent ? "Sent for approval" : "Send for approval"}
                  </Button>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </AppShell>
  );
}
