import { createFileRoute } from "@tanstack/react-router";
import { Lock, Plus, Save, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";

import { AppShell } from "@/components/layout/app-shell";
import { PersonLink } from "@/components/people/person-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  ALL_CAPABILITIES,
  ALL_COUNTRIES,
  DIM_LABEL,
  dimLabel,
  drilldowns,
  drilldownStatus,
  drillToNames,
  newDim,
  openPursuits,
  parseCapabilityQuery,
  requestDrilldown,
  runCapabilityQuery,
  saveQuery,
  savedQueries,
  type CapabilityDim,
  type CapabilityQuery,
  type CellDetail,
  type DimKind,
} from "@/data/capability-query";
import { weeks } from "@/data/calendar";
import { SEARCH_SKILLS } from "@/data/talent-search";
import { GRADES, INDUSTRIES, type Grade, type Practitioner } from "@/data/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/capability-query")({
  validateSearch: (s: Record<string, unknown>): { pursuit?: string } => (typeof s["pursuit"] === "string" ? { pursuit: s["pursuit"] } : {}),
  component: CapabilityQueryPage,
  head: () => ({
    meta: [
      { title: "Capability Query · Atlas Resourcing" },
      { name: "description", content: "Answer bid capability questions with traceable headcounts by capability, country and grade." },
      { property: "og:title", content: "Capability Query · Atlas Resourcing" },
      { property: "og:description", content: "Defensible strict-to-broad headcounts with evidence mix and confidence." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const EXAMPLE =
  "How many people do we have with AMS experience, integration management and platform management across SEA, split by country and grade, and how many are available from March?";

const VALUE_OPTIONS: Record<DimKind, string[]> = {
  capability: [...ALL_CAPABILITIES],
  skill: SEARCH_SKILLS,
  certification: [
    "ITIL 4 Foundation",
    "CISSP",
    "TOGAF Enterprise Architecture",
    "ServiceNow Certified System Administrator",
    "Azure Solutions Architect Expert",
    "AWS Solutions Architect – Professional",
    "Databricks Data Engineer Professional",
    "SAP Certified – S/4HANA Finance",
  ],
  industry: [...INDUSTRIES],
  delivery: ["project", "operate", "hybrid"],
};

function CapabilityQueryPage() {
  savedQueries.useVersion();
  drilldowns.useVersion();
  const search = Route.useSearch();
  const live = openPursuits();
  const [pursuitId, setPursuitId] = useState(live.find((p) => p.id === search.pursuit)?.id ?? live[0]?.id ?? "");
  const [text, setText] = useState(EXAMPLE);
  const [notes, setNotes] = useState<string[]>([]);
  const [query, setQuery] = useState<CapabilityQuery>(() => parseCapabilityQuery(EXAMPLE).query);
  const [strict, setStrict] = useState(false);
  const [availOnly, setAvailOnly] = useState(false);
  const [cell, setCell] = useState<CellDetail | null>(null);
  const [names, setNames] = useState<Practitioner[] | null>(null);

  const result = useMemo(() => runCapabilityQuery(query, strict, availOnly), [query, strict, availOnly]);
  const broad = useMemo(() => runCapabilityQuery(query, false, availOnly).allMatch.count, [query, availOnly]);
  const strictN = useMemo(() => runCapabilityQuery(query, true, availOnly).allMatch.count, [query, availOnly]);
  const saved = savedQueries.all().filter((s) => s.pursuitId === pursuitId);

  function parse() {
    const r = parseCapabilityQuery(text);
    setQuery(r.query);
    setNotes(r.notes);
    setCell(null);
  }
  const updateDim = (id: string, patch: Partial<CapabilityDim>) =>
    setQuery((q) => ({ ...q, dims: q.dims.map((d) => (d.id === id ? { ...d, ...patch } : d)) }));
  const capsOf = (c: CellDetail) => (c.dim ? [c.dim.value] : query.dims.map((d) => d.value));

  function openCell(c: CellDetail) {
    setCell(c);
    setNames(null);
  }

  return (
    <AppShell title="Capability Query" description="Counts by default. Names need Practice Manager approval per capability, and every drill-down is audited.">
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-6">
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="text-base">Ask a capability question</CardTitle>
              <CardDescription>Plain English, then refine with the builder rows.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                <div>
                  <Label className="mb-1 block text-xs text-muted-foreground">Pursuit</Label>
                  <Select value={pursuitId} onValueChange={setPursuitId}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {live.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.id} · {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} aria-label="Capability question" />
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={parse}>Build query</Button>
                {notes.map((n) => (
                  <span key={n} className="text-xs text-muted-foreground">{n}</span>
                ))}
              </div>

              <div className="space-y-2">
                {query.dims.map((d, i) => (
                  <div key={d.id} className="grid gap-2 rounded-md border border-border p-2 sm:grid-cols-[24px_150px_1fr_120px_32px] sm:items-center">
                    <span className="text-xs font-semibold text-muted-foreground">{String.fromCharCode(65 + i)}</span>
                    <Select value={d.kind} onValueChange={(v) => updateDim(d.id, { kind: v as DimKind, value: VALUE_OPTIONS[v as DimKind][0]!, threshold: v === "skill" ? 2 : v === "industry" ? 1 : 0 })}>
                      <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {(Object.keys(DIM_LABEL) as DimKind[]).map((k) => <SelectItem key={k} value={k}>{DIM_LABEL[k]}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Select value={d.value} onValueChange={(v) => updateDim(d.id, { value: v })}>
                      <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {VALUE_OPTIONS[d.kind].map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    {d.kind === "skill" || d.kind === "industry" ? (
                      <div className="flex items-center gap-1 text-xs">
                        <span className="text-muted-foreground">{d.kind === "skill" ? "level ≥" : "years ≥"}</span>
                        <Input
                          type="number"
                          min={d.kind === "skill" ? 1 : 0}
                          max={d.kind === "skill" ? 4 : 20}
                          value={d.threshold}
                          onChange={(e) => updateDim(d.id, { threshold: Number(e.target.value) })}
                          className="h-8 w-16"
                          aria-label="Threshold"
                        />
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">has</span>
                    )}
                    <Button variant="ghost" size="icon" className="size-8" aria-label="Remove row" onClick={() => setQuery((q) => ({ ...q, dims: q.dims.filter((x) => x.id !== d.id) }))}>
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                ))}
                <Button variant="outline" size="sm" onClick={() => setQuery((q) => ({ ...q, dims: [...q.dims, newDim("skill", "MuleSoft")] }))}>
                  <Plus className="size-4" /> Add dimension
                </Button>
              </div>

              <ScopeEditor query={query} setQuery={setQuery} />
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <CardTitle className="text-base">Headcount by capability and country</CardTitle>
                <CardDescription>
                  Defensible range for everyone meeting all rows: <strong>{strictN}</strong> (strict) to <strong>{broad}</strong> (broad). Click any number for its method.
                </CardDescription>
              </div>
              <div className="flex flex-col gap-2 text-sm">
                <label className="flex items-center gap-2"><Switch checked={strict} onCheckedChange={setStrict} aria-label="Strict" /> Strict</label>
                <label className={cn("flex items-center gap-2", !query.scope.window && "opacity-50")}>
                  <Switch checked={availOnly} onCheckedChange={setAvailOnly} disabled={!query.scope.window} aria-label="Available in window" /> Available in window
                </label>
              </div>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table className="min-w-[720px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Dimension</TableHead>
                    {result.countries.map((c) => <TableHead key={c} className="text-right">{c}</TableHead>)}
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {result.rows.map((r, i) => (
                    <TableRow key={r.dim.id}>
                      <TableCell className="font-medium">{String.fromCharCode(65 + i)} · {dimLabel(r.dim)}</TableCell>
                      {result.countries.map((c) => (
                        <TableCell key={c} className="text-right">
                          <CellButton cell={r.cells[c]!} active={cell === r.cells[c]} onClick={openCell} />
                        </TableCell>
                      ))}
                      <TableCell className="text-right font-semibold">
                        <CellButton cell={r.total} active={cell === r.total} onClick={openCell} />
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow>
                    <TableCell className="font-medium">Meets all rows</TableCell>
                    {result.countries.map((c) => <TableCell key={c} />)}
                    <TableCell className="text-right font-semibold">
                      <CellButton cell={result.allMatch} active={cell === result.allMatch} onClick={openCell} />
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <ChartCard title="By country" data={result.byCountry.map((x) => ({ name: x.country, total: x.total, available: x.available }))} window={!!query.scope.window} />
            <ChartCard title="By grade" data={result.byGrade.map((x) => ({ name: x.grade, total: x.total, available: x.available }))} window={!!query.scope.window} />
          </div>

          <OverlapCard overlap={result.overlap} dims={query.dims} />
        </div>

        <div className="space-y-6">
          <Card className="shadow-card xl:sticky xl:top-4">
            <CardHeader>
              <CardTitle className="text-base">How was this counted?</CardTitle>
              <CardDescription>{cell ? "Method, evidence and confidence for the selected number." : "Select a number in the matrix."}</CardDescription>
            </CardHeader>
            {cell && (
              <CardContent className="space-y-3 text-sm">
                <p className="text-2xl font-semibold tabular-nums">{cell.count} people</p>
                <p className="text-xs text-muted-foreground">
                  Strict {cell.strictCount} · broad {cell.broadCount}
                  {query.scope.window ? ` · available ${cell.availableCount}` : ""}
                </p>
                <Badge variant={cell.confidence === "High" ? "default" : "outline"}>Confidence: {cell.confidence}</Badge>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Evidence mix</p>
                  <p>
                    {cell.count} people:{" "}
                    {Object.entries(cell.evidence)
                      .sort((a, b) => b[1] - a[1])
                      .map(([k, v]) => `${v} ${k === "roster" ? "HR roster" : k}`)
                      .join(", ") || "none"}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Method</p>
                  <ul className="list-disc pl-4">{cell.method.map((m) => <li key={m}>{m}</li>)}</ul>
                </div>
                <p className="text-xs text-muted-foreground">Sources: {cell.sources.join(", ")} · As of {cell.asOf}</p>
                <NamesBlock cell={cell} caps={capsOf(cell)} pursuitId={pursuitId} names={names} setNames={setNames} />
              </CardContent>
            )}
          </Card>

          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="text-base">Saved to {pursuitId}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button
                size="sm"
                disabled={!query.dims.length}
                onClick={() => {
                  const s = saveQuery(pursuitId, query, strict);
                  toast.success(`Saved as ${s.ref}`);
                }}
              >
                <Save className="size-4" /> Save query
              </Button>
              {saved.map((s) => (
                <button
                  key={s.ref}
                  type="button"
                  onClick={() => setQuery(s.query)}
                  className="block w-full rounded-md border border-border p-2 text-left text-xs hover:bg-muted/40"
                >
                  <span className="font-mono font-semibold">{s.ref}</span> · {s.headline.strict}–{s.headline.broad} people · {s.headline.confidence}
                  <span className="block text-muted-foreground">{s.query.dims.map(dimLabel).join(" + ")}</span>
                </button>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}

function CellButton({ cell, active, onClick }: { cell: CellDetail; active: boolean; onClick: (c: CellDetail) => void }) {
  return (
    <button
      type="button"
      onClick={() => onClick(cell)}
      className={cn("rounded px-2 py-0.5 tabular-nums underline-offset-4 hover:underline", active && "bg-primary/15 font-semibold")}
      aria-label={`${cell.count} people, show method`}
    >
      {cell.count}
    </button>
  );
}

function ScopeEditor({ query, setQuery }: { query: CapabilityQuery; setQuery: (f: (q: CapabilityQuery) => CapabilityQuery) => void }) {
  const s = query.scope;
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  return (
    <div className="space-y-3 rounded-md bg-muted/40 p-3 text-sm">
      <div>
        <p className="mb-1 text-xs font-medium text-muted-foreground">Countries</p>
        <div className="flex flex-wrap gap-1">
          {ALL_COUNTRIES.map((c) => (
            <Chip key={c} on={s.countries.includes(c)} onClick={() => setQuery((q) => ({ ...q, scope: { ...q.scope, countries: toggle(q.scope.countries, c) } }))}>{c}</Chip>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1 text-xs font-medium text-muted-foreground">Grades (none = all)</p>
        <div className="flex flex-wrap gap-1">
          {GRADES.map((g) => (
            <Chip key={g} on={s.grades.includes(g)} onClick={() => setQuery((q) => ({ ...q, scope: { ...q.scope, grades: toggle(q.scope.grades, g as Grade) } }))}>{g}</Chip>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground">Availability window</span>
        {s.window ? (
          <>
            <Select value={String(s.window.fromWeek)} onValueChange={(v) => setQuery((q) => ({ ...q, scope: { ...q.scope, window: { ...q.scope.window!, fromWeek: Number(v) } } }))}>
              <SelectTrigger className="h-8 w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                {Array.from({ length: 26 }, (_, w) => <SelectItem key={w} value={String(w)}>from {weeks[w]?.label ?? `W+${w + 1}`}</SelectItem>)}
              </SelectContent>
            </Select>
            <span className="text-xs">for</span>
            <Input type="number" min={1} max={26} value={s.window.forWeeks} onChange={(e) => setQuery((q) => ({ ...q, scope: { ...q.scope, window: { ...q.scope.window!, forWeeks: Number(e.target.value) } } }))} className="h-8 w-16" aria-label="Weeks" />
            <span className="text-xs">weeks at ≥</span>
            <Input type="number" min={10} max={100} step={10} value={s.window.atPercent} onChange={(e) => setQuery((q) => ({ ...q, scope: { ...q.scope, window: { ...q.scope.window!, atPercent: Number(e.target.value) } } }))} className="h-8 w-16" aria-label="Percent free" />
            <span className="text-xs">% free</span>
            <Button variant="ghost" size="icon" className="size-8" aria-label="Remove window" onClick={() => setQuery((q) => ({ ...q, scope: { ...q.scope, window: null } }))}><X className="size-4" /></Button>
          </>
        ) : (
          <Button variant="outline" size="sm" onClick={() => setQuery((q) => ({ ...q, scope: { ...q.scope, window: { fromWeek: 0, forWeeks: 4, atPercent: 50 } } }))}>Add window</Button>
        )}
      </div>
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className={cn("rounded-full border px-2 py-0.5 text-xs", on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card")}>
      {children}
    </button>
  );
}

function ChartCard({ title, data, window }: { title: string; data: { name: string; total: number; available: number }[]; window: boolean }) {
  return (
    <Card className="shadow-card">
      <CardHeader><CardTitle className="text-base">{title}</CardTitle><CardDescription>People meeting any row</CardDescription></CardHeader>
      <CardContent>
        <div className="h-60">
          <ResponsiveContainer>
            <BarChart data={data} margin={{ left: -16, right: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} stroke="var(--muted-foreground)" interval={0} angle={-25} textAnchor="end" height={50} />
              <YAxis tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" allowDecimals={false} />
              <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="total" name="Total" fill="var(--muted-foreground)" fillOpacity={0.35} />
              {window && <Bar dataKey="available" name="Available in window" fill="var(--primary)" />}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

function OverlapCard({ overlap, dims }: { overlap: { label: string; dims: string[]; count: number }[]; dims: CapabilityDim[] }) {
  const n = Math.min(3, dims.length);
  const get = (l: string) => overlap.find((o) => o.label === l)?.count ?? 0;
  const circles = [
    { cx: 120, cy: 100 },
    { cx: 190, cy: 100 },
    { cx: 155, cy: 160 },
  ].slice(0, n);
  const pos: Record<string, [number, number]> =
    n === 3
      ? { A: [95, 85], B: [215, 85], C: [155, 195], AB: [155, 78], AC: [118, 145], BC: [192, 145], ABC: [155, 125] }
      : n === 2
        ? { A: [95, 105], B: [215, 105], AB: [155, 105] }
        : { A: [120, 105] };
  return (
    <Card className="shadow-card">
      <CardHeader>
        <CardTitle className="text-base">Overlap</CardTitle>
        <CardDescription>People meeting several dimensions at once (first three rows, broad).</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col items-center gap-4 sm:flex-row">
        {n === 0 ? (
          <p className="text-sm text-muted-foreground">Add a dimension.</p>
        ) : (
          <svg viewBox="0 0 310 240" className="h-56 w-full max-w-sm" role="img" aria-label="Overlap diagram">
            {circles.map((c, i) => (
              <circle key={i} cx={c.cx} cy={c.cy} r={70} fill="var(--primary)" fillOpacity={0.18} stroke="var(--primary)" />
            ))}
            {Object.entries(pos).map(([k, [x, y]]) => (
              <text key={k} x={x} y={y} textAnchor="middle" fontSize={k.length > 1 ? 15 : 13} fontWeight={k.length > 1 ? 700 : 400} fill="var(--foreground)">
                {get(k)}
              </text>
            ))}
          </svg>
        )}
        <ul className="space-y-1 text-sm">
          {dims.slice(0, 3).map((d, i) => (
            <li key={d.id}><strong>{String.fromCharCode(65 + i)}</strong> · {dimLabel(d)}</li>
          ))}
          {n >= 2 && <li className="pt-1 text-muted-foreground">All {n} at once: <strong className="text-foreground">{get(n === 3 ? "ABC" : "AB")}</strong></li>}
        </ul>
      </CardContent>
    </Card>
  );
}

function NamesBlock({ cell, caps, pursuitId, names, setNames }: { cell: CellDetail; caps: string[]; pursuitId: string; names: Practitioner[] | null; setNames: (n: Practitioner[] | null) => void }) {
  const [reason, setReason] = useState("");
  const statuses = caps.map((c) => ({ c, s: drilldownStatus(c) }));
  const allApproved = statuses.every((x) => x.s === "approved");
  if (names) {
    return (
      <div className="space-y-1 border-t border-border pt-3">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Names (audited)</p>
        <ul className="max-h-56 space-y-0.5 overflow-auto">
          {names.map((p) => (
            <li key={p.id}><PersonLink id={p.id} from="talent">{p.name}</PersonLink> <span className="text-xs text-muted-foreground">· {p.grade} · {p.country}</span></li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <div className="space-y-2 border-t border-border pt-3">
      <p className="flex items-center gap-1 text-xs font-medium text-muted-foreground"><Lock className="size-3" /> Names hidden</p>
      {allApproved ? (
        <Button size="sm" variant="outline" onClick={() => setNames(drillToNames(cell, caps, pursuitId))}>Show names</Button>
      ) : (
        <>
          {statuses.map((x) => (
            <p key={x.c} className="text-xs">{x.c}: {x.s === "pending" ? "awaiting Practice Manager" : x.s === "approved" ? "approved" : x.s === "declined" ? "declined" : "not requested"}</p>
          ))}
          {statuses.some((x) => !x.s || x.s === "declined") && (
            <>
              <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why do you need names?" aria-label="Drill-down reason" />
              <Button
                size="sm"
                disabled={!reason.trim()}
                onClick={() => {
                  statuses.filter((x) => !x.s || x.s === "declined").forEach((x) => requestDrilldown(x.c, pursuitId, reason.trim()));
                  toast.success("Request sent to the Practice Manager");
                }}
              >
                Request names
              </Button>
            </>
          )}
        </>
      )}
    </div>
  );
}
