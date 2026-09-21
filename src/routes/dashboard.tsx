import { createFileRoute } from "@tanstack/react-router";

import { MyEngagementPage } from "@/routes/engagement";
import { OverviewPage } from "@/routes/overview";
import { useSession } from "@/data/session";

export const Route = createFileRoute("/dashboard")({
  component: DashboardPage,
  head: () => ({
    meta: [
      { title: "Dashboard · Atlas Resourcing" },
      {
        name: "description",
        content:
          "Your Atlas Resourcing dashboard: utilisation, bench and approvals for the practice manager, engagement economics for the project manager.",
      },
      { property: "og:title", content: "Dashboard · Atlas Resourcing" },
      {
        property: "og:description",
        content: "Persona dashboard for the Atlas Resourcing prototype.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function DashboardPage() {
  const session = useSession();
  if (session?.id === "project-manager") return <MyEngagementPage />;
  return <OverviewPage />;
}
