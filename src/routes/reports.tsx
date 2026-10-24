import { InPlatformMetric } from "@/components/collab/in-platform-metric";
import { ForecastAccuracy } from "@/components/operate/delivery-split";
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, CheckCircle2, ChevronDown, Printer, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Funnel,
  FunnelChart,
  LabelList,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { AppShell } from "@/components/layout/app-shell";
import { ResourceManagerReports } from "@/components/rm/rm-reports";
import { KpiCard } from "@/components/pm/kpi-card";
import { ProgressRing } from "@/components/pm/progress-ring";
import { CountryDemandSupplyChart } from "@/components/regional/country-demand-supply-chart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { displayPersonaLabel } from "@/data/role-labels";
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
import { Switch } from "@/components/ui/switch";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { WINDOW_WEEKS, weeks } from "@/data/calendar";
import { AP, SNAPSHOT_COUNTRIES, getAvailableYears } from "@/data/history";
import { currentDataYear, type QuarterSelection } from "@/data/period";
import {
  ACCURACY_BAND_PP,
  PERSONAS,
  TARGET_UTILISATION,
  getReportData,
  visibleSections,
  type Persona,
  type RagStatus,
  type ReportFilter,
} from "@/data/reports";
import { CAPABILITIES, GRADES, INDUSTRIES, type Capability, type Grade, type Industry } from "@/data/types";
import { cn } from "@/lib/utils";
import { useSession } from "@/data/session";
import { EmReports } from "@/components/em/em-reports";
import { getDemandSupplyByCountry } from "@/data/selectors";

type ReportsSearch = { metric?: string; year?: number; quarter?: string };

