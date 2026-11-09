import { createFileRoute } from "@tanstack/react-router";
import { PersonLink } from "@/components/people/person-link";
import { PricingImportDialog } from '@/components/pricing-import-dialog';
import { ShiftDatesAction } from '@/components/rm/shift-engagement';
import { savedBookingEdits } from '@/data/scheduling-edits';
import { ChangeRequestManager } from '@/components/pm/change-request-manager';
import { PhaseTwoAction } from '@/components/pm/phase-two';
import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { AppShell } from "@/components/layout/app-shell";
import { OperateView } from "@/components/operate/operate-view";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { isRun } from "@/data/operate";
import { KpiCard } from "@/components/pm/kpi-card";
import { MarginWaterfall } from "@/components/pm/margin-waterfall";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getEngagementFinancials } from "@/data/engagement-financials";
import { engagements } from "@/data/seed";
import { getEmEngagements } from "@/data/em";
import { useSession } from "@/data/session";
import type { Grade } from "@/data/types";

export const Route = createFileRoute("/engagement")({
  validateSearch: (s: Record<string, unknown>): { e?: string; tab?: "operate" } => ({
    ...(typeof s["e"] === "string" ? { e: s["e"] } : {}),
    ...(s["tab"] === "operate" ? { tab: "operate" as const } : {}),
  }),
  component: MyEngagementPage,
  head: () => ({
    meta: [
      { title: "My Engagement · Atlas Resourcing" },
      {
        name: "description",
        content:
          "Chargeability, projected margin, budget burn and team cost for the engagement you run, with planned versus actual burn and a margin waterfall.",
      },
      { property: "og:title", content: "My Engagement · Atlas Resourcing" },
      {
        property: "og:description",
        content: "Engagement financials: burn, cost by grade, effort split and margin bridge.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const GRADE_COLORS: Record<Grade, string> = {
  Analyst: "oklch(0.88 0.06 130)",
  Consultant: "oklch(0.82 0.11 130)",
  "Senior Consultant": "oklch(0.742 0.181 129.5)",
  Manager: "oklch(0.62 0.15 130)",
  "Senior Manager": "oklch(0.48 0.12 132)",
  Director: "oklch(0.34 0.08 135)",
};

const SLICE_COLORS = [
  "oklch(0.742 0.181 129.5)",
  "oklch(0.62 0.15 130)",
  "oklch(0.82 0.11 130)",
  "oklch(0.48 0.12 132)",
  "oklch(0.88 0.06 130)",
  "oklch(0.78 0.16 75)",
  "oklch(0.34 0.08 135)",
  "oklch(0.70 0 0)",
];

const sgd = (n: number) => `SGD ${Math.round(n).toLocaleString("en-SG")}`;
const singaporeEngagements = engagements.filter((engagement) => engagement.country === "Singapore");

function MyEngagementPage() {
  const session = useSession();
  const bookingVersion=savedBookingEdits.useVersion();
  const { e: requested, tab: requestedTab } = Route.useSearch();
  const [tab, setTab] = useState<"financials" | "operate">(requestedTab ?? "financials");
  // Engagement Managers see their own portfolio; other personas keep the Singapore list.
  const options = session?.id === "engagement-manager" ? getEmEngagements() : singaporeEngagements;
  const initial = options.find((x) => x.id === requested)?.id ?? options[0]!.id;
  const [engagementId, setEngagementId] = useState(initial);
  const fin = useMemo(() => getEngagementFinancials(engagementId)!, [engagementId,bookingVersion]);

  const burnTrend = fin.burn.map((b) => (Number.isNaN(b.actual) ? b.planned : b.actual));
  const marginDelta = Math.round((fin.projectedMarginPct - fin.soldMarginPct) * 10) / 10;

  return (
    <AppShell
      title="My Engagement"
      description="The financial picture for the engagement you run: chargeability, margin, burn and team cost."
    >
      <div className="mb-6 max-w-sm">
        <div className="mb-3 flex flex-wrap gap-2"><ShiftDatesAction key={`shift-${engagementId}`} engagementId={engagementId}/><PricingImportDialog key={engagementId} targetId={engagementId}/><ChangeRequestManager key={`cr-${engagementId}`} engagementId={engagementId}/><PhaseTwoAction key={`phase-${engagementId}`} engagementId={engagementId}/></div>
        <Label className="mb-1.5 block text-xs text-muted-foreground">Engagement</Label>
        <Select value={engagementId} onValueChange={setEngagementId}>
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

      {isRun(fin.engagement) && (
        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)} className="mb-4">
          <TabsList>
            <TabsTrigger value="financials">Financials</TabsTrigger>
            <TabsTrigger value="operate">Operate{fin.engagement.deliveryModel === "hybrid" ? " (run side)" : ""}</TabsTrigger>
          </TabsList>
        </Tabs>
      )}
      {isRun(fin.engagement) && tab === "operate" ? (
        <OperateView engagement={fin.engagement} />
      ) : (
      <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Team chargeability"
          value={`${fin.teamChargeabilityPct}%`}
          trend={fin.team.slice(0, 8).map((m) => m.chargeabilityPct)}
          delta={Math.round((fin.teamChargeabilityPct - 80) * 10) / 10}
          footnote={`${fin.team.length} people allocated to ${fin.engagement.name}.`}
        />
        <KpiCard
          label="Projected margin"
          value={`${fin.projectedMarginPct}%`}
          trend={fin.waterfall.map((w) => w.to)}
          delta={marginDelta}
          footnote={`Sold at ${fin.soldMarginPct}%, Client Partner floor ${fin.floorPct}%.`}
        />
        <KpiCard
          label="Budget burn"
          value={`${fin.budgetBurnPct}%`}
          trend={burnTrend}
          delta={Math.round((fin.budgetBurnPct - 50) * 10) / 10}
          invertDelta
          footnote={`${sgd(fin.spentSgd)} of ${sgd(fin.budgetSgd)} committed.`}
        />
        <KpiCard
          label="Open roles"
          value={String(fin.openRoles)}
          trend={[fin.openRoles + 2, fin.openRoles + 2, fin.openRoles + 1, fin.openRoles]}
          delta={-2}
          deltaSuffix=""
          invertDelta
          footnote="Roles still to fill across this client and capability."
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="shadow-card lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Planned vs actual burn by week</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={fin.burn} margin={{ top: 8, right: 8, bottom: 4, left: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  contentStyle={{
                    background: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  formatter={(v: number, name: string) => [sgd(v), name]}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  type="monotone"
                  dataKey="planned"
                  name="Planned (cumulative)"
                  stroke="var(--muted-foreground)"
                  strokeDasharray="5 4"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="actual"
                  name="Actual (cumulative)"
                  stroke="var(--primary)"
                  strokeWidth={2.5}
                  dot={false}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="shadow-card">
          <CardHeader>
            <CardTitle className="text-base">Effort split by team member</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={fin.effortSplit}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={58}
                  outerRadius={90}
                  paddingAngle={2}
                  stroke="none"
                >
                  {fin.effortSplit.map((s, i) => (
                    <Cell key={s.name} fill={SLICE_COLORS[i % SLICE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  formatter={(v: number, n: string) => [`${v} FTE-weeks`, n]}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle className="text-base">Cost by grade by month</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={fin.costByGradeMonth} margin={{ top: 8, right: 8, bottom: 4, left: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                  contentStyle={{
                    background: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  formatter={(v: number, n: string) => [sgd(v), n]}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {fin.gradesPresent.map((g, i) => (
                  <Bar
                    key={g}
                    dataKey={g}
                    stackId="g"
                    fill={GRADE_COLORS[g]}
                    radius={i === fin.gradesPresent.length - 1 ? [3, 3, 0, 0] : 0}
                    isAnimationActive={false}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="shadow-card">
          <CardHeader>
            <CardTitle className="text-base">Sold margin to projected margin</CardTitle>
          </CardHeader>
          <CardContent>
            <MarginWaterfall steps={fin.waterfall} height={300} />
            <p className="mt-2 text-xs text-muted-foreground">
              Scope change, rate mix and over-servicing account for the {marginDelta >= 0 ? "+" : ""}
              {marginDelta}pp move from the sold {fin.soldMarginPct}% to {fin.projectedMarginPct}%.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6 shadow-card">
        <CardHeader>
          <CardTitle className="text-base">Team members</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead className="text-right">Allocation</TableHead>
                  <TableHead className="text-right">Chargeability</TableHead>
                  <TableHead className="text-right">Weeks</TableHead>
                  <TableHead className="text-right">Cost to project</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {fin.team.map((m, mi) => (
                  <TableRow key={`${m.practitioner.id}-${mi}`}>
                    <TableCell className="font-medium"><PersonLink id={m.practitioner.id} from="engagement">{m.practitioner.name}</PersonLink></TableCell>
                    <TableCell className="text-muted-foreground">{m.role}</TableCell>
                    <TableCell className="text-right">{m.allocationPct}%</TableCell>
                    <TableCell className="text-right">
                      <Badge
                        variant={m.chargeabilityPct >= 75 ? "secondary" : "outline"}
                        className="font-normal"
                      >
                        {m.chargeabilityPct}%
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">{m.weeksOnEngagement}</TableCell>
                    <TableCell className="text-right">{sgd(m.costToProject)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
      </>
      )}
    </AppShell>
  );
}
