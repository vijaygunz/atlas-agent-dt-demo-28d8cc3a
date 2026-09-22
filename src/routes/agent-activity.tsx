import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/layout/app-shell";
import { AuditView } from "@/components/pm/audit-view";

export const Route = createFileRoute("/agent-activity")({
  component: AgentActivityPage,
  head: () => ({
    meta: [
      { title: "Agent activity · Atlas Resourcing" },
      {
        name: "description",
        content:
          "What Atlas did on your engagements: reasoning summaries, tool calls, the data used and every human override, with negotiation exchanges.",
      },
      { property: "og:title", content: "Agent activity · Atlas Resourcing" },
      {
        property: "og:description",
        content: "An Engagement Partner's view of agent actions, with restricted people data masked.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function AgentActivityPage() {
  return (
    <AppShell
      title="Agent activity"
      description="What Atlas did on your requests and engagements. Restricted people data stays masked for this persona."
    >
      <AuditView persona="Engagement Partner" />
    </AppShell>
  );
}
