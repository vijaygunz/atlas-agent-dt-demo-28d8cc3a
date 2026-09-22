import { Link } from "@tanstack/react-router";
import {
  Activity,
  AlertTriangle,
  CalendarClock,
  FileBarChart,
  FilePlus2,
  Inbox,
  Layers,
  ListChecks,
  PauseCircle,
  PiggyBank,
  Scale,
  ArrowRightLeft,
  Map,
  Users,
  type LucideIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowUpRight } from "lucide-react";
import { Reveal, TONE_DOT } from "@/components/dashboard/primitives";
import type { ActivityLine, GlanceRow, Priority, Severity } from "@/data/dashboard";
import {
  DASHBOARD_PERIODS,
  currentSnapshot,
  type DashboardPeriod,
} from "@/data/period";
import { cn } from "@/lib/utils";

const PRIORITY_ICON: Record<Priority["icon"], LucideIcon> = {
  approval: Inbox,
  bench: Users,
  hold: PauseCircle,
  margin: PiggyBank,
  demand: Scale,
  pyramid: Layers,
};

const SEVERITY_STYLE: Record<Severity, string> = {
  high: "border-destructive/40 bg-destructive/10 text-destructive",
  medium: "border-[oklch(0.78_0.16_75)]/40 bg-[oklch(0.78_0.16_75)]/10 text-[oklch(0.55_0.13_75)]",
  low: "border-border bg-secondary text-muted-foreground",
};

const SEVERITY_LABEL: Record<Severity, string> = {
  high: "Act now",
  medium: "Watch",
  low: "Informational",
};

export function HeroHeader({
  greeting,
  name,
  dateLabel,
  headline,
  role,
}: {
  greeting: string;
  name: string;
  dateLabel: string;
  headline: string;
  role: string;
}) {
  return (
    <Reveal>
      <div className="relative overflow-hidden rounded-xl bg-[oklch(0.15_0_0)] px-7 py-8 text-white shadow-[var(--shadow-card)]">
        <div className="atlas-aurora pointer-events-none absolute inset-0 opacity-70" />
        <div className="relative">
          <p className="text-xs uppercase tracking-wider text-white/50">
            {dateLabel} · {role}
          </p>
          <h2 data-tour="hero-headline" className="mt-2 text-3xl font-semibold tracking-tight">
            {greeting}, {name}
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/75">{headline}</p>
        </div>
      </div>
    </Reveal>
  );
}

export function PrioritiesPanel({ items }: { items: Priority[] }) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="text-base">Top priorities</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {items.map((item, i) => {
          const Icon = PRIORITY_ICON[item.icon];
          return (
            <Reveal key={item.id} delay={120 + i * 60}>
              <div className="flex items-start gap-3 rounded-lg border border-border p-3">
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-secondary">
                  <Icon className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium">{item.title}</p>
                    <Badge
                      variant="outline"
                      className={cn("font-normal", SEVERITY_STYLE[item.severity])}
                    >
                      {SEVERITY_LABEL[item.severity]}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{item.detail}</p>
                </div>
                <Button asChild size="sm" className="shrink-0">
                  <Link to={item.to}>{item.actionLabel}</Link>
                </Button>
              </div>
            </Reveal>
          );
        })}
      </CardContent>
    </Card>
  );
}

export interface QuickAction {
  label: string;
  to: string;
  icon: LucideIcon;
}

export const PRACTICE_QUICK_ACTIONS: QuickAction[] = [
  { label: "Review approvals", to: "/approvals", icon: Inbox },
  { label: "Redeploy bench", to: "/bench", icon: Users },
  { label: "Run a scenario", to: "/scenarios", icon: Activity },
  { label: "Open capacity", to: "/capacity", icon: CalendarClock },
  { label: "Board reports", to: "/reports", icon: FileBarChart },
];

