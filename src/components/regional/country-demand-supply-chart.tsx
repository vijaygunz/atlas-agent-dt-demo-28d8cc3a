import { Bar, BarChart, CartesianGrid, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Badge } from "@/components/ui/badge";
import type { DemandSupplyByCountryRow, SkillSetGapStatus } from "@/data/selectors";
import { cn } from "@/lib/utils";

const STATUS: Record<SkillSetGapStatus, { label: string; className: string }> = {
  critical: { label: "Critical gap", className: "border-destructive/40 bg-destructive/10 text-destructive" },
  watch: { label: "Watch", className: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400" },
  healthy: { label: "Healthy", className: "border-primary/40 bg-primary/10 text-primary" },
};

function CountryTick({ x = 0, y = 0, payload, rows }: { x?: number; y?: number; payload?: { value: string }; rows: DemandSupplyByCountryRow[] }) {
  const row = rows.find((item) => item.country === payload?.value);
  if (!row || !payload) return null;
  return (
    <g transform={`translate(${x},${y})`}>
      <text x={-8} y={-5} textAnchor="end" fill="var(--foreground)" fontSize={12}>{payload.value}</text>
      <text x={-8} y={11} textAnchor="end" fill="var(--muted-foreground)" fontSize={10}>{STATUS[row.gapStatus].label}</text>
    </g>
  );
}

export function CountryDemandSupplyChart({ rows, compact = false }: { rows: DemandSupplyByCountryRow[]; compact?: boolean }) {
  const shortage = rows.find((row) => row.gap > 0);
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {shortage
            ? `${shortage.country} has the region’s largest shortage at ${shortage.gap.toFixed(1)} FTE.`
            : "Available supply covers weighted demand in every country."}
        </p>
        {shortage ? <Badge variant="outline" className={cn(STATUS[shortage.gapStatus].className)}>{STATUS[shortage.gapStatus].label}</Badge> : null}
      </div>
      <div className={compact ? "h-[390px]" : "h-[470px]"}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 54, bottom: 4, left: 34 }} barCategoryGap="24%">
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
            <XAxis type="number" unit=" FTE" tickLine={false} axisLine={false} fontSize={11} />
            <YAxis type="category" dataKey="country" width={112} tickLine={false} axisLine={false} interval={0} tick={<CountryTick rows={rows} />} />
            <Tooltip formatter={(value: number) => `${Number(value).toFixed(1)} FTE`} contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 6, fontSize: 12 }} />
            <Legend iconType="square" wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="demandFTE" name="Demand" fill="var(--chart-2)" radius={[0, 3, 3, 0]}>
              <LabelList dataKey="demandFTE" position="right" formatter={(value: number) => Number(value).toFixed(1)} fontSize={10} />
            </Bar>
            <Bar dataKey="supplyFTE" name="Supply" fill="var(--chart-1)" radius={[0, 3, 3, 0]}>
              <LabelList dataKey="supplyFTE" position="right" formatter={(value: number) => Number(value).toFixed(1)} fontSize={10} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}