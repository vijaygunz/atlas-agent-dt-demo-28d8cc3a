import { ObjectThread } from "@/components/collab/object-thread";
import { PricingImportDialog } from '@/components/pricing-import-dialog';
import { OfflineChecklist } from "@/components/collab/offline-checklist";
import { pursuitSteps } from "@/data/collab-steps";
import { useCollabVersion } from "@/data/collab";
import { createFileRoute } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/layout/app-shell";
import { PersonLink } from "@/components/people/person-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { getAvailabilityForecast } from "@/data/profile";
import {
  isClosed, probabilityOf, pursuitWindow, setHold, setPursuitStage, stageOf, stageOverrides, teamFor, teamStore, upsertMember,
} from "@/data/pursuit-holds";
import { PURSUIT_STAGES, pursuits } from "@/data/pursuits";
import { practitioners } from "@/data/seed";
import { parseTalentQuery, runTalentSearch } from "@/data/talent-search";
import { weeks } from "@/data/calendar";
import { commencingLabel, weekAt } from '@/data/calendar';
import { useSession } from '@/data/session';
import { canViewRfpName, auditRfpNames, rfpPursuits, restoreRfpPursuits } from '@/data/rfp-teams';
import { drilldowns, requestDrilldown } from '@/data/capability-query';
import { useEffect } from 'react';

