import { useMemo, useState } from "react";
import {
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

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { HeroMetric, Reveal } from "@/components/dashboard/primitives";
import {
  ActivityStrip,
  GlancePanel,
  HeroHeader,
  PROJECT_QUICK_ACTIONS,
  PeriodSwitch,
  PrioritiesPanel,
  QuickActions,
  ViewFullHistory,
} from "@/components/dashboard/shared";
import { getProjectDashboard, greeting } from "@/data/dashboard";
import { getPeriodTiles } from "@/data/dashboard-period";
import type { DashboardPeriod } from "@/data/period";

const MIX_COLORS = [
  "var(--primary)",
  "oklch(0.62 0.13 129.5)",
  "oklch(0.48 0.1 129.5)",
  "oklch(0.35 0.06 129.5)",
  "oklch(0.62 0 0)",
  "oklch(0.8 0 0)",
];

function MarginGauge({
  projectedPct,
  soldPct,
  floorPct,
  breaches,
}: {
  projectedPct: number;
  soldPct: number;
  floorPct: number;
  breaches: boolean;
}) {
  const max = Math.max(soldPct, projectedPct, floorPct) + 10;
  const angle = (pct: number) => 180 - (Math.min(pct, max) / max) * 180;
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const point = (pct: number, r: number) => {
    const a = rad(angle(pct));
    return `${100 + r * Math.cos(a)},${100 - r * Math.sin(a)}`;
  };
  const arc = (pct: number) => {
    const a = rad(angle(pct));
    return `M 20 100 A 80 80 0 0 1 ${100 + 80 * Math.cos(a)} ${100 - 80 * Math.sin(a)}`;
  };

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 200 116" className="w-full max-w-[280px]">
        <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="var(--muted)" strokeWidth="14" strokeLinecap="round" />
        <path
          d={arc(projectedPct)}
          fill="none"
          stroke={breaches ? "var(--destructive)" : "var(--primary)"}
          strokeWidth="14"
          strokeLinecap="round"
        />
        <line
          x1={point(floorPct, 62).split(",")[0]}
          y1={point(floorPct, 62).split(",")[1]}
          x2={point(floorPct, 92).split(",")[0]}
          y2={point(floorPct, 92).split(",")[1]}
          stroke="var(--destructive)"
          strokeWidth="2.5"
        />
        <line
          x1={point(soldPct, 62).split(",")[0]}
          y1={point(soldPct, 62).split(",")[1]}
          x2={point(soldPct, 92).split(",")[0]}
          y2={point(soldPct, 92).split(",")[1]}
          stroke="var(--foreground)"
          strokeWidth="2.5"
          strokeDasharray="3 2"
        />
        <text x="100" y="96" textAnchor="middle" className="fill-foreground text-[26px] font-semibold">
          {projectedPct.toFixed(0)}%
        </text>
      </svg>
      <div className="mt-3 flex flex-wrap justify-center gap-2 text-xs text-muted-foreground">
        <Badge variant="outline" className="font-normal">
          Sold {soldPct}%
        </Badge>
        <Badge variant="outline" className="font-normal">
          Floor {floorPct}%
        </Badge>
        <Badge variant={breaches ? "destructive" : "secondary"} className="font-normal">
          {breaches ? "Below Client Partner floor" : "Within guardrail"}
        </Badge>
      </div>
    </div>
  );
}

export function ProjectDashboard({ name }: { name: string }) {
  const data = useMemo(() => getProjectDashboard(name), [name]);
  const fin = data.financials;
  const [period, setPeriod] = useState<DashboardPeriod>("month");
  const periodTiles = useMemo(() => getPeriodTiles("project", period), [period]);

  return (
    <div className="space-y-6">
      <HeroHeader
        greeting={greeting()}
        name={name}
        dateLabel={data.dateLabel}
        headline={data.headline}
        role={`Engagement Partner · ${fin.engagement.client} programme`}
      />

      <PeriodSwitch value={period} onChange={setPeriod} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {periodTiles.tiles.map((t, i) => (
          <HeroMetric
            key={t.id}
            tile={t}
            delay={60 + i * 70}
            {...(i === 0 ? { tour: "hero-metric" } : {})}
          />
        ))}
      </div>

      <QuickActions actions={PROJECT_QUICK_ACTIONS} />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <PrioritiesPanel items={data.priorities} />
        </div>
        <GlancePanel title="This week at a glance" rows={data.glance} />
      </div>

      <Reveal delay={160}>
        <Card>
          <CardHeader>
            <div className="flex items-start justify-between gap-3">
              <CardTitle>Budget burn — planned vs actual</CardTitle>
              <ViewFullHistory metric="margin" period={period} />
            </div>
            <CardDescription>
              {fin.engagement.name} · {fin.engagement.client}, cumulative spend in SGD
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[340px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={fin.burn} margin={{ left: 12, right: 12, top: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
                  <YAxis
                    tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
                    tickLine={false}
                    axisLine={false}
                    fontSize={12}
                  />
                  <Tooltip
                    formatter={(v: number, n) =>
                      Number.isFinite(v)
                        ? [`SGD ${Math.round(v).toLocaleString("en-SG")}`, String(n)]
                        : [null, null]
                    }
                  />
                  <Legend verticalAlign="bottom" height={28} />
                  <Line
                    type="monotone"
                    dataKey="planned"
                    name="Planned (cumulative)"
                    stroke="var(--foreground)"
                    strokeDasharray="5 5"
                    strokeWidth={1.5}
                    dot={false}
                    animationDuration={1200}
                  />
                  <Line
                    type="monotone"
                    dataKey="actual"
                    name="Actual (cumulative)"
                    stroke="var(--primary)"
                    strokeWidth={2.5}
                    dot={false}
                    connectNulls={false}
                    animationDuration={1200}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </Reveal>

      <div className="grid gap-6 lg:grid-cols-3">
        <Reveal delay={200}>
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="text-base">Team composition</CardTitle>
              <CardDescription>Effort share by team member (FTE-weeks)</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.teamMix}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={58}
                      outerRadius={90}
                      paddingAngle={2}
                    >
                      {data.teamMix.map((s, i) => (
                        <Cell key={s.name} fill={MIX_COLORS[i % MIX_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: number) => [`${v} FTE-weeks`, "Effort"]} />
                    <Legend verticalAlign="bottom" height={28} iconType="circle" />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </Reveal>

        <Reveal delay={240}>
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="text-base">Margin health</CardTitle>
              <CardDescription>Projected against sold and the Client Partner floor</CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              <MarginGauge {...data.margin} />
            </CardContent>
          </Card>
        </Reveal>

        <Reveal delay={280}>
          <ActivityStrip lines={data.activity} />
        </Reveal>
      </div>
    </div>
  );
}
