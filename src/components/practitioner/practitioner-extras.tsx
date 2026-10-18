import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { weeks } from "@/data/calendar";
import {
  GRADE_KPI,
  getMonthlyUtilisation,
  getNextFourWeeks,
  getScorecard,
  getTimeBreakdown,
} from "@/data/practitioner-extras";
import type { Practitioner } from "@/data/types";
import { cn } from "@/lib/utils";

export function PractitionerExtras({ p }: { p: Practitioner }) {
  const months = getMonthlyUtilisation(p);
  const kpi = GRADE_KPI[p.grade];
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>My utilisation by month vs KPI</CardTitle>
          <CardDescription>History, then forecast (f) · {p.grade} target {kpi}%</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={months} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                <XAxis dataKey="month" tick={{ fontSize: 10 }} stroke="var(--muted-foreground)" />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 10 }} stroke="var(--muted-foreground)" />
                <Tooltip formatter={(v) => [`${v}%`, "Utilisation"]} contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} />
                <ReferenceLine y={kpi} stroke="var(--foreground)" strokeDasharray="5 5" />
                <Bar dataKey="pct" radius={[3, 3, 0, 0]}>
                  {months.map((m) => <Cell key={m.month} fill="var(--primary)" fillOpacity={m.forecast ? 0.4 : 1} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>My KPI scorecard</CardTitle>
          <CardDescription>Utilisation = client time ÷ available time (leave excluded)</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {getScorecard(p).map((s) => (
            <div key={s.label} className="flex items-center justify-between border-b pb-2 text-sm last:border-0">
              <span>{s.label}</span>
              <span>
                <span className={cn("font-semibold", s.ok ? "text-success" : "text-warning")}>{s.value}</span>
                <span className="text-xs text-muted-foreground"> / {s.target}</span>
              </span>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Where my time went — year to date</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {getTimeBreakdown(p).map((t) => (
            <div key={t.label} className="text-sm">
              <div className="flex justify-between"><span>{t.label}</span><span className="text-muted-foreground">{t.pct}%</span></div>
              <div className="h-2 rounded bg-secondary"><div className="h-2 rounded bg-primary" style={{ width: `${t.pct}%` }} /></div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader><CardTitle>Planned activity — next 4 weeks</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-4">
          {getNextFourWeeks(p).map((w) => (
            <div key={w.week} className="rounded-md border p-2 text-sm">
              <div className="mb-1 text-xs font-medium text-muted-foreground">{weeks[w.week]?.label}</div>
              {w.items.map((i) => <div key={i} className={cn(i === "Unallocated" && "text-muted-foreground")}>{i}</div>)}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