export const Route = createFileRoute("/pursuit-team")({
  validateSearch: (s: Record<string, unknown>): { p?: string } => (typeof s["p"] === "string" ? { p: s["p"] } : {}),
  component: PursuitTeamPage,
  head: () => ({
    meta: [
      { title: "Pursuit Team · Atlas Resourcing" },
      { name: "description", content: "Assemble proposed bid teams, place pursuit soft-holds and convert won pursuits into allocation requests." },
      { property: "og:title", content: "Pursuit Team · Atlas Resourcing" },
      { property: "og:description", content: "Bid teams with named and indicative members and probability-weighted holds." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const STATUS_CLASS: Record<string, string> = {
  confirmed: "bg-primary", "soft-hold": "bg-primary/50", pipeline: "bg-chart-2", leave: "bg-muted-foreground/40", free: "bg-muted",
};

function PursuitTeamPage() {
  rfpPursuits.useVersion(); restoreRfpPursuits();
  const session=useSession(); const approvalVersion=drilldowns.useVersion();
  teamStore.useVersion();
  stageOverrides.useVersion();
  useCollabVersion();
  const { p: requested } = Route.useSearch();
  const [pid, setPid] = useState(pursuits.find((x) => x.id === requested)?.id ?? pursuits.find((p) => !isClosed(p))?.id ?? pursuits[0]!.id);
  const p = pursuits.find((x) => x.id === pid)!;
  const stage = stageOf(p);
  const team = teamFor(p.id);
  useEffect(()=>{if(session?.id==='pursuit-lead')auditRfpNames(team.filter(m=>{const person=practitioners.find(pr=>pr.id===m.practitionerId);return person&&canViewRfpName(person.capability,session.id);}).map(m=>m.practitionerId));},[pid,approvalVersion,session?.id]);
  const win = pursuitWindow(p);
  const closed = isClosed(p);

  return (
    <AppShell title="Pursuit Team" description="Pursuit soft-holds are not bookings. They show as pipeline, weighted by the pursuit stage.">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <PricingImportDialog key={pid} targetId={pid} kind="pursuit"/>
        <Select value={pid} onValueChange={setPid}>
          <SelectTrigger className="w-full sm:w-80"><SelectValue /></SelectTrigger>
          <SelectContent>{pursuits.map((x) => <SelectItem key={x.id} value={x.id}>{x.id} · {x.name} ({stageOf(x)})</SelectItem>)}</SelectContent>
        </Select>
        <Select value={stage} onValueChange={(v) => {
          const s = v as typeof stage;
          if ((s === "Won" || s === "Lost") && !window.confirm(s === "Won" ? "Mark as Won? The proposed team becomes allocation requests for confirmation." : "Mark as Lost? All pursuit holds are released and Practice Managers are notified.")) return;
          setPursuitStage(p, s);
          toast.success(s === "Won" ? "Allocation requests raised" : s === "Lost" ? "Holds released, Practice Managers notified" : `Stage set to ${s}`);
        }}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>{PURSUIT_STAGES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
        </Select>
        <Badge variant="outline">Hold probability {probabilityOf(p)}%</Badge>
        <span className="text-xs text-muted-foreground">Delivery window if won: {commencingLabel(weekAt(win.start,new Date(weeks[0]?.startDate??'2026-11-02')).startDate,true)} for {win.end-win.start+1} weeks</span>
      </div>

      <div className="mb-4 space-y-2">
        <OfflineChecklist objKey={`pursuit:${p.id}`} label={p.name} steps={pursuitSteps(p.id)} />
        <ObjectThread objKey={`pursuit:${p.id}`} label={p.name} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle className="text-base">Proposed team · {p.name}</CardTitle>
            <CardDescription>{p.client} · {p.country} · {team.length} people</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {team.length === 0 && <p className="text-sm text-muted-foreground">No one on the team yet. Add people from the search.</p>}
            {team.map((m) => {
              const pr = practitioners.find((x) => x.id === m.practitionerId);
              if (!pr) return null;
              if(!canViewRfpName(pr.capability,session?.id??null))return <div key={m.practitionerId} className="flex flex-wrap items-center gap-2 border-b py-2 text-sm"><Badge variant="outline">{pr.grade} · {pr.capability} · Indicative</Badge><Button size="sm" variant="outline" onClick={()=>requestDrilldown(pr.capability,p.id,'RFP team name drill-down')}>Request names</Button></div>;
              const strip = getAvailabilityForecast(pr.id);
              return (
                <div key={m.practitionerId} className="space-y-2 rounded-md border border-border p-2 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span><PersonLink id={pr.id} from="direct">{pr.name}</PersonLink><span className="text-xs text-muted-foreground"> · {pr.grade} · {pr.capability} · {pr.country}</span></span>
                    <span className="flex flex-wrap items-center gap-2">
                      {m.converted && <Badge>Allocation requested</Badge>}
                      <Select value={m.mode} disabled={closed} onValueChange={(v) => upsertMember({ ...m, mode: v as typeof m.mode })}>
                        <SelectTrigger className="h-8 w-44"><SelectValue /></SelectTrigger>
                        <SelectContent><SelectItem value="named">Named in proposal</SelectItem><SelectItem value="indicative">Indicative</SelectItem></SelectContent>
                      </Select>
                      <label className="flex items-center gap-1 text-xs"><Switch checked={m.hold} disabled={closed} onCheckedChange={(v) => setHold(p.id, pr.id, v)} /> Pursuit hold</label>
                      <Button size="sm" variant="ghost" disabled={closed} onClick={() => upsertMember({ ...m, mode: "removed", hold: false })}>Remove</Button>
                    </span>
                  </div>
                  <div className="flex gap-px" aria-label="52-week availability">
                    {strip.map((w) => <div key={w.week} title={`${w.label}: ${w.status} · ${w.confidence} confidence · ${w.confidenceReason}`} className={`h-2 flex-1 rounded-sm ${STATUS_CLASS[w.status]}`} />)}
                  </div>
                </div>
              );
            })}
            <p className="text-xs text-muted-foreground">Next 52 weeks: green = booked, light green = soft-booked, dark = pipeline, grey = leave, blank = free. Beyond confirmed bookings: Low confidence, pipeline and expected roll-offs only.</p>
          </CardContent>
        </Card>
        <TeamSearch pursuitId={p.id} disabled={closed} existing={team.map((m) => m.practitionerId)} />
      </div>
    </AppShell>
  );
}

function TeamSearch({ pursuitId, disabled, existing }: { pursuitId: string; disabled: boolean; existing: string[] }) {
  const session=useSession();drilldowns.useVersion();
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const results = useMemo(() => (q ? runTalentSearch(parseTalentQuery(q).filters, "Sarah Wong", 12) : null), [q]);
  return (
    <Card className="shadow-card">
      <CardHeader>
        <CardTitle className="text-base">Add from Talent Search</CardTitle>
        <CardDescription>Plain English, e.g. "Senior managers with MuleSoft in Singapore".</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setQ(text); }}>
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Describe who you need" />
          <Button type="submit" size="sm"><Search className="size-4" /></Button>
        </form>
        {results?.results.length === 0 && <p className="text-sm text-muted-foreground">No matches.</p>}
        {results?.results.filter(r=>canViewRfpName(r.practitioner.capability,session?.id??null)).map((r) => (
          <div key={r.practitioner.id} className="flex items-center justify-between gap-2 rounded-md border border-border p-2 text-sm">
            <span className="min-w-0">
              <span className="font-medium">{r.practitioner.name}</span>
              <span className="block truncate text-xs text-muted-foreground">{r.practitioner.grade} · {r.practitioner.country} · {r.why}</span>
            </span>
            <Button size="sm" variant="outline" disabled={disabled || existing.includes(r.practitioner.id)}
              onClick={() => upsertMember({ pursuitId, practitionerId: r.practitioner.id, mode: "indicative", hold: false, percent: 100 })}>
              {existing.includes(r.practitioner.id) ? "Added" : "Add"}
            </Button>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
