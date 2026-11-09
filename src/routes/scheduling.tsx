import { createFileRoute } from "@tanstack/react-router";
import { PersonLink } from "@/components/people/person-link";
import { Link } from "@tanstack/react-router";
import { Search, Settings2 } from "lucide-react";
import { useMemo, useState } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { BenchBadge, BookingLegend, BookingStrip } from "@/components/rm/booking-strip";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { weeks, weekRange } from "@/data/calendar";
import { WorkforceTabs } from '@/components/rm/workforce-tabs';
import { dailyRoster } from '@/data/workforce-review';
import {
  AP_ROSTER,
  engagementById,
  getScheduleRows,
  myBook,
  type BenchState,
  type ScheduleRow,
} from "@/data/resource-manager";
import { CAPABILITIES, GRADES, RMP_COUNTRIES, SKILL_SETS, type PractitionerFilter } from "@/data";
import { useRequestVersion } from "@/data/request-store";
import {
  capabilitiesUnder,
  nodesAt,
  useOrgVersion,
  type OrgLevel,
} from "@/data/org-hierarchy";
import { Button } from "@/components/ui/button";
import { LANGUAGES } from "@/data/rm-fields";
import { SchedulingGantt } from "@/components/rm/scheduling-gantt";
import { PractitionerNotesPanel } from "@/components/rm/practitioner-notes-panel";
import { useRmViewing } from '@/data/rm-viewing';
import { ViewingCount } from '@/components/rm/viewing-switcher';
import { AP_WORKFORCE_COUNTRIES } from '@/data/ap-workforce';
import { SchedulingTimeline } from '@/components/rm/scheduling-timeline';

type Scope = "mine" | OrgLevel | "ap";

