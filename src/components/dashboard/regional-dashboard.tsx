import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRightLeft, CheckCircle2, Map, ShieldAlert } from "lucide-react";

import { ActivityStrip, HeroHeader, QuickActions, REGIONAL_QUICK_ACTIONS } from "@/components/dashboard/shared";
import { HeroMetric, Reveal } from "@/components/dashboard/primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAuditEntries } from "@/data/audit";
import { getEscalatedApprovals } from "@/data/approvals";
import { getInboxItems, useInboxVersion } from "@/data/inbox-store";
import {
  getCountryComparison,
  getCrossBorderSecondments,
  getRegionalSummary,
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

export function RegionalDashboard({ name }: { name: string }) {
  const inboxVersion = useInboxVersion();
  const summary = useMemo(() => getRegionalSummary(), []);
  const countries = useMemo(() => getCountryComparison(), []);
  const secondments = useMemo(() => getCrossBorderSecondments(), []);
  const escalations = useMemo(() => getEscalatedApprovals(getInboxItems()), [inboxVersion]);
  const worst = countries[0];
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
  const shortage = countries.find((row) => row.country === "Vietnam") ?? worst;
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
              <div><CardTitle>Country comparison</CardTitle><CardDescription>Markets ranked by combined utilisation, margin, and bench pressure.</CardDescription></div>
              <Button asChild variant="outline" size="sm"><Link to="/country-comparison">View all</Link></Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {countries.slice(0, 5).map((row, index) => (
                <div key={row.country} className="grid gap-3 rounded-md border border-border p-3 sm:grid-cols-[28px_minmax(130px,1fr)_repeat(3,minmax(72px,auto))] sm:items-center">
                  <span className="text-sm font-semibold tabular-nums text-muted-foreground">{index + 1}</span>
                  <div><p className="text-sm font-medium">{row.country}</p><p className="text-xs text-muted-foreground">{row.offeringLead}</p></div>
                  <div className="text-xs"><span className="text-muted-foreground">Utilisation</span><p className="font-semibold tabular-nums">{row.utilisationPct}%</p></div>
                  <div className="text-xs"><span className="text-muted-foreground">Margin</span><p className="font-semibold tabular-nums">{row.marginPct}%</p></div>
                  <div className="flex items-center justify-between gap-2 text-xs sm:block"><span className="text-muted-foreground">Bench</span><p className="font-semibold tabular-nums">{row.benchDays}d</p></div>
                  <Badge variant="outline" className={cn("w-fit capitalize sm:col-start-2", STATUS_STYLE[row.status])}>{row.status}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </Reveal>

        <Reveal delay={100}>
          <Card className="h-full">
            <CardHeader className="flex-row items-start justify-between gap-3"><div><CardTitle>Escalated approvals</CardTitle><CardDescription>Regional sign-offs awaiting attention.</CardDescription></div><ShieldAlert className="size-5 text-destructive" /></CardHeader>
            <CardContent className="space-y-3">
              {escalations.slice(0, 4).map((item) => {
                const person = practitioners.find((entry) => entry.id === item.practitionerId);
                return <div key={item.id} className="rounded-md border border-border p-3"><div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{person?.country ?? "AP"}</Badge><span className="text-xs text-muted-foreground">Raised by {person?.practiceManager ?? "Offering Lead"}</span></div><p className="mt-2 text-sm font-medium">{item.proposal}</p></div>;
              })}
              <Button asChild className="w-full" variant="outline"><Link to="/escalated-approvals">Review escalations</Link></Button>
            </CardContent>
          </Card>
        </Reveal>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Reveal delay={160}>
          <Card className="h-full"><CardHeader><CardTitle className="flex items-center gap-2"><ArrowRightLeft className="size-4 text-primary" />Cross-border mobility</CardTitle><CardDescription>Active and proposed Core AP secondments.</CardDescription></CardHeader><CardContent className="space-y-3">{secondments.slice(0, 5).map((item) => { const person = practitioners.find((entry) => entry.id === item.practitionerId); return <div key={item.id} className="flex items-center gap-3 rounded-md bg-secondary/50 p-3"><span className="flex size-8 items-center justify-center rounded-full bg-primary/10"><Map className="size-4 text-primary" /></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{person?.name ?? item.practitionerId}</p><p className="text-xs text-muted-foreground">{item.fromCountry} → {item.toCountry} · Weeks {item.startWeek + 1}-{item.endWeek + 1}</p></div><Badge variant="outline" className={item.status === "approved" ? "border-primary/40 bg-primary/10 text-primary" : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400"}>{item.status}</Badge></div>; })}<Button asChild variant="outline" className="w-full"><Link to="/cross-border-mobility">Manage mobility</Link></Button></CardContent></Card>
        </Reveal>
        <div className="min-w-0">
          <ActivityStrip lines={activity} />
        </div>
      </div>
    </div>
  );
}