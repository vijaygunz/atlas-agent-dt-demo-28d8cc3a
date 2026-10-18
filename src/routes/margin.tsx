import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { getMarginRows, getMarginTarget, setMarginTarget, useMarginTargetVersion } from "@/data/margin-target";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/margin")({
  component: MarginPage,
  head: () => ({
    meta: [
      { title: "Margin vs Target · Atlas Resourcing" },
      { name: "description", content: "Live and pipeline engagement margins against the practice margin target and floors." },
      { property: "og:title", content: "Margin vs Target · Atlas Resourcing" },
      { property: "og:description", content: "See which engagements sit below target or floor." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function MarginPage() {
  useMarginTargetVersion();
  const target = getMarginTarget();
  const rows = getMarginRows();
  const count = (s: string) => rows.filter((r) => r.status === s).length;
  const max = Math.max(60, ...rows.map((r) => r.marginPct));
  const min = Math.min(0, ...rows.map((r) => r.marginPct));
  const pos = (v: number) => `${((Math.max(min, v) - min) / (max - min)) * 100}%`;

  return (
    <AppShell title="Margin vs Target" description="Live engagements and pipeline against the practice margin target. Floors are set per engagement.">
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-4">
          <Card className="sm:col-span-1">
            <CardHeader className="pb-2"><CardDescription>Practice target</CardDescription><CardTitle className="text-2xl">{target}%</CardTitle></CardHeader>
            <CardContent>
              <Slider min={5} max={60} step={1} value={[target]} onValueChange={(v) => setMarginTarget(v[0] ?? target)} aria-label="Margin target" />
            </CardContent>
          </Card>
          {(["Above target", "Below target", "Below floor"] as const).map((s) => (
            <Card key={s}>
              <CardHeader className="pb-2"><CardDescription>{s}</CardDescription>
                <CardTitle className={cn("text-2xl", s === "Below floor" && "text-destructive", s === "Below target" && "text-warning")}>{count(s)}</CardTitle>
              </CardHeader>
            </Card>
          ))}
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Margin by engagement</CardTitle>
            <CardDescription>Lowest first · dashed line is the target, red tick is the floor</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {rows.map((r) => (
              <div key={`${r.kind}-${r.id}`} className="grid gap-2 text-sm sm:grid-cols-[minmax(0,16rem)_1fr_7rem] sm:items-center">
                <div className="min-w-0">
                  <div className="truncate font-medium">{r.name}</div>
                  <div className="truncate text-xs text-muted-foreground">{r.client} · {r.kind}</div>
                </div>
                <div className="relative h-5 rounded bg-secondary">
                  <div
                    className={cn("absolute inset-y-0 left-0 rounded", r.status === "Below floor" ? "bg-destructive" : r.status === "Below target" ? "bg-warning" : "bg-success")}
                    style={{ width: pos(r.marginPct) }}
                  />
                  <div className="absolute inset-y-[-3px] border-l-2 border-dashed border-foreground" style={{ left: pos(target) }} />
                  <div className="absolute inset-y-0 w-0.5 bg-destructive" style={{ left: pos(r.floorPct) }} />
                </div>
                <div className="flex items-center justify-between gap-2 sm:justify-end">
                  <span className="font-semibold">{r.marginPct}%</span>
                  <Badge variant={r.status === "Below floor" ? "destructive" : "outline"} className="font-normal">{r.status}</Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
