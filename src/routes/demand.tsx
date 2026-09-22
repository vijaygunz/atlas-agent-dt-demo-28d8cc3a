import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  getDemandSupplyByProduct,
  getDemandSupplyBySkillSet,
  getDemandVsSupply,
  getMismatchReasonCounts,
  getOpportunityMatches,
  type DemandSupplyByProductRow,
  type DemandSupplyBySkillSetRow,
} from "@/data";
import { useSessionVersion } from "@/data/store";
import type { MatchStatus } from "@/data/matching";
import { useIsMobile } from "@/hooks/use-mobile";

export const Route = createFileRoute("/demand")({
  component: DemandPage,
  head: () => ({
    meta: [
      { title: "Demand vs Supply | Atlas Resourcing" },
      {
        name: "description",
        content:
          "Probability-weighted pipeline demand against available supply, with role-level match status and mismatch reasons.",
      },
      { property: "og:title", content: "Demand vs Supply | Atlas Resourcing" },
      {
        property: "og:description",
        content:
          "Weekly demand and supply in FTE, opportunity match status and the reasons roles cannot be filled.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Demand vs Supply | Atlas Resourcing" },
      {
        name: "twitter:description",
        content: "Pipeline demand versus available supply across the rolling 13-week window.",
      },
    ],
  }),
});

const STATUS_STYLE: Record<MatchStatus, string> = {
  Matched: "border-transparent bg-primary/15 text-primary",
  "At risk": "border-transparent bg-[oklch(0.78_0.16_75)]/20 text-[oklch(0.5_0.14_75)]",
  Mismatch: "border-transparent bg-destructive/15 text-destructive",
};

const REASON_COLORS = ["oklch(0.55 0.2 27)", "oklch(0.78 0.16 75)", "oklch(0.45 0 0)"];

const GAP_STATUS = {
  critical: { label: "Critical gap", fill: "var(--destructive)", text: "var(--destructive-foreground)" },
  watch: { label: "Watch", fill: "var(--warning)", text: "var(--warning-foreground)" },
  healthy: { label: "Healthy", fill: "var(--success)", text: "var(--success-foreground)" },
} as const;

function SkillSetTick({ x = 0, y = 0, payload }: { x?: number; y?: number; payload?: { value: string } }) {
  const row = getDemandSupplyBySkillSet().find((item) => item.skillSet === payload?.value);
  if (!row || !payload) return null;
  const status = GAP_STATUS[row.gapStatus];
  const width = row.gapStatus === "critical" ? 70 : row.gapStatus === "healthy" ? 50 : 40;
  return (
    <g transform={`translate(${x},${y})`}>
      <text x={-8} y={-6} textAnchor="end" fill="var(--foreground)" fontSize={12}>
        {payload.value}
      </text>
      <rect x={-width - 8} y={1} width={width} height={17} rx={4} fill={status.fill} />
      <text x={-width / 2 - 8} y={13} textAnchor="middle" fill={status.text} fontSize={10} fontWeight={600}>
        {status.label}
      </text>
    </g>
  );
}

function SkillSetTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: DemandSupplyBySkillSetRow }> }) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-card">
      <p className="mb-1 font-medium">{row.skillSet}</p>
      <p>Demand: {row.demandFTE.toFixed(1)} FTE</p>
      <p>Supply: {row.supplyFTE.toFixed(1)} FTE</p>
      <p>Gap: {row.gap > 0 ? "+" : ""}{row.gap.toFixed(1)} FTE</p>
    </div>
  );
}

function ProductTick({ x = 0, y = 0, payload }: { x?: number; y?: number; payload?: { value: string } }) {
  const row = getDemandSupplyByProduct().find((item) => item.product === payload?.value);
  if (!row || !payload) return null;
  const status = GAP_STATUS[row.gapStatus];
  const width = row.gapStatus === "critical" ? 70 : row.gapStatus === "healthy" ? 50 : 40;
  return (
    <g transform={`translate(${x},${y})`}>
      <text x={-8} y={-6} textAnchor="end" fill="var(--foreground)" fontSize={12}>
        {payload.value}
      </text>
      <rect x={-width - 8} y={1} width={width} height={17} rx={4} fill={status.fill} />
      <text x={-width / 2 - 8} y={13} textAnchor="middle" fill={status.text} fontSize={10} fontWeight={600}>
        {status.label}
      </text>
    </g>
  );
}

function ProductTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: DemandSupplyByProductRow }> }) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-card">
      <p className="mb-1 font-medium">{row.product}</p>
      <p>Demand: {row.demandFTE.toFixed(1)} FTE</p>
      <p>Supply: {row.supplyFTE.toFixed(1)} FTE</p>
      <p>Gap: {row.gap > 0 ? "+" : ""}{row.gap.toFixed(1)} FTE</p>
    </div>
  );
}

function DemandPage() {
  useSessionVersion();
  const isMobile = useIsMobile();

  const series = useMemo(
    () =>
      getDemandVsSupply().map((p) => ({
        label: p.label,
        demand: Math.round((p.committedFte + p.pipelineFte) * 10) / 10,
        supply: p.supplyFte,
      })),
    [],
  );

  const matches = useMemo(() => getOpportunityMatches(), []);
  const reasons = useMemo(() => getMismatchReasonCounts(), []);
  const skillSetRows = useMemo(() => getDemandSupplyBySkillSet(), []);
  const productRows = useMemo(() => getDemandSupplyByProduct(), []);
  const topGaps = skillSetRows.filter((row) => row.gap > 0).slice(0, 2);
  const skillSetCallout =
    topGaps.length > 0
      ? `${topGaps.map((row) => row.skillSet).join(" and ")} ${topGaps.length === 1 ? "has" : "have"} the largest demand-supply gap this quarter.`
      : "Supply currently covers demand across all skill sets this quarter.";
  const topProductGaps = productRows.filter((row) => row.gap > 0).slice(0, 2);
  const productCallout =
    topProductGaps.length > 0
      ? `${topProductGaps.map((row) => row.product).join(" and ")} demand is outpacing available supply this quarter.`
      : "Available supply currently covers demand across all products and platforms this quarter.";
  const atRisk = matches.filter((m) => m.status !== "Matched").length;

  return (
    <AppShell
      title="Demand vs supply"
      description="Probability-weighted pipeline against the supply that is actually placeable."
    >
      <Card className="mb-6 shadow-card">
        <CardHeader>
          <CardTitle>Demand vs supply by skill set</CardTitle>
          <CardDescription>{skillSetCallout}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="relative h-[470px] w-full">
              <div
                data-tour="demand-gap-top-row"
                className="pointer-events-none absolute left-0 right-0 top-9 z-10 h-12"
                aria-hidden="true"
              />
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={skillSetRows}
                  layout="vertical"
                  margin={{ top: 4, right: isMobile ? 34 : 54, left: isMobile ? 0 : 42, bottom: 4 }}
                  barCategoryGap="24%"
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                  <XAxis type="number" tickLine={false} axisLine={false} fontSize={12} unit=" FTE" />
                  <YAxis
                    type="category"
                    dataKey="skillSet"
                    width={isMobile ? 145 : 180}
                    tickLine={false}
                    axisLine={false}
                    interval={0}
                    tick={<SkillSetTick />}
                  />
                  <Tooltip content={<SkillSetTooltip />} cursor={{ fill: "var(--muted)" }} />
                  <Legend iconType="square" wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="demandFTE" name="Demand" fill="var(--chart-2)" radius={[0, 3, 3, 0]}>
                    <LabelList dataKey="demandFTE" position="right" formatter={(value: number) => value.toFixed(1)} fontSize={11} />
                  </Bar>
                  <Bar dataKey="supplyFTE" name="Supply" fill="var(--chart-1)" radius={[0, 3, 3, 0]}>
                    <LabelList dataKey="supplyFTE" position="right" formatter={(value: number) => value.toFixed(1)} fontSize={11} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card className="mb-6 shadow-card">
        <CardHeader>
          <CardTitle>Demand vs supply by product/platform</CardTitle>
          <CardDescription>{productCallout}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[390px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={productRows}
                layout="vertical"
                margin={{ top: 4, right: isMobile ? 34 : 54, left: isMobile ? 0 : 42, bottom: 4 }}
                barCategoryGap="24%"
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                <XAxis type="number" tickLine={false} axisLine={false} fontSize={12} unit=" FTE" />
                <YAxis
                  type="category"
                  dataKey="product"
                  width={isMobile ? 125 : 180}
                  tickLine={false}
                  axisLine={false}
                  interval={0}
                  tick={<ProductTick />}
                />
                <Tooltip content={<ProductTooltip />} cursor={{ fill: "var(--muted)" }} />
                <Legend iconType="square" wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="demandFTE" name="Demand" fill="var(--chart-2)" radius={[0, 3, 3, 0]}>
                  <LabelList dataKey="demandFTE" position="right" formatter={(value: number) => value.toFixed(1)} fontSize={11} />
                </Bar>
                <Bar dataKey="supplyFTE" name="Supply" fill="var(--chart-1)" radius={[0, 3, 3, 0]}>
                  <LabelList dataKey="supplyFTE" position="right" formatter={(value: number) => value.toFixed(1)} fontSize={11} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>Weekly demand against supply</CardTitle>
            <CardDescription>
              Demand is committed work plus probability-weighted pipeline, in FTE.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={series} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis tickLine={false} axisLine={false} fontSize={12} />
                <Tooltip
                  contentStyle={{
                    background: "var(--card)",
                    border: "1px solid var(--border)",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  formatter={(v: number, n: string) => [`${v} FTE`, n]}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="demand" name="Weighted demand" fill="var(--primary)" radius={[3, 3, 0, 0]} />
                <Bar dataKey="supply" name="Available supply" fill="oklch(0.72 0 0)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>Why roles cannot be filled</CardTitle>
            <CardDescription>
              {atRisk} of {matches.length} opportunities have at least one unfilled role.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={reasons}
                  dataKey="count"
                  nameKey="reason"
                  cx="50%"
                  cy="45%"
                  innerRadius={58}
                  outerRadius={95}
                  paddingAngle={2}
                  stroke="var(--card)"
                >
                  {reasons.map((r, i) => (
                    <Cell key={r.reason} fill={REASON_COLORS[i % REASON_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: "var(--card)",
                    border: "1px solid var(--border)",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  formatter={(v: number, n: string) => [`${v} roles`, n]}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6 shadow-card">
        <CardHeader>
          <CardTitle>Pipeline opportunities</CardTitle>
          <CardDescription>
            Role-level matching across capability, clearance and seniority.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Opportunity</TableHead>
                <TableHead>Required roles</TableHead>
                <TableHead className="text-right">Probability</TableHead>
                <TableHead>Expected start</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Mismatch reason</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {matches.map((m) => (
                <TableRow key={m.opportunity.id}>
                  <TableCell className="align-top">
                    <p className="font-medium">{m.opportunity.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {m.opportunity.client} · {m.opportunity.capability}
                    </p>
                  </TableCell>
                  <TableCell className="align-top">
                    <ul className="space-y-1 text-xs text-muted-foreground">
                      {m.roles.map((r, i) => (
                        <li key={i}>
                          <span className="text-foreground">
                            {r.required}× {r.role.grade}
                          </span>{" "}
                          · {r.role.skills.join(", ")} · {r.role.clearance} clearance
                          <span className={r.candidates < r.required ? "text-destructive" : "text-primary"}>
                            {" "}
                            ({r.candidates} available)
                          </span>
                        </li>
                      ))}
                    </ul>
                  </TableCell>
                  <TableCell className="text-right align-top tabular-nums">
                    {m.opportunity.probabilityPct}%
                  </TableCell>
                  <TableCell className="align-top text-sm">
                    Week {m.opportunity.expectedStartWeek + 1}
                    <span className="block text-xs text-muted-foreground">
                      {m.opportunity.durationWeeks} weeks
                    </span>
                  </TableCell>
                  <TableCell className="align-top">
                    <Badge variant="outline" className={STATUS_STYLE[m.status]}>
                      {m.status}
                    </Badge>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {m.coveragePct}% covered
                    </span>
                  </TableCell>
                  <TableCell className="align-top">
                    {m.reasons.length === 0 ? (
                      <span className="text-xs text-muted-foreground">—</span>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {m.reasons.map((r) => (
                          <Badge key={r} variant="secondary" className="font-normal">
                            {r}
                          </Badge>
                        ))}
                      </div>
                    )}
                    {m.earlyWarning ? (
                      <Badge
                        variant="outline"
                        className="mt-1 border-primary/40 bg-primary/10 font-normal text-primary"
                      >
                        Flagged {m.leadTimeWeeks} weeks before start
                      </Badge>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </AppShell>
  );
}