export const Route = createFileRoute("/reports")({
  validateSearch: (search: Record<string, unknown>): ReportsSearch => {
    const out: ReportsSearch = {};
    if (typeof search["metric"] === "string") out.metric = search["metric"];
    const y = Number(search["year"]);
    if (Number.isFinite(y) && y > 2000) out.year = y;
    const q = String(search["quarter"] ?? "");
    if (["1", "2", "3", "4", "full"].includes(q)) out.quarter = q;
    return out;
  },
  component: ReportsPage,
  head: () => ({
    meta: [
      { title: "Reports · Atlas Resourcing" },
      {
        name: "description",
        content:
          "A print-friendly executive dashboard: pilot scorecard, utilisation, pyramid, demand funnel, time to staff, approvals, agent activity and guardrails.",
      },
      { property: "og:title", content: "Reports · Atlas Resourcing" },
      {
        property: "og:description",
        content: "Executive reporting across utilisation, staffing speed, approvals and guardrails.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const GREEN = "var(--primary)";
const AMBER = "oklch(0.78 0.16 75)";
const GREY = "oklch(0.72 0 0)";
const DARK = "var(--foreground)";
const RED = "var(--destructive)";

const DONUT_COLORS = [GREEN, DARK, GREY, AMBER, "oklch(0.55 0.09 129)", "oklch(0.86 0 0)"];
const ALL = "__all";

const STATUS_BADGE: Record<RagStatus, string> = {
  green: "border-primary/40 bg-primary/10 text-primary",
  amber: "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  red: "border-destructive/40 bg-destructive/10 text-destructive",
};

const STATUS_LABEL: Record<RagStatus, string> = {
  green: "On track",
  amber: "Watch",
  red: "Off track",
};

function Section({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("shadow-card break-inside-avoid", className)}>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
        {description ? (
          <p className="text-sm text-muted-foreground">{description}</p>
        ) : null}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function Donut({ data, title }: { data: { name: string; value: number }[]; title: string }) {
  return (
    <Section title={title}>
      <div className="h-[260px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={58}
              outerRadius={90}
              paddingAngle={2}
            >
              {data.map((d, i) => (
                <Cell key={d.name} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip formatter={(v: number, n: string) => [`${v} practitioners`, n]} />
            <Legend verticalAlign="bottom" height={36} iconType="circle" />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </Section>
  );
}

function ReportsPage() {
  const session = useSession();
  if (session?.id === "resource-manager") return <ResourceManagerReports />;
  if (session?.id === "engagement-manager")
    return (
      <AppShell title="Reports" description="Your five-engagement portfolio in one exportable view.">
        <EmReports />
      </AppShell>
    );
  return <SharedReportsPage />;
}

function SharedReportsPage() {
  const search = Route.useSearch();
  const session = useSession();
  const years = getAvailableYears();
  const [persona, setPersona] = useState<Persona>(() =>
    session?.id === "project-manager"
      ? "Project Manager"
      : session?.id === "regional-managing-partner"
        ? "Regional Managing Partner"
        : "Practice Manager",
  );
  const [year, setYear] = useState<number>(search.year ?? currentDataYear());
  const [quarter, setQuarter] = useState<QuarterSelection>(
    search.quarter && search.quarter !== "full" ? (Number(search.quarter) as QuarterSelection) : "full",
  );
  const [compare, setCompare] = useState(false);
  const [customRange, setCustomRange] = useState(false);
  const [fromWeek, setFromWeek] = useState(0);
  const [toWeek, setToWeek] = useState(WINDOW_WEEKS - 1);
  const [market, setMarket] = useState<string>(AP);
  const [capability, setCapability] = useState<string>(ALL);
  const [industry, setIndustry] = useState<string>(ALL);
  const [grade, setGrade] = useState<string>(ALL);

  useEffect(() => {
    if (session?.id === "regional-managing-partner") setPersona("Regional Managing Partner");
    else if (session?.id === "project-manager") setPersona("Project Manager");
    else if (session?.id === "practice-manager") setPersona("Practice Manager");
  }, [session?.id]);

  const filter = useMemo<ReportFilter>(() => {
    const f: ReportFilter = {
      fromWeek,
      toWeek: Math.max(fromWeek, toWeek),
      year,
      quarter,
      compare,
      mode: customRange ? "custom" : "period",
    };
    if (persona === "Regional Managing Partner" && market !== AP) f.country = market;
    if (capability !== ALL) f.capability = capability as Capability;
    if (industry !== ALL) f.industry = industry as Industry;
    if (grade !== ALL) f.grade = grade as Grade;
    return f;
  }, [fromWeek, toWeek, capability, industry, grade, year, quarter, compare, customRange, persona, market]);

  const data = useMemo(() => getReportData(persona, filter), [persona, filter]);
  const show = visibleSections(persona);
  const countryDemand = useMemo(
    () => getDemandSupplyByCountry({ fromWeek, toWeek: Math.max(fromWeek, toWeek) }),
    [fromWeek, toWeek, year, quarter],
  );

  const gaugeData = [
    { name: "Score", value: data.experience.current },
    { name: "Remaining", value: Math.max(0, 100 - data.experience.current) },
  ];

  return (
    <AppShell
      title="Reports"
      description="A print-ready executive view of the pilot. Contents change with the selected persona."
    >
      {/* primary period controls */}
      <Card className="shadow-card print:hidden">
        <CardContent className="space-y-4 pt-1">
          <div className="flex flex-wrap items-end gap-6">
            <div className="space-y-1.5">
              <p className="text-sm font-semibold">Year</p>
              <div className="flex gap-1 rounded-lg bg-secondary p-1">
                {years.map((y) => (
                  <button
                    key={y}
                    type="button"
                    onClick={() => setYear(y)}
                    className={cn(
                      "rounded-md px-4 py-2 text-sm font-medium transition-colors",
                      y === year
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {y}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <p className="text-sm font-semibold">Quarter</p>
              <div className="flex gap-1 rounded-lg bg-secondary p-1">
                {(["full", 1, 2, 3, 4] as QuarterSelection[]).map((q) => (
                  <button
                    key={String(q)}
                    type="button"
                    onClick={() => setQuarter(q)}
                    className={cn(
                      "rounded-md px-4 py-2 text-sm font-medium transition-colors",
                      q === quarter
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {q === "full" ? "Full year" : `Q${q}`}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-3 pb-2">
              <Switch id="compare" checked={compare} onCheckedChange={setCompare} />
              <label htmlFor="compare" className="text-sm">
                <span className="font-medium">Compare to previous period</span>
                <span className="block text-xs text-muted-foreground">
                  Overlays {data.comparisonLabel} as a dashed line
                </span>
              </label>
            </div>
          </div>

          <Collapsible open={customRange} onOpenChange={setCustomRange}>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="gap-2 px-0 text-muted-foreground">
                <ChevronDown className={cn("size-4 transition-transform", customRange && "rotate-180")} />
                Advanced · custom week range
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="flex flex-wrap items-end gap-3 pt-3">
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">From week</p>
                <Select value={String(fromWeek)} onValueChange={(v) => setFromWeek(Number(v))}>
                  <SelectTrigger className="w-[140px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {weeks.map((w) => (
                      <SelectItem key={w.index} value={String(w.index)}>
                        {w.label} · {w.startDate.slice(5)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">To week</p>
                <Select value={String(toWeek)} onValueChange={(v) => setToWeek(Number(v))}>
                  <SelectTrigger className="w-[140px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {weeks.map((w) => (
                      <SelectItem key={w.index} value={String(w.index)}>
                        {w.label} · {w.startDate.slice(5)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <p className="pb-2 text-xs text-muted-foreground">
                While this range is open, the report reads the rolling 13-week window instead of{" "}
                {data.periodLabel}.
              </p>
            </CollapsibleContent>
          </Collapsible>
        </CardContent>
      </Card>

      {/* filter bar */}
      <Card className="shadow-card print:hidden">
        <CardContent className="flex flex-wrap items-end gap-3 pt-1">
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">Persona</p>
            <Select value={persona} onValueChange={(v) => setPersona(v as Persona)}>
              <SelectTrigger className="w-[190px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PERSONAS.map((p) => (
                  <SelectItem key={p} value={p}>
                    {displayPersonaLabel(p)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {persona === "Regional Managing Partner" ? (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Market</p>
              <Select value={market} onValueChange={setMarket}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={AP}>Core AP (all markets)</SelectItem>
                  {SNAPSHOT_COUNTRIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">Capability</p>
            <Select value={capability} onValueChange={setCapability}>
              <SelectTrigger className="w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All capabilities</SelectItem>
                {CAPABILITIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">Industry</p>
            <Select value={industry} onValueChange={setIndustry}>
              <SelectTrigger className="w-[160px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All industries</SelectItem>
                {INDUSTRIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">Grade</p>
            <Select value={grade} onValueChange={setGrade}>
              <SelectTrigger className="w-[170px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All grades</SelectItem>
                {GRADES.map((g) => (
                  <SelectItem key={g} value={g}>
                    {g}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="ml-auto flex items-end gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setCapability(ALL);
                setIndustry(ALL);
                setGrade(ALL);
                setFromWeek(0);
                setToWeek(WINDOW_WEEKS - 1);
                setYear(currentDataYear());
                setQuarter("full");
                setCompare(false);
                setCustomRange(false);
                setMarket(AP);
              }}
            >
              Reset
            </Button>
            <Button onClick={() => window.print()}>
              <Printer className="mr-2 size-4" />
              Export PDF
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Badge variant="secondary">{persona}</Badge>
        {persona === "Regional Managing Partner" ? (
          <Badge variant="outline">{market === AP ? "Core AP" : market}</Badge>
        ) : null}
        <span>
          {data.rangeLabel} · {data.headcount} practitioners in scope
          {data.compare ? ` · compared with ${data.comparisonLabel}` : ""}
        </span>
      </div>

      {/* 0. success metrics scorecard */}
      <Section
        title="Success metrics"
        description="Pilot targets with progress and a red / amber / green status."
      >
        <div data-tour="success-metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.successMetrics.map((m) => (
            <div
              key={m.id}
              className="flex items-center gap-4 rounded-lg border border-border p-4"
            >
              <ProgressRing value={m.progressPct} status={m.status} label={m.label} />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-semibold">{m.label}</p>
                  <Badge variant="outline" className={STATUS_BADGE[m.status]}>
                    {STATUS_LABEL[m.status]}
                  </Badge>
                </div>
                <p className="mt-0.5 text-sm">
                  <span className="font-semibold">{m.current}</span>
                  <span className="text-muted-foreground"> vs target {m.target}</span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{m.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* 1. executive KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {data.kpis.map((k) => (
          <KpiCard
            key={k.id}
            label={k.label}
            value={k.value}
            trend={k.trend}
            delta={k.delta}
            deltaSuffix={k.deltaSuffix}
            invertDelta={k.invertDelta}
            {...(k.deltaBasis ? { deltaBasis: k.deltaBasis } : {})}
            footnote={k.footnote}
          />
        ))}
      </div>

      {/* 2. utilisation trend */}
      <Section
        title="Utilisation trend"
        description={`Actual against forecast and the ${TARGET_UTILISATION}% target, with the ±${ACCURACY_BAND_PP}pp accuracy band.`}
      >
        <div className="h-[320px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.utilisationTrend} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
              <YAxis domain={[40, 100]} unit="%" tickLine={false} axisLine={false} fontSize={12} />
              <ReferenceArea
                y1={TARGET_UTILISATION - ACCURACY_BAND_PP}
                y2={TARGET_UTILISATION + ACCURACY_BAND_PP}
                fill={GREEN}
                fillOpacity={0.08}
              />
              <Tooltip formatter={(v: number) => `${v}%`} />
              <Legend iconType="plainline" />
              <Line
                type="monotone"
                dataKey="actual"
                name="Actual"
                stroke={GREEN}
                strokeWidth={2.5}
                dot={false}
                connectNulls={false}
              />
              <Line
                type="monotone"
                dataKey="forecast"
                name="Forecast"
                stroke={DARK}
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={false}
              />
              {data.compare ? (
                <Line
                  type="monotone"
                  dataKey="compare"
                  name={data.comparisonLabel}
                  stroke={AMBER}
                  strokeWidth={2}
                  strokeDasharray="6 4"
                  dot={false}
                  connectNulls
                />
              ) : null}
              <Line
                type="monotone"
                dataKey="target"
                name={`Target ${TARGET_UTILISATION}%`}
                stroke={GREY}
                strokeWidth={1.5}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Section>

      {persona === "Regional Managing Partner" ? (
        <Section
          title="Demand vs supply by country"
          description={`Core AP capacity pressure for ${data.periodLabel}, ranked by the largest FTE shortage.`}
        >
          <CountryDemandSupplyChart rows={countryDemand} compact />
        </Section>
      ) : null}

      {/* 3. mix donuts */}
      {show.mix ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <Donut title="Headcount by grade" data={data.gradeMix} />
          <Donut title="Capability mix" data={data.capabilityMix} />
          <Donut title="Industry mix" data={data.industryMix} />
        </div>
      ) : null}

      {/* 4. pyramid */}
      {show.pyramid ? (
        <Section
          title="Pyramid: actual vs approved plan"
          description="Share of headcount by grade. A deviation of more than 10 points is flagged."
        >
          <div className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.pyramid}
                layout="vertical"
                margin={{ top: 4, right: 16, bottom: 0, left: 40 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" unit="%" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis
                  type="category"
                  dataKey="grade"
                  width={120}
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                />
                <Tooltip formatter={(v: number) => `${v}%`} />
                <Legend />
                <Bar dataKey="actualPct" name="Actual" fill={GREEN} radius={[0, 3, 3, 0]}>
                  {data.pyramid.map((r) => (
                    <Cell key={r.grade} fill={r.offPlan ? RED : GREEN} />
                  ))}
                </Bar>
                <Bar dataKey="planPct" name="Approved plan" fill={GREY} radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {data.pyramid.map((r) => (
              <Badge key={r.grade} variant={r.offPlan ? "destructive" : "outline"}>
                {r.grade} {r.deviationPct > 0 ? "+" : ""}
                {r.deviationPct}pp
              </Badge>
            ))}
          </div>
        </Section>
      ) : null}

      {/* 5 & 6 */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Section
          title="Demand funnel"
          description="Pipeline roles converting through to confirmed staffing."
        >
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <FunnelChart>
                <Tooltip
                  formatter={(v: number, _n: string, item: { payload?: { conversionPct?: number } }) =>
                    `${v} roles (${item.payload?.conversionPct ?? 0}% of pipeline)`
                  }
                />
                <Funnel dataKey="count" data={data.funnel} isAnimationActive>
                  {data.funnel.map((f, i) => (
                    <Cell key={f.stage} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />
                  ))}
                  <LabelList
                    position="right"
                    dataKey="stage"
                    fill="var(--foreground)"
                    fontSize={12}
                  />
                </Funnel>
              </FunnelChart>
            </ResponsiveContainer>
          </div>
        </Section>

        <Section
          title="Time to staff a team"
          description={`Working days from request to confirmed team, before and after Atlas. The line marks the 40% reduction target (${data.timeToStaffTargetDays} days).`}
        >
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.timeToStaff} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="capability"
                  tickLine={false}
                  axisLine={false}
                  fontSize={11}
                  interval={0}
                  angle={-12}
                  textAnchor="end"
                  height={54}
                />
                <YAxis unit="d" tickLine={false} axisLine={false} fontSize={12} />
                <Tooltip formatter={(v: number) => `${v} days`} />
                <Legend />
                <ReferenceLine
                  y={data.timeToStaffTargetDays}
                  stroke={RED}
                  strokeDasharray="5 4"
                  label={{ value: "−40% target", position: "insideTopRight", fontSize: 11 }}
                />
                <Bar dataKey="beforeDays" name="Before Atlas" fill={GREY} radius={[3, 3, 0, 0]} />
                <Bar dataKey="afterDays" name="With Atlas" fill={GREEN} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Section>
      </div>

      {/* 7. bench days */}
      {show.benchDays ? (
        <Section
          title="Bench days per practitioner"
          description="Unallocated business days by quarter, against the 25% reduction target."
        >
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.benchQuarters} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="quarter" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis unit="d" tickLine={false} axisLine={false} fontSize={12} />
                <Tooltip formatter={(v: number) => `${v} days`} />
                <ReferenceLine
                  y={data.benchQuarters[0]?.target ?? 0}
                  stroke={RED}
                  strokeDasharray="5 4"
                  label={{ value: "−25% target", position: "insideTopRight", fontSize: 11 }}
                />
                <Legend />
                <Bar
                  dataKey="daysPerPractitioner"
                  name="Bench days"
                  fill={GREEN}
                  radius={[3, 3, 0, 0]}
                />
                {data.compare ? (
                  <Bar
                    dataKey="compare"
                    name={data.comparisonLabel}
                    fill={GREY}
                    radius={[3, 3, 0, 0]}
                  />
                ) : null}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Section>
      ) : null}

      <Section title="Staffing steps completed in-platform (%)" description="How much staffing work happens in Atlas rather than email, calls and chat.">
        <InPlatformMetric />
      </Section>

      {persona !== "Regional Managing Partner" ? (
        <Section title="Operate forecast accuracy" description="Operate demand model vs the old assumption that booked FTE equals need.">
          <ForecastAccuracy />
        </Section>
      ) : null}

      {/* 8. approvals */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Approval decisions" description="How the inbox has been resolved.">
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.approvalDecisions}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={58}
                  outerRadius={90}
                  paddingAngle={2}
                >
                  {data.approvalDecisions.map((d, i) => (
                    <Cell key={d.name} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number, n: string) => [`${v} items`, n]} />
                <Legend verticalAlign="bottom" height={36} iconType="circle" />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Section>

        <Section title="Average decision time" description="Hours from proposal to a recorded decision.">
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.decisionTimes}
                layout="vertical"
                margin={{ top: 4, right: 20, bottom: 0, left: 40 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" unit="h" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis
                  type="category"
                  dataKey="type"
                  width={140}
                  tickLine={false}
                  axisLine={false}
                  fontSize={11}
                />
                <Tooltip formatter={(v: number) => `${v} hours`} />
                <Bar dataKey="hours" name="Average hours" fill={DARK} radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Section>
      </div>

      <Section title="Top rejection reasons" description="Why human reviewers turn agent proposals down.">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Reason</TableHead>
              <TableHead>Most common item type</TableHead>
              <TableHead className="text-right">Rejections</TableHead>
              <TableHead className="text-right">Share</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.rejectionReasons.map((r) => (
              <TableRow key={r.reason}>
                <TableCell className="font-medium">{r.reason}</TableCell>
                <TableCell className="text-muted-foreground">{r.topType}</TableCell>
                <TableCell className="text-right tabular-nums">{r.count}</TableCell>
                <TableCell className="text-right tabular-nums">{r.sharePct}%</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Section>

      {/* 9. agent activity */}
      <Section
        title="Agent activity"
        description="Actions taken by each agent, split into autonomous actions and actions a human approved."
      >
        <div className="h-[320px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.agentActivity} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="agent"
                tickLine={false}
                axisLine={false}
                fontSize={11}
                interval={0}
                angle={-14}
                textAnchor="end"
                height={64}
              />
              <YAxis tickLine={false} axisLine={false} fontSize={12} />
              <Tooltip formatter={(v: number) => `${v} actions`} />
              <Legend />
              <Bar dataKey="autonomous" name="Autonomous" stackId="a" fill={GREY} />
              <Bar
                dataKey="humanApproved"
                name="Human-approved"
                stackId="a"
                fill={GREEN}
                radius={[3, 3, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Section>

      {/* 10. guardrails */}
      <Section
        title="Guardrails"
        description="Checks run by the agents, blocks triggered and human overrides."
      >
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {data.guardrails.map((g) => (
            <div key={g.id} className="rounded-lg border border-border p-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-primary" />
                <p className="text-sm font-semibold">{g.label}</p>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div>
                  <p className="text-lg font-semibold tabular-nums">{g.checksRun}</p>
                  <p className="text-[11px] text-muted-foreground">Checks</p>
                </div>
                <div>
                  <p className="text-lg font-semibold tabular-nums text-destructive">{g.blocks}</p>
                  <p className="text-[11px] text-muted-foreground">Blocks</p>
                </div>
                <div>
                  <p className="text-lg font-semibold tabular-nums">{g.overrides}</p>
                  <p className="text-[11px] text-muted-foreground">Overrides</p>
                </div>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">{g.detail}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* 11. practitioner experience */}
      {show.experience ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Section
            title="Practitioner satisfaction pulse"
            description="Baseline against the current score, with the +15 point pilot target."
          >
            <div className="flex items-center gap-6">
              <div className="h-[200px] w-1/2">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={gaugeData}
                      dataKey="value"
                      startAngle={180}
                      endAngle={0}
                      cx="50%"
                      cy="80%"
                      innerRadius={58}
                      outerRadius={90}
                      stroke="none"
                    >
                      <Cell fill={GREEN} />
                      <Cell fill="var(--muted)" />
                    </Pie>
                    <Tooltip formatter={(v: number) => `${v} points`} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 text-sm">
                <p className="text-3xl font-semibold tabular-nums">{data.experience.current}</p>
                <p className="text-muted-foreground">
                  Baseline {data.experience.baseline} · target {data.experience.target}
                </p>
                <Badge
                  variant="outline"
                  className={
                    data.experience.deltaPoints >= 15
                      ? STATUS_BADGE.green
                      : STATUS_BADGE.amber
                  }
                >
                  {data.experience.deltaPoints >= 15 ? (
                    <CheckCircle2 className="mr-1 size-3.5" />
                  ) : (
                    <AlertTriangle className="mr-1 size-3.5" />
                  )}
                  +{data.experience.deltaPoints} points since baseline
                </Badge>
              </div>
            </div>
          </Section>

          <Section
            title="Wellbeing and learning"
            description="Sustainable workload and development time protected in the schedule."
          >
            <div className="space-y-5 pt-2">
              <div>
                <div className="flex items-baseline justify-between text-sm">
                  <span>Workload within healthy range</span>
                  <span className="font-semibold tabular-nums">
                    {data.experience.wellbeingPct}%
                  </span>
                </div>
                <div className="mt-2 h-2.5 rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${data.experience.wellbeingPct}%` }}
                  />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Practitioners under 100% allocation with no more than one client site per week.
                </p>
              </div>
              <div>
                <div className="flex items-baseline justify-between text-sm">
                  <span>Learning hours booked this quarter</span>
                  <span className="font-semibold tabular-nums">
                    {data.experience.learningHours} / {data.experience.learningTarget}h
                  </span>
                </div>
                <div className="mt-2 h-2.5 rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{
                      width: `${Math.min(
                        100,
                        (data.experience.learningHours / data.experience.learningTarget) * 100,
                      )}%`,
                    }}
                  />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Bench time converted into targeted skill development rather than idle days.
                </p>
              </div>
            </div>
          </Section>
        </div>
      ) : null}

      <p className="pb-4 text-xs text-muted-foreground">
        Prototype · all figures are fictional demo data generated from the seeded practice.
      </p>
    </AppShell>
  );
}
