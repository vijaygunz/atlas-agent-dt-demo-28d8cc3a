import { Fragment, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRightLeft, CheckCircle2, Map, ShieldAlert, ChevronDown, ChevronRight, BarChart3, Scale } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Cell,
  LabelList,
} from "recharts";

import { ActivityStrip, HeroHeader, QuickActions, REGIONAL_QUICK_ACTIONS } from "@/components/dashboard/shared";
import { HeroMetric, Reveal } from "@/components/dashboard/primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getAuditEntries } from "@/data/audit";
import { getEscalatedApprovals } from "@/data/approvals";
import { getInboxItems, useInboxVersion } from "@/data/inbox-store";
import {
  getCountryComparison,
  getCrossBorderSecondments,
  getRegionalSummary,
  getPyramidVsPlan,
  getDemandVsSupply,
  type RegionalStatus,
  type CountryComparisonRow,
} from "@/data/selectors";
import { practitioners } from "@/data/seed";
import { greeting, todayLabel, type HeroTile } from "@/data/dashboard";
import { cn } from "@/lib/utils";

const STATUS_STYLE: Record<RegionalStatus, string> = {
  critical: "border-destructive/40 bg-destructive/10 text-destructive",
  watch: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  healthy: "border-primary/40 bg-primary/10 text-primary",
};

function spark(value: number) {
  return [value * 0.92, value * 0.97, value * 0.94, value, value * 1.02, value].map((y, x) => ({ x, y }));
}

