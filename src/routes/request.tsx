import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader2, Sparkles, Wand2 } from "lucide-react";
import { useMemo, useState } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { CAPABILITIES, GRADES, engagements } from "@/data";
import {
  EFFORT_PROFILES,
  SKILL_LIST,
  dateFromWeekIndex,
  defaultDraft,
  weekIndexFromDate,
  type EffortProfile,
  type RequestDraft,
} from "@/data/request";
import { parseRequestSmart } from "@/data/nl";
import { submitRequest } from "@/data/request-store";
import type { Capability, Clearance, Grade } from "@/data/types";
import { CLEARANCE_REQUIREMENT_LABEL } from "@/data/clearance";
import { cn } from "@/lib/utils";
import { RequestUpliftFields } from '@/components/pm/request-uplift-fields';
import { getChangeRequest } from '@/data/change-requests';
import { subOfferings } from '@/data/workforce-org';
import { toast } from 'sonner';

export const Route = createFileRoute("/request")({
  validateSearch: (search: Record<string, unknown>): { title?: string | undefined; client?: string | undefined; start?: number | undefined; end?: number | undefined } => ({
    title: typeof search["title"] === "string" ? (search["title"] as string).slice(0, 120) : undefined,
    client: typeof search["client"] === "string" ? (search["client"] as string) : undefined,
    start: typeof search["start"] === "number" ? (search["start"] as number) : undefined,
    end: typeof search["end"] === "number" ? (search["end"] as number) : undefined,
  }),
  component: RequestPage,
  head: () => ({
    meta: [
      { title: "Request Resources | Atlas Resourcing" },
      {
        name: "description",
        content:
          "Raise a staffing request as a structured brief or in plain English, and let Atlas convert it for confirmation.",
      },
      { property: "og:title", content: "Request Resources | Atlas Resourcing" },
      {
        property: "og:description",
        content: "Structured and plain-English resource requests for engagement partners.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Request Resources | Atlas Resourcing" },
      {
        name: "twitter:description",
        content: "Raise a staffing request and get a ranked shortlist from Atlas.",
      },
    ],
  }),
});

const EXAMPLE =
  "I need a senior Databricks engineer with MAS TRM familiarity for 4 days a week from October for 10 weeks";

