import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, Info, TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";
import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

import { AppShell } from "@/components/layout/app-shell";
import { KpiCard } from "@/components/pm/kpi-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  getAgentInsights,
  getAllocationSplit,
  getBench,
  getCapacityByWeek,
  getDemandVsSupply,
  getOverallUtilisation,
  getPendingApprovals,
  getPyramid,
  getPyramidDeviation,
  getPyramidVsPlan,
  getUtilisationByWeek,
  type InsightSeverity,
} from "@/data";

export const Route = createFileRoute("/overview")({
  component: OverviewPage,
  head: () => ({
    meta: [
      { title: "Overview · Atlas Resourcing" },
      {
        name: "description",
        content:
          "Practice Manager overview: 13-week utilisation, bench, open demand, pyramid deviation and proactive agent insights for the Singapore practice.",
      },
      { property: "og:title", content: "Overview · Atlas Resourcing" },
      {
        property: "og:description",
        content:
          "Utilisation, bench, open demand and agent insights for a Singapore professional services practice.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const GRADE_COLORS = [
  "var(--primary)",
  "oklch(0.62 0.13 129.5)",
  "oklch(0.48 0.1 129.5)",
  "oklch(0.35 0.06 129.5)",
  "oklch(0.55 0 0)",
  "oklch(0.78 0 0)",
];

const SPLIT_COLORS = ["var(--primary)", "oklch(0.78 0.16 75)", "oklch(0.78 0 0)"];

const SEVERITY: Record<
  InsightSeverity,
  { label: string; icon: typeof AlertTriangle; className: string }
> = {
  high: { label: "High", icon: AlertTriangle, className: "bg-destructive/10 text-destructive" },
  medium: { label: "Medium", icon: TriangleAlert, className: "bg-warning/15 text-foreground" },
  low: { label: "Low", icon: Info, className: "bg-secondary text-muted-foreground" },
};

function DonutTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  return (
    <div className="rounded-md border border-border bg-popover px-3 py-2 text-xs shadow-card">
      <p className="font-medium text-popover-foreground">{item.name}</p>
      <p className="text-muted-foreground">
        {item.value} {item.payload.unit ?? ""}
        {item.payload.sharePct !== undefined ? ` · ${item.payload.sharePct}%` : ""}
      </p>
    </div>
  );
}

export function OverviewPage() {
  const [dismissed, setDismissed] = useState<string[]>([]);

  const data = useMemo(() => {
    const utilisation = getUtilisationByWeek();
    const capacity = getCapacityByWeek();
    const demand = getDemandVsSupply();
    const pyramid = getPyramid();
    return {
      utilisation,
      capacity,
      demand,
      pyramid,
      pyramidPlan: getPyramidVsPlan(),
      deviation: getPyramidDeviation(),
      overall: getOverallUtilisation(),
      bench: getBench(3, 5),
      split: getAllocationSplit(),
      approvals: getPendingApprovals(),
      insights: getAgentInsights(),
    };
  }, []);

  const utilTrend = data.utilisation.map((u) => u.utilisationPct);
  const benchTrend = data.capacity.map((c) => Math.round(c.gapFte));
  const demandTrend = data.demand.map((d) => d.pipelineFte);

  const delta = (series: number[]) =>
    Math.round((series[series.length - 1]! - series[0]!) * 10) / 10;

  const gradeData = data.pyramid.map((row) => ({
    name: row.grade,
    value: row.headcount,
    sharePct: row.sharePct,
    unit: "people",
  }));

  const splitData = data.split.map((s) => ({
    name: s.name,
    value: s.fte,
    sharePct: s.sharePct,
    unit: "FTE avg",
  }));

  const insights = data.insights.filter((i) => !dismissed.includes(i.id));

  return (
    <AppShell
      title="Practice overview"
      description="Rolling 13-week view of utilisation, bench and demand across the Singapore practice."
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard
          label="Overall utilisation"
          value={`${data.overall}%`}
          trend={utilTrend}
          delta={delta(utilTrend)}
          footnote="13-week average against billable capacity"
        />
        <KpiCard
          label="Practitioners on bench"
          value={`${data.bench.length}`}
          trend={benchTrend}
          delta={delta(benchTrend)}
          deltaSuffix=" FTE"
          invertDelta
          footnote="More than 5 unallocated days in the next 3 weeks"
        />
        <KpiCard
          label="Open demand"
          value={`${data.demand.reduce((s, d) => s + d.pipelineFte, 0) / data.demand.length > 0 ? Math.round((data.demand.reduce((s, d) => s + d.pipelineFte, 0) / data.demand.length) * 10) / 10 : 0} FTE`}
          trend={demandTrend}
          delta={delta(demandTrend)}
          deltaSuffix=" FTE"
          footnote="Probability-weighted pipeline requirement"
        />
        <KpiCard
          label="Pyramid deviation"
          value={`${data.deviation} pp`}
          trend={data.pyramidPlan.map((r) => Math.abs(r.deviationPct))}
          delta={0}
          invertDelta
          footnote="Largest grade-mix gap versus approved plan"
        />
        <KpiCard
          label="Pending approvals"
          value={`${data.approvals.length}`}
          trend={[2, 3, 3, 4, 5, data.approvals.length]}
          delta={data.approvals.length - 2}
          deltaSuffix=""
          invertDelta
          footnote="Agent proposals awaiting a human decision"
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="shadow-card lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between gap-4">
              <div>
                <CardTitle className="text-base">Agent insights</CardTitle>
                <CardDescription>
                  Raised proactively by the scheduling agents — no request needed.
                </CardDescription>
              </div>
              <Badge variant="secondary" className="font-normal">
                {insights.length} open
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {insights.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                All insights dismissed. The agents will raise new ones as the schedule moves.
              </p>
            ) : (
              insights.map((insight) => {
                const sev = SEVERITY[insight.severity];
                const SevIcon = sev.icon;
                return (
                  <div
                    key={insight.id}
                    className="rounded-lg border border-border p-4 transition-colors hover:border-primary/50"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 gap-3">
                        <span className={`mt-0.5 rounded-md p-1.5 ${sev.className}`}>
                          <SevIcon className="size-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium">{insight.title}</p>
                          <p className="mt-1 text-sm text-muted-foreground">{insight.detail}</p>
                          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            <Badge variant="outline" className="font-normal">
                              {sev.label}
                            </Badge>
                            <span>{insight.agent}</span>
                            <span aria-hidden>·</span>
                            <span>{insight.metric}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex shrink-0 gap-2">
                        <Button size="sm" variant="default">
                          View
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setDismissed((d) => [...d, insight.id])}
                        >
                          Dismiss
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="text-base">Headcount by grade</CardTitle>
              <CardDescription>Current practice population</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={gradeData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="45%"
                      innerRadius={58}
                      outerRadius={90}
                      paddingAngle={2}
                      stroke="var(--background)"
                    >
                      {gradeData.map((_, i) => (
                        <Cell key={i} fill={GRADE_COLORS[i % GRADE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip content={<DonutTooltip />} />
                    <Legend
                      verticalAlign="bottom"
                      iconType="circle"
                      wrapperStyle={{ fontSize: 12 }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="text-base">Allocation split</CardTitle>
              <CardDescription>Average FTE across the 13-week window</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={splitData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="45%"
                      innerRadius={58}
                      outerRadius={90}
                      paddingAngle={2}
                      stroke="var(--background)"
                    >
                      {splitData.map((_, i) => (
                        <Cell key={i} fill={SPLIT_COLORS[i % SPLIT_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip content={<DonutTooltip />} />
                    <Legend
                      verticalAlign="bottom"
                      iconType="circle"
                      wrapperStyle={{ fontSize: 12 }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
