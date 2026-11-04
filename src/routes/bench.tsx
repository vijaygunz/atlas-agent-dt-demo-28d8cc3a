import { createFileRoute } from "@tanstack/react-router";
import { PersonLink } from "@/components/people/person-link";
import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { AppShell } from "@/components/layout/app-shell";
import { BenchProposalCard } from "@/components/pm/bench-proposal-card";
import { DecisionLog } from "@/components/pm/decision-log";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getBench, getCapacityByWeek } from "@/data";
import { getEndorsements, useSessionVersion } from "@/data/store";
import { GRADE_KPI, getYtdUtilisation } from "@/data/practitioner-extras";
import { useRmViewing, rmScopeFilter } from '@/data/rm-viewing';
import { ViewingCount } from '@/components/rm/viewing-switcher';

export const Route = createFileRoute("/bench")({
  component: BenchPage,
  head: () => ({
    meta: [
      { title: "Bench | Atlas Resourcing" },
      {
        name: "description",
        content:
          "Practitioners with unallocated days in the next three weeks, each with an Atlas proposal to endorse, amend or reject.",
      },
      { property: "og:title", content: "Bench | Atlas Resourcing" },
      {
        property: "og:description",
        content:
          "Agent-generated redeployment options for bench practitioners, with reversible human decisions.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Bench | Atlas Resourcing" },
      {
        name: "twitter:description",
        content: "Bench exposure and Atlas redeployment proposals for the Singapore practice.",
      },
    ],
  }),
});

function BenchPage() {
  const viewing = useRmViewing();
  // Re-render whenever a decision changes the underlying allocations.
  const version = useSessionVersion();

  const filter = viewing.isRm ? rmScopeFilter() : undefined;
  const bench = getBench(3, 5, filter);
  const decisions = getEndorsements().filter(d => !viewing.isRm || viewing.ids.has(d.practitionerId));

  const chart = getCapacityByWeek(filter)
        .slice(0, 6)
        .map((w) => ({
          label: w.label,
          committed: w.committedFte,
          softHold: w.softHoldFte,
          gap: w.gapFte,
        }));

  const totalDays = Math.round(bench.reduce((s, b) => s + b.unallocatedDays, 0));

  return (
    <AppShell
      title="Bench"
      description="Practitioners with more than 5 unallocated business days in the next 3 weeks."
    >
      {viewing.isRm && <div className="mb-4"><ViewingCount shown={bench.length} total={viewing.people.length} /></div>}
      <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>Bench exposure</CardTitle>
            <CardDescription>Updates as proposals are endorsed.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-8">
            <div>
              <p className="text-3xl font-semibold tracking-tight">{bench.length}</p>
              <p className="text-xs text-muted-foreground">practitioners on bench</p>
            </div>
            <div>
              <p className="text-3xl font-semibold tracking-tight">{totalDays}</p>
              <p className="text-xs text-muted-foreground">unallocated days exposed</p>
            </div>
            <div>
              <p className="text-3xl font-semibold tracking-tight">{decisions.length}</p>
              <p className="text-xs text-muted-foreground">decisions this session</p>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>Near-term capacity</CardTitle>
            <CardDescription>Committed, soft-booked and gap for the next 6 weeks, in FTE.</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={chart} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis tickLine={false} axisLine={false} fontSize={12} />
                <Tooltip
                  contentStyle={{
                    background: "var(--card)",
                    border: "1px solid var(--border)",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  formatter={(v: number, n: string) => [`${v} FTE`, n]}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="committed" stackId="b" name="Committed" fill="var(--primary)" />
                <Bar dataKey="softHold" stackId="b" name="Soft-booked" fill="oklch(0.78 0.16 75)" />
                <Bar dataKey="gap" stackId="b" name="Gap" fill="oklch(0.82 0 0)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {!viewing.isRm && <DecisionLog />}

      <Card className="mt-6 shadow-card">
        <CardHeader>
          <CardTitle>Year-to-date utilisation vs grade target</CardTitle>
          <CardDescription>How much billable time each person on the bench has had this year (estimated from history).</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr className="border-b"><th className="py-2 font-medium">Practitioner</th><th className="font-medium">Grade</th><th className="font-medium">Unalloc. days</th><th className="font-medium">YTD utilisation</th><th className="font-medium">Grade target</th></tr>
            </thead>
            <tbody>
              {bench.map((b) => {
                const ytd = getYtdUtilisation(b.practitioner);
                const kpi = GRADE_KPI[b.practitioner.grade];
                return (
                  <tr key={b.practitioner.id} className="border-b last:border-0">
                    <td className="py-2 font-medium"><PersonLink id={b.practitioner.id} from="bench">{b.practitioner.name}</PersonLink></td>
                    <td>{b.practitioner.grade}</td>
                    <td>{b.unallocatedDays}</td>
                    <td className={ytd >= kpi ? "text-success font-medium" : "text-warning font-medium"}>{ytd}%</td>
                    <td className="text-muted-foreground">{kpi}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <div className="mt-6 flex items-center gap-3">
        <h2 className="text-lg font-semibold tracking-tight">Atlas proposals</h2>
        <Badge variant="secondary" className="font-normal">
          {bench.length} open
        </Badge>
      </div>

      <div className="mt-3 space-y-4">
        {bench.map((entry, i) => (
          <div key={entry.practitioner.id} className={!viewing.isRm || viewing.actIds.has(entry.practitioner.id) ? '' : 'pointer-events-none opacity-60'}><BenchProposalCard entry={entry} index={i} /></div>
        ))}
        {bench.length === 0 ? (
          <Card className="shadow-card">
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              No practitioner carries more than 5 unallocated days in the next 3 weeks.
            </CardContent>
          </Card>
        ) : null}
      </div>
    </AppShell>
  );
}
