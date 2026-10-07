import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, Info, Loader2, Sparkles } from "lucide-react";
import { useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { WINDOW_WEEKS } from "@/data/calendar";
import {
  defaultAssumptions,
  resolveOpportunity,
  runScenario,
  SUGGESTED_PROMPTS,
  type RampProfile,
  type ScenarioAssumptions,
  type ScenarioResult,
} from "@/data/scenarios";
import { explainScenarioSmart } from "@/data/nl";
import { GRADES, type Grade } from "@/data/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/scenarios")({
  component: ScenariosPage,
  head: () => ({
    meta: [
      { title: "Scenarios · Atlas Resourcing" },
      {
        name: "description",
        content:
          "Ask what a pipeline win would do to utilisation and see a deterministic before-and-after simulation with the roles the practice cannot fill.",
      },
      { property: "og:title", content: "Scenarios · Atlas Resourcing" },
      {
        property: "og:description",
        content: "Simulate a pipeline win against the 13-week capacity picture.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const RAMPS: RampProfile[] = ["Immediate", "4-week ramp", "8-week ramp"];

function ScenariosPage() {
  const [question, setQuestion] = useState(SUGGESTED_PROMPTS[0]!);
  const [assumptions, setAssumptions] = useState<ScenarioAssumptions | null>(null);
  const [result, setResult] = useState<ScenarioResult | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [thinking, setThinking] = useState(false);
  const [fallbackNote, setFallbackNote] = useState<string | null>(null);

  function submit(text: string) {
    const opp = resolveOpportunity(text);
    if (!opp) return;
    const a = defaultAssumptions(opp);
    setAssumptions(a);
    const r = runScenario(a);
    setResult(r);
    void explain(r);
  }

  async function explain(r: ScenarioResult) {
    setThinking(true);
    setSummary(null);
    setFallbackNote(null);
    const outcome = await explainScenarioSmart(r);
    setSummary(outcome.value);
    setFallbackNote(outcome.fallbackNote ?? null);
    setThinking(false);
  }

  function update(patch: Partial<ScenarioAssumptions>) {
    if (!assumptions) return;
    const next = { ...assumptions, ...patch };
    setAssumptions(next);
  }

  return (
    <AppShell
      title="Scenarios"
      description="Ask a what-if question about the pipeline and Atlas simulates it against the seeded capacity picture."
    >
      <Card className="shadow-card">
        <CardHeader>
          <CardTitle className="text-base">Ask a what-if question</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            rows={3}
            placeholder="What happens to Q3 utilisation if we win [Client X] transformation programme?"
          />
          <div className="flex flex-wrap gap-2">
            {SUGGESTED_PROMPTS.map((p) => (
              <Button
                key={p}
                variant="outline"
                size="sm"
                className="h-auto whitespace-normal text-left"
                onClick={() => {
                  setQuestion(p);
                  submit(p);
                }}
              >
                <Sparkles className="size-3.5 shrink-0" />
                {p}
              </Button>
            ))}
          </div>
          <Button onClick={() => submit(question)} disabled={thinking}>
            Run simulation
          </Button>
        </CardContent>
      </Card>

      {result && assumptions ? (
        <>
          <div className="mt-6 flex items-start gap-2 rounded-lg border border-border bg-secondary/40 p-3 text-sm">
            <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <p>
              <strong>This is a simulation, not a commitment.</strong> It models{" "}
              {result.opportunity.name} against seeded demo data using the assumptions below. Nothing
              here books a person or changes an allocation.
            </p>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <Card className="shadow-card lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">Utilisation before vs after</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={320}>
                  <LineChart data={result.points} margin={{ top: 8, right: 8, bottom: 4, left: -8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      domain={[40, 100]}
                      unit="%"
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "var(--popover)",
                        border: "1px solid var(--border)",
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                      formatter={(v: number, n: string) => [`${v}%`, n]}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <ReferenceArea
                      x1={result.points[assumptions.winWeek]?.label ?? ""}
                      x2={
                        result.points[
                          Math.min(
                            WINDOW_WEEKS - 1,
                            assumptions.winWeek + assumptions.durationWeeks - 1,
                          )
                        ]?.label ?? ""
                      }
                      fill="var(--primary)"
                      fillOpacity={0.06}
                    />
                    <Line
                      type="monotone"
                      dataKey="before"
                      name="Today"
                      stroke="var(--muted-foreground)"
                      strokeDasharray="5 4"
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="after"
                      name="If we win"
                      stroke="var(--primary)"
                      strokeWidth={2.5}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
                {thinking ? (
                  <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="size-3.5 animate-spin" /> Atlas is thinking…
                  </p>
                ) : (
                  <p className="mt-2 text-sm text-muted-foreground">
                    {summary ?? result.narrative}
                  </p>
                )}
                {fallbackNote ? (
                  <p className="mt-1 text-xs text-muted-foreground">{fallbackNote}</p>
                ) : null}
              </CardContent>
            </Card>

            <Card className="shadow-card">
              <CardHeader>
                <CardTitle className="text-base">Assumptions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label className="mb-1.5 block text-xs text-muted-foreground">
                    Win date · week {assumptions.winWeek + 1}
                  </Label>
                  <Slider
                    value={[assumptions.winWeek]}
                    min={0}
                    max={WINDOW_WEEKS - 2}
                    step={1}
                    onValueChange={([v]) => update({ winWeek: v ?? 0 })}
                  />
                </div>
                <div>
                  <Label className="mb-1.5 block text-xs text-muted-foreground">
                    Duration · {assumptions.durationWeeks} weeks
                  </Label>
                  <Slider
                    value={[assumptions.durationWeeks]}
                    min={1}
                    max={WINDOW_WEEKS}
                    step={1}
                    onValueChange={([v]) => update({ durationWeeks: v ?? 1 })}
                  />
                </div>
                <div>
                  <Label className="mb-1.5 block text-xs text-muted-foreground">Ramp profile</Label>
                  <Select
                    value={assumptions.ramp}
                    onValueChange={(v) => update({ ramp: v as RampProfile })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {RAMPS.map((r) => (
                        <SelectItem key={r} value={r}>
                          {r}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="mb-1.5 block text-xs text-muted-foreground">
                    Effort per person · {assumptions.effortPct}%
                  </Label>
                  <Slider
                    value={[assumptions.effortPct]}
                    min={20}
                    max={100}
                    step={10}
                    onValueChange={([v]) => update({ effortPct: v ?? 80 })}
                  />
                </div>
                <div>
                  <Label className="mb-1.5 block text-xs text-muted-foreground">
                    Grades assumed
                  </Label>
                  <div className="flex flex-wrap gap-1.5">
                    {GRADES.map((g: Grade) => {
                      const on = assumptions.grades.includes(g);
                      return (
                        <button
                          key={g}
                          type="button"
                          onClick={() =>
                            update({
                              grades: on
                                ? assumptions.grades.filter((x) => x !== g)
                                : [...assumptions.grades, g],
                            })
                          }
                          className={cn(
                            "rounded-md border px-2 py-1 text-xs transition-colors",
                            on
                              ? "border-primary bg-primary/10 text-foreground"
                              : "border-border text-muted-foreground hover:bg-secondary",
                          )}
                        >
                          {g}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <Button className="w-full" onClick={() => setResult(runScenario(assumptions))}>
                  Re-run with these assumptions
                </Button>
              </CardContent>
            </Card>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {[
              { label: "Average utilisation today", value: `${result.beforeAvgPct}%` },
              { label: "Average if we win", value: `${result.afterAvgPct}%` },
              {
                label: `Peak in ${result.peakWeekLabel}`,
                value: `${result.peakAfterPct}%`,
              },
            ].map((s) => (
              <Card key={s.label} className="shadow-card">
                <CardContent className="pt-1">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {s.label}
                  </p>
                  <p className="mt-2 text-3xl font-semibold tracking-tight">{s.value}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="mt-6 shadow-card">
            <CardHeader>
              <CardTitle className="text-base">Roles the practice cannot fill</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {result.unfillable.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Every assumed role can be covered from the current population within the simulated
                  window.
                </p>
              ) : (
                result.unfillable.map((r, i) => (
                  <div
                    key={`${r.grade}-${i}`}
                    className="rounded-lg border border-destructive/40 bg-destructive/5 p-3"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <AlertTriangle className="size-4 text-destructive" />
                      <p className="text-sm font-medium">
                        {r.required}× {r.grade}
                        {r.skills.length ? ` · ${r.skills.join(", ")}` : ""}
                      </p>
                      <Badge variant="destructive" className="font-normal">
                        Gap from {r.firstGapLabel} (week {r.firstGapWeek + 1})
                      </Badge>
                      {r.clearance !== "None" ? (
                        <Badge variant="secondary" className="font-normal">
                          Clearance requirement applies
                        </Badge>
                      ) : null}
                    </div>
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      {r.available} of {r.required} available in that week. {r.reason}
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </>
      ) : null}
    </AppShell>
  );
}
