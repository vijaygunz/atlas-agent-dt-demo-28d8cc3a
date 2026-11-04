import { DEFINITIONS, averageFreeDays4, freeDaysRag, ragSettings, getRagThresholds } from "@/data/definitions";
import { dashboardMetrics } from "@/data/rm-dashboard-metrics";
import { allocations } from "@/data/seed";
import { MetricInfo } from "./dashboard-tiles";
import { DefinedDemand } from "./defined-demand";
import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getAvailableQuarters, getAvailableYears, snapshotHeadcount } from "@/data/history";
import { currentDataYear, periodSnapshots, type QuarterSelection } from "@/data/period";
import { TARGET_UTILISATION } from "@/data/reports";
import { getRmDashboard, myPractitionerCountries } from "@/data/resource-manager";
import { getOverallUtilisation } from "@/data/selectors";
import { cn } from "@/lib/utils";
import { AP_ROSTER, getScheduleRows } from "@/data/resource-manager";
import {
  capabilitiesUnder,
  nodesAt,
  useOrgVersion,
  type OrgLevel,
} from "@/data/org-hierarchy";
import { useRmViewing, rmScopeFilter } from '@/data/rm-viewing';
import { countablePeople } from '@/data/workforce-settings';

const LEVEL_LABEL: Record<OrgLevel, string> = { offering: "Offering", portfolio: "Portfolio", bu: "Business unit" };