export const Route = createFileRoute("/scheduling")({
  validateSearch:(s:Record<string,unknown>):{board?:'client'|'resource';engagement?:string;person?:string}=>({...(typeof s['person']==='string'?{person:s['person']}:{}),...(['client','resource'].includes(String(s['board']))?{board:s['board']==='client'?'client' as const:'resource' as const}:{}),...(typeof s['engagement']==='string'?{engagement:s['engagement']}:{})}),
  component: SchedulingPage,
  head: () => ({
    meta: [
      { title: "Scheduling · Atlas Resourcing" },
      {
        name: "description",
        content:
          "Resource Manager scheduling timeline with 26-week bookings, working patterns and shared ownership filters across Asia Pacific.",
      },
      { property: "og:title", content: "Scheduling · Atlas Resourcing" },
      {
        property: "og:description",
        content: "Filterable bookings and availability by person or by engagement.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const ALL = "all";
const BENCH_STATES: BenchState[] = ["On bench", "Partly free", "Fully booked"];

function Tag({ children }: { children: string }) {
  return (
    <Badge variant="secondary" className="whitespace-nowrap px-1.5 py-0 text-[10px] font-normal">
      {children}
    </Badge>
  );
}

function PersonRow({ r, onOpen, showRm }: { r: ScheduleRow; onOpen: (p: ScheduleRow["practitioner"]) => void; showRm: boolean }) {
  const p = r.practitioner;
  return (
    <tr
      className="cursor-pointer border-t border-border align-top hover:bg-secondary/40"
      onClick={() => onOpen(p)}
      onKeyDown={(e) => (e.key === "Enter" ? onOpen(p) : null)}
      tabIndex={0}
    >
      <td className="py-2.5 pr-3">
        <p className="font-medium"><PersonLink id={p.id} from="schedule">{p.name}</PersonLink></p>
        <p className="text-xs text-muted-foreground">
          {p.grade} · {p.contractedFte} FTE · {p.country}
        </p>
        <div className="mt-1 flex gap-1" aria-label="Working days this week">{dailyRoster(p).map(d=><span key={d.day} title={`${d.day} ${d.date} · ${d.working?'Working day':'Non-working day'}`} className={`rounded-sm px-1 py-0.5 text-[10px] ${d.working?'bg-secondary text-foreground':'bg-muted text-muted-foreground/50'}`}>{d.day}</span>)}</div>
      </td>
      <td className="py-2.5 pr-3 text-xs">
        <p>{p.capability}</p>
        <p className="text-muted-foreground">{p.skillSet}</p>
        {p.pod ? <p className="text-muted-foreground">Pod: {p.pod}</p> : null}
        {p.certs.length ? (
          <div className="mt-1 flex max-w-[180px] flex-wrap gap-1">
            {p.certs.map((c) => <Tag key={c}>{c}</Tag>)}
          </div>
        ) : null}
      </td>
      <td className="py-2.5 pr-3 tabular-nums">{r.currentPct}%</td>
      <td className="py-2.5 pr-3 tabular-nums">{r.benchDays}</td>
      <td className="py-2.5 pr-3"><BookingStrip weekly={r.weekly} /></td>
      <td className="py-2.5 pr-3 text-xs text-muted-foreground">
        {p.onLeave.length
          ? p.onLeave.map((l) => `${l.type} ${weekRange(l.startWeek,l.endWeek)}`).join(", ")
          : "—"}
      </td>
      {showRm ? <td className="py-2.5 pr-3 text-xs">{p.resourceManager}</td> : null}
      <td className="py-2.5 pr-3 text-xs">{p.careerCoach}</td>
      <td className="py-2.5 pr-3">
        <div className="flex max-w-[200px] flex-wrap gap-1">
          <Tag>{p.travelPreference}</Tag>
          <Tag>{p.workPreference}</Tag>
          <Tag>{`Prefers ${p.industryPreference}`}</Tag>
          {p.languageSkills.map((l) => <Tag key={l}>{l}</Tag>)}
        </div>
      </td>
      <td className="py-2.5"><BenchBadge state={r.benchState} /></td>
    </tr>
  );
}

function SchedulingPage() {
  const viewing = useRmViewing();
  const search=Route.useSearch();
  return viewing.isRm||search.board==='client' ? <AppShell title="Scheduling" description=""><SchedulingTimeline targetEngagement={search.engagement} initialView={search.board??'resource'} focusPerson={search.person}/></AppShell> : <LegacySchedulingPage />;
}

function LegacySchedulingPage() {
  const viewing = useRmViewing();
  const version = useRequestVersion();
  const orgVersion = useOrgVersion();
  const [scope, setScope] = useState<Scope>("mine");
  const [offering, setOffering] = useState(ALL);
  const [portfolio, setPortfolio] = useState(ALL);
  const [bu, setBu] = useState(ALL);
  const [view, setView] = useState<"people" | "engagement">("people");
  const [layout, setLayout] = useState<"table" | "gantt">("table");
  const [horizon, setHorizon] = useState(13);
  const [country, setCountry] = useState(ALL);
  const [capability, setCapability] = useState(ALL);
  const [skillSet, setSkillSet] = useState(ALL);
  const [grade, setGrade] = useState(ALL);
  const [bench, setBench] = useState(ALL);
  const [language, setLanguage] = useState(ALL);
  const [cert, setCert] = useState(ALL);
  const [pod, setPod] = useState(ALL);
  const [fte, setFte] = useState(ALL);
  const showRm = scope !== "mine";
  const { certOptions, podOptions } = useMemo(() => {
    void version;
    const all = getScheduleRows(AP_ROSTER).map((r) => r.practitioner);
    return {
      certOptions: [...new Set(all.flatMap((p) => p.certs))].sort(),
      podOptions: [...new Set(all.map((p) => p.pod).filter((x): x is string => !!x))].sort(),
    };
  }, [version]);
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<ScheduleRow["practitioner"] | null>(null);

  const rows = (() => {
    void version;
    const f: PractitionerFilter = { ...(scope === "mine" ? myBook() : AP_ROSTER) };
    if (country !== ALL) f.country = country;
    if (capability !== ALL) f.capability = capability as PractitionerFilter["capability"];
    if (grade !== ALL) f.grade = grade as PractitionerFilter["grade"];
    const needle = q.trim().toLowerCase();
    return getScheduleRows(f).filter((r) => {
      const cap = r.practitioner.capability;
      if (offering !== ALL && cap !== offering) return false;
      if (portfolio !== ALL && !capabilitiesUnder("portfolio", portfolio).includes(cap)) return false;
      if (bu !== ALL && !capabilitiesUnder("bu", bu).includes(cap)) return false;
      if (skillSet !== ALL && r.practitioner.skillSet !== skillSet) return false;
      if (bench !== ALL && r.benchState !== bench) return false;
      if (language !== ALL && !r.practitioner.languageSkills.includes(language)) return false;
      if (cert !== ALL && !r.practitioner.certs.includes(cert)) return false;
      if (pod !== ALL && r.practitioner.pod !== pod) return false;
      if (fte === "Full-time" && (r.practitioner.baseFTE ?? 1) !== 1) return false;
      if (fte === "Part-time" && (r.practitioner.baseFTE ?? 1) === 1) return false;
      if (!needle) return true;
      const p = r.practitioner;
      return (
        p.name.toLowerCase().includes(needle) ||
        p.skillSet.toLowerCase().includes(needle) ||
        p.skills.some((s) => s.toLowerCase().includes(needle)) ||
        r.engagementIds.some((id) => {
          const e = engagementById(id);
          return !!e && (e.name.toLowerCase().includes(needle) || e.client.toLowerCase().includes(needle));
        })
      );
    });
  })();

  const groups = useMemo(() => {
    if (view !== "engagement") return [];
    const map = new Map<string, ScheduleRow[]>();
    rows.forEach((r) => {
      const keys = r.engagementIds.length ? r.engagementIds : ["__none"];
      keys.forEach((k) => map.set(k, [...(map.get(k) ?? []), r]));
    });
    return [...map.entries()]
      .map(([id, list]) => ({ id, engagement: engagementById(id), list }))
      .sort((a, b) => (a.id === "__none" ? 1 : b.id === "__none" ? -1 : b.list.length - a.list.length));
  }, [rows, view]);

  const header = (
    <thead>
      <tr className="text-left text-xs text-muted-foreground">
        <th className="py-2 pr-3 font-medium">Practitioner</th>
        <th className="py-2 pr-3 font-medium">Capability / skill set</th>
        <th className="py-2 pr-3 font-medium">Now</th>
        <th className="py-2 pr-3 font-medium">Bench days</th>
        <th className="py-2 pr-3 font-medium">
          {weekRange()}
        </th>
        <th className="py-2 pr-3 font-medium">Leave</th>
        {showRm ? <th className="py-2 pr-3 font-medium">Resource Manager</th> : null}
        <th className="py-2 pr-3 font-medium">Career coach</th>
        <th className="py-2 pr-3 font-medium">Preferences</th>
        <th className="py-2 font-medium">Status</th>
      </tr>
    </thead>
  );

  const filterSelect = (
    label: string,
    value: string,
    set: (v: string) => void,
    options: readonly string[],
  ) => (
    <Select value={value} onValueChange={set}>
      <SelectTrigger className="h-9 w-full sm:w-40" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>All {label.toLowerCase()}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o} value={o}>{o}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  const orgSelect = (label: string, value: string, set: (v: string) => void, level: OrgLevel) => {
    void orgVersion;
    return (
      <Select value={value} onValueChange={set}>
        <SelectTrigger className="h-9 w-full sm:w-48" aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>All {label.toLowerCase()}</SelectItem>
          {nodesAt(level).map((n) => (
            <SelectItem key={n.id} value={n.id}>{n.name}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  };

  return (
    <AppShell
      title="Scheduling"
      description="Bookings, capacity, skills, bench and availability over the next 13 weeks."
    >
      <WorkforceTabs people={viewing.isRm?viewing.people:rows.map(r=>r.practitioner)} horizon={horizon}/>
      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {!viewing.isRm && <ToggleGroup
              type="single"
              variant="outline"
              value={scope}
              onValueChange={(v) => v && setScope(v as Scope)}
              className="flex-wrap justify-start"
            >
              <ToggleGroupItem value="mine">My resources</ToggleGroupItem>
              <ToggleGroupItem value="offering">By offering</ToggleGroupItem>
              <ToggleGroupItem value="portfolio">By portfolio</ToggleGroupItem>
              <ToggleGroupItem value="bu">By BU</ToggleGroupItem>
              <ToggleGroupItem value="ap">Full Core AP roster</ToggleGroupItem>
            </ToggleGroup>}
            <ToggleGroup
              type="single"
              variant="outline"
              value={view}
              onValueChange={(v) => v && setView(v as "people" | "engagement")}
            >
              <ToggleGroupItem value="people">By person</ToggleGroupItem>
              <ToggleGroupItem value="engagement">By engagement</ToggleGroupItem>
            </ToggleGroup>
            <ToggleGroup
              type="single"
              variant="outline"
              value={layout}
              onValueChange={(v) => v && setLayout(v as "table" | "gantt")}
            >
              <ToggleGroupItem value="table">Table</ToggleGroupItem>
              <ToggleGroupItem value="gantt">Gantt</ToggleGroupItem>
            </ToggleGroup>
            {layout === "gantt" ? (
              <Select value={String(horizon)} onValueChange={(v) => setHorizon(Number(v))}>
                <SelectTrigger className="h-9 w-32" aria-label="Timeline window"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="13">13 weeks</SelectItem>
                  <SelectItem value="26">6 months</SelectItem>
                </SelectContent>
              </Select>
            ) : null}
            <Button asChild variant="ghost" size="sm">
              <Link to="/org-structure"><Settings2 className="size-4" /> Org structure</Link>
            </Button>
          </div>
          {!viewing.isRm && <div className="relative">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by name, skill or engagement"
              className="pl-9"
            />
          </div>}
          {!viewing.isRm && <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {filterSelect("Countries", country, setCountry, AP_WORKFORCE_COUNTRIES)}
            {filterSelect("Capabilities", capability, setCapability, CAPABILITIES)}
            {filterSelect("Skill sets", skillSet, setSkillSet, SKILL_SETS)}
            {filterSelect("Grades", grade, setGrade, GRADES)}
            {filterSelect("Bench status", bench, setBench, BENCH_STATES)}
            {filterSelect("Languages", language, setLanguage, LANGUAGES)}
            {filterSelect("Certifications", cert, setCert, certOptions)}
            {filterSelect("Pods", pod, setPod, podOptions)}
            {filterSelect("FTE", fte, setFte, ["Full-time", "Part-time"])}
            {orgSelect("Offerings", offering, setOffering, "offering")}
            {orgSelect("Portfolios", portfolio, setPortfolio, "portfolio")}
            {orgSelect("Business units", bu, setBu, "bu")}
          </div>}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {!viewing.isRm && <ViewingCount shown={rows.length} total={viewing.people.length} />}
            <CardDescription>
              {rows.length} {rows.length === 1 ? "person" : "people"} ·{" "}
              {rows.filter((r) => r.benchState === "On bench").length} on the bench
            </CardDescription>
            {layout === "table" ? <BookingLegend /> : null}
          </div>
        </CardHeader>
        <CardContent>
          {layout === "gantt" ? (
            <SchedulingGantt rows={rows} view={view} windowWeeks={horizon} proposedBy="Resource Manager" />
          ) : rows.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Nobody matches these filters.
            </p>
          ) : view === "people" ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] text-sm">
                {header}
                <tbody>
                  {rows.map((r) => <PersonRow key={r.practitioner.id} r={r} onOpen={setSelected} showRm={showRm} />)}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="space-y-6">
              {groups.map((g) => (
                <div key={g.id}>
                  <CardTitle className="text-sm">
                    {g.engagement ? `${g.engagement.name} · ${g.engagement.client}` : "Not on an engagement"}
                    <span className="ml-2 font-normal text-muted-foreground">
                      {g.list.length} {g.list.length === 1 ? "person" : "people"}
                    </span>
                  </CardTitle>
                  <div className="mt-2 overflow-x-auto">
                    <table className="w-full min-w-[1100px] text-sm">
                      {header}
                      <tbody>
                        {g.list.map((r) => <PersonRow key={`${g.id}-${r.practitioner.id}`} r={r} onOpen={setSelected} showRm={showRm} />)}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
      <PractitionerNotesPanel practitioner={selected} onClose={() => setSelected(null)} />
    </AppShell>
  );
}
