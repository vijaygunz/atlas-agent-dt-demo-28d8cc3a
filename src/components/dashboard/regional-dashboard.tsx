import { weekRange } from '@/data/calendar';
import { PersonLink } from '@/components/people/person-link';
import { Fragment, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRightLeft, BarChart3, ChevronDown, ChevronRight, FileBarChart, Map, MessageSquare, Scale, ShieldAlert } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { HeroHeader } from "@/components/dashboard/shared";
import { HeroMetric, Reveal } from "@/components/dashboard/primitives";
import { CountryDemandSupplyChart } from "@/components/regional/country-demand-supply-chart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getEscalatedApprovals, type InboxItem } from "@/data/approvals";
import { greeting, todayLabel, type HeroTile } from "@/data/dashboard";
import { decideInboxItem, getRegionalInboxItems, useInboxVersion, type InboxDecision } from "@/data/inbox-store";
import {
  getCountryComparison,
  getCrossBorderSecondments,
  getDemandSupplyByCountry,
  getPyramidVsPlan,
  getRegionalSummary,
  getUtilisationByWeek,
  type RegionalStatus,
} from "@/data/selectors";
import { practitioners } from "@/data/seed";
import { useSession } from "@/data/session";
import { cn } from "@/lib/utils";

const STATUS_STYLE: Record<RegionalStatus, string> = {
  critical: "border-destructive/40 bg-destructive/10 text-destructive",
  watch: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  healthy: "border-primary/40 bg-primary/10 text-primary",
};

function spark(value: number) {
  return [value * 0.92, value * 0.97, value * 0.94, value, value * 1.02, value].map((y, x) => ({ x, y }));
}