function OrgRollup({ year, quarter }: { year: number; quarter: QuarterSelection }) {
  const viewing = useRmViewing();
  const orgVersion = useOrgVersion();
  const [level, setLevel] = useState<OrgLevel>("offering");
  const [node, setNode] = useState("all");
  const nodes = useMemo(() => { void orgVersion; return nodesAt(level); }, [level, orgVersion]);
  const nodeName = node === "all" ? `All ${LEVEL_LABEL[level].toLowerCase()}s` : nodes.find((n) => n.id === node)?.name ?? "";

  const { rows, series } = useMemo(() => {
    void orgVersion;
    const caps = capabilitiesUnder(level, node);
    const rows = getScheduleRows(AP_ROSTER).filter((r) => node === "all" || caps.includes(r.practitioner.capability));
    const mix = new Map<string, number>();
    rows.forEach((r) => mix.set(r.practitioner.country, (mix.get(r.practitioner.country) ?? 0) + 1));
    return { rows, series: bookSeries(mix, year, quarter) };
  }, [level, node, year, quarter, orgVersion, viewing.userId, viewing.viewing, viewing.scopeKey]);

  const avgUtil = series.length ? r1(series.reduce((s, p) => s + p.utilisation, 0) / series.length) : 0;
  const forward = rows.length
    ? r1(rows.reduce((s, r) => s + r.weekly.reduce((a, w) => a + w.pct, 0) / r.weekly.length, 0) / rows.length)
    : 0;
  const benchNow = Number(dashboardMetrics(rows.map(r=>r.practitioner),viewing.date).bench);
  const staff = series.length ? r1(series.reduce((s, p) => s + p.staff, 0) / series.length) : 0;
  const benchTarget = Math.max(3, Math.round(rows.length * 0.08));
  const rag = (v: number, good: boolean, ok: boolean): Rag => (good ? "green" : ok ? "amber" : "red");
  const scorecard = [
    { label: "Utilisation (period average)", value: `${avgUtil}%`, target: `${TARGET_UTILISATION}%`, rag: rag(avgUtil, avgUtil >= TARGET_UTILISATION, avgUtil >= TARGET_UTILISATION - 5) },
    { label: "Utilisation (next 13 weeks)", value: `${forward}%`, target: `${TARGET_UTILISATION}%`, rag: rag(forward, forward >= TARGET_UTILISATION, forward >= TARGET_UTILISATION - 5) },
    { label: "People on the bench now", value: String(benchNow), target: `≤ ${benchTarget}`, rag: rag(benchNow, benchNow <= benchTarget, benchNow <= benchTarget * 2) },
    { label: "Average time to staff", value: `${staff} days`, target: "≤ 10 days", rag: rag(staff, staff <= 10, staff <= 14) },
  ];

  return (
    <Card>
      <CardHeader className="space-y-3">
        <div>
          <CardTitle>Org rollup</CardTitle>
          <CardDescription>
            {LEVEL_LABEL[level]}: {nodeName} · {rows.length} people across Core AP
          </CardDescription>
        </div>
        {!viewing.isRm && <div className="flex flex-wrap gap-2">
          <Select
            value={level}
            onValueChange={(v) => {
              const l = v as OrgLevel;
              setLevel(l);
              setNode("all");
            }}
          >
            <SelectTrigger className="w-40" aria-label="Rollup level"><SelectValue /></SelectTrigger>
            <SelectContent>
              {(Object.keys(LEVEL_LABEL) as OrgLevel[]).map((l) => <SelectItem key={l} value={l}>{LEVEL_LABEL[l]}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={node} onValueChange={setNode}>
            <SelectTrigger className="w-64" aria-label="Group"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All groups</SelectItem>
              {nodes.map((n) => <SelectItem key={n.id} value={n.id}>{n.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>}
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {scorecard.map((m) => (
            <div key={m.label} className="rounded-lg border border-border p-4">
              <p className="text-xs text-muted-foreground">{m.label}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{m.value}</p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">Target {m.target}</span>
                <Badge variant="outline" className={cn("font-normal", RAG_STYLE[m.rag])}>{RAG_LABEL[m.rag]}</Badge>
              </div>
            </div>
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis domain={[50, 100]} tick={{ fontSize: 11 }} unit="%" width={40} />
                <Tooltip />
                <ReferenceLine y={TARGET_UTILISATION} stroke="var(--muted-foreground)" strokeDasharray="4 4" />
                <Line type="monotone" dataKey="utilisation" name="Utilisation %" stroke="var(--primary)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} width={36} />
                <Tooltip />
                <Bar dataKey="bench" name="Bench days" fill="oklch(0.78 0.16 75)" radius={[3, 3, 0, 0]} />
                <Bar dataKey="placements" name="Placements" fill="var(--primary)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

type Rag = "green" | "amber" | "red";
const RAG_STYLE: Record<Rag, string> = {
  green: "border-primary/40 bg-primary/10 text-primary",
  amber: "border-[oklch(0.78_0.16_75)]/40 bg-[oklch(0.78_0.16_75)]/10 text-[oklch(0.55_0.13_75)]",
  red: "border-destructive/40 bg-destructive/10 text-destructive",
};
const RAG_LABEL: Record<Rag, string> = { green: "On track", amber: "Watch", red: "Off track" };

const r1 = (v: number) => Math.round(v * 10) / 10;

// The book's history is estimated from each market's history, weighted by
// how many of this RM's people sit in that market and scaled to book size.
export function bookSeries(mix: Map<string, number>, year: number, quarter: QuarterSelection) {
    const total = [...mix.values()].reduce((a, b) => a + b, 0) || 1;
    const byMonth = new Map<string, { label: string; util: number; bench: number; placed: number; staff: number; w: number }>();
    mix.forEach((count, country) => {
      const weight = count / total;
      const scale = count / Math.max(1, snapshotHeadcount(country));
      periodSnapshots({ year, quarter }, country).forEach((s) => {
        const key = s.weekStart.slice(0, 7);
        const m = byMonth.get(key) ?? { label: `${s.monthLabel} ${String(s.year).slice(2)}`, util: 0, bench: 0, placed: 0, staff: 0, w: 0 };
        m.util += s.utilisationPct * weight;
        m.staff += s.avgTimeToStaffDays * weight;
        m.bench += s.benchDaysTotal * scale;
        m.placed += s.approvalsCount * scale;
        m.w += weight;
        byMonth.set(key, m);
      });
    });
    return [...byMonth.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([, m]) => {
        const weeksInMonth = Math.max(1, Math.round(m.w));
        return {
          label: m.label,
          utilisation: r1(m.util / weeksInMonth),
          bench: Math.round(m.bench),
          placements: Math.round(m.placed),
          staff: r1(m.staff / weeksInMonth),
        };
      });
}

export function ResourceManagerReports() {
  const viewing = useRmViewing();
  ragSettings.useVersion();
  const metrics=dashboardMetrics(viewing.people,viewing.date);
  const freeDays=averageFreeDays4(countablePeople(viewing.people,'availability'),allocations,viewing.date);
  const years = getAvailableYears();
  const [year, setYear] = useState(currentDataYear());
  const [quarter, setQuarter] = useState<QuarterSelection>("full");
  const book = getRmDashboard();

  const mix = new Map<string, number>();
  viewing.people.forEach(p => mix.set(p.country, (mix.get(p.country) ?? 0) + 1));
  const series = bookSeries(mix, year, quarter);

  const current = getOverallUtilisation(rmScopeFilter());
  const avgUtil = series.length ? r1(series.reduce((s, p) => s + p.utilisation, 0) / series.length) : 0;
  const benchTotal = series.reduce((s, p) => s + p.bench, 0);
  const placements = series.reduce((s, p) => s + p.placements, 0);
  const staff = series.length ? r1(series.reduce((s, p) => s + p.staff, 0) / series.length) : 0;

  const scorecard: { label: string; value: string; target: string; rag: Rag }[] = [
    {
      label: "Utilisation (period average)",
      value: `${avgUtil}%`,
      target: `${TARGET_UTILISATION}%`,
      rag: avgUtil >= TARGET_UTILISATION ? "green" : avgUtil >= TARGET_UTILISATION - 5 ? "amber" : "red",
    },
    {
      label: "Utilisation (next 13 weeks)",
      value: `${current}%`,
      target: `${TARGET_UTILISATION}%`,
      rag: current >= TARGET_UTILISATION ? "green" : current >= TARGET_UTILISATION - 5 ? "amber" : "red",
    },
    {
      label: "People on the bench now",
      value: String(metrics.bench),
      target: "≤ 3",
      rag: Number(metrics.bench) <= 3 ? "green" : Number(metrics.bench) <= 6 ? "amber" : "red",
    },
    {
      label: "Average time to staff",
      value: `${staff} days`,
      target: "≤ 10 days",
      rag: staff <= 10 ? "green" : staff <= 14 ? "amber" : "red",
    },
  ];

  return (
    <AppShell
      title="Reports"
      description="Utilisation, bench and placements for the people in your book."
    >
      <div className="space-y-6">
        <section className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><div className="flex items-center gap-2"><h2 className="font-semibold">Availability FTE this week</h2><MetricInfo id="rm.availabilityFte" definition={DEFINITIONS.availabilityFte.definition}/></div><p className="text-3xl font-semibold">{metrics.availabilityFte} FTE</p></div><div className="space-y-2"><div className="flex items-center gap-2"><h2 className="font-semibold">Average free days next 4 weeks</h2><MetricInfo id="rm.freeDays" definition={DEFINITIONS.freeDays4.definition}/></div><p className="text-3xl font-semibold">{freeDays.toFixed(1)} days</p><p className={`text-sm ${freeDaysRag(freeDays)==='green'?'text-success':freeDaysRag(freeDays)==='amber'?'text-warning':'text-destructive'}`}>{freeDaysRag(freeDays)} · green ≤{getRagThresholds().green}, amber ≤{getRagThresholds().amber}</p></div></section>
        <section className="space-y-3"><div className="flex items-center gap-2"><h2 className="font-semibold">Open demand</h2><MetricInfo id="rm.demand" definition={DEFINITIONS.openDemand.definition}/></div><DefinedDemand/></section>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={String(year)} onValueChange={(v) => { setYear(Number(v)); setQuarter("full"); }}>
            <SelectTrigger className="w-32" aria-label="Year"><SelectValue /></SelectTrigger>
            <SelectContent>
              {years.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={String(quarter)} onValueChange={(v) => setQuarter(v === "full" ? "full" : (Number(v) as QuarterSelection))}>
            <SelectTrigger className="w-36" aria-label="Quarter"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="full">Full year</SelectItem>
              {getAvailableQuarters(year).map((q) => <SelectItem key={q} value={String(q)}>Q{q}</SelectItem>)}
            </SelectContent>
          </Select>
          <Badge variant="secondary">{book.myCount} people in your book</Badge>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Success metrics</CardTitle>
            <CardDescription>Your book against the practice targets.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {scorecard.map((m) => (
              <div key={m.label} className="rounded-lg border border-border p-4">
                <p className="text-xs text-muted-foreground">{m.label}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{m.value}</p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">Target {m.target}</span>
                  <Badge variant="outline" className={cn("font-normal", RAG_STYLE[m.rag])}>{RAG_LABEL[m.rag]}</Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Utilisation trend</CardTitle>
              <CardDescription>Monthly average for your book, target {TARGET_UTILISATION}%.</CardDescription>
            </CardHeader>
            <CardContent className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis domain={[50, 100]} tick={{ fontSize: 11 }} unit="%" width={40} />
                  <Tooltip />
                  <ReferenceLine y={TARGET_UTILISATION} stroke="var(--muted-foreground)" strokeDasharray="4 4" />
                  <Line type="monotone" dataKey="utilisation" name="Utilisation %" stroke="var(--primary)" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Bench days and placements</CardTitle>
              <CardDescription>
                {benchTotal} bench days · {placements} placements in the period.
              </CardDescription>
            </CardHeader>
            <CardContent className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} width={36} />
                  <Tooltip />
                  <Bar dataKey="bench" name="Bench days" fill="oklch(0.78 0.16 75)" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="placements" name="Placements" fill="var(--primary)" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        <p className="text-xs text-muted-foreground">
          History is estimated from each market's records, weighted to where your people sit.
        </p>

        <OrgRollup year={year} quarter={quarter} />
      </div>
    </AppShell>
  );
}
