import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/layout/app-shell";
import { PracticeDashboard } from "@/components/dashboard/practice-dashboard";
import { ProjectDashboard } from "@/components/dashboard/project-dashboard";
import { RegionalDashboard } from "@/components/dashboard/regional-dashboard";
import { ResourceManagerDashboard } from "@/components/rm/rm-dashboard";
import { useSession } from "@/data/session";
import { PinnedSearches } from "@/components/dashboard/pinned-searches";
import { PursuitsDashboard } from "@/components/pursuit/pursuits-dashboard";
import { CoachDashboard } from "@/components/coach/coach-dashboard";
import { EngagementManagerDashboard } from "@/components/dashboard/engagement-manager-dashboard";
import { PractitionerDashboard } from "@/components/practitioner/practitioner-dashboard";
import { PartnerHome } from '@/components/partner/partner-views';
import { SeaDashboard } from '@/components/rm/sea-dashboard';
import { getActiveRegion } from '@/config/regions';

export const Route = createFileRoute("/dashboard")({
  component: DashboardPage,
  head: () => ({
    meta: [
      { title: "Dashboard · Atlas Resourcing" },
      {
        name: "description",
        content:
          "Your Atlas Resourcing landing dashboard: hero metrics, top priorities, utilisation or budget burn, and live agent activity.",
      },
      { property: "og:title", content: "Dashboard · Atlas Resourcing" },
      {
        property: "og:description",
        content:
          "Persona landing dashboard for the Atlas Resourcing prototype — priorities, charts and agent activity at a glance.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function DashboardPage() {
  const session = useSession();
  const isProject = session?.id === "project-manager";
  const isRegional = session?.id === "regional-managing-partner";
  const isResource = session?.id === "resource-manager";
  const isPractitioner = session?.id === "practitioner";
  const isEm = session?.id === "engagement-manager";
  const isCoach = session?.id === "coach";
  const isPursuit = session?.id === "pursuit-lead";
  const first = session?.name.split(" ")[0] ?? (isProject ? "Susan" : isRegional ? "Rob" : "Kevin");

  return (
    <AppShell
      title={session?.id==='partner'?'My Pods':'Dashboard'}
      description={
        session?.id==='partner' ? 'Finance Transformation · Singapore' : isPursuit
          ? "Live bids, their submission dates and the capability questions still to answer."
          : isCoach
          ? "Your coachees: where they are working, how loaded they are, and what needs a conversation."
          : isEm
          ? "Your engagement portfolio: delivery model, margin and staffing."
          : isPractitioner
          ? "Your own allocation, availability and applications at a glance."
          : isResource
          ? "Everything Atlas thinks matters for the people in your book right now."
          : isRegional
          ? "Everything Atlas thinks matters across the Core AP region right now."
          : isProject
          ? "Everything Atlas thinks matters on your engagement right now."
          : "Everything Atlas thinks matters across the practice right now."
      }
    >
      {getActiveRegion()==='AP'&&<PinnedSearches />}
      {getActiveRegion()==='SEA'?<SeaDashboard/>:session?.id==='partner' ? <PartnerHome/> : isPursuit ? (
        <PursuitsDashboard />
      ) : isCoach ? (
        <CoachDashboard />
      ) : isEm ? (
        <EngagementManagerDashboard name="Marcus" />
      ) : isPractitioner ? (
        <PractitionerDashboard name={first} />
      ) : isResource ? (
        <ResourceManagerDashboard name={first} />
      ) : isRegional ? (
        <RegionalDashboard name={first} />
      ) : isProject ? (
        <ProjectDashboard name={first} />
      ) : (
        <PracticeDashboard name={first} />
      )}
    </AppShell>
  );
}
