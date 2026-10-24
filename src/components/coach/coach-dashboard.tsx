import { Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, YAxis } from "recharts";

import { PersonLink } from "@/components/people/person-link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { FLAG_LABEL, getCoacheeCards } from "@/data/coach";

export function CoachDashboard() {
  const cards = getCoacheeCards();
  const flagged = cards.filter((c) => c.flags.length).length;
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Good to see you, Aisha</h2>
        <p className="text-sm text-muted-foreground">
          {cards.length} coachees · {flagged} with something worth raising. Atlas never contacts them — it only prepares you.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {cards.map((c) => {
          const data = c.series.map((s, i) => ({ i, past: s.forecast ? null : s.pct, fwd: s.forecast ? s.pct : null, label: s.label }));
          const bridge = c.series.findIndex((s) => s.forecast);
          if (bridge > 0) data[bridge - 1]!.fwd = data[bridge - 1]!.past;
          return (
            <Card key={c.practitioner.id} className="shadow-card">
              <CardContent className="space-y-3 pt-4">
                <div>
                  <PersonLink id={c.practitioner.id} from="direct" className="font-medium">{c.practitioner.name}</PersonLink>
                  <p className="text-xs text-muted-foreground">
                    {c.practitioner.grade} · {c.practitioner.capability}
                  </p>
                </div>
                <p className="text-sm">
                  {c.engagementName ? (
                    <>
                      {c.engagementName} <span className="text-muted-foreground">· {c.client}</span>
                    </>
                  ) : (
                    <span className="text-muted-foreground">On bench</span>
                  )}
                  <span className="block text-xs text-muted-foreground">{c.role}</span>
                </p>
                <div className="h-16" aria-label="Utilisation, 13 weeks back and 13 forward">
                  <ResponsiveContainer>
                    <LineChart data={data} margin={{ top: 4, right: 2, left: 2, bottom: 0 }}>
                      <YAxis domain={[0, 110]} hide />
                      <ReferenceLine x={bridge - 1} stroke="var(--border)" />
                      <Tooltip
                        contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 11 }}
                        labelFormatter={(i: number) => data[i]?.label ?? ""}
                        formatter={(v: number, n: string) => [`${v}%`, n === "past" ? "Actual" : "Booked"]}
                      />
                      <Line dataKey="past" stroke="var(--primary)" strokeWidth={2} dot={false} connectNulls={false} />
                      <Line dataKey="fwd" stroke="var(--primary)" strokeDasharray="4 3" strokeWidth={2} dot={false} connectNulls={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <dl className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <dt className="text-muted-foreground">On engagement</dt>
                    <dd className="font-medium tabular-nums">{c.engagementName ? `${c.monthsOnEngagement} mo` : "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Rolls off</dt>
                    <dd className="font-medium">{c.rollOff ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Bench days (qtr)</dt>
                    <dd className="font-medium tabular-nums">{c.benchDaysQuarter}</dd>
                  </div>
                </dl>
                {c.flags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {c.flags.map((f) => (
                      <Badge key={f} className="bg-warning text-warning-foreground hover:bg-warning">
                        {FLAG_LABEL[f]}
                        {f === "cert-expiring" && c.expiringCerts[0] ? `: ${c.expiringCerts[0]}` : ""}
                      </Badge>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
