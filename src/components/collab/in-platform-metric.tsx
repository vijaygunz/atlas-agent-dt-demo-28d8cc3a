import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { inPlatformRate, IN_PLATFORM_TARGET } from "@/data/collab-steps";
import { useCollabVersion } from "@/data/collab";

/** Reports: share of staffing steps completed inside Atlas, against a 90% target. */
export function InPlatformMetric() {
  useCollabVersion();
  const r = inPlatformRate();
  return (
    <div className="space-y-2 text-sm">
      <div className="flex flex-wrap items-baseline gap-3">
        <span className={`text-3xl font-semibold tabular-nums ${r.current >= IN_PLATFORM_TARGET ? "text-primary" : ""}`}>{r.current}%</span>
        <span className="text-xs text-muted-foreground">target {IN_PLATFORM_TARGET}% · {r.atlas} steps in Atlas, {r.offline} recorded as offline</span>
      </div>
      <div className="h-48">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={r.trend} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis dataKey="label" fontSize={11} tickLine={false} axisLine={false} />
            <YAxis domain={[40, 100]} unit="%" fontSize={11} tickLine={false} axisLine={false} />
            <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", fontSize: 12 }} />
            <ReferenceLine y={IN_PLATFORM_TARGET} stroke="var(--destructive)" strokeDasharray="4 4" label={{ value: "Target 90%", fontSize: 11, position: "insideTopRight" }} />
            <Line dataKey="pct" name="In-platform" stroke="var(--primary)" strokeWidth={2} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="text-xs text-muted-foreground">Steps: request, search, shortlist, hold, negotiation, approval, confirmation, handover, across requests and pursuits. Weeks before "Now" are illustrative history.</p>
    </div>
  );
}
