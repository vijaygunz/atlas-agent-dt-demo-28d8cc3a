import { createFileRoute } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { BenchBadge, BookingLegend, BookingStrip } from "@/components/rm/booking-strip";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { weeks } from "@/data/calendar";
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

export const Route = createFileRoute("/scheduling")({
  component: SchedulingPage,
  head: () => ({
    meta: [
      { title: "Scheduling · Atlas Resourcing" },
      {
        name: "description",
        content:
          "Rolling 13-week master view of bookings, capacity, skills, bench and availability across Core AP for Resource Managers.",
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

function PersonRow({ r }: { r: ScheduleRow }) {
  const p = r.practitioner;
  return (
    <tr className="border-t border-border align-top">
      <td className="py-2.5 pr-3">
        <p className="font-medium">{p.name}</p>
        <p className="text-xs text-muted-foreground">
          {p.grade} · {p.country}
        </p>
      </td>
      <td className="py-2.5 pr-3 text-xs">
        <p>{p.capability}</p>
        <p className="text-muted-foreground">{p.skillSet}</p>
      </td>
      <td className="py-2.5 pr-3 tabular-nums">{r.currentPct}%</td>
      <td className="py-2.5 pr-3 tabular-nums">{r.benchDays}</td>
      <td className="py-2.5 pr-3"><BookingStrip weekly={r.weekly} /></td>
      <td className="py-2.5 pr-3 text-xs text-muted-foreground">
        {p.onLeave.length
          ? p.onLeave.map((l) => `${l.type} wk ${l.startWeek + 1}–${l.endWeek + 1}`).join(", ")
          : "—"}
      </td>
      <td className="py-2.5 pr-3 text-xs">{p.careerCoach}</td>
      <td className="py-2.5 pr-3">
        <div className="flex max-w-[200px] flex-wrap gap-1">
          <Tag>{p.travelPreference}</Tag>
          <Tag>{p.workPreference}</Tag>
          <Tag>{`Prefers ${p.industryPreference}`}</Tag>
        </div>
      </td>
      <td className="py-2.5"><BenchBadge state={r.benchState} /></td>
    </tr>
  );
}

function SchedulingPage() {
  const version = useRequestVersion();
  const [scope, setScope] = useState<"mine" | "ap">("mine");
  const [view, setView] = useState<"people" | "engagement">("people");
  const [country, setCountry] = useState(ALL);
  const [capability, setCapability] = useState(ALL);
  const [skillSet, setSkillSet] = useState(ALL);
  const [grade, setGrade] = useState(ALL);
  const [bench, setBench] = useState(ALL);
  const [q, setQ] = useState("");

  const rows = useMemo(() => {
    void version;
    const f: PractitionerFilter = { ...(scope === "mine" ? myBook() : AP_ROSTER) };
    if (country !== ALL) f.country = country;
    if (capability !== ALL) f.capability = capability as PractitionerFilter["capability"];
    if (grade !== ALL) f.grade = grade as PractitionerFilter["grade"];
    const needle = q.trim().toLowerCase();
    return getScheduleRows(f).filter((r) => {
      if (skillSet !== ALL && r.practitioner.skillSet !== skillSet) return false;
      if (bench !== ALL && r.benchState !== bench) return false;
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
  }, [scope, country, capability, skillSet, grade, bench, q, version]);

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
          {weeks[0]?.label} → {weeks[weeks.length - 1]?.label}
        </th>
        <th className="py-2 pr-3 font-medium">Leave</th>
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

  return (
    <AppShell
      title="Scheduling"
      description="Bookings, capacity, skills, bench and availability over the next 13 weeks."
    >
      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <ToggleGroup
              type="single"
              variant="outline"
              value={scope}
              onValueChange={(v) => v && setScope(v as "mine" | "ap")}
            >
              <ToggleGroupItem value="mine">My resources</ToggleGroupItem>
              <ToggleGroupItem value="ap">Full Core AP roster</ToggleGroupItem>
            </ToggleGroup>
            <ToggleGroup
              type="single"
              variant="outline"
              value={view}
              onValueChange={(v) => v && setView(v as "people" | "engagement")}
            >
              <ToggleGroupItem value="people">By person</ToggleGroupItem>
              <ToggleGroupItem value="engagement">By engagement</ToggleGroupItem>
            </ToggleGroup>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by name, skill or engagement"
              className="pl-9"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {filterSelect("Countries", country, setCountry, RMP_COUNTRIES)}
            {filterSelect("Capabilities", capability, setCapability, CAPABILITIES)}
            {filterSelect("Skill sets", skillSet, setSkillSet, SKILL_SETS)}
            {filterSelect("Grades", grade, setGrade, GRADES)}
            {filterSelect("Bench status", bench, setBench, BENCH_STATES)}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardDescription>
              {rows.length} {rows.length === 1 ? "person" : "people"} ·{" "}
              {rows.filter((r) => r.benchState === "On bench").length} on the bench
            </CardDescription>
            <BookingLegend />
          </div>
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Nobody matches these filters.
            </p>
          ) : view === "people" ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] text-sm">
                {header}
                <tbody>
                  {rows.map((r) => <PersonRow key={r.practitioner.id} r={r} />)}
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
                        {g.list.map((r) => <PersonRow key={`${g.id}-${r.practitioner.id}`} r={r} />)}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </AppShell>
  );
}
