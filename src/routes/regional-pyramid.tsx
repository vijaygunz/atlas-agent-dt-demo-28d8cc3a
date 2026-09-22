import { createFileRoute } from "@tanstack/react-router";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getRegionalPyramid } from "@/data/selectors";

export const Route = createFileRoute("/regional-pyramid")({
  component: RegionalPyramidPage,
  head: () => ({ meta: [
    { title: "Regional Pyramid · Atlas Resourcing" },
    { name: "description", content: "Actual versus approved grade mix across every seeded Core AP country." },
    { property: "og:title", content: "Regional Pyramid · Atlas Resourcing" },
    { property: "og:description", content: "Regional grade mix and approved workforce pyramid comparison." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
});

function RegionalPyramidPage() {
  const rows = getRegionalPyramid();
  return <AppShell title="Regional Pyramid" description="Actual grade mix across every seeded Core AP market compared with the approved plan."><div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]"><Card><CardHeader><CardTitle>Core AP grade mix</CardTitle><CardDescription>Share of regional headcount by grade.</CardDescription></CardHeader><CardContent><div className="h-[380px]"><ResponsiveContainer width="100%" height="100%"><BarChart data={rows} margin={{ top: 12, right: 16, bottom: 24, left: 0 }}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" /><XAxis dataKey="grade" interval={0} angle={-12} textAnchor="end" height={62} fontSize={11} /><YAxis unit="%" fontSize={12} /><Tooltip formatter={(value: number) => `${value}%`} /><Legend /><Bar dataKey="sharePct" name="Actual" fill="var(--primary)" radius={[3,3,0,0]} /><Bar dataKey="planSharePct" name="Approved plan" fill="var(--foreground)" radius={[3,3,0,0]} /></BarChart></ResponsiveContainer></div></CardContent></Card><Card><CardHeader><CardTitle>Deviation detail</CardTitle><CardDescription>Direct comparison by grade.</CardDescription></CardHeader><CardContent className="space-y-3">{rows.map((row) => <div key={row.grade} className="flex items-center justify-between gap-3 rounded-md border border-border p-3"><div><p className="text-sm font-medium">{row.grade}</p><p className="text-xs text-muted-foreground">{row.headcount} people · {row.sharePct}% actual vs {row.planSharePct}% plan</p></div><Badge variant="outline" className={Math.abs(row.deviationPct) > 5 ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400" : "border-primary/40 bg-primary/10 text-primary"}>{row.deviationPct > 0 ? "+" : ""}{row.deviationPct}pp</Badge></div>)}</CardContent></Card></div></AppShell>;
}