import {canSeeField,usePolicyVersion} from '@/data/admin-policy';
import {getCalendarSettings,calendarSettings} from '@/data/admin-calendar';
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { weeks, displayWeek, weekTooltip } from "@/data/calendar";
import {
  addNote,
  DEFAULT_TARGET_MARGIN,
  getNotes,
  getPipeline,
  gradeMix,
  staffingPlan,
  usePipelineNotesVersion,
} from "@/data/pipeline-profile";
import { useSession } from "@/data/session";
import { cn } from "@/lib/utils";
import { opportunityInView, useRmViewing } from '@/data/rm-viewing';

export const Route = createFileRoute("/pipeline")({
  component: PipelinePage,
  head: () => ({
    meta: [
      { title: "Pipeline · Atlas Resourcing" },
      { name: "description", content: "Incoming pipeline with resource profiles, cost estimates, grade mix and staffing plans." },
      { property: "og:title", content: "Pipeline · Atlas Resourcing" },
      { property: "og:description", content: "Profile incoming engagements before they are won." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const sgd = (n: number) => canSeeField('rates')||canSeeField('revenue')?`S$${Math.round(n).toLocaleString("en-SG")}`:'Restricted';
const wk = displayWeek;

function PipelinePage() {
  usePolicyVersion();calendarSettings.useVersion();const viewing = useRmViewing();
  usePipelineNotesVersion();
  const session = useSession();
  const rows = getPipeline().filter(r => !viewing.isRm || opportunityInView(r.opportunity));
  const [selected, setSelected] = useState<string | null>(rows[0]?.opportunity.id ?? null);
  const [note, setNote] = useState("");
  const row = rows.find((r) => r.opportunity.id === selected);

  return (
    <AppShell title="Pipeline" description="Incoming engagements — select one to see its resource profile, cost and staffing plan.">
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Incoming pipeline</CardTitle>
            <CardDescription>Singapore · {rows.length} opportunities</CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr className="border-b">
                  <th className="py-2 pr-3 font-medium">Engagement</th>
                  <th className="py-2 pr-3 font-medium">Start</th>
                  <th className="py-2 pr-3 font-medium">End</th>
                  <th className="py-2 pr-3 font-medium">Chance</th>
                  <th className="py-2 pr-3 font-medium">Stage</th>
                  <th className="py-2 pr-3 font-medium">FTE</th>
                  <th className="py-2 pr-3 text-right font-medium">Est. fee</th>
                  <th className="py-2 text-right font-medium">Margin</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.opportunity.id}
                    onClick={() => setSelected(r.opportunity.id)}
                    className={cn(
                      "cursor-pointer border-b last:border-0 hover:bg-secondary/50",
                      selected === r.opportunity.id && "bg-secondary",
                    )}
                  >
                    <td className="py-2 pr-3">
                      <div className="font-medium">{r.opportunity.name}</div>
                      <div className="text-xs text-muted-foreground">{r.opportunity.client}</div><div className="text-xs text-muted-foreground">{getCalendarSettings().opportunityCodeLabel}: {r.opportunity.id}</div>
                    </td>
                    <td className="py-2 pr-3">{wk(r.opportunity.expectedStartWeek)}</td>
                    <td className="py-2 pr-3">{weeks[r.endWeek] ? wk(r.endWeek) : `${r.opportunity.durationWeeks} wks`}</td>
                    <td className="py-2 pr-3">{r.opportunity.probabilityPct}%</td>
                    <td className="py-2 pr-3"><Badge variant="outline" className="font-normal">{r.opportunity.pipelineStage}</Badge></td>
                    <td className="py-2 pr-3">{r.fte}</td>
                    <td className="py-2 pr-3 text-right">{canSeeField('revenue')?sgd(r.opportunity.estimatedValueSgd):'Restricted'}</td>
                    <td className={cn("py-2 text-right font-medium", r.marginPct < DEFAULT_TARGET_MARGIN ? "text-destructive" : "text-success")}>
                      {r.marginPct}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        {row && (
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Resource profile — {row.opportunity.name}</CardTitle>
                <CardDescription>{row.opportunity.requiredRoles.length} role lines from the proposal scope</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {row.opportunity.requiredRoles.map((r, i) => (
                  <div key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-2">
                    <span>{r.count}× {r.grade} · {r.skillSet}</span>
                    <span className="text-xs text-muted-foreground">{r.percent}% · {r.skills.join(", ") || "—"}</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Cost estimate &amp; mix</CardTitle>
                <CardDescription>Grade day rates × planned days</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="grid grid-cols-3 gap-2">
                  <Stat label="Est. fee" value={canSeeField('revenue')?sgd(row.opportunity.estimatedValueSgd):'Restricted'} />
                  <Stat label="Delivery cost" value={canSeeField('rates')?sgd(row.costSgd):'Restricted'} />
                  <Stat label="Margin" value={`${row.marginPct}%`} tone={row.marginPct < DEFAULT_TARGET_MARGIN ? "bad" : "good"} />
                </div>
                {gradeMix(row.opportunity).map((g) => (
                  <div key={g.grade} className="flex justify-between border-b py-1 last:border-0">
                    <span>{g.grade}</span>
                    <span className="text-muted-foreground">{g.count} people · {g.days} days</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">Staffing plan — days per week</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-xs">
                  <thead>
                    <tr className="text-muted-foreground">
                      <th className="py-1 pr-2 text-left font-medium">Role</th>
                      {weeks.map((w) => <th key={w.index} title={weekTooltip(w.index)} className="px-1 py-1 font-medium">{w.label}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {staffingPlan(row.opportunity).map((line, i) => (
                      <tr key={i} className="border-t">
                        <td className="py-1 pr-2">{line.label}</td>
                        {line.perWeek.map((d, w) => (
                          <td key={w} className={cn("px-1 py-1 text-center", d > 0 && "bg-primary/20 font-medium")}>{d || ""}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">Engagement notes</CardTitle>
                <CardDescription>Shared with partners and resource managers on this device</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note about this engagement…" maxLength={500} />
                  <Button
                    disabled={!note.trim()}
                    onClick={() => {
                      addNote(row.opportunity.id, session?.name ?? "Offering Lead", note);
                      setNote("");
                    }}
                  >
                    Add note
                  </Button>
                </div>
                {getNotes(row.opportunity.id).map((n) => (
                  <div key={n.id} className="rounded-md bg-secondary/60 p-2 text-sm">
                    <div className="text-xs text-muted-foreground">{n.author} · {new Date(n.timestamp).toLocaleString()}</div>
                    {n.text}
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "good" | "bad" }) {
  return (
    <div className="rounded-md border p-2">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={cn("font-semibold", tone === "bad" && "text-destructive", tone === "good" && "text-success")}>{value}</div>
    </div>
  );
}
