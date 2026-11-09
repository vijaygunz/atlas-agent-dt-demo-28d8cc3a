import { OperatePortfolio } from "@/components/operate/operate-portfolio";
import { Link } from "@tanstack/react-router";

import { MODEL_LABEL, RagDot } from "@/components/em/em-ui";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getEmKpis, getPortfolioLines, useEmVersion } from "@/data/em";

export function EngagementManagerDashboard({ name }: { name: string }) {
  useEmVersion();
  const k = getEmKpis();
  const rows = getPortfolioLines();
  const marginDelta = Math.round((k.blendedMarginPct - k.blendedSoldPct) * 10) / 10;

  const tiles: [string, string, string][] = [
    ["Total team size", String(k.teamSize), "People on your engagements this week"],
    ["Open roles", String(k.openRoles), "Unfilled roles across the 13-week plan"],
    ["Roles at risk · 6 weeks", String(k.atRisk6w), "Unfilled starts plus roll-offs in weeks 1–6"],
    ["Blended margin vs sold", `${k.blendedMarginPct}%`, `${marginDelta >= 0 ? "+" : ""}${marginDelta} pts vs ${k.blendedSoldPct}% sold`],
    ["Portfolio chargeability", `${k.chargeabilityPct}%`, "Average loading of your team on these engagements"],
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Good to see you, {name}</h2>
        <p className="text-sm text-muted-foreground">
          You oversee {rows.length} engagements across {[...new Set(rows.map((r) => r.engagement.client))].join(", ")}.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {tiles.map(([label, value, hint]) => (
          <Card key={label} className="shadow-card">
            <CardContent className="pt-4">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
              <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="shadow-card">
        <CardHeader>
          <CardTitle className="text-base">My engagements</CardTitle>
          <CardDescription>Select an engagement to open its My Engagement view, or its economics.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table className="min-w-[900px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Engagement</TableHead>
                  <TableHead>Model</TableHead>
                  <TableHead>Phase</TableHead>
                  <TableHead>Staffing</TableHead>
                  <TableHead>Margin</TableHead>
                  <TableHead>Schedule</TableHead>
                  <TableHead className="text-right">Open roles</TableHead>
                  <TableHead>Next roll-off</TableHead>
                  <TableHead>Project Manager</TableHead>
                  <TableHead>Partner</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.engagement.id}>
                    <TableCell>
                      <Link
                        to="/engagement"
                        search={{ e: r.engagement.id }}
                        className="font-medium text-foreground underline-offset-4 hover:underline"
                      >
                        {r.engagement.client}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {r.engagement.name} ·{" "}
                        <Link to="/economics" search={{ e: r.engagement.id }} className="underline-offset-4 hover:underline">
                          Economics
                        </Link>
                      </p>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{MODEL_LABEL[r.engagement.deliveryModel ?? "project"]}</Badge>
                    </TableCell>
                    <TableCell className="text-sm">{r.phase}</TableCell>
                    <TableCell><RagDot rag={r.rag.staffing} label="Staffing" /></TableCell>
                    <TableCell><RagDot rag={r.rag.margin} label="Margin" /></TableCell>
                    <TableCell><RagDot rag={r.rag.schedule} label="Schedule" /></TableCell>
                    <TableCell className="text-right tabular-nums">{r.openRoles}</TableCell>
                    <TableCell className="text-sm">{r.nextRollOff}</TableCell>
                    <TableCell className="text-sm">{r.engagement.projectManager}</TableCell>
                    <TableCell className="text-sm">{r.engagement.partner}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <OperatePortfolio engagements={rows.map((r) => r.engagement)} />
    </div>
  );
}