function CountryDetail({ country }: { country: string }) {
  const pyramidData = useMemo(() => getPyramidVsPlan({ country }), [country]);
  const demandData = useMemo(() => {
    return getDemandVsSupply({ country }).map((p) => ({
      label: p.label,
      demand: Math.round((p.committedFte + p.pipelineFte) * 10) / 10,
      supply: p.supplyFte,
    }));
  }, [country]);

  return (
    <div className="grid gap-6 py-4 animate-in fade-in slide-in-from-top-2 duration-300 lg:grid-cols-2">
      <div className="space-y-3">
        <div className="flex items-center gap-2 px-1">
          <BarChart3 className="size-4 text-primary" />
          <h4 className="text-sm font-semibold">Grade Mix vs Plan</h4>
        </div>
        <div className="h-[240px] w-full rounded-md border border-border bg-card/50 p-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={pyramidData} margin={{ top: 10, right: 10, bottom: 20, left: -20 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
              <XAxis dataKey="grade" interval={0} angle={-15} textAnchor="end" fontSize={10} />
              <YAxis unit="%" fontSize={10} />
              <Tooltip
                contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", fontSize: "11px" }}
                formatter={(value: number) => [`${value}%`, ""]}
              />
              <Bar dataKey="sharePct" name="Actual" fill="var(--primary)" radius={[2, 2, 0, 0]} />
              <Bar dataKey="planSharePct" name="Plan" fill="var(--muted-foreground)" radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center gap-2 px-1">
          <Scale className="size-4 text-primary" />
          <h4 className="text-sm font-semibold">Demand vs Supply (FTE)</h4>
        </div>
        <div className="h-[240px] w-full rounded-md border border-border bg-card/50 p-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={demandData} margin={{ top: 10, right: 10, bottom: 0, left: -20 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
              <XAxis dataKey="label" fontSize={10} tickLine={false} axisLine={false} />
              <YAxis fontSize={10} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", fontSize: "11px" }}
                formatter={(v: number) => [`${v} FTE`, ""]}
              />
              <Legend iconType="circle" wrapperStyle={{ fontSize: "10px", paddingTop: "10px" }} />
              <Bar dataKey="demand" name="Demand" fill="var(--primary)" radius={[2, 2, 0, 0]} />
              <Bar dataKey="supply" name="Supply" fill="oklch(0.72 0 0)" radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

export function RegionalDashboard({ name }: { name: string }) {
  const inboxVersion = useInboxVersion();
  const summary = useMemo(() => getRegionalSummary(), []);
  const countries = useMemo(() => getCountryComparison(), []);
  const secondments = useMemo(() => getCrossBorderSecondments(), []);
  const escalations = useMemo(() => getEscalatedApprovals(getInboxItems()), [inboxVersion]);
  
  const [expandedCountry, setExpandedCountry] = useState<string | null>(null);

  const activity = useMemo(
    () =>
      getAuditEntries().slice(0, 5).map((entry) => ({
        id: entry.id,
        agent: entry.agent,
        text: `${entry.action} — ${entry.subject}`,
        at: entry.timestamp,
        relative: new Date(entry.timestamp).toLocaleDateString("en-SG", { day: "numeric", month: "short" }),
        override: entry.humanOverride,
      })),
    [inboxVersion],
  );

  const tiles: HeroTile[] = [
    { id: "regional-utilisation", label: "Core AP utilisation", value: summary.utilisationPct, display: `${summary.utilisationPct}%`, ringPct: summary.utilisationPct, delta: Math.round((summary.utilisationPct - 75) * 10) / 10, deltaSuffix: "pp vs target", tone: summary.utilisationPct >= 75 ? "green" : summary.utilisationPct >= 70 ? "amber" : "red", footnote: "13-week regional average · target 75%", spark: spark(summary.utilisationPct) },
    { id: "regional-bench", label: "Total bench", value: summary.benchPeople, display: `${summary.benchPeople}`, suffix: "people", ringPct: Math.max(10, 100 - summary.benchPeople * 2), delta: -summary.benchPeople, deltaSuffix: "people requiring action", tone: summary.benchPeople > 25 ? "red" : summary.benchPeople > 15 ? "amber" : "green", footnote: `${summary.benchDays} unallocated days across the next 3 weeks`, spark: spark(summary.benchPeople) },
    { id: "regional-pipeline", label: "Core AP pipeline", value: summary.pipelineFte, display: `${summary.pipelineFte}`, suffix: "FTE", ringPct: Math.min(100, summary.pipelineFte * 3), delta: summary.pipelineFte, deltaSuffix: "weighted FTE", tone: "green", footnote: "Probability-weighted open demand across all countries", spark: spark(summary.pipelineFte) },
    { id: "regional-breaches", label: "Independence breaches", value: summary.independenceBreaches, display: `${summary.independenceBreaches}`, ringPct: summary.independenceBreaches === 0 ? 100 : 20, delta: summary.independenceBreaches === 0 ? 0 : -summary.independenceBreaches, deltaSuffix: "against zero target", tone: summary.independenceBreaches === 0 ? "green" : "red", footnote: "Hard governance metric · target zero", spark: spark(summary.independenceBreaches || 1) },
  ];

  const shortage = countries.find((row) => row.country === "Vietnam") ?? countries[0];
  const headline = `Core AP utilisation is ${Math.abs(Math.round(summary.utilisationPct - 75))}pp ${summary.utilisationPct < 75 ? "below" : "above"} target and ${shortage?.country ?? "regional"} capacity needs focused action.`;

  return (
    <div className="space-y-6">
      <HeroHeader greeting={greeting()} name={name} dateLabel={todayLabel()} headline={headline} role="Regional Managing Partner · Core AP" />
      
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((tile, index) => <HeroMetric key={tile.id} tile={tile} delay={60 + index * 60} />)}
      </div>

      <QuickActions actions={REGIONAL_QUICK_ACTIONS} />

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Reveal>
          <Card className="h-full">
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div>
                <CardTitle>Country performance & demand</CardTitle>
                <CardDescription>Consolidated market health with inline grade mix and pipeline detail.</CardDescription>
              </div>
              <Button asChild variant="ghost" size="sm" className="-mt-1">
                <Link to="/country-comparison">Full report</Link>
              </Button>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="w-[30px]"></TableHead>
                      <TableHead>Country</TableHead>
                      <TableHead className="text-right">Util %</TableHead>
                      <TableHead className="text-right">Margin</TableHead>
                      <TableHead className="text-right">Bench</TableHead>
                      <TableHead className="text-right">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {countries.slice(0, 6).map((row) => (
                      <Fragment key={row.country}>
                        <TableRow 
                          className={cn(
                            "cursor-pointer transition-colors hover:bg-muted/50",
                            expandedCountry === row.country && "bg-muted/30"
                          )}
                          onClick={() => setExpandedCountry(expandedCountry === row.country ? null : row.country)}
                        >
                          <TableCell>
                            {expandedCountry === row.country ? (
                              <ChevronDown className="size-4 text-muted-foreground" />
                            ) : (
                              <ChevronRight className="size-4 text-muted-foreground" />
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="font-medium">{row.country}</div>
                            <div className="text-xs text-muted-foreground">{row.offeringLead}</div>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">{row.utilisationPct}%</TableCell>
                          <TableCell className="text-right tabular-nums">{row.marginPct}%</TableCell>
                          <TableCell className="text-right tabular-nums">{row.benchDays}d</TableCell>
                          <TableCell className="text-right">
                            <Badge variant="outline" className={cn("capitalize", STATUS_STYLE[row.status])}>
                              {row.status}
                            </Badge>
                          </TableCell>
                        </TableRow>
                        {expandedCountry === row.country && (
                          <TableRow className="hover:bg-transparent">
                            <TableCell colSpan={6} className="bg-muted/10 px-6 py-0">
                              <CountryDetail country={row.country} />
                            </TableCell>
                          </TableRow>
                        )}
                      </Fragment>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </Reveal>

        <Reveal delay={100}>
          <Card className="h-full">
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div>
                <CardTitle>Escalated approvals</CardTitle>
                <CardDescription>Regional sign-offs awaiting attention.</CardDescription>
              </div>
              <ShieldAlert className="size-5 text-destructive" />
            </CardHeader>
            <CardContent className="space-y-3">
              {escalations.slice(0, 4).map((item) => {
                const person = practitioners.find((entry) => entry.id === item.practitionerId);
                return (
                  <div key={item.id} className="rounded-md border border-border p-3 transition-colors hover:border-primary/40">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline">{person?.country ?? "AP"}</Badge>
                      <span className="text-xs text-muted-foreground">Raised by {person?.practiceManager ?? "Offering Lead"}</span>
                    </div>
                    <p className="mt-2 text-sm font-medium">{item.proposedBy}: {item.subject}</p>
                    <p className="mt-1 text-xs text-muted-foreground line-clamp-1">{item.rationale}</p>
                  </div>
                );
              })}
              {escalations.length === 0 && (
                <div className="py-8 text-center text-sm text-muted-foreground">No pending regional escalations.</div>
              )}
              <Button asChild className="w-full" variant="outline">
                <Link to="/escalated-approvals">Review all escalations</Link>
              </Button>
            </CardContent>
          </Card>
        </Reveal>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Reveal delay={160}>
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ArrowRightLeft className="size-4 text-primary" />
                Cross-border mobility
              </CardTitle>
              <CardDescription>Active and proposed Core AP secondments.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {secondments.slice(0, 5).map((item) => {
                const person = practitioners.find((entry) => entry.id === item.practitionerId);
                return (
                  <div key={item.id} className="flex items-center gap-3 rounded-md bg-secondary/50 p-3">
                    <span className="flex size-8 items-center justify-center rounded-full bg-primary/10">
                      <Map className="size-4 text-primary" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{person?.name ?? item.practitionerId}</p>
                      <p className="text-xs text-muted-foreground">{item.fromCountry} → {item.toCountry} · Weeks {item.startWeek + 1}-{item.endWeek + 1}</p>
                    </div>
                    <Badge variant="outline" className={item.status === "approved" ? "border-primary/40 bg-primary/10 text-primary" : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400"}>
                      {item.status}
                    </Badge>
                  </div>
                );
              })}
              <Button asChild variant="outline" className="w-full">
                <Link to="/cross-border-mobility">Manage mobility</Link>
              </Button>
            </CardContent>
          </Card>
        </Reveal>
        <div className="min-w-0">
          <ActivityStrip lines={activity} />
        </div>
      </div>
    </div>
  );
}

