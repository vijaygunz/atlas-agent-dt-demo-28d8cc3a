import { createFileRoute } from "@tanstack/react-router";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { AppShell } from "@/components/layout/app-shell";
import { PersonLink } from "@/components/people/person-link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCoachPractitioners, getDevelopment } from "@/data/coach";

export const Route = createFileRoute("/development")({
  component: DevelopmentPage,
  head: () => ({
    meta: [
      { title: "Development · Atlas Resourcing" },
      { name: "description", content: "Skills each coachee wants to grow versus skills used on recent projects, with learning records." },
      { property: "og:title", content: "Development · Atlas Resourcing" },
      { property: "og:description", content: "Where staffing is and isn't supporting coachees' goals." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function DevelopmentPage() {
  const list = getCoachPractitioners().map(getDevelopment);
  return (
    <AppShell title="Development" description="Stated goals against recent project work. Red callouts mark goals staffing isn't supporting yet.">
      <div className="grid gap-4 lg:grid-cols-2">
        {list.map((d) => (
          <Card key={d.practitioner.id} className="shadow-card">
            <CardHeader>
              <CardTitle className="text-base">
                <PersonLink id={d.practitioner.id} from="direct">{d.practitioner.name}</PersonLink>
              </CardTitle>
              <CardDescription>
                {d.practitioner.grade} · {d.practitioner.capability}
                {d.interestsHiddenFromStaffing && " · interests shared with Coach only"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {d.notSupported.length > 0 && (
                <p className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-sm">
                  Staffing isn't supporting: <strong>{d.notSupported.join(", ")}</strong> — not used on the last 3 projects.
                </p>
              )}
              <div className="grid gap-3 sm:grid-cols-2 text-sm">
                <div>
                  <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Wants to grow</p>
                  <div className="flex flex-wrap gap-1">
                    {d.skillsToGrow.map((s) => <Badge key={s} variant="outline">{s}</Badge>)}
                  </div>
                </div>
                <div>
                  <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Used recently</p>
                  <div className="flex flex-wrap gap-1">
                    {d.recentSkills.map((s) => <Badge key={s} variant="secondary">{s}</Badge>)}
                  </div>
                </div>
              </div>
              <div className="h-40">
                <ResponsiveContainer>
                  <BarChart data={d.gap} layout="vertical" margin={{ left: 8, right: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                    <XAxis type="number" domain={[0, 3]} allowDecimals={false} tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                    <YAxis type="category" dataKey="skill" width={120} tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                    <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="wanted" name="Goal (last 3 projects)" fill="var(--muted)" />
                    <Bar dataKey="used" name="Projects that used it" fill="var(--primary)" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div>
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Learning record</p>
                <ul className="space-y-1 text-sm">
                  {d.learning.map((l) => (
                    <li key={`${l.title}-${l.date}`} className="flex flex-wrap justify-between gap-2">
                      <span>
                        {l.title} <span className="text-xs text-muted-foreground">· {l.kind}</span>
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {l.status} · {l.date}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </AppShell>
  );
}
