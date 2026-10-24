import { useMemo, useState } from "react";
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getDeliverySplit, getForecastAccuracy, type DeliveryFilter } from "@/data/operate";

const tip = { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 };

/** Capacity page: utilisation and forecast split by project vs operate. */
export function DeliverySplitCard() {
  const [model, setModel] = useState<DeliveryFilter>("all");
  const data = useMemo(() => getDeliverySplit("Singapore"), []);
  const showP = model !== "operate";
  const showO = model !== "project";
  return (
    <Card className="mt-6 shadow-card">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <CardTitle className="text-base">Project vs operate</CardTitle>
          <CardDescription>Utilisation share by delivery model, and forecast demand. Operate need comes from tickets, changes and coverage, not bookings.</CardDescription>
        </div>
        <div className="w-48">
          <Label className="mb-1.5 block text-xs text-muted-foreground">Delivery model</Label>
          <Select value={model} onValueChange={(v) => setModel(v as DeliveryFilter)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="project">Project</SelectItem>
              <SelectItem value="operate">Operate and hybrid run</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent className="grid gap-6 xl:grid-cols-2">
        <div className="h-72">
          <p className="mb-1 text-xs font-medium text-muted-foreground">Utilisation by delivery model (%)</p>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 16 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="label" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis fontSize={11} tickLine={false} axisLine={false} unit="%" />
              <Tooltip contentStyle={tip} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {showP && <Bar dataKey="projectUtilPct" name="Project" stackId="u" fill="var(--primary)" />}
              {showO && <Bar dataKey="operateUtilPct" name="Operate" stackId="u" fill="var(--chart-2)" />}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <div className="h-72">
          <p className="mb-1 text-xs font-medium text-muted-foreground">Forecast vs booked (FTE)</p>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 16 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="label" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis fontSize={11} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tip} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {showP && <Bar dataKey="projectBookedFte" name="Project booked" fill="var(--primary)" />}
              {showO && <Bar dataKey="operateBookedFte" name="Operate booked" fill="var(--chart-2)" />}
              {showO && <Line dataKey="operateRequiredFte" name="Operate forecast need" stroke="var(--destructive)" strokeWidth={2} dot={false} />}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

/** Reports: forecast accuracy of the operate demand model vs "booked = target". */
export function ForecastAccuracy() {
  const acc = useMemo(() => getForecastAccuracy("Singapore"), []);
  return (
    <div className="space-y-3 text-sm">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-md border border-border p-3">
          <p className="text-xs text-muted-foreground">Operate demand model</p>
          <p className="text-2xl font-semibold tabular-nums text-primary">{acc.modelMape}%</p>
          <p className="text-xs text-muted-foreground">average monthly error</p>
        </div>
        <div className="rounded-md border border-border p-3">
          <p className="text-xs text-muted-foreground">Old method (booked = need)</p>
          <p className="text-2xl font-semibold tabular-nums">{acc.oldMape}%</p>
          <p className="text-xs text-muted-foreground">average monthly error</p>
        </div>
      </div>
      <table className="w-full text-xs">
        <thead><tr className="text-left text-muted-foreground"><th className="py-1">Engagement</th><th>Model</th><th>Model error</th><th>Old error</th></tr></thead>
        <tbody>
          {acc.rows.map((r) => (
            <tr key={r.engagement.id} className="border-t border-border">
              <td className="py-1">{r.engagement.client} · {r.engagement.name}</td>
              <td>{r.engagement.deliveryModel}</td>
              <td className="tabular-nums">{r.modelMape}%</td>
              <td className="tabular-nums">{r.oldMape}%</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-muted-foreground">Illustrative backtest over 9 months of seeded ticket history: each month forecast from the prior 3 months, compared with the effort the actual tickets needed.</p>
    </div>
  );
}
