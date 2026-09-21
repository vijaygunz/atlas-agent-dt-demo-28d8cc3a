import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer } from "recharts";

import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface KpiCardProps {
  label: string;
  value: string;
  /** Sparkline series, oldest first. */
  trend: number[];
  delta: number;
  deltaSuffix?: string;
  /** When true a rising value is bad (e.g. bench headcount). */
  invertDelta?: boolean;
  /** What the delta is measured against. Defaults to the rolling window. */
  deltaBasis?: string;
  footnote?: string;
}

export function KpiCard({
  label,
  value,
  trend,
  delta,
  deltaSuffix = "pp",
  invertDelta = false,
  deltaBasis = "over 13 weeks",
  footnote,
}: KpiCardProps) {
  const flat = Math.abs(delta) < 0.05;
  const good = invertDelta ? delta < 0 : delta > 0;
  const Icon = flat ? ArrowRight : delta > 0 ? ArrowUpRight : ArrowDownRight;
  const data = trend.map((v, i) => ({ i, v }));
  const gradientId = `spark-${label.replace(/\W/g, "")}`;

  return (
    <Card className="shadow-card">
      <CardContent className="pt-1">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <div className="mt-2 flex items-end justify-between gap-3">
          <div>
            <p className="text-3xl font-semibold tracking-tight">{value}</p>
            <p
              className={cn(
                "mt-1 flex items-center gap-1 text-xs font-medium",
                flat ? "text-muted-foreground" : good ? "text-primary" : "text-destructive",
              )}
            >
              <Icon className="size-3.5" />
              {delta > 0 ? "+" : ""}
              {delta}
              {deltaSuffix} {deltaBasis}
            </p>
          </div>
          <div className="h-12 w-24 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.45} />
                    <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone"
                  dataKey="v"
                  stroke="var(--primary)"
                  strokeWidth={2}
                  fill={`url(#${gradientId})`}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        {footnote ? (
          <p className="mt-3 text-xs text-muted-foreground">{footnote}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}
