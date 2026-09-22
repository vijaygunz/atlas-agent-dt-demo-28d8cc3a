import { createFileRoute } from "@tanstack/react-router";
import { ArrowUpDown } from "lucide-react";
import { useMemo, useState } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getCountryComparison, type CountryComparisonRow, type RegionalStatus } from "@/data/selectors";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/country-comparison")({
  component: CountryComparisonPage,
  head: () => ({ meta: [
    { title: "Country Comparison · Atlas Resourcing" },
    { name: "description", content: "Compare Core AP countries by utilisation, margin, bench, pyramid health, and open pipeline." },
    { property: "og:title", content: "Country Comparison · Atlas Resourcing" },
    { property: "og:description", content: "Ranked country-level resourcing performance across the Core AP region." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
});

type SortKey = "attentionScore" | "utilisationPct" | "marginPct" | "benchDays" | "pyramidDeviationPct" | "openPipelineFte";
const STATUS: Record<RegionalStatus, string> = { critical: "border-destructive/40 bg-destructive/10 text-destructive", watch: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400", healthy: "border-primary/40 bg-primary/10 text-primary" };

function CountryComparisonPage() {
  const [sortKey, setSortKey] = useState<SortKey>("attentionScore");
  const [ascending, setAscending] = useState(false);
  const rows = useMemo(() => [...getCountryComparison()].sort((a, b) => (a[sortKey] - b[sortKey]) * (ascending ? 1 : -1)), [sortKey, ascending]);
  function sort(key: SortKey) { if (sortKey === key) setAscending((value) => !value); else { setSortKey(key); setAscending(false); } }
  const heading = (label: string, key: SortKey) => <Button variant="ghost" size="sm" onClick={() => sort(key)} className="-ml-3 h-8 gap-1 px-3">{label}<ArrowUpDown className="size-3" /></Button>;
  return <AppShell title="Country Comparison" description="Every seeded Core AP market ranked by the combination of utilisation, margin, bench, and pyramid health."><Card><CardHeader><CardTitle>Regional performance</CardTitle></CardHeader><CardContent className="overflow-x-auto"><Table className="min-w-[980px]"><TableHeader><TableRow><TableHead>Country / Offering Lead</TableHead><TableHead>{heading("Utilisation", "utilisationPct")}</TableHead><TableHead>{heading("Margin", "marginPct")}</TableHead><TableHead>{heading("Bench days", "benchDays")}</TableHead><TableHead>{heading("Pyramid deviation", "pyramidDeviationPct")}</TableHead><TableHead>{heading("Open pipeline", "openPipelineFte")}</TableHead><TableHead>{heading("Attention", "attentionScore")}</TableHead><TableHead>Status</TableHead></TableRow></TableHeader><TableBody>{rows.map((row: CountryComparisonRow) => <TableRow key={row.country}><TableCell><p className="font-medium">{row.country}</p><p className="text-xs text-muted-foreground">{row.offeringLead}</p></TableCell><TableCell className="tabular-nums">{row.utilisationPct}%</TableCell><TableCell className="tabular-nums">{row.marginPct}%</TableCell><TableCell className="tabular-nums">{row.benchDays}d</TableCell><TableCell className="tabular-nums">{row.pyramidDeviationPct}pp</TableCell><TableCell className="tabular-nums">{row.openPipelineFte} FTE</TableCell><TableCell className="font-semibold tabular-nums">{row.attentionScore}</TableCell><TableCell><Badge variant="outline" className={cn("capitalize", STATUS[row.status])}>{row.status}</Badge></TableCell></TableRow>)}</TableBody></Table></CardContent></Card></AppShell>;
}