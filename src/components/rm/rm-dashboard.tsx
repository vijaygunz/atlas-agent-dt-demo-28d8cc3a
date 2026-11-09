import { useDemandScopeVersion } from '@/data/open-demand';
import { Link } from "@tanstack/react-router";
import { PersonLink } from "@/components/people/person-link";
import { CalendarRange, ClipboardList, FileBarChart, FilePlus2, Users } from "lucide-react";
import { useMemo } from "react";

import { Reveal } from "@/components/dashboard/primitives";
import {
  ActivityStrip,
  HeroHeader,
  PrioritiesPanel,
  QuickActions,
  type QuickAction,
} from "@/components/dashboard/shared";
import { BenchBadge, BookingLegend, BookingStrip } from "@/components/rm/booking-strip";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getProjectDashboard, greeting, type Priority } from "@/data/dashboard";
import { getOpenDemand, getRmDashboard } from "@/data/resource-manager";
import { weeks } from "@/data/calendar";
import { useRmViewing } from '@/data/rm-viewing';
import { RmNeedsAction } from './needs-action';
import { DashboardTiles } from './dashboard-tiles';
import { LeadershipDashboard } from './leadership-dashboard';
import { dashboardMetrics, floatingMetrics } from '@/data/rm-dashboard-metrics';
import { CollapsibleDashboardSection } from '@/components/layout/presentation-settings';
import { getActiveRegion } from '@/config/regions';

const RM_QUICK_ACTIONS: QuickAction[] = [
  { label: "Open scheduling", to: "/scheduling", icon: CalendarRange },
  { label: "Staff open demand", to: "/assignments", icon: ClipboardList },
  { label: "Create a role", to: "/assignments", icon: FilePlus2 },
  { label: "Bench in my book", to: "/scheduling", icon: Users },
  { label: "My reports", to: "/reports", icon: FileBarChart },
];

export function ResourceManagerDashboard({ name }: { name: string }) {
  useDemandScopeVersion();
  const viewing = useRmViewing();
  const data = getRmDashboard();
  const activity = useMemo(() => getProjectDashboard("Lisa").activity, []);
  const sold = getOpenDemand().filter((d) => d.opportunity.pipelineStage === 'Sold');
  const dateLabel = new Date().toLocaleDateString("en-SG", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const priorities: Priority[] = [
    ...(data.myBench.length
      ? [{
          id: "rm-p-bench",
          icon: "bench" as const,
          title: `${data.myBench.length} of your people are on the bench`,
          detail: data.myBench.slice(0, 3).map((r) => r.practitioner.name).join(", ") +
            (data.myBench.length > 3 ? " and others" : ""),
          severity: "high" as const,
          actionLabel: "Schedule",
          to: "/scheduling",
        }]
      : []),
    {
      id: "rm-p-sold",
      icon: "demand",
      title: `${sold.length} sold roles waiting to be staffed`,
      detail: "Sold work should be staffed now; Proposed roles can wait.",
      severity: sold.length > 3 ? "high" : "medium",
      actionLabel: "Staff",
      to: "/assignments",
    },
    {
      id: "rm-p-leave",
      icon: "pyramid",
      title: `${data.rows.filter((r) => r.weekly.some((w) => w.leave)).length} people with leave in the window`,
      detail: "Check cover before confirming new bookings.",
      severity: "low",
      actionLabel: "View",
      to: "/scheduling",
    },
  ];

  const slice = [...data.rows].sort((a, b) => a.currentPct - b.currentPct).slice(0, 10);
  const role = viewing.user?.role ?? 'rm';
  if(role==='rm-lead-director' && !viewing.readOnly && getActiveRegion()==='AP') return <LeadershipDashboard />;
  const metrics=role==='floating-rm'?floatingMetrics(viewing.date):dashboardMetrics(viewing.people,viewing.date);

  return (
    <div className="space-y-6">
      <CollapsibleDashboardSection id="rm-overview" title="Overview"><div className="rm-greeting"><HeroHeader
        greeting={greeting()}
        name={viewing.user?.name ?? name}
        dateLabel={dateLabel}
        headline={viewing.user?.role === 'floating-rm' ? 'Which book are you helping with today?' : `You are viewing ${data.myCount} people. ${data.myBench.length} are on the bench and ${sold.length} sold roles in this view still need names.`}
        role={role==='pod-leader'?'Partner · Pod leader':role==='floating-rm'?'Floating Resource Manager':'Resource Manager'}
      /></div></CollapsibleDashboardSection>

      <DashboardTiles userId={viewing.userId} role={role} metrics={metrics} readOnly={viewing.readOnly} />

      <CollapsibleDashboardSection id="rm-resources" title="My resources"><Reveal delay={120}>
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle>My resources — next 13 weeks</CardTitle>
                <CardDescription>
                  The ten least-booked people in your book. Full roster on Scheduling.
                </CardDescription>
              </div>
              <Button asChild size="sm" variant="outline">
                <Link to="/scheduling">Open scheduling</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <BookingLegend />
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Name</th>
                    <th className="py-2 pr-3 font-medium">Grade</th>
                    <th className="py-2 pr-3 font-medium">
                      {weeks[0]?.label} → {weeks[weeks.length - 1]?.label}
                    </th>
                    <th className="py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {slice.map((r) => (
                    <tr key={r.practitioner.id} className="border-t border-border">
                      <td className="py-2 pr-3 font-medium"><PersonLink id={r.practitioner.id} from="schedule">{r.practitioner.name}</PersonLink></td>
                      <td className="py-2 pr-3 text-muted-foreground">{r.practitioner.grade}</td>
                      <td className="py-2 pr-3"><BookingStrip weekly={r.weekly} /></td>
                      <td className="py-2"><BenchBadge state={r.benchState} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </Reveal></CollapsibleDashboardSection>

      {!viewing.readOnly && <CollapsibleDashboardSection id="rm-actions" title="Actions"><QuickActions actions={RM_QUICK_ACTIONS} /><RmNeedsAction /></CollapsibleDashboardSection>}

      <CollapsibleDashboardSection id="rm-priorities" title="Priorities and activity"><div className="grid grid-cols-1 gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <PrioritiesPanel items={priorities} />
        <ActivityStrip lines={activity} />
      </div></CollapsibleDashboardSection>
    </div>
  );
}
