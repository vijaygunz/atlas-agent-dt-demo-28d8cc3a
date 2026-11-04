import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { SERIES_COLORS } from "@/components/em/em-ui";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getDemandSeries, getSkillCollisions } from "@/data/em";
import { displayWeek,weekRange,weekTooltip } from '@/data/calendar';
import { workforceSettings } from '@/data/workforce-settings';

export const Route = createFileRoute("/portfolio-demand")({
  component: PortfolioDemandPage,
  head: () => ({
    meta: [
      { title: "Portfolio Demand · Atlas Resourcing" },
      { name: "description", content: "13-week required FTE across your engagements, confirmed versus unfilled, with scarce-skill clashes." },
      { property: "og:title", content: "Portfolio Demand · Atlas Resourcing" },
      { property: "og:description", content: "Required FTE by engagement and grade, with sequencing suggestions." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function PortfolioDemandPage() {
  const settingsVersion=workforceSettings.useVersion();
  const [mode, setMode] = useState<"engagement" | "grade">("engagement");
  const { rows, keys } = useMemo(() => getDemandSeries(mode), [mode,settingsVersion]);
  const collisions = useMemo(() => getSkillCollisions(), []);
  const clashWeeks = new Set(collisions.flatMap((c) => c.weeks));

  return (
    <AppShell title="Demand" description="Required FTE over the next 13 weeks across your five engagements.">
      <Card className="shadow-card">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="text-base">Required FTE by week</CardTitle>
            <CardDescription>
              Solid = confirmed people. Faded = unfilled roles. Shaded weeks = several engagements need the same scarce skill.
            </CardDescription>
          </div>
          <Tabs value={mode} onValueChange={(v) => setMode(v as "engagement" | "grade")}>
            <TabsList>
              <TabsTrigger value="engagement">By engagement</TabsTrigger>
              <TabsTrigger value="grade">By grade</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>
        <CardContent>
          <div className="h-[360px] w-full">
            <ResponsiveContainer>
              <BarChart data={rows} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                {[...clashWeeks].map((w) => (
                  <ReferenceArea key={w} x1={displayWeek(w)} x2={displayWeek(w)} fill="var(--warning)" fillOpacity={0.15} />
                ))}
                <XAxis dataKey="label" tick={{ fontSize: 12 }} stroke="var(--muted-foreground)" />
                <YAxis tick={{ fontSize: 12 }} stroke="var(--muted-foreground)" />
                <Tooltip
                  labelFormatter={(_,payload)=>weekTooltip(payload[0]?.payload?.week??0)}
                  contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
                  formatter={(v: number, n: string) => [`${v} FTE`, n.endsWith("__u") ? `${n.slice(0, -3)} · unfilled` : `${n} · confirmed`]}
                />
                <Legend
                  wrapperStyle={{ fontSize: 12 }}
                  formatter={(n: string) => (n.endsWith("__u") ? `${n.slice(0, -3)} (unfilled)` : n)}
                />
                {keys.map((k, i) => (
                  <Bar key={k} dataKey={k} stackId="d" fill={SERIES_COLORS[i % SERIES_COLORS.length]} />
                ))}
                {keys.map((k, i) => (
                  <Bar key={`${k}__u`} dataKey={`${k}__u`} stackId="d" fill={SERIES_COLORS[i % SERIES_COLORS.length]} fillOpacity={0.35} legendType="none" />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card className="mt-6 shadow-card">
        <CardHeader>
          <CardTitle className="text-base">Scarce-skill clashes</CardTitle>
          <CardDescription>Weeks where two or more of your engagements need the same hard-to-find skill.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {collisions.length === 0 && <p className="text-sm text-muted-foreground">No clashes in the next 13 weeks.</p>}
          {collisions.map((c) => (
            <div key={c.skill} className="rounded-md border border-border p-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="bg-warning text-warning-foreground hover:bg-warning">{c.skill}</Badge>
                <span className="text-sm font-medium">{c.engagements.map((e) => e.client).join(" · ")}</span>
                <span className="text-xs text-muted-foreground">
                  {weekRange(c.weeks[0]??0,c.weeks.at(-1)??0)}
                </span>
              </div>
              <p className="mt-2 text-sm">{c.suggestion}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </AppShell>
  );
}
