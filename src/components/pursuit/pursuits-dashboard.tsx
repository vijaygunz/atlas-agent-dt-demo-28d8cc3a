import { Link } from "@tanstack/react-router";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { outstandingQueries, savedQueries } from "@/data/capability-query";
import { pursuits } from "@/data/pursuits";

export function PursuitsDashboard() {
  savedQueries.useVersion();
  const live = pursuits.filter((p) => p.stage !== "Won" && p.stage !== "Lost").length;
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Good to see you, Sarah</h2>
        <p className="text-sm text-muted-foreground">{live} live pursuits. Answer capability questions with counts you can defend.</p>
      </div>
      <Card className="shadow-card">
        <CardHeader>
          <CardTitle className="text-base">Pursuits</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table className="min-w-[760px]">
            <TableHeader>
              <TableRow>
                <TableHead>Pursuit</TableHead>
                <TableHead>Stage</TableHead>
                <TableHead>Submission</TableHead>
                <TableHead>Value</TableHead>
                <TableHead>Capability queries outstanding</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {pursuits.map((p) => {
                const out = outstandingQueries(p);
                const closed = p.stage === "Won" || p.stage === "Lost";
                return (
                  <TableRow key={p.id}>
                    <TableCell>
                      <p className="font-medium">{p.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {p.id} · {p.client} · {p.country}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Badge variant={closed ? "outline" : "default"}>{p.stage}</Badge>
                    </TableCell>
                    <TableCell className="tabular-nums">{p.submissionDate}</TableCell>
                    <TableCell>{p.valueBand}</TableCell>
                    <TableCell>
                      {closed ? (
                        <span className="text-xs text-muted-foreground">Closed</span>
                      ) : out.length ? (
                        <div className="flex flex-wrap gap-1">
                          {out.map((q) => <Badge key={q} variant="outline">{q}</Badge>)}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">All answered</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {!closed && (
                        <Link to="/capability-query" search={{ pursuit: p.id }} className="text-sm font-medium text-primary underline-offset-4 hover:underline">
                          Query
                        </Link>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
