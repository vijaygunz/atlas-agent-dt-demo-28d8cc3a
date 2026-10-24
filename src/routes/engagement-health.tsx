import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { MODEL_LABEL } from "@/components/em/em-ui";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { getHealth } from "@/data/em";

export const Route = createFileRoute("/engagement-health")({
  component: EngagementHealthPage,
  head: () => ({
    meta: [
      { title: "Engagement Health · Atlas Resourcing" },
      { name: "description", content: "Scorecards for each engagement: staffing coverage, key-person risk, margin, overtime and sentiment, with a 13-week trend." },
      { property: "og:title", content: "Engagement Health · Atlas Resourcing" },
      { property: "og:description", content: "Per-engagement health radar and 13-week staffing trend." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const tone = (s: number) => (s >= 75 ? "text-success" : s >= 50 ? "text-warning" : "text-destructive");

function EngagementHealthPage() {
  const health = useMemo(() => getHealth(), []);
  const [selected, setSelected] = useState(health[0]?.engagement.id ?? "");
  const h = health.find((x) => x.engagement.id === selected) ?? health[0];

  return (
    <AppShell title="Engagement Health" description="Scores out of 100, higher is healthier. Sentiment is a placeholder until pulse surveys are connected.">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {health.map((x) => {
          const avg = Math.round(x.axes.filter((a) => !a.placeholder).reduce((s, a) => s + a.score, 0) / 4);
          return (
            <button
              key={x.engagement.id}
              type="button"
              onClick={() => setSelected(x.engagement.id)}
              className={cn(
                "rounded-lg border bg-card p-3 text-left shadow-card transition-colors",
                x.engagement.id === h?.engagement.id ? "border-primary ring-1 ring-primary" : "border-border hover:bg-muted/40",
              )}
            >
              <p className="text-sm font-medium">{x.engagement.client}</p>
              <p className="text-xs text-muted-foreground">{MODEL_LABEL[x.engagement.deliveryModel ?? "project"]}</p>
              <p className={cn("mt-1 text-2xl font-semibold tabular-nums", tone(avg))}>{avg}</p>
            </button>
          );
        })}
      </div>

      {h && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="text-base">{h.engagement.client} scorecard</CardTitle>
              <CardDescription>{h.engagement.name}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[280px]">
                <ResponsiveContainer>
                  <RadarChart data={h.axes} outerRadius="72%">
                    <PolarGrid stroke="var(--border)" />
                    <PolarAngleAxis dataKey="axis" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                    <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                    <Radar dataKey="score" stroke="var(--primary)" fill="var(--primary)" fillOpacity={0.3} />
                    <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
                {h.axes.map((a) => (
                  <li key={a.axis} className="flex items-center justify-between gap-2 rounded px-2 py-1 odd:bg-muted/40">
                    <span>
                      {a.axis}
                      {a.placeholder && (
                        <Badge variant="outline" className="ml-2 text-[10px]">
                          Placeholder
                        </Badge>
                      )}
                    </span>
                    <span className={cn("font-semibold tabular-nums", tone(a.score))}>{a.score}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="text-base">13-week trend</CardTitle>
              <CardDescription>Staffing coverage (%) and confirmed FTE by week.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[320px]">
                <ResponsiveContainer>
                  <LineChart data={h.trend} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} stroke="var(--muted-foreground)" />
                    <YAxis yAxisId="l" domain={[0, 100]} tick={{ fontSize: 12 }} stroke="var(--muted-foreground)" />
                    <YAxis yAxisId="r" orientation="right" tick={{ fontSize: 12 }} stroke="var(--muted-foreground)" />
                    <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} />
                    <Line yAxisId="l" dataKey="coverage" name="Coverage %" stroke="var(--primary)" strokeWidth={2} dot={false} />
                    <Line yAxisId="r" dataKey="fte" name="Confirmed FTE" stroke="var(--warning)" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </AppShell>
  );
}
