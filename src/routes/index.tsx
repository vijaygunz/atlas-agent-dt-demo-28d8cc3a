import { createFileRoute } from "@tanstack/react-router";

import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  engagements,
  getBench,
  getOverallUtilisation,
  getPendingApprovals,
  opportunities,
  practitioners,
  weeks,
} from "@/data";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    meta: [
      { title: "Atlas Resourcing — Agentic Resource Scheduling" },
      {
        name: "description",
        content:
          "Atlas Resourcing is a prototype agentic scheduling platform for a Singapore professional services practice: utilisation, bench, pyramid and pipeline in one view.",
      },
      { property: "og:title", content: "Atlas Resourcing — Agentic Resource Scheduling" },
      {
        property: "og:description",
        content:
          "Prototype agentic resource scheduling for a Singapore professional services practice.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function Index() {
  const utilisation = getOverallUtilisation();
  const bench = getBench(3, 5);
  const pending = getPendingApprovals();

  const stats = [
    { label: "Practitioners", value: practitioners.length },
    { label: "Utilisation (13 wk)", value: `${utilisation}%` },
    { label: "Bench > 5 days", value: bench.length },
    { label: "Live engagements", value: engagements.length },
    { label: "Pipeline opportunities", value: opportunities.length },
    { label: "Pending approvals", value: pending.length },
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <div className="flex items-center gap-3">
            <span className="size-3 rounded-full bg-primary" />
            <span className="text-lg font-semibold tracking-tight">Atlas Resourcing</span>
            <Badge variant="secondary" className="ml-2 font-normal">
              Prototype
            </Badge>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-14">
        <p className="text-sm font-medium text-primary">Singapore practice · demo data</p>
        <h1 className="mt-3 max-w-2xl text-4xl font-semibold tracking-tight">
          Agentic resource scheduling, with a human in every decision.
        </h1>
        <p className="mt-4 max-w-2xl text-muted-foreground">
          The seeded data layer is in place — {practitioners.length} practitioners across six
          capabilities, over a rolling {weeks.length}-week window from {weeks[0]?.label} to{" "}
          {weeks[weeks.length - 1]?.label}. Screens come next.
        </p>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {stats.map((s) => (
            <Card key={s.label} className="shadow-card">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {s.label}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-semibold tracking-tight">{s.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </main>
    </div>
  );
}
