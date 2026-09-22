import { Fragment, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRightLeft, CheckCircle2, Map, ShieldAlert, ChevronDown, ChevronRight, BarChart3, Scale, Info } from "lucide-react";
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
  
  const comparison = useMemo(() => getCountryComparison().find(c => c.country === country), [country]);

  return (
    <div className="grid gap-6 py-5 animate-in fade-in slide-in-from-top-2 duration-300 xl:grid-cols-2">
      <div className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <BarChart3 className="size-4 text-primary" />
            <h4 className="text-sm font-semibold">Grade Mix vs Plan</h4>
          </div>
          {comparison && (
            <Badge variant="outline" className={cn("text-[10px]", Math.abs(comparison.pyramidDeviationPct) > 5 ? "text-amber-600 border-amber-200" : "text-primary border-primary/20")}>
              {comparison.pyramidDeviationPct > 0 ? "+" : ""}{comparison.pyramidDeviationPct}pp deviation
            </Badge>
          )}
        </div>
        <div className="h-[220px] w-full rounded-lg border border-border bg-card/40 p-2 shadow-inner">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={pyramidData} margin={{ top: 10, right: 10, bottom: 20, left: -25 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" opacity={0.4} />
              <XAxis dataKey="grade" interval={0} angle={-15} textAnchor="end" fontSize={9} stroke="var(--muted-foreground)" />
              <YAxis unit="%" fontSize={9} stroke="var(--muted-foreground)" />
              <Tooltip
                contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: "6px", fontSize: "11px" }}
                formatter={(value: number) => [`${value}%`, ""]}
              />
              <Bar dataKey="sharePct" name="Actual" fill="var(--primary)" radius={[2, 2, 0, 0]} barSize={24} />
              <Bar dataKey="planSharePct" name="Plan" fill="var(--muted-foreground)" radius={[2, 2, 0, 0]} barSize={24} opacity={0.5} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <Scale className="size-4 text-primary" />
            <h4 className="text-sm font-semibold">Demand vs Supply</h4>
          </div>
          {comparison && (
            <div className="text-[10px] font-medium text-muted-foreground">
              Pipeline: <span className="text-foreground">{comparison.openPipelineFte} FTE</span>
            </div>
          )}
        </div>
        <div className="h-[220px] w-full rounded-lg border border-border bg-card/40 p-2 shadow-inner">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={demandData} margin={{ top: 10, right: 10, bottom: 0, left: -25 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" opacity={0.4} />
              <XAxis dataKey="label" fontSize={9} tickLine={false} axisLine={false} stroke="var(--muted-foreground)" />
              <YAxis fontSize={9} tickLine={false} axisLine={false} stroke="var(--muted-foreground)" />
              <Tooltip
                contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: "6px", fontSize: "11px" }}
                formatter={(v: number) => [`${v} FTE`, ""]}
              />
              <Legend iconType="circle" wrapperStyle={{ fontSize: "9px", paddingTop: "12px" }} />
              <Bar dataKey="demand" name="Weighted Demand" fill="var(--primary)" radius={[2, 2, 0, 0]} barSize={18} />
              <Bar dataKey="supply" name="Supply" fill="oklch(0.72 0 0)" radius={[2, 2, 0, 0]} barSize={18} />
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
  const regionalPyramid = useMemo(() => getPyramidVsPlan(), []);
  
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

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <Reveal>
          <Card className="h-full">
            <CardHeader className="flex-row items-start justify-between gap-3 border-b border-border/50 pb-4">
              <div>
                <CardTitle>Country Performance</CardTitle>
                <CardDescription>Consolidated market health with inline grade mix and pipeline detail.</CardDescription>
              </div>
              <Badge variant="secondary" className="font-normal">
                {countries.length} Markets
              </Badge>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30 hover:bg-muted/30">
                      <TableHead className="w-[40px]"></TableHead>
                      <TableHead>Country / Lead</TableHead>
                      <TableHead className="text-right">Util %</TableHead>
                      <TableHead className="text-right">Margin</TableHead>
                      <TableHead className="text-right">Bench</TableHead>
                      <TableHead className="text-right">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {countries.slice(0, 8).map((row) => (
                      <Fragment key={row.country}>
                        <TableRow 
                          className={cn(
                            "group cursor-pointer transition-colors hover:bg-muted/50",
                            expandedCountry === row.country && "bg-muted/30"
                          )}
                          onClick={() => setExpandedCountry(expandedCountry === row.country ? null : row.country)}
                        >
                          <TableCell className="text-center">
                            {expandedCountry === row.country ? (
                              <ChevronDown className="mx-auto size-4 text-primary" />
                            ) : (
                              <ChevronRight className="mx-auto size-4 text-muted-foreground group-hover:text-primary" />
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="font-medium">{row.country}</div>
                            <div className="text-[11px] text-muted-foreground">{row.offeringLead}</div>
                          </TableCell>
                          <TableCell className="text-right tabular-nums font-medium">{row.utilisationPct}%</TableCell>
                          <TableCell className="text-right tabular-nums text-muted-foreground">{row.marginPct}%</TableCell>
                          <TableCell className="text-right tabular-nums text-muted-foreground">{row.benchDays}d</TableCell>
                          <TableCell className="text-right">
                            <Badge variant="outline" className={cn("capitalize text-[11px] h-5", STATUS_STYLE[row.status])}>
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

        <div className="space-y-6">
          <Reveal delay={100}>
            <Card>
              <CardHeader className="flex-row items-start justify-between gap-3 border-b border-border/50 pb-4">
                <div>
                  <CardTitle>Regional Pyramid</CardTitle>
                  <CardDescription>Aggregate grade mix across AP.</CardDescription>
                </div>
                <Info className="size-4 text-muted-foreground" />
              </CardHeader>
              <CardContent className="pt-6">
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={regionalPyramid} margin={{ top: 0, right: 0, bottom: 20, left: -25 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" opacity={0.4} />
                      <XAxis dataKey="grade" interval={0} angle={-25} textAnchor="end" fontSize={9} stroke="var(--muted-foreground)" />
                      <YAxis unit="%" fontSize={9} stroke="var(--muted-foreground)" />
                      <Tooltip
                        contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: "6px", fontSize: "11px" }}
                        formatter={(value: number) => [`${value}%`, ""]}
                      />
                      <Bar dataKey="sharePct" name="Actual" fill="var(--primary)" radius={[2, 2, 0, 0]} />
                      <Bar dataKey="planSharePct" name="Plan" fill="var(--muted-foreground)" radius={[2, 2, 0, 0]} opacity={0.3} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </Reveal>

          <Reveal delay={130}>
            <Card>
              <CardHeader className="flex-row items-start justify-between gap-3 border-b border-border/50 pb-4">
                <div>
                  <CardTitle>Escalated Approvals</CardTitle>
                  <CardDescription>Sign-offs requiring attention.</CardDescription>
                </div>
                <ShieldAlert className="size-5 text-destructive" />
              </CardHeader>
              <CardContent className="space-y-3 pt-4">
                {escalations.slice(0, 3).map((item) => {
                  const person = practitioners.find((entry) => entry.id === item.practitionerId);
                  return (
                    <div key={item.id} className="group rounded-md border border-border p-3 transition-colors hover:border-primary/40 hover:bg-muted/30">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="h-4 text-[10px]">{person?.country ?? "AP"}</Badge>
                        <span className="text-[10px] text-muted-foreground">Raised by {person?.practiceManager ?? "Offering Lead"}</span>
                      </div>
                      <p className="mt-2 text-xs font-medium leading-relaxed group-hover:text-primary">{item.proposedBy}: {item.proposal}</p>
                    </div>
                  );
                })}
                {escalations.length === 0 && (
                  <div className="py-8 text-center text-sm text-muted-foreground">No pending regional escalations.</div>
                )}
                <Button asChild className="w-full text-xs" variant="outline" size="sm">
                  <Link to="/escalated-approvals">Review all escalations</Link>
                </Button>
              </CardContent>
            </Card>
          </Reveal>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Reveal delay={160}>
          <Card className="h-full">
            <CardHeader className="border-b border-border/50 pb-4">
              <CardTitle className="flex items-center gap-2">
                <ArrowRightLeft className="size-4 text-primary" />
                Cross-border Mobility
              </CardTitle>
              <CardDescription>Active and proposed Core AP secondments.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 pt-4">
              {secondments.slice(0, 4).map((item) => {
                const person = practitioners.find((entry) => entry.id === item.practitionerId);
                return (
                  <div key={item.id} className="flex items-center gap-3 rounded-md bg-muted/50 p-3 transition-colors hover:bg-muted/80">
                    <span className="flex size-8 items-center justify-center rounded-full bg-primary/10">
                      <Map className="size-4 text-primary" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{person?.name ?? item.practitionerId}</p>
                      <p className="text-xs text-muted-foreground">{item.fromCountry} → {item.toCountry} · Weeks {item.startWeek + 1}-{item.endWeek + 1}</p>
                    </div>
                    <Badge variant="outline" className={cn("text-[10px] h-5", item.status === "approved" ? "border-primary/40 bg-primary/10 text-primary" : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400")}>
                      {item.status}
                    </Badge>
                  </div>
                );
              })}
              <Button asChild variant="outline" className="w-full text-xs" size="sm">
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