function DraftSummary({ draft }: { draft: RequestDraft }) {
  const rows: Array<[string, string]> = [
    ["Client", draft.client],
    ["Capability", draft.sourceTeamIds?.includes('sub-hc-owt') ? 'Human Capital > Organisation & Workforce Transformation' : draft.capability],
    ["Grade", draft.grade],
    ['Upper level',draft.gradeMax??draft.grade],
    ['Linked to',draft.changeRequestId?getChangeRequest(draft.changeRequestId)?.code??draft.changeRequestId:'Original scope'],
    ['Source from',(draft.sourceTeamIds??[]).map(id=>subOfferings.find(s=>s.id===id)?.name??id).join(', ')||'Any team'],
    ['Project experience',draft.projectExperience??'Any experience'],
    ["Skills", draft.skills.length ? draft.skills.join(", ") : "None specified"],
    ["Clearance", CLEARANCE_REQUIREMENT_LABEL[draft.clearance]],
    ["On-site", `${draft.onsiteDays} day(s) per week`],
    ["Start", `Week ${draft.startWeek + 1} (${dateFromWeekIndex(draft.startWeek)})`],
    ["End", `Week ${draft.endWeek + 1} (${dateFromWeekIndex(draft.endWeek)})`],
    ["Effort", `${draft.effortPct}% · ${draft.effortProfile}`],
  ];
  return (
    <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 border-b border-border/60 pb-1.5">
          <dt className="text-xs text-muted-foreground">{k}</dt>
          <dd className="text-right text-xs font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function RequestPage() {
  const navigate = useNavigate();
  const prefill = Route.useSearch();
  const [draft, setDraft] = useState<RequestDraft>(() => {
    const base = defaultDraft();
    const clamp = (w: number) => Math.max(0, Math.min(25, Math.round(w)));
    return {
      ...base,
      ...(prefill.title ? { title: prefill.title } : {}),
      ...(prefill.client && engagements.some((e) => e.client === prefill.client) ? { client: prefill.client } : {}),
      ...(prefill.start !== undefined ? { startWeek: clamp(prefill.start) } : {}),
      ...(prefill.end !== undefined ? { endWeek: Math.max(clamp(prefill.start ?? 0), clamp(prefill.end)) } : {}),
    };
  });
  const [requestTab,setRequestTab]=useState("structured");
  const [text, setText] = useState(EXAMPLE);
  const [parsed, setParsed] = useState<{ draft: RequestDraft; notes: string[] } | null>(null);
  const [reading, setReading] = useState(false);
  const [fallbackNote, setFallbackNote] = useState<string | null>(null);

  async function convert() {
    setReading(true);
    setFallbackNote(null);
    const outcome = await parseRequestSmart(text, { client: draft.client, ...(draft.engagementId ? { engagementId: draft.engagementId } : {}) });
    setParsed(outcome.value);
    setFallbackNote(outcome.fallbackNote ?? null);
    setReading(false);
  }

  const clients = useMemo(
    () =>
      Array.from(
        new Set(
          engagements.filter((engagement) => engagement.country === "Singapore").map((e) => e.client),
        ),
      ).sort(),
    [],
  );

  function set<K extends keyof RequestDraft>(key: K, value: RequestDraft[K]) {
    setDraft((d) => {if(key==="client"){const e=engagements.find(e=>e.client===value&&e.country==="Singapore");const {changeRequestId,newCr,...rest}=d;return {...rest,client:String(value),...(e?{engagementId:e.id}:{})};}if(key==="grade"){return {...d,grade:value as Grade,...(d.gradeMax&&GRADES.indexOf(d.gradeMax)<GRADES.indexOf(value as Grade)?{gradeMax:value as Grade}:{})};}return {...d,[key]:value};});
  }

  function toggleSkill(skill: string) {
    setDraft((d) => ({
      ...d,
      skills: d.skills.includes(skill)
        ? d.skills.filter((s) => s !== skill)
        : [...d.skills, skill],
    }));
  }

  function submit(payload: RequestDraft) {
    try {
    const request = submitRequest({
      ...payload,
      title:
        payload.title.trim() ||
        `${payload.grade}${payload.skills[0] ? ` · ${payload.skills[0]}` : ""} for ${payload.client}`,
    });
    void navigate({ to: "/shortlists", search: { request: request.id } });
    }catch(error){toast.error(error instanceof Error?error.message:'Unable to submit request.');}
  }

  return (
    <AppShell
      title="Request Resources"
      description="Raise a staffing request as a structured brief, or describe it in plain English and let Atlas convert it."
    >
      <Tabs value={requestTab} onValueChange={setRequestTab}>
        <TabsList>
          <TabsTrigger value="structured">Structured</TabsTrigger>
          <TabsTrigger value="plain" data-tour="plain-english-tab">
            Plain English
          </TabsTrigger>
        </TabsList>

        <TabsContent value="structured" className="mt-4">
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle>Structured request</CardTitle>
              <CardDescription>
                Everything Atlas needs to shortlist people against the 13-week window.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <RequestUpliftFields draft={draft} onChange={setDraft}/>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-1.5 md:col-span-2">
                  <Label htmlFor="title">Request title</Label>
                  <Input
                    id="title"
                    value={draft.title}
                    onChange={(e) => set("title", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Client</Label>
                  <Select value={draft.client} onValueChange={(v) => set("client", v)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {clients.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Capability</Label>
                  <Select
                    value={draft.capability}
                    onValueChange={(v) => set("capability", v as Capability)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CAPABILITIES.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Grade</Label>
                  <Select value={draft.grade} onValueChange={(v) => set("grade", v as Grade)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {GRADES.map((g) => (
                        <SelectItem key={g} value={g}>
                          {g}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Clearance requirement</Label>
                  <Select
                    value={draft.clearance}
                    onValueChange={(v) => set("clearance", v as Clearance)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(["None", "Baseline", "Secret"] as Clearance[]).map((c) => (
                        <SelectItem key={c} value={c}>
                          {CLEARANCE_REQUIREMENT_LABEL[c]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>On-site days per week</Label>
                  <Select
                    value={String(draft.onsiteDays)}
                    onValueChange={(v) => set("onsiteDays", Number(v))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[0, 1, 2, 3, 4, 5].map((d) => (
                        <SelectItem key={d} value={String(d)}>
                          {d} day{d === 1 ? "" : "s"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="start">Start date</Label>
                  <Input
                    id="start"
                    type="date"
                    value={dateFromWeekIndex(draft.startWeek)}
                    onChange={(e) => set("startWeek", weekIndexFromDate(e.target.value))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="end">End date</Label>
                  <Input
                    id="end"
                    type="date"
                    value={dateFromWeekIndex(draft.endWeek)}
                    onChange={(e) => set("endWeek", weekIndexFromDate(e.target.value))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Effort profile</Label>
                  <Select
                    value={draft.effortProfile}
                    onValueChange={(v) => set("effortProfile", v as EffortProfile)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {EFFORT_PROFILES.map((p) => (
                        <SelectItem key={p} value={p}>
                          {p}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="effort">Effort (% of a full week)</Label>
                  <Input
                    id="effort"
                    type="number"
                    min={10}
                    max={100}
                    step={10}
                    value={draft.effortPct}
                    onChange={(e) =>
                      set("effortPct", Math.max(10, Math.min(100, Number(e.target.value))))
                    }
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Skills</Label>
                <div className="flex flex-wrap gap-1.5">
                  {SKILL_LIST.map((s) => {
                    const on = draft.skills.includes(s);
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => toggleSkill(s)}
                        className={cn(
                          "rounded-full border px-3 py-1 text-xs transition-colors",
                          on
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border text-muted-foreground hover:bg-secondary",
                        )}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-3 border-t border-border pt-4">
                <Button onClick={() => submit(draft)}>Find candidates</Button>
                <Button variant="outline" onClick={() => setDraft(defaultDraft())}>
                  Reset
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="plain" className="mt-4 space-y-4">
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Wand2 className="size-4 text-primary" /> Describe the request
              </CardTitle>
              <CardDescription>
                Write it as you would say it. Atlas converts it into a structured request for you to
                confirm before anything is submitted.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Textarea
                data-tour="plain-english-input"
                rows={4}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={EXAMPLE}
              />
              <div className="flex flex-wrap items-center gap-3">
                <Button onClick={() => void convert()} disabled={!text.trim() || reading}>
                  {reading ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Sparkles className="size-4" />
                  )}
                  {reading ? "Atlas is reading your request…" : "Convert to a request"}
                </Button>
                <Button variant="ghost" onClick={() => setText(EXAMPLE)} disabled={reading}>
                  Use the example
                </Button>
              </div>
              {fallbackNote ? (
                <p className="text-xs text-muted-foreground">{fallbackNote}</p>
              ) : null}
            </CardContent>
          </Card>

          {parsed ? (
            <Card className="shadow-card">
              <CardHeader>
                <div className="flex flex-wrap items-center gap-3">
                  <CardTitle>Converted request — please confirm</CardTitle>
                  <Badge variant="secondary" className="font-normal">
                    Request Agent
                  </Badge>
                </div>
                <CardDescription>
                  Nothing is submitted until you confirm. You can edit anything in the Structured
                  tab instead.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <DraftSummary draft={parsed.draft} />
                <div>
                  <p className="mb-1.5 text-xs font-medium">How Atlas read your sentence</p>
                  <ul className="space-y-1">
                    {parsed.notes.map((n) => (
                      <li key={n} className="text-xs text-muted-foreground">
                        · {n}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="flex flex-wrap gap-3 border-t border-border pt-4">
                  <Button onClick={() => submit(parsed.draft)}>Confirm and find candidates</Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setDraft(parsed.draft);
                      setParsed(null);setRequestTab("structured");
                    }}
                  >
                    Edit in the structured form
                  </Button>
                  <Button variant="ghost" onClick={() => setParsed(null)}>
                    Discard
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : null}
        </TabsContent>
      </Tabs>
    </AppShell>
  );
}
