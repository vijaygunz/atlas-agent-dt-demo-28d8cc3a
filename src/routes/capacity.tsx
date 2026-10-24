import { DeliverySplitCard } from "@/components/operate/delivery-split";
import { createFileRoute } from "@tanstack/react-router";
import { TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CAPABILITIES,
  GRADES,
  INDUSTRIES,
  getCapacityByWeek,
  getPyramidVsPlan,
  getUtilisationByWeek,
  practitioners,
  weeks,
  type Capability,
  type Grade,
  type Industry,
  type Location,
  type PractitionerFilter,
} from "@/data";

export const Route = createFileRoute("/capacity")({
  component: CapacityPage,
  head: () => ({
    meta: [
      { title: "Capacity · Atlas Resourcing" },
      {
        name: "description",
        content:
          "13-week capacity planning: committed versus soft-booked versus gap FTE, forecast utilisation against a 75% target, a grade heatmap and pyramid versus plan.",
      },
      { property: "og:title", content: "Capacity · Atlas Resourcing" },
      {
        property: "og:description",
        content:
          "Committed, soft-booked and gap capacity with forecast utilisation and grade-mix analysis.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const ALL = "all";
const TARGET = 75;
const LOCATIONS: Location[] = ["Singapore", "Client site"];

function utilisationColor(pct: number): string {
  if (pct < 70) return "oklch(0.577 0.245 27.325)";
  if (pct <= 80) return "oklch(0.78 0.16 75)";
  return "var(--primary)";
}

function utilisationTint(pct: number): string {
  if (pct < 70) return "oklch(0.577 0.245 27.325 / 22%)";
  if (pct <= 80) return "oklch(0.78 0.16 75 / 26%)";
  return "oklch(0.742 0.181 129.5 / 30%)";
}

function ChartTooltip({ active, payload, label, suffix = "" }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-border bg-popover px-3 py-2 text-xs shadow-card">
      <p className="mb-1 font-medium text-popover-foreground">{label}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} className="flex items-center gap-2 text-muted-foreground">
          <span className="size-2 rounded-full" style={{ backgroundColor: p.color }} />
          {p.name}: <span className="font-medium text-popover-foreground">{p.value}{suffix}</span>
        </p>
      ))}
    </div>
  );
}

function FilterSelect<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly T[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="min-w-[160px] flex-1">
      <label className="mb-1.5 block text-xs font-medium text-muted-foreground">{label}</label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>All</SelectItem>
          {options.map((o) => (
            <SelectItem key={o} value={o}>
              {o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function CapacityPage() {
  const [grade, setGrade] = useState<string>(ALL);
  const [capability, setCapability] = useState<string>(ALL);
  const [industry, setIndustry] = useState<string>(ALL);
  const [location, setLocation] = useState<string>(ALL);

  const filter: PractitionerFilter = useMemo(
    () => ({
      country: "Singapore",
      grade: grade === ALL ? undefined : (grade as Grade),
      capability: capability === ALL ? undefined : (capability as Capability),
      industry: industry === ALL ? undefined : (industry as Industry),
      location: location === ALL ? undefined : (location as Location),
    }),
    [grade, capability, industry, location],
  );

  const capacity = useMemo(() => getCapacityByWeek(filter), [filter]);
  const utilisation = useMemo(() => getUtilisationByWeek(filter), [filter]);
  const pyramid = useMemo(
    () =>
      getPyramidVsPlan({
        country: "Singapore",
        capability: filter.capability,
        industry: filter.industry,
        location: filter.location,
      }),
    [filter.capability, filter.industry, filter.location],
  );

  const headcount = practitioners.filter(
    (p) =>
      (!filter.grade || p.grade === filter.grade) &&
      (!filter.capability || p.capability === filter.capability) &&
      (!filter.industry || p.industry === filter.industry) &&
      (!filter.location || p.location === filter.location) &&
      p.country === "Singapore",
  ).length;

  const heatmapGrades = filter.grade ? [filter.grade] : GRADES;
  const heatmap = heatmapGrades.map((g) => ({
    grade: g,
    cells: getUtilisationByWeek({ ...filter, grade: g }),
  }));

  const offPlan = pyramid.filter((r) => r.offPlan);
  const pyramidData = pyramid.map((r) => ({
    grade: r.grade,
    Actual: r.sharePct,
    Plan: r.planSharePct,
    deviation: r.deviationPct,
  }));

  const resetFilters = () => {
    setGrade(ALL);
    setCapability(ALL);
    setIndustry(ALL);
    setLocation(ALL);
  };

  const filtered = grade !== ALL || capability !== ALL || industry !== ALL || location !== ALL;

  return (
    <AppShell
      title="Capacity"
      description={`Billable capacity across ${weeks[0]?.label} – ${weeks[weeks.length - 1]?.label} for ${headcount} practitioners.`}
    >
      <Card className="shadow-card">
        <CardContent className="flex flex-wrap items-end gap-4 pt-1">
          <FilterSelect label="Grade" value={grade} options={GRADES} onChange={setGrade} />
          <FilterSelect
            label="Capability"
            value={capability}
            options={CAPABILITIES}
            onChange={setCapability}
          />
          <FilterSelect
            label="Industry"
            value={industry}
            options={INDUSTRIES}
            onChange={setIndustry}
          />
          <FilterSelect
            label="Location"
            value={location}
            options={LOCATIONS}
            onChange={setLocation}
          />
          <Button variant="ghost" onClick={resetFilters} disabled={!filtered}>
            Reset
          </Button>
        </CardContent>
      </Card>

      <DeliverySplitCard />

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle className="text-base">Billable capacity by week</CardTitle>
            <CardDescription>Committed, soft-booked and gap, in FTE</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={capacity} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
                  <YAxis tickLine={false} axisLine={false} fontSize={12} />
                  <Tooltip cursor={{ fill: "var(--muted)" }} content={<ChartTooltip suffix=" FTE" />} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="committedFte" name="Committed" stackId="c" fill="var(--primary)" />
                  <Bar
                    dataKey="softHoldFte"
                    name="Soft-booked"
                    stackId="c"
                    fill="oklch(0.78 0.16 75)"
                  />
                  <Bar
                    dataKey="gapFte"
                    name="Gap"
                    stackId="c"
                    fill="oklch(0.82 0 0)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-card" data-tour="capacity-chart">
          <CardHeader>
            <CardTitle className="text-base">Forecast utilisation vs target</CardTitle>
            <CardDescription>Target {TARGET}%, shaded band ±5 percentage points</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={utilisation} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
                  <YAxis domain={[0, 100]} tickLine={false} axisLine={false} fontSize={12} />
                  <ReferenceArea
                    y1={TARGET - 5}
                    y2={TARGET + 5}
                    fill="var(--primary)"
                    fillOpacity={0.12}
                  />
                  <ReferenceLine
                    y={TARGET}
                    stroke="var(--primary)"
                    strokeDasharray="4 4"
                    label={{ value: `Target ${TARGET}%`, position: "insideTopRight", fontSize: 11, fill: "var(--muted-foreground)" }}
                  />
                  <Tooltip content={<ChartTooltip suffix="%" />} />
                  <Line
                    type="monotone"
                    dataKey="utilisationPct"
                    name="Forecast utilisation"
                    stroke="var(--foreground)"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6 shadow-card">
        <CardHeader>
          <CardTitle className="text-base">Utilisation heatmap by grade</CardTitle>
          <CardDescription>
            Red under 70%, amber 70–80%, green above 80%. Hover a cell for the numbers.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-separate border-spacing-1 text-sm">
              <thead>
                <tr>
                  <th className="w-40 px-2 text-left text-xs font-medium text-muted-foreground">
                    Grade
                  </th>
                  {weeks.map((w) => (
                    <th
                      key={w.index}
                      className="px-1 text-center text-xs font-medium text-muted-foreground"
                    >
                      {w.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {heatmap.map((row) => (
                  <tr
                    key={row.grade}
                    {...(row.grade === "Manager" ? { "data-tour": "capacity-manager-dip" } : {})}
                  >
                    <td className="px-2 py-1 text-sm font-medium">{row.grade}</td>
                    {row.cells.map((cell) => (
                      <td key={cell.week} className="p-0">
                        <div
                          className="rounded-md py-2.5 text-center text-xs font-medium"
                          style={{
                            backgroundColor: utilisationTint(cell.utilisationPct),
                            color: "var(--foreground)",
                          }}
                          title={`${row.grade} · ${cell.label} (${cell.startDate})\nUtilisation ${cell.utilisationPct}%\nAvailable ${cell.availableFte} FTE of ${cell.capacityFte}`}
                        >
                          {Math.round(cell.utilisationPct)}
                        </div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            {[
              { label: "Under 70%", pct: 60 },
              { label: "70–80%", pct: 75 },
              { label: "Above 80%", pct: 90 },
            ].map((l) => (
              <span key={l.label} className="flex items-center gap-2">
                <span
                  className="size-3 rounded-sm"
                  style={{ backgroundColor: utilisationColor(l.pct) }}
                />
                {l.label}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="mt-6 shadow-card">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">Pyramid: actual vs approved plan</CardTitle>
              <CardDescription>Share of headcount by grade, %</CardDescription>
            </div>
            {offPlan.length > 0 ? (
              <Badge variant="destructive" className="gap-1.5 font-normal">
                <TriangleAlert className="size-3.5" />
                {offPlan.length} grade{offPlan.length > 1 ? "s" : ""} more than 10pp off plan
              </Badge>
            ) : (
              <Badge variant="secondary" className="font-normal">
                Within 10pp of plan
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="grid gap-6 lg:grid-cols-[2fr_1fr]">
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={pyramidData}
                layout="vertical"
                margin={{ top: 8, right: 16, bottom: 0, left: 24 }}
              >
                <CartesianGrid horizontal={false} stroke="var(--border)" />
                <XAxis type="number" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis
                  type="category"
                  dataKey="grade"
                  width={120}
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                />
                <Tooltip cursor={{ fill: "var(--muted)" }} content={<ChartTooltip suffix="%" />} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Actual" fill="var(--primary)" radius={[0, 4, 4, 0]}>
                  {pyramidData.map((row) => (
                    <Cell
                      key={row.grade}
                      fill={
                        Math.abs(row.deviation) > 10
                          ? "oklch(0.577 0.245 27.325)"
                          : "var(--primary)"
                      }
                    />
                  ))}
                </Bar>
                <Bar dataKey="Plan" fill="oklch(0.72 0 0)" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-2">
            {pyramid.map((row) => (
              <div
                key={row.grade}
                className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm"
              >
                <span className="font-medium">{row.grade}</span>
                <span className="text-muted-foreground">
                  {row.sharePct}% / {row.planSharePct}%
                </span>
                <span
                  className={
                    row.offPlan ? "font-medium text-destructive" : "text-muted-foreground"
                  }
                >
                  {row.deviationPct > 0 ? "+" : ""}
                  {row.deviationPct}pp
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </AppShell>
  );
}