export const PROJECT_QUICK_ACTIONS: QuickAction[] = [
  { label: "Request resources", to: "/request", icon: FilePlus2 },
  { label: "View shortlists", to: "/shortlists", icon: ListChecks },
  { label: "Manage holds", to: "/holds", icon: PauseCircle },
  { label: "Engagement economics", to: "/economics", icon: PiggyBank },
  { label: "Agent activity", to: "/agent-activity", icon: Activity },
];

export const REGIONAL_QUICK_ACTIONS: QuickAction[] = [
  { label: "Country comparison", to: "/country-comparison", icon: Map },
  { label: "Cross-border mobility", to: "/cross-border-mobility", icon: ArrowRightLeft },
  { label: "Escalated approvals", to: "/escalated-approvals", icon: Inbox },
  { label: "Regional pyramid", to: "/regional-pyramid", icon: Layers },
  { label: "Regional reports", to: "/reports", icon: FileBarChart },
];

export function QuickActions({ actions }: { actions: QuickAction[] }) {
  return (
    <Reveal delay={80}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {actions.map((a) => (
          <Link
            key={a.to + a.label}
            to={a.to}
            className="flex flex-col items-center gap-2 rounded-lg border border-border bg-card p-4 text-center shadow-[var(--shadow-card)] transition-colors hover:border-primary/60 hover:bg-secondary/50"
          >
            <span className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
              <a.icon className="size-5" />
            </span>
            <span className="text-xs font-medium">{a.label}</span>
          </Link>
        ))}
      </div>
    </Reveal>
  );
}

export function ActivityStrip({ lines }: { lines: ActivityLine[] }) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-2 animate-ping rounded-full bg-primary opacity-70" />
            <span className="relative inline-flex size-2 rounded-full bg-primary" />
          </span>
          Recent agent activity
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {lines.map((line, i) => (
          <Reveal key={line.id} delay={140 + i * 40}>
            <div className="flex items-start gap-3 border-b border-border pb-3 last:border-0 last:pb-0">
              <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary">
                {line.override ? (
                  <AlertTriangle className="size-3.5 text-[oklch(0.62_0.15_75)]" />
                ) : (
                  <Activity className="size-3.5 text-primary" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">{line.text}</p>
                <p className="text-xs text-muted-foreground">
                  {line.agent} · {line.relative}
                  {line.override ? " · human override" : ""}
                </p>
              </div>
            </div>
          </Reveal>
        ))}
      </CardContent>
    </Card>
  );
}

export function GlancePanel({ rows, title }: { rows: GlanceRow[]; title: string }) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {rows.map((r) => (
          <div
            key={r.label}
            className="flex items-center justify-between gap-3 rounded-lg bg-secondary/50 px-3 py-2.5"
          >
            <div className="min-w-0">
              <p className="text-sm font-medium">{r.label}</p>
              <p className="text-xs text-muted-foreground">{r.detail}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className={cn("size-2 rounded-full", TONE_DOT[r.tone])} />
              <span className="text-xl font-semibold tabular-nums">{r.value}</span>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

/** Segmented period control. Drives the hero metric tiles only. */
export function PeriodSwitch({
  value,
  onChange,
}: {
  value: DashboardPeriod;
  onChange: (p: DashboardPeriod) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex gap-1 rounded-lg bg-secondary p-1">
        {DASHBOARD_PERIODS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onChange(p.id)}
            className={cn(
              "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              p.id === value
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {p.label}
          </button>
        ))}
      </div>
      <span className="text-xs text-muted-foreground">Headline figures only</span>
    </div>
  );
}

/** Deep link to Reports, pre-filtered to the metric and the selected period. */
export function ViewFullHistory({
  metric,
  period,
}: {
  metric: string;
  period: DashboardPeriod;
}) {
  const snap = currentSnapshot();
  const quarter = period === "year" ? "full" : String(snap.quarter);
  return (
    <Link
      to="/reports"
      search={{ metric, year: snap.year, quarter }}
      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
    >
      View full history
      <ArrowUpRight className="size-3.5" />
    </Link>
  );
}
