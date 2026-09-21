import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { WaterfallStep } from "@/data/engagement-financials";

const AMBER = "oklch(0.78 0.16 75)";

export function MarginWaterfall({ steps, height = 280 }: { steps: WaterfallStep[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={steps} margin={{ top: 10, right: 8, bottom: 4, left: -12 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
          tickLine={false}
          axisLine={false}
          interval={0}
        />
        <YAxis
          tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
          tickLine={false}
          axisLine={false}
          unit="%"
        />
        <Tooltip
          cursor={{ fill: "var(--muted)", opacity: 0.4 }}
          contentStyle={{
            background: "var(--popover)",
            border: "1px solid var(--border)",
            borderRadius: 8,
            fontSize: 12,
          }}
          formatter={(_v, _n, item) => {
            const s = item.payload as WaterfallStep;
            return s.kind === "total"
              ? [`${s.to}%`, "Margin"]
              : [`${s.delta > 0 ? "+" : ""}${s.delta}pp (${s.from}% → ${s.to}%)`, s.label];
          }}
        />
        <Bar dataKey="base" stackId="w" fill="transparent" isAnimationActive={false} />
        <Bar dataKey="value" stackId="w" radius={[3, 3, 0, 0]} isAnimationActive={false}>
          {steps.map((s) => (
            <Cell
              key={s.label}
              fill={
                s.kind === "total"
                  ? "var(--foreground)"
                  : s.kind === "up"
                    ? "var(--primary)"
                    : s.label === "Over-servicing"
                      ? "var(--destructive)"
                      : AMBER
              }
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
