import { getDefinedDemand, getDemandScope, useDemandScopeVersion } from "@/data/open-demand";
import { averageDemandFte } from "@/data/definitions";
import { DefinedDemand } from "@/components/rm/defined-demand";
import { MetricInfo } from "@/components/rm/dashboard-tiles";
import { DEFINITIONS } from "@/data/definitions";
import { getPursuitDemandByWeek, stageOverrides, teamStore } from "@/data/pursuit-holds";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { AppShell } from "@/components/layout/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  getDemandSupplyByProject,
  getDemandSupplyByProduct,
  getDemandSupplyBySkillSet,
  getDemandVsSupply,
  type DemandSupplyByProjectRow,
  type DemandSupplyByProductRow,
  type DemandSupplyBySkillSetRow,
} from "@/data";
import { useSessionVersion } from "@/data/store";
import { useIsMobile } from "@/hooks/use-mobile";
import { useRmViewing, rmScopeFilter } from '@/data/rm-viewing';

export const Route = createFileRoute("/demand")({
  component: DemandPage,
  head: () => ({
    meta: [
      { title: "Demand vs Supply | Atlas Resourcing" },
      {
        name: "description",
        content:
          "Probability-weighted pipeline demand against available supply across projects, skill sets, products and weeks.",
      },
      { property: "og:title", content: "Demand vs Supply | Atlas Resourcing" },
      {
        property: "og:description",
        content:
          "Weekly and project-level demand and supply in FTE across the Singapore practice.",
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

const GAP_STATUS = {
  critical: { label: "Critical gap", fill: "var(--destructive)", text: "var(--destructive-foreground)" },
  watch: { label: "Watch", fill: "var(--warning)", text: "var(--warning-foreground)" },
  healthy: { label: "Healthy", fill: "var(--success)", text: "var(--success-foreground)" },
} as const;

function SkillSetTick({ x = 0, y = 0, payload }: { x?: number; y?: number; payload?: { value: string } }) {
  const viewing = useRmViewing();
  const row = getDemandSupplyBySkillSet(viewing.isRm ? rmScopeFilter() : undefined).find((item) => item.skillSet === payload?.value);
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
  const viewing = useRmViewing();
  const row = getDemandSupplyByProduct(viewing.isRm ? rmScopeFilter() : undefined).find((item) => item.product === payload?.value);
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

function ProjectTick({ x = 0, y = 0, payload }: { x?: number; y?: number; payload?: { value: string } }) {
  const viewing = useRmViewing();
  const row = getDemandSupplyByProject(viewing.isRm ? rmScopeFilter() : undefined).find((item) => item.project === payload?.value);
  if (!row || !payload) return null;
  const status = GAP_STATUS[row.gapStatus];
  const width = row.gapStatus === "critical" ? 70 : row.gapStatus === "healthy" ? 50 : 40;
  const label = payload.value.length > 28 ? `${payload.value.slice(0, 27)}…` : payload.value;
  return (
    <g transform={`translate(${x},${y})`}>
      <text x={-8} y={-6} textAnchor="end" fill="var(--foreground)" fontSize={12}>{label}</text>
      <rect x={-width - 8} y={1} width={width} height={17} rx={4} fill={status.fill} />
      <text x={-width / 2 - 8} y={13} textAnchor="middle" fill={status.text} fontSize={10} fontWeight={600}>{status.label}</text>
    </g>
  );
}

function ProjectTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: DemandSupplyByProjectRow }> }) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-card">
      <p className="font-medium">{row.project}</p>
      <p className="mb-1 text-muted-foreground">{row.client}</p>
      <p>Demand: {row.demandFTE.toFixed(1)} FTE</p>
      <p>Staffed: {row.supplyFTE.toFixed(1)} FTE</p>
      <p>Gap: {row.gap > 0 ? "+" : ""}{row.gap.toFixed(1)} FTE</p>
    </div>
  );
}

function DemandPage() {
  useDemandScopeVersion();
  const viewing = useRmViewing();
  const definedRows=viewing.isRm?getDefinedDemand(viewing.people,getDemandScope(viewing.userId)):[];
  const filter = viewing.isRm ? rmScopeFilter() : undefined;
  const version = useSessionVersion();
  const isMobile = useIsMobile();

  const teamV = teamStore.useVersion();
  const stageV = stageOverrides.useVersion();
  const series = (() => {
      const pursuit = viewing.isRm ? [] : getPursuitDemandByWeek();
      return getDemandVsSupply(filter).map((p, i) => ({
        pursuit: pursuit[i] ?? 0,
        label: p.label,
        demand: viewing.isRm?definedRows.filter(r=>r.startWeek<=i&&r.endWeek>=i).reduce((sum,r)=>sum+r.weightedFte,0):Math.round((p.committedFte + p.pipelineFte) * 10) / 10,
        supply: p.supplyFte,
      }));
    })();

  const skillSetRows = getDemandSupplyBySkillSet(filter).map(r=>viewing.isRm?{...r,demandFTE:averageDemandFte(definedRows.filter(d=>d.skillSet===r.skillSet))}:r).map(r=>({...r,gap:r.demandFTE-r.supplyFTE,gapStatus:(r.demandFTE-r.supplyFTE>2?"critical":r.demandFTE-r.supplyFTE>0?"watch":"healthy") as "critical"|"watch"|"healthy"})).sort((a,b)=>b.gap-a.gap);
  const productRows = getDemandSupplyByProduct(filter).map(r=>viewing.isRm?{...r,demandFTE:averageDemandFte(definedRows.filter(d=>d.opportunity.requiredRoles[d.roleIndex]?.product===r.product))}:r).map(r=>({...r,gap:r.demandFTE-r.supplyFTE,gapStatus:(r.demandFTE-r.supplyFTE>2?"critical":r.demandFTE-r.supplyFTE>0?"watch":"healthy") as "critical"|"watch"|"healthy"})).sort((a,b)=>b.gap-a.gap);
  const projectRows = getDemandSupplyByProject(filter);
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
  const topProjectGaps = projectRows.filter((row) => row.gap > 0).slice(0, 2);
  const projectCallout = topProjectGaps.length > 0
    ? `${topProjectGaps.map((row) => row.project).join(" and ")} ${topProjectGaps.length === 1 ? "has" : "have"} the largest project staffing gap.`
    : "Current staffing covers probability-weighted demand across all active projects.";

  return (
    <AppShell
      title="Demand vs supply"
      description="Probability-weighted pipeline against the supply that is actually placeable."
    >
      <section className="mb-8 space-y-3"><div className="flex items-center gap-2"><h2 className="text-lg font-semibold">Open demand</h2><MetricInfo id="rm.demand" definition={DEFINITIONS.openDemand.definition}/></div><DefinedDemand/></section>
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
                  <Bar dataKey="demandFTE" name={viewing.isRm?"Unfilled weighted demand (13-week average)":"Gross weighted role demand"} fill="var(--chart-2)" radius={[0, 3, 3, 0]}>
                    <LabelList dataKey="demandFTE" position="right" formatter={(value: number) => value.toFixed(1)} fontSize={11} />
                  </Bar>
                  <Bar dataKey="supplyFTE" name="Availability FTE" fill="var(--availability)" radius={[0, 3, 3, 0]}>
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
                <Bar dataKey="demandFTE" name={viewing.isRm?"Unfilled weighted demand (13-week average)":"Gross weighted role demand"} fill="var(--chart-2)" radius={[0, 3, 3, 0]}>
                  <LabelList dataKey="demandFTE" position="right" formatter={(value: number) => value.toFixed(1)} fontSize={11} />
                </Bar>
                <Bar dataKey="supplyFTE" name="Availability FTE" fill="var(--availability)" radius={[0, 3, 3, 0]}>
                  <LabelList dataKey="supplyFTE" position="right" formatter={(value: number) => value.toFixed(1)} fontSize={11} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card className="shadow-card">
          <CardHeader>
            <CardTitle>Weekly weighted demand against working capacity</CardTitle>
            <CardDescription>
              {viewing.isRm?"Unfilled sold and pipeline roles in the selected demand scope, in weekly FTE.":"Demand is committed work plus probability-weighted pipeline, in FTE."}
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
                <Bar dataKey="demand" name={viewing.isRm?"Unfilled weighted demand":"Weighted total work demand"} fill="var(--primary)" radius={[3, 3, 0, 0]} />
                <Bar dataKey="supply" name="Total working capacity" fill="var(--muted-foreground)" radius={[3, 3, 0, 0]} />
                <Bar dataKey="pursuit" name="Pursuit demand (holds × stage probability)" fill="var(--chart-2)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
      </Card>

      <Card className="mt-6 shadow-card">
        <CardHeader>
          <CardTitle>Demand vs supply by project</CardTitle>
          <CardDescription>{projectCallout}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[620px] w-full" data-tour="demand-project-top-row">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={projectRows} layout="vertical" margin={{ top: 4, right: isMobile ? 34 : 54, left: isMobile ? 0 : 72, bottom: 4 }} barCategoryGap="24%">
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                <XAxis type="number" tickLine={false} axisLine={false} fontSize={12} unit=" FTE" />
                <YAxis type="category" dataKey="project" width={isMobile ? 155 : 235} tickLine={false} axisLine={false} interval={0} tick={<ProjectTick />} />
                <Tooltip content={<ProjectTooltip />} cursor={{ fill: "var(--muted)" }} />
                <Legend iconType="square" wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="demandFTE" name={viewing.isRm?"Unfilled weighted demand (13-week average)":"Gross weighted role demand"} fill="var(--chart-2)" radius={[0, 3, 3, 0]}><LabelList dataKey="demandFTE" position="right" formatter={(value: number) => value.toFixed(1)} fontSize={11} /></Bar>
                <Bar dataKey="supplyFTE" name="Staffed supply" fill="var(--chart-1)" radius={[0, 3, 3, 0]}><LabelList dataKey="supplyFTE" position="right" formatter={(value: number) => value.toFixed(1)} fontSize={11} /></Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </AppShell>
  );
}
