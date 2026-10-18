import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  Pie,
  PieChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  ComposedChart,
} from "recharts";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { HeroMetric, Reveal } from "@/components/dashboard/primitives";
import { GradeMixCard, LiveAgentActivity } from "@/components/dashboard/grade-mix-activity";
import {
  ActivityStrip,
  GlancePanel,
  HeroHeader,
  PRACTICE_QUICK_ACTIONS,
  PeriodSwitch,
  PrioritiesPanel,
  QuickActions,
  ViewFullHistory,
} from "@/components/dashboard/shared";
import { getPracticeDashboard, greeting, TARGET_UTILISATION } from "@/data/dashboard";
import { getPeriodTiles } from "@/data/dashboard-period";
import type { DashboardPeriod } from "@/data/period";
import { cn } from "@/lib/utils";

const SPLIT_COLORS = ["var(--primary)", "oklch(0.78 0.16 75)", "oklch(0.82 0 0)"];

export function PracticeDashboard({ name }: { name: string }) {
  const data = useMemo(() => getPracticeDashboard(name), [name]);
  const [period, setPeriod] = useState<DashboardPeriod>("month");
  const periodTiles = useMemo(() => getPeriodTiles("practice", period), [period]);

  return (
    <div className="space-y-6">
      <HeroHeader
        greeting={greeting()}
        name={name}
        dateLabel={data.dateLabel}
        headline={data.headline}
        role="Offering Lead · AI & Data practice"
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

      <QuickActions actions={PRACTICE_QUICK_ACTIONS} />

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
              <CardTitle>13-week utilisation trend</CardTitle>
              <ViewFullHistory metric="utilisation" period={period} />
            </div>
            <CardDescription>
              Actual against the {TARGET_UTILISATION}% target, with the ±5 point tolerance band.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[340px]">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={data.utilisation} margin={{ left: 4, right: 12, top: 8 }}>
                  <defs>
                    <linearGradient id="util-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
                  <YAxis
                    domain={[50, 100]}
                    unit="%"
                    tickLine={false}
                    axisLine={false}
                    fontSize={12}
                  />
                  <ReferenceArea
                    y1={TARGET_UTILISATION - 5}
                    y2={TARGET_UTILISATION + 5}
                    fill="var(--primary)"
                    fillOpacity={0.08}
                  />
                  <Tooltip
                    formatter={(v: number, n) => [`${v}%`, n === "actualPct" ? "Actual" : "Target"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="actualPct"
                    name="Actual"
                    stroke="var(--primary)"
                    strokeWidth={2.5}
                    fill="url(#util-fill)"
                    animationDuration={1200}
                  />
                  <Line
                    type="monotone"
                    dataKey="targetPct"
                    name="Target"
                    stroke="var(--foreground)"
                    strokeDasharray="5 5"
                    strokeWidth={1.5}
                    dot={false}
                    animationDuration={1200}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </Reveal>

      <div className="grid gap-6 lg:grid-cols-3">
        <Reveal delay={200}>
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="text-base">Capacity split</CardTitle>
              <CardDescription>
                <span className="font-medium text-foreground">{data.benchCount}</span> practitioners
                on the bench right now
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.split}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={58}
                      outerRadius={90}
                      paddingAngle={2}
                    >
                      {data.split.map((s, i) => (
                        <Cell key={s.name} fill={SPLIT_COLORS[i % SPLIT_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: number) => [`${v} FTE`, "Average per week"]} />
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
              <CardTitle className="text-base">Pyramid health</CardTitle>
              <CardDescription>Grade mix against the approved plan</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {data.pyramidStrip.map((row) => (
                <div key={row.grade} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">{row.grade}</span>
                    <span
                      className={cn(
                        "tabular-nums",
                        row.tone === "red"
                          ? "text-destructive"
                          : row.tone === "amber"
                            ? "text-[oklch(0.55_0.13_75)]"
                            : "text-muted-foreground",
                      )}
                    >
                      {row.actualPct.toFixed(0)}% vs {row.planPct}% plan (
                      {row.deviationPct > 0 ? "+" : ""}
                      {row.deviationPct.toFixed(1)}pp)
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-secondary">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-700",
                        row.tone === "red"
                          ? "bg-destructive"
                          : row.tone === "amber"
                            ? "bg-[oklch(0.78_0.16_75)]"
                            : "bg-primary",
                      )}
                      style={{ width: `${Math.min(100, row.actualPct * 2.6)}%` }}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </Reveal>

        <Reveal delay={280}>
          <ActivityStrip lines={data.activity} />
        </Reveal>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2"><GradeMixCard /></div>
        <LiveAgentActivity />
      </div>
    </div>
  );
}
