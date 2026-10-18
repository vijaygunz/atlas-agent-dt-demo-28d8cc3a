import { Briefcase, CalendarRange, UserRound } from "lucide-react";
import { useMemo } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { HeroMetric, Reveal } from "@/components/dashboard/primitives";
import { ActivityStrip, HeroHeader, QuickActions, type QuickAction } from "@/components/dashboard/shared";
import { PractitionerExtras } from "@/components/practitioner/practitioner-extras";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { greeting, type ActivityLine, type HeroTile } from "@/data/dashboard";
import {
  getMyApplications,
  getMyOpenRoles,
  getSelf,
  getSelfStatus,
  getSelfUtilisationSeries,
  useSelfServiceVersion,
} from "@/data/practitioner-self";
import { opportunities } from "@/data/seed";
import { auditEvents } from "@/data/seed";

const ACTIONS: QuickAction[] = [
  { label: "Browse open roles", to: "/open-roles", icon: Briefcase },
  { label: "Update my preferences", to: "/my-profile", icon: UserRound },
  { label: "My availability", to: "/my-profile", icon: CalendarRange },
];

function tile(id: string, label: string, value: number, display: string, tone: HeroTile["tone"], footnote: string, ringPct: number, spark: number[], suffix?: string): HeroTile {
  return {
    id, label, value, display, ...(suffix ? { suffix } : {}), ringPct, delta: 0, deltaSuffix: "vs last week", tone, footnote,
    spark: spark.map((y, x) => ({ x, y })),
  };
}

function relative(ts: string): string {
  const mins = Math.max(1, Math.round((Date.now() - new Date(ts).getTime()) / 60000));
  if (mins < 60) return `${mins}m ago`;
  const h = Math.round(mins / 60);
  return h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
}

export function PractitionerDashboard({ name }: { name: string }) {
  const version = useSelfServiceVersion();
  const p = getSelf();
  const data = useMemo(() => {
    void version;
    if (!p) return null;
    return {
      status: getSelfStatus(p),
      series: getSelfUtilisationSeries(p),
      apps: getMyApplications(p.id),
      roles: getMyOpenRoles(p),
    };
  }, [p, version]);

  if (!p || !data) return <p className="text-sm text-muted-foreground">Your profile could not be found.</p>;
  const { status, series, apps, roles } = data;
  const pending = apps.filter((a) => a.status === "pending").length;
  const fwd = series.filter((s) => s.forecast).map((s) => s.pct);
  const dateLabel = new Date().toLocaleDateString("en-SG", { weekday: "long", day: "numeric", month: "long" });

  const tiles: HeroTile[] = [
    tile("me-alloc", "Current allocation", status.currentPct, String(status.currentPct), status.currentPct >= 70 ? "green" : "amber",
      status.engagementName ? `On ${status.engagementName}` : "Not currently on an engagement", status.currentPct, fwd, "%"),
    tile("me-bench", "Bench days ahead", status.benchDays, String(status.benchDays), status.benchDays > 15 ? "amber" : "green",
      status.freeFromLabel ? `Fully free from ${status.freeFromLabel}` : "Free days in the next 13 weeks", Math.min(100, status.benchDays * 2), fwd.map((v) => 100 - v), "days"),
    tile("me-roles", "Matching open roles", roles.length, String(roles.length), "green", "Roles that fit your skill set and grade", Math.min(100, roles.length * 15), fwd),
    tile("me-apps", "My applications", apps.length, String(apps.length), pending ? "amber" : "green",
      `${pending} pending · ${apps.length - pending} reviewed`, apps.length ? ((apps.length - pending) / apps.length) * 100 : 0, fwd),
  ];

  const activity: ActivityLine[] = auditEvents
    .filter((e) => e.agent === "Practitioner" ? e.action.includes(p.id) : e.action.includes(p.id) || e.action.includes(p.name))
    .slice(-6)
    .reverse()
    .map((e) => ({ id: e.id, agent: e.agent, text: `${e.action} — ${e.outcome}`, at: e.timestamp, relative: relative(e.timestamp), override: e.humanOverride }));

  const headline = status.freeFromLabel
    ? `You're ${status.currentPct}% allocated${status.engagementName ? ` on ${status.engagementName}` : ""} and free from ${status.freeFromLabel}. ${roles.length} open roles match your profile.`
    : `You're ${status.currentPct}% allocated${status.engagementName ? ` on ${status.engagementName}` : ""}, with ${status.benchDays} free days ahead. ${roles.length} open roles match your profile.`;

  return (
    <div className="space-y-6">
      <HeroHeader greeting={greeting()} name={name} dateLabel={dateLabel} headline={headline} role={`Practitioner · ${p.grade} · ${p.capability}`} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t, i) => <HeroMetric key={t.id} tile={t} delay={60 + i * 70} />)}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Reveal delay={120} className="lg:col-span-2">
          <Card className="h-full">
            <CardHeader>
              <CardTitle>My utilisation</CardTitle>
              <CardDescription>Last 26 weeks of history, then your next 13 weeks of bookings.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={series} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={6} stroke="var(--muted-foreground)" />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} stroke="var(--muted-foreground)" unit="%" />
                    <Tooltip
                      formatter={(v) => [`${v}%`, "Utilisation"]}
                      contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
                    />
                    <ReferenceLine x={series.find((s) => s.forecast)?.label ?? ""} stroke="var(--muted-foreground)" strokeDasharray="4 4" label={{ value: "Today", fontSize: 10, fill: "var(--muted-foreground)" }} />
                    <Line type="monotone" dataKey="pct" stroke="var(--primary)" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </Reveal>

        <Reveal delay={160}>
          <Card className="h-full">
            <CardHeader>
              <CardTitle>My applications</CardTitle>
              <CardDescription>Your Resource Manager reviews each one.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {apps.length === 0 ? (
                <p className="text-sm text-muted-foreground">No applications yet. Browse Open Roles to apply.</p>
              ) : (
                apps.map((a) => {
                  const o = opportunities.find((x) => x.id === a.opportunityId);
                  return (
                    <div key={a.id} className="flex items-center justify-between gap-2 rounded-md border border-border px-3 py-2 text-sm">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{o?.name ?? a.opportunityId}</p>
                        <p className="text-xs text-muted-foreground">{new Date(a.timestamp).toLocaleDateString("en-SG", { day: "numeric", month: "short" })}</p>
                      </div>
                      <Badge variant={a.status === "pending" ? "outline" : "secondary"}>{a.status === "pending" ? "Pending" : "Reviewed"}</Badge>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </Reveal>
      </div>

      {p ? <PractitionerExtras p={p} /> : null}

      <QuickActions actions={ACTIONS} />

      <ActivityStrip lines={activity} />
    </div>
  );
}
