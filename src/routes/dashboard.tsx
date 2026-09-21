import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/layout/app-shell";
import { PracticeDashboard } from "@/components/dashboard/practice-dashboard";
import { ProjectDashboard } from "@/components/dashboard/project-dashboard";
import { useSession } from "@/data/session";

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
  const first = session?.name.split(" ")[0] ?? (isProject ? "Daniel" : "Priya");

  return (
    <AppShell
      title="Dashboard"
      description={
        isProject
          ? "Everything Atlas thinks matters on your engagement right now."
          : "Everything Atlas thinks matters across the practice right now."
      }
    >
      {isProject ? <ProjectDashboard name={first} /> : <PracticeDashboard name={first} />}
    </AppShell>
  );
}
