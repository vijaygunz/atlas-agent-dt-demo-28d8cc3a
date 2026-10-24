import { Download } from "lucide-react";

import { MODEL_LABEL } from "@/components/em/em-ui";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getEmKpis, getHealth, getPortfolioLines } from "@/data/em";

export function EmReports() {
  const rows = getPortfolioLines();
  const health = new Map(getHealth().map((h) => [h.engagement.id, h]));
  const k = getEmKpis();

  function exportCsv() {
    const head = ["Client", "Engagement", "Model", "Phase", "Team", "Open roles", "Projected margin %", "Sold margin %", "Floor %", "Coverage score"];
    const lines = rows.map((r) =>
      [r.engagement.client, r.engagement.name, r.engagement.deliveryModel, r.phase, r.teamSize, r.openRoles, r.projectedMarginPct, r.soldMarginPct, r.floorPct, health.get(r.engagement.id)?.axes[0]?.score ?? ""]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(","),
    );
    const blob = new Blob([[head.join(","), ...lines].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "portfolio-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Card className="shadow-card">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <CardTitle className="text-base">Portfolio report</CardTitle>
          <CardDescription>
            {k.teamSize} people · {k.openRoles} open roles · blended margin {k.blendedMarginPct}% vs {k.blendedSoldPct}% sold
          </CardDescription>
        </div>
        <Button size="sm" variant="outline" onClick={exportCsv}>
          <Download className="size-4" /> Export CSV
        </Button>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Table className="min-w-[760px]">
          <TableHeader>
            <TableRow>
              <TableHead>Engagement</TableHead>
              <TableHead>Model</TableHead>
              <TableHead>Phase</TableHead>
              <TableHead className="text-right">Team</TableHead>
              <TableHead className="text-right">Open roles</TableHead>
              <TableHead className="text-right">Margin (proj / sold / floor)</TableHead>
              <TableHead className="text-right">Coverage</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.engagement.id}>
                <TableCell>
                  <p className="font-medium">{r.engagement.client}</p>
                  <p className="text-xs text-muted-foreground">{r.engagement.name}</p>
                </TableCell>
                <TableCell>{MODEL_LABEL[r.engagement.deliveryModel ?? "project"]}</TableCell>
                <TableCell>{r.phase}</TableCell>
                <TableCell className="text-right tabular-nums">{r.teamSize}</TableCell>
                <TableCell className="text-right tabular-nums">{r.openRoles}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {r.projectedMarginPct}% / {r.soldMarginPct}% / {r.floorPct}%
                </TableCell>
                <TableCell className="text-right tabular-nums">{health.get(r.engagement.id)?.axes[0]?.score ?? "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
