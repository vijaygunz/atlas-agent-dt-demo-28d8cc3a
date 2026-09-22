import { createFileRoute } from "@tanstack/react-router";

import { AgentArchitecture } from "@/components/how-atlas-works/agent-architecture";
import { AppShell } from "@/components/layout/app-shell";

export const Route = createFileRoute("/how-atlas-works")({
  component: HowAtlasWorksPage,
  head: () => ({
    meta: [
      { title: "How Atlas works · Atlas Resourcing" },
      { name: "description", content: "A visual guide to how Atlas agents coordinate, apply deterministic rules and hand decisions to people." },
      { property: "og:title", content: "How Atlas works · Atlas Resourcing" },
      { property: "og:description", content: "Explore the Atlas multi-agent architecture through real, read-only examples from the audit trail." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function HowAtlasWorksPage() {
  return (
    <AppShell
      title="How Atlas works"
      description="See how specialist agents coordinate recommendations while deterministic rules and people retain control."
    >
      <AgentArchitecture />
    </AppShell>
  );
}