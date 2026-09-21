import { createFileRoute } from "@tanstack/react-router";
import { ArrowRightLeft, CalendarClock, FileText } from "lucide-react";

import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/handover")({
  component: HandoverPage,
  head: () => ({
    meta: [
      { title: "Handover · Atlas Resourcing" },
      {
        name: "description",
        content:
          "Plan roll-offs and knowledge transfer on your engagement: who is leaving when, what they own and who picks it up.",
      },
      { property: "og:title", content: "Handover · Atlas Resourcing" },
      {
        property: "og:description",
        content: "Roll-off and knowledge-transfer planning for the Atlas Resourcing prototype.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const ROWS = [
  {
    person: "Arun Balakrishnan",
    grade: "Senior Consultant",
    offWeek: "Week 3",
    owns: "Databricks ingestion pipelines",
    successor: "Michelle Tan",
  },
  {
    person: "Nurul Aisyah",
    grade: "Consultant",
    offWeek: "Week 5",
    owns: "MAS TRM control mapping",
    successor: "To be assigned",
  },
  {
    person: "Kelvin Ong",
    grade: "Manager",
    offWeek: "Week 7",
    owns: "Client steering pack and RAID log",
    successor: "Daniel Lim (interim)",
  },
];

function HandoverPage() {
  return (
    <AppShell
      title="Handover"
      description="Roll-offs coming up on your engagement and the knowledge transfer each one needs."
    >
      <div className="grid gap-6 lg:grid-cols-3">
        {ROWS.map((r) => (
          <Card key={r.person}>
            <CardHeader>
              <CardTitle className="text-base">{r.person}</CardTitle>
              <CardDescription>{r.grade}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center gap-2">
                <CalendarClock className="size-4 text-muted-foreground" />
                Rolls off {r.offWeek}
              </div>
              <div className="flex items-start gap-2">
                <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                {r.owns}
              </div>
              <div className="flex items-center gap-2">
                <ArrowRightLeft className="size-4 text-muted-foreground" />
                <Badge variant={r.successor === "To be assigned" ? "destructive" : "secondary"} className="font-normal">
                  {r.successor}
                </Badge>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </AppShell>
  );
}
