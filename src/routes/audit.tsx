import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/layout/app-shell";
import { AuditView } from "@/components/pm/audit-view";

export const Route = createFileRoute("/audit")({
  component: AuditPage,
  head: () => ({
    meta: [
      { title: "Audit log · Atlas Resourcing" },
      {
        name: "description",
        content:
          "A full timeline of agent reasoning, tool calls, data accessed and human overrides, with negotiation exchanges and CSV export.",
      },
      { property: "og:title", content: "Audit log · Atlas Resourcing" },
      {
        property: "og:description",
        content: "Every agent action and human override, retained for seven years.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function AuditPage() {
  return (
    <AppShell
      title="Audit log"
      description="Everything the agents did, why they did it, what they looked at and where a human stepped in."
    >
      <AuditView persona="Practice Manager" />
    </AppShell>
  );
}