function CountryDetail({ country, marginPct, status }: { country: string; marginPct: number; status: RegionalStatus }) {
  const utilisation = useMemo(() => getUtilisationByWeek({ country }), [country]);
  const pyramid = useMemo(() => getPyramidVsPlan({ country }), [country]);
  return (
    <div className="grid gap-5 py-5 xl:grid-cols-[1fr_1fr_240px]">
      <div>
        <p className="mb-3 flex items-center gap-2 text-sm font-semibold"><BarChart3 className="size-4 text-primary" />Utilisation trend</p>
        <div className="h-[220px]"><ResponsiveContainer width="100%" height="100%"><LineChart data={utilisation} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="label" fontSize={10} tickLine={false} axisLine={false} /><YAxis unit="%" fontSize={10} /><Tooltip formatter={(value: number) => `${value}%`} /><Line type="monotone" dataKey="utilisationPct" name="Utilisation" stroke="var(--primary)" strokeWidth={2.5} dot={false} /></LineChart></ResponsiveContainer></div>
      </div>
      <div>
        <p className="mb-3 flex items-center gap-2 text-sm font-semibold"><Scale className="size-4 text-primary" />Pyramid: actual vs plan</p>
        <div className="h-[220px]"><ResponsiveContainer width="100%" height="100%"><BarChart data={pyramid} margin={{ top: 8, right: 8, bottom: 28, left: -20 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="grade" interval={0} angle={-18} textAnchor="end" height={52} fontSize={9} /><YAxis unit="%" fontSize={10} /><Tooltip formatter={(value: number) => `${value}%`} /><Legend wrapperStyle={{ fontSize: 10 }} /><Bar dataKey="sharePct" name="Actual" fill="var(--primary)" radius={[2,2,0,0]} /><Bar dataKey="planSharePct" name="Plan" fill="var(--muted-foreground)" radius={[2,2,0,0]} /></BarChart></ResponsiveContainer></div>
      </div>
      <div className="flex flex-col justify-center rounded-md border border-border bg-card p-5">
        <p className="text-xs font-medium uppercase text-muted-foreground">Margin health</p>
        <p className="mt-2 text-4xl font-semibold tabular-nums">{marginPct}%</p>
        <Badge variant="outline" className={cn("mt-3 w-fit capitalize", STATUS_STYLE[status])}>{status}</Badge>
        <p className="mt-3 text-xs text-muted-foreground">Average sold margin across active engagements in {country}.</p>
      </div>
    </div>
  );
}

function LeadershipDecision({ item }: { item: InboxItem }) {
  const session = useSession();
  const [rationale, setRationale] = useState("");
  const [attempted, setAttempted] = useState(false);
  const decided = item.status !== "pending" && item.status !== "escalated";
  const person = practitioners.find((entry) => entry.id === item.practitionerId);
  const submit = (decision: InboxDecision) => {
    if (rationale.trim().length < 10) { setAttempted(true); return; }
    decideInboxItem({ item, decision, rationale: rationale.trim(), decidedBy: session ? `${session.name} (${session.role})` : "Regional Managing Partner" });
    setRationale("");
  };
  return (
    <div className="rounded-md border border-border p-4">
      <div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{person?.country ?? "Core AP"}</Badge><Badge variant="secondary">{item.type}</Badge></div>
      <p className="mt-3 text-sm font-semibold">{item.proposal}</p>
      <p className="mt-1 text-xs text-muted-foreground">{item.rationale}</p>
      {!decided ? <div className="mt-4 space-y-2"><Textarea value={rationale} onChange={(event) => setRationale(event.target.value)} placeholder="Decision rationale (required)" className="min-h-16" />{attempted && rationale.trim().length < 10 ? <p className="text-xs text-destructive">A rationale of at least 10 characters is required.</p> : null}<div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => submit("approve")}>Approve</Button><Button size="sm" variant="outline" className="border-destructive/40 text-destructive" onClick={() => submit("reject")}>Decline</Button><Button size="sm" variant="outline" onClick={() => submit("escalate")}>Request more information</Button></div></div> : <Badge className="mt-3" variant="outline">Decision recorded</Badge>}
    </div>
  );
}

export function RegionalDashboard({ name }: { name: string }) {
  const inboxVersion = useInboxVersion();
  const summary = useMemo(() => getRegionalSummary(), []);
  const countries = useMemo(() => getCountryComparison(), []);
  const countryDemand = useMemo(() => getDemandSupplyByCountry(), []);
  const secondments = useMemo(() => getCrossBorderSecondments(), []);
  const decisions = useMemo(() => getEscalatedApprovals(getRegionalInboxItems()).filter((item) => item.status === "pending" || item.status === "escalated").slice(0, 3), [inboxVersion]);
  const [expandedCountry, setExpandedCountry] = useState<string | null>(null);
  const [mobilityOpen, setMobilityOpen] = useState(false);
  const shortage = countryDemand.find((row) => row.gap > 0);
  const headline = `Core AP performance is tracking near target, while ${shortage?.country ?? countries[0]?.country ?? "selected markets"} capacity and regional margin discipline need leadership focus.`;
  const tiles: HeroTile[] = [
    { id: "regional-utilisation", label: "Core AP utilisation", value: summary.utilisationPct, display: `${summary.utilisationPct}%`, ringPct: summary.utilisationPct, delta: Math.round((summary.utilisationPct - 75) * 10) / 10, deltaSuffix: "pp vs target", tone: summary.utilisationPct >= 75 ? "green" : summary.utilisationPct >= 70 ? "amber" : "red", footnote: "13-week regional average · target 75%", spark: spark(summary.utilisationPct) },
    { id: "regional-margin", label: "Projected margin", value: summary.projectedMarginPct, display: `${summary.projectedMarginPct}%`, ringPct: summary.projectedMarginPct * 2, delta: Math.round((summary.projectedMarginPct - 35) * 10) / 10, deltaSuffix: "pp vs regional floor", tone: summary.projectedMarginPct >= 35 ? "green" : "red", footnote: "Weighted view across active Core AP engagements", spark: spark(summary.projectedMarginPct) },
    { id: "regional-pipeline", label: "Core AP pipeline", value: summary.pipelineFte, display: `${summary.pipelineFte}`, suffix: "FTE", ringPct: Math.min(100, summary.pipelineFte * 3), delta: summary.pipelineFte, deltaSuffix: "weighted FTE", tone: "green", footnote: "Probability-weighted demand across all countries", spark: spark(summary.pipelineFte) },
    { id: "regional-breaches", label: "Independence breaches", value: summary.independenceBreaches, display: `${summary.independenceBreaches}`, ringPct: summary.independenceBreaches === 0 ? 100 : 20, delta: -summary.independenceBreaches, deltaSuffix: "against zero target", tone: summary.independenceBreaches === 0 ? "green" : "red", footnote: "Hard governance metric · target zero", spark: spark(summary.independenceBreaches || 1) },
  ];
  const approved = secondments.filter((item) => item.status === "approved");
  const destinationCounts = approved.reduce<Record<string, number>>((counts, item) => ({ ...counts, [item.toCountry]: (counts[item.toCountry] ?? 0) + 1 }), {});
  const topDestination = Object.entries(destinationCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "priority markets";

  return <div className="space-y-6">
    <HeroHeader greeting={greeting()} name={name} dateLabel={todayLabel()} headline={headline} role="Regional Managing Partner · Core AP" />
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{tiles.map((tile, index) => <HeroMetric key={tile.id} tile={tile} delay={60 + index * 60} />)}</div>

    <Reveal><Card data-tour="regional-country-comparison"><CardHeader className="flex-row items-start justify-between gap-3"><div><CardTitle>Country comparison</CardTitle><CardDescription>Core AP markets ranked by combined utilisation, margin, bench, and pyramid pressure. Select a country for detail.</CardDescription></div><Badge variant="secondary">{countries.length} markets</Badge></CardHeader><CardContent className="overflow-x-auto"><Table className="min-w-[760px]"><TableHeader><TableRow><TableHead className="w-10" /><TableHead>Country / Offering Lead</TableHead><TableHead className="text-right">Utilisation</TableHead><TableHead className="text-right">Margin</TableHead><TableHead className="text-right">Bench days</TableHead><TableHead className="text-right">Status</TableHead></TableRow></TableHeader><TableBody>{countries.map((row) => <Fragment key={row.country}><TableRow className="cursor-pointer" onClick={() => setExpandedCountry((current) => current === row.country ? null : row.country)}><TableCell>{expandedCountry === row.country ? <ChevronDown className="size-4 text-primary" /> : <ChevronRight className="size-4 text-muted-foreground" />}</TableCell><TableCell><p className="font-medium">{row.country}</p><p className="text-xs text-muted-foreground">{row.offeringLead}</p></TableCell><TableCell className="text-right tabular-nums">{row.utilisationPct}%</TableCell><TableCell className="text-right tabular-nums">{row.marginPct}%</TableCell><TableCell className="text-right tabular-nums">{row.benchDays}d</TableCell><TableCell className="text-right"><Badge variant="outline" className={cn("capitalize", STATUS_STYLE[row.status])}>{row.status}</Badge></TableCell></TableRow>{expandedCountry === row.country ? <TableRow><TableCell colSpan={6} className="bg-secondary/30 px-5"><CountryDetail country={row.country} marginPct={row.marginPct} status={row.status} /></TableCell></TableRow> : null}</Fragment>)}</TableBody></Table></CardContent></Card></Reveal>

    <Reveal delay={80}><Card data-tour="regional-demand-supply"><CardHeader><CardTitle>Demand vs supply by country</CardTitle><CardDescription>Probability-weighted demand against placeable capacity across the next 13 weeks.</CardDescription></CardHeader><CardContent><CountryDemandSupplyChart rows={countryDemand} /></CardContent></Card></Reveal>

    <div className="grid gap-6 xl:grid-cols-[0.8fr_1.2fr]">
      <Reveal delay={120}><Card><CardHeader><CardTitle className="flex items-center gap-2"><ArrowRightLeft className="size-4 text-primary" />Cross-border mobility</CardTitle><CardDescription>{approved.length} active secondments across the region, with strongest current flow toward {topDestination}.</CardDescription></CardHeader><CardContent><Button variant="outline" size="sm" onClick={() => setMobilityOpen((open) => !open)}>{mobilityOpen ? "Hide details" : "View details"}</Button>{mobilityOpen ? <div className="mt-4 space-y-2">{secondments.map((item) => { const person = practitioners.find((entry) => entry.id === item.practitionerId); return <div key={item.id} className="flex items-center gap-3 rounded-md border border-border p-3"><Map className="size-4 text-primary" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium"><PersonLink id={item.practitionerId}>{person?.name ?? item.practitionerId}</PersonLink></p><p className="text-xs text-muted-foreground">{item.fromCountry} → {item.toCountry} · {weekRange(item.startWeek,item.endWeek)}</p></div><Badge variant="outline" className="capitalize">{item.status}</Badge></div>; })}</div> : null}</CardContent></Card></Reveal>
      <Reveal delay={160}><Card data-tour="leadership-decisions"><CardHeader className="flex-row items-start justify-between"><div><CardTitle>Leadership Decisions</CardTitle><CardDescription>Only material margin, independence, structural pyramid, and programme-level mobility decisions.</CardDescription></div><ShieldAlert className="size-5 text-destructive" /></CardHeader><CardContent className="space-y-3">{decisions.map((item) => <LeadershipDecision key={item.id} item={item} />)}{decisions.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">No executive decisions are awaiting sign-off.</p> : null}</CardContent></Card></Reveal>
    </div>

    <Reveal delay={200}><div className="grid grid-cols-2 gap-3"><Button asChild variant="outline" className="h-auto justify-start gap-3 p-4"><Link to="/reports"><FileBarChart className="size-5 text-primary" /><span>Reports</span></Link></Button><Button variant="outline" className="h-auto justify-start gap-3 p-4" onClick={() => window.dispatchEvent(new Event("atlas:open"))}><MessageSquare className="size-5 text-primary" /><span>Ask Atlas</span></Button></div></Reveal>
  </div>;
}