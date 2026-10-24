import { useMemo, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";

import { PersonLink } from "@/components/people/person-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import {
  changeProposals, COVERAGE_LABEL, getKeyPersonRisks, getOperateSeries, getOperateSummary, getServiceTowers, getSharedPool,
  raiseChangeProposal, towerDemand, whatIfImpact, type SharedPoolRow, type SlaTier,
} from "@/data/operate";
import { practitioners } from "@/data/seed";
import { useSession } from "@/data/session";
import type { Engagement } from "@/data/types";

const tip = { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 };
const nameOf = (id: string) => practitioners.find((p) => p.id === id)?.name ?? id;

function heatClass(pct: number) {
  if (pct >= 100) return "bg-primary text-primary-foreground";
  if (pct >= 90) return "bg-primary/60";
  if (pct >= 70) return "bg-warning/60";
  return "bg-destructive/70 text-destructive-foreground";
}

export function OperateView({ engagement: e }: { engagement: Engagement }) {
  const towers = getServiceTowers(e);
  const series = useMemo(() => getOperateSeries(e), [e]);
  const summary = useMemo(() => getOperateSummary(e), [e]);
  const risks = useMemo(() => getKeyPersonRisks(e), [e]);
  const pool = useMemo(() => getSharedPool([e.id]), [e]);
  if (!towers.length) return <p className="text-sm text-muted-foreground">This engagement has no run scope.</p>;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Forecast required FTE" value={summary.requiredFte} note="Average over 13 weeks" />
        <Kpi label="Booked FTE" value={summary.bookedFte} note="Run-side bookings only" />
        <Kpi label="Gap (need − booked)" value={summary.gapFte} note={summary.gapFte > 0 ? "Under-booked against forecast" : "Covered"} warn={summary.gapFte > 0.5} />
        <Kpi label="Key-person risks" value={risks.length} note="Apps with fewer than 2 capable people" warn={risks.length > 0} />
      </div>

      <Card className="shadow-card">
        <CardHeader>
          <CardTitle className="text-base">Forecast need vs bookings</CardTitle>
          <CardDescription>Required FTE = forecast tickets ÷ productivity + change/release effort + coverage minimum. Tickets on the right axis.</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={280}>
            <ComposedChart data={series} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="label" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis yAxisId="fte" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis yAxisId="t" orientation="right" fontSize={11} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tip} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar yAxisId="t" dataKey="tickets" name="Forecast tickets" fill="oklch(0.85 0 0)" />
              <Line yAxisId="fte" dataKey="requiredFte" name="Required FTE" stroke="var(--primary)" strokeWidth={2} dot={false} />
              <Line yAxisId="fte" dataKey="bookedFte" name="Booked FTE" stroke="var(--chart-2)" strokeWidth={2} strokeDasharray="5 3" dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card className="shadow-card">
        <CardHeader>
          <CardTitle className="text-base">Rota coverage by tower</CardTitle>
          <CardDescription>Booked FTE as a share of required FTE each week.</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-xs">
            <thead>
              <tr><th className="py-1 pr-2 text-left font-medium text-muted-foreground">Tower</th>{series.map((s) => <th key={s.label} className="px-0.5 font-normal text-muted-foreground">{s.label}</th>)}</tr>
            </thead>
            <tbody>
              {towers.map((t) => (
                <tr key={t.id}>
                  <td className="py-1 pr-2">
                    <p className="font-medium">{t.name}</p>
                    <p className="text-muted-foreground">{COVERAGE_LABEL[t.coverage]} · SLA {t.slaTier} (P1 {t.sla.p1ResponseMins}m, {t.sla.resolutionPct}%)</p>
                  </td>
                  {towerDemand(e, t).map((w) => (
                    <td key={w.week} className="px-0.5">
                      <div title={`${w.label}: booked ${w.bookedFte} / need ${w.requiredFte} FTE (run ${w.baselineFte}, change ${w.changeFte}, coverage ${w.coverageUpliftFte})`} className={`rounded-sm py-1 text-center ${heatClass(w.coveragePct)}`}>{w.coveragePct}</div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
            {towers.map((t) => (
              <div key={t.id} className="rounded-md border border-border p-2">
                <p className="font-medium">{t.name}</p>
                <p className="text-muted-foreground">Apps: {t.applications.join(", ")}</p>
                <p className="text-muted-foreground">12-month tickets: {t.ticketHistory.map((x) => x.tickets).join(" · ")}</p>
                <p className="text-muted-foreground">Changes: {t.changeCalendar.map((c) => `${c.label} (W+${c.week + 1}, ${c.effortFte} FTE)`).join("; ")}</p>
                <p className="text-muted-foreground">Run team: {t.team.length ? t.team.map(nameOf).join(", ") : "none booked"}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle className="text-base">Key-person risk</CardTitle>
            <CardDescription>Applications supported by fewer than 2 people at Practitioner level or above.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {!risks.length && <p className="text-sm text-muted-foreground">Every application has at least two capable people.</p>}
            {risks.map((r) => (
              <div key={`${r.tower}-${r.application}`} className="rounded-md border border-border p-2 text-sm">
                <p className="font-medium">{r.application} <span className="text-xs font-normal text-muted-foreground">· {r.tower}</span></p>
                <p className="text-xs text-muted-foreground">Supported by: {r.supporters.length ? r.supporters.map(nameOf).join(", ") : "no one at Practitioner level"}</p>
                <p className="mt-1 text-xs">Suggested: {r.suggestion}</p>
              </div>
            ))}
          </CardContent>
        </Card>
        <SharedPoolCard rows={pool} title="Shared pool" description="People on this account who also support other run accounts." />
      </div>

      <WhatIfCard e={e} />
    </div>
  );
}

function Kpi({ label, value, note, warn }: { label: string; value: number; note: string; warn?: boolean }) {
  return (
    <Card className="shadow-card">
      <CardHeader className="pb-2">
        <CardDescription>{label}</CardDescription>
        <CardTitle className={`text-2xl ${warn ? "text-destructive" : ""}`}>{value}</CardTitle>
      </CardHeader>
      <CardContent className="text-xs text-muted-foreground">{note}</CardContent>
    </Card>
  );
}

const SPLIT_COLORS = ["var(--primary)", "var(--chart-2)", "oklch(0.82 0.11 130)", "oklch(0.70 0 0)", "oklch(0.78 0.16 75)"];

export function SharedPoolCard({ rows, title, description }: { rows: SharedPoolRow[]; title: string; description: string }) {
  const accounts = [...new Set(rows.flatMap((r) => r.splits.map((s) => s.name)))];
  const data = rows.map((r) => ({ name: r.practitioner.name, ...Object.fromEntries(r.splits.map((s) => [s.name, s.percent])) }));
  return (
    <Card className="shadow-card">
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {!rows.length ? (
          <p className="text-sm text-muted-foreground">No one is split across run accounts.</p>
        ) : (
          <>
            <ResponsiveContainer width="100%" height={Math.max(140, rows.length * 34)}>
              <BarChart data={data} layout="vertical" margin={{ left: 10, right: 8 }}>
                <XAxis type="number" unit="%" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="name" width={110} fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tip} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {accounts.map((a, i) => <Bar key={a} dataKey={a} stackId="s" fill={SPLIT_COLORS[i % SPLIT_COLORS.length]} />)}
              </BarChart>
            </ResponsiveContainer>
            {rows.filter((r) => r.contextSwitchWarning).map((r) => (
              <p key={r.practitioner.id} className="flex items-center gap-1 text-xs text-destructive"><AlertTriangle className="size-3" /> {r.practitioner.name} spans {r.accounts} accounts — context-switching risk.</p>
            ))}
            <p className="text-xs text-muted-foreground">
              {rows.map((r) => <span key={r.practitioner.id} className="mr-2"><PersonLink id={r.practitioner.id} from="direct">{r.practitioner.name}</PersonLink> {r.splits.map((s) => s.percent).join("/")}</span>)}
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function WhatIfCard({ e }: { e: Engagement }) {
  changeProposals.useVersion();
  const session = useSession();
  const [delta, setDelta] = useState(0);
  const current = (e.serviceScope?.slaTier ?? "Silver") as SlaTier;
  const [tier, setTier] = useState<SlaTier>(current);
  const impact = useMemo(() => whatIfImpact(e, { ticketDeltaPct: delta, slaTier: tier }), [e, delta, tier]);
  const mine = changeProposals.all().filter((c) => c.engagementId === e.id);
  const changed = delta !== 0 || tier !== current;
  return (
    <Card className="shadow-card">
      <CardHeader>
        <CardTitle className="text-base">What-if: ticket forecast and SLA</CardTitle>
        <CardDescription>See the FTE impact. Applying a change raises a change-management proposal for approval; bookings are untouched.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label className="mb-2 block text-xs">Ticket forecast change: {delta >= 0 ? "+" : ""}{delta}%</Label>
            <Slider min={-30} max={50} step={5} value={[delta]} onValueChange={(v) => setDelta(v[0] ?? 0)} />
          </div>
          <div>
            <Label className="mb-2 block text-xs">SLA tier (current {current})</Label>
            <Select value={tier} onValueChange={(v) => setTier(v as SlaTier)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{(["Gold", "Silver", "Bronze"] as const).map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <Badge variant="outline">Required FTE {impact.baseFte} → {impact.newFte}</Badge>
          <Badge variant={impact.deltaFte > 0 ? "destructive" : "secondary"}>{impact.deltaFte >= 0 ? "+" : ""}{impact.deltaFte} FTE</Badge>
          <Button size="sm" className="ml-auto" disabled={!changed} onClick={() => {
            raiseChangeProposal(e, { ticketDeltaPct: delta, slaTier: tier }, `${session?.name ?? "Engagement Manager"} (${session?.role ?? ""})`);
            toast.success("Change proposal sent for approval");
          }}>Raise change proposal</Button>
        </div>
        {mine.length > 0 && (
          <div className="space-y-1 border-t border-border pt-2 text-xs text-muted-foreground">
            {mine.map((c) => <p key={c.id}>{c.id}: tickets {c.ticketDeltaPct >= 0 ? "+" : ""}{c.ticketDeltaPct}%, SLA {c.slaTier}, {c.fteImpact >= 0 ? "+" : ""}{c.fteImpact} FTE · pending approval</p>)}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
