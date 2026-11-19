import { MatchExplanation } from '@/components/people/match-explanation';
import { ExportMenu } from '@/components/sea/standards';
import { createFileRoute } from "@tanstack/react-router";
import { Pin, PinOff, Save, Search, Trash2, X } from "lucide-react";
import { Fragment, useEffect, useMemo, useState } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { PersonLink } from "@/components/people/person-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CLEARANCE_REQUIREMENT_LABEL } from "@/data/clearance";
import { PROFICIENCY_LABELS, type Proficiency, type SkillEvidence } from "@/data/profile";
import { engagements } from "@/data/seed";
import { useSession } from "@/data/session";
import type { FitFactor } from "@/data/shortlist";
import {
  ALL_CAPABILITIES,
  CLIENT_TYPES,
  EMPTY_FILTERS,
  GRADES,
  INDUSTRIES,
  parseTalentQuery,
  runTalentSearch,
  savedSearchStore,
  SEA,
  SEARCH_SKILLS,
  TOTAL_MATCHES,
  type TalentFilters,
} from "@/data/talent-search";
import type { Clearance, Grade, Industry } from "@/data/types";
import { cn } from "@/lib/utils";
import { useRmViewing } from '@/data/rm-viewing';
import { ViewingCount } from '@/components/rm/viewing-switcher';
import { displayWeek } from '@/data/calendar';
import { RfpDateChip, SaveRfpTeam } from '@/components/rfp-search-controls';
import { RFP_GROUPS } from '@/data/rfp-availability';
import { canViewRfpName, auditRfpNames } from '@/data/rfp-teams';
import { drilldowns, requestDrilldown } from '@/data/capability-query';
import { Checkbox } from '@/components/ui/checkbox';
import { Button as FilterButton } from '@/components/ui/button';

export const Route = createFileRoute("/talent-search")({
  validateSearch: (s: Record<string, unknown>): { saved?: string; q?: string } => ({ ...(typeof s['saved']==='string'?{saved:s['saved']}:{}) , ...(typeof s['q']==='string'?{q:s['q']}:{}) }),
  component: TalentSearchPage,
  head: () => ({
    meta: [
      { title: "Talent Search · Atlas Resourcing" },
      { name: "description", content: "Find practitioners across the firm in plain English, with editable filters and explainable results." },
      { property: "og:title", content: "Talent Search · Atlas Resourcing" },
      { property: "og:description", content: "Plain-English talent search with filter chips, factor breakdowns and saved searches." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const EXAMPLE = "Integration architects with MuleSoft and banking experience, available from January, based in SEA, open to Singapore secondment";
const EVIDENCE: Array<[SkillEvidence, string]> = [["certified", "Certified"], ["manager-validated", "Manager-validated"], ["project-evidenced", "Project-evidenced"], ["self-declared", "Self-declared"]];
const COUNTRIES = [...SEA, "Australia", "India"];
const CLIENTS = Array.from(new Set(engagements.map((e) => e.client))).sort();
const NONE = "__none";

function Bars({ factors }: { factors: FitFactor[] }) {
  return (
    <div className="space-y-1.5">
      {factors.map((f) => (
        <div key={f.label} className="grid grid-cols-[130px_1fr] items-center gap-2 sm:grid-cols-[130px_1fr_180px]">
          <span className="text-xs font-medium">{f.label}</span>
          <div className="h-2 overflow-hidden rounded-full bg-secondary">
            <div className={cn("h-full rounded-full", f.value >= 70 ? "bg-primary" : f.value >= 45 ? "bg-warning" : "bg-destructive")} style={{ width: `${Math.max(4, f.value)}%` }} />
          </div>
          <span className="hidden truncate text-xs text-muted-foreground sm:block">{f.detail}</span>
        </div>
      ))}
    </div>
  );
}

function chipsFor(f: TalentFilters): Array<{ key: string; label: string; clear: (f: TalentFilters) => TalentFilters }> {
  const c: Array<{ key: string; label: string; clear: (f: TalentFilters) => TalentFilters }> = [];
  f.skills.forEach((s) => c.push({ key: `s-${s}`, label: `Skill: ${s}`, clear: (x) => ({ ...x, skills: x.skills.filter((y) => y !== s) }) }));
  if (f.minProficiency > 1) c.push({ key: "prof", label: `Min level: ${PROFICIENCY_LABELS[f.minProficiency]}`, clear: (x) => ({ ...x, minProficiency: 1 }) });
  if (f.evidence.length) c.push({ key: "ev", label: `Evidence: ${f.evidence.join(" or ")}`, clear: (x) => ({ ...x, evidence: [] }) });
  f.certifications.forEach((s) => c.push({ key: `c-${s}`, label: `Cert: ${s}`, clear: (x) => ({ ...x, certifications: x.certifications.filter((y) => y !== s) }) }));
  if (f.industry) c.push({ key: "ind", label: `Industry: ${f.industry}${f.minIndustryYears ? ` ${f.minIndustryYears}+ yrs` : ""}`, clear: (x) => ({ ...x, industry: null, minIndustryYears: 0 }) });
  if (f.clientType) c.push({ key: "ct", label: `Past client: ${f.clientType}`, clear: (x) => ({ ...x, clientType: null }) });
  if (f.homeCountries.length) c.push({ key: "hc", label: `Home: ${f.homeCountries.length === SEA.length && SEA.every((s) => f.homeCountries.includes(s)) ? "SEA" : f.homeCountries.join(", ")}`, clear: (x) => ({ ...x, homeCountries: [] }) });
  if (f.interestRole) c.push({ key: "ir", label: `Wants role: ${f.interestRole}`, clear: (x) => ({ ...x, interestRole: null }) });
  if (f.interestIndustry) c.push({ key: "ii", label: `Wants industry: ${f.interestIndustry}`, clear: (x) => ({ ...x, interestIndustry: null }) });
  if (f.openToSecondment) c.push({ key: "os", label: "Open to secondment", clear: (x) => ({ ...x, openToSecondment: false }) });
  if (f.grades.length) c.push({ key: "g", label: `Grade: ${f.grades.join(", ")}`, clear: (x) => ({ ...x, grades: [] }) });
  if (f.clearance) c.push({ key: "cl", label: `Clearance: ${CLEARANCE_REQUIREMENT_LABEL[f.clearance]}`, clear: (x) => ({ ...x, clearance: null }) });
  if (f.deliveryModel) c.push({ key: "dm", label: `Delivery: ${f.deliveryModel}`, clear: (x) => ({ ...x, deliveryModel: null }) });
  if (f.client) c.push({ key: "cli", label: `Independence vs ${f.client}`, clear: (x) => ({ ...x, client: null }) });
  return c;
}

function Pick<T extends string>({ label, value, options, onChange, render }: { label: string; value: T | null; options: readonly T[]; onChange: (v: T | null) => void; render?: (v: T) => string }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs">{label}</Label>
      <Select value={value ?? NONE} onValueChange={(v) => onChange(v === NONE ? null : (v as T))}>
        <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>Any</SelectItem>
          {options.map((o) => <SelectItem key={o} value={o}>{render ? render(o) : o}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

function TalentSearchPage() {
  const viewing = useRmViewing();
  const session = useSession();
  const { saved, q } = Route.useSearch();
  const approvalVersion = drilldowns.useVersion();
  const [selected, setSelected] = useState<string[]>([]);
  const [group, setGroup] = useState<string>('All');
  useEffect(()=>{if(q){const parsed=parseTalentQuery(q);setText(q);setFilters(parsed.filters);setNotes(parsed.notes);}},[q]);
  const savedVersion = savedSearchStore.useVersion();
  const [text, setText] = useState("");
  const [filters, setFilters] = useState<TalentFilters>(EMPTY_FILTERS);
  const [notes, setNotes] = useState<string[]>([]);
  const [view, setView] = useState<"cards" | "table" | "summary">("cards");

  useEffect(() => {
    if (!saved) return;
    const s = savedSearchStore.all().find((x) => x.id === saved);
    if (s) { setFilters(s.filters); setText(s.filters.text); }
  }, [saved]);

  const result = useMemo(() => runTalentSearch(filters, session?.name,5000), [filters, session?.name, viewing.userId, viewing.viewing, viewing.date, viewing.scopeKey]);
  const permittedResults = result.results.filter(r => canViewRfpName(r.practitioner.capability,session?.id??null));
  const visibleResults = group==='All' && filters.availableFromWeek!==null ? RFP_GROUPS.flatMap(g=>permittedResults.filter(r=>r.availabilityGroup===g).slice(0,20)) : permittedResults.filter(r=>group==='All'||r.availabilityGroup===group).slice(0,60);
  const blockedCapabilities = Object.keys(result.summary.byCapability).filter(c=>!canViewRfpName(c,session?.id??null));
  useEffect(()=>{if(session?.id==='pursuit-lead'&&visibleResults.length)auditRfpNames(visibleResults.map(r=>r.practitioner.id));},[result,approvalVersion,session?.id,group]);
  useEffect(()=>setSelected([]),[filters]);
  const selectedIds=selected.filter(id=>result.results.some(r=>r.practitioner.id===id&&canViewRfpName(r.practitioner.capability,session?.id??null)));
  const selectPerson=(id:string)=>setSelected(ids=>ids.includes(id)?ids.filter(x=>x!==id):[...ids,id]);
  const total = TOTAL_MATCHES(result);
  const chips = chipsFor(filters);
  const mine = (void savedVersion, savedSearchStore.all().filter((s) => s.persona === session?.id));
  const set = (patch: Partial<TalentFilters>) => setFilters((f) => ({ ...f, ...patch }));

  function parse() {
    const p = parseTalentQuery(text);
    setFilters({ ...p.filters, client: filters.client });
    setNotes(p.notes);
  }
  function save() {
    const name = window.prompt("Name this search", text.slice(0, 50) || "My search");
    if (!name || !session) return;
    savedSearchStore.set([{ id: `ss-${Date.now()}`, persona: session.id, name: name.slice(0, 80), filters, pinned: false, createdAt: new Date().toISOString() }, ...savedSearchStore.all()]);
  }
  const togglePin = (id: string) => savedSearchStore.set(savedSearchStore.all().map((s) => (s.id === id ? { ...s, pinned: !s.pinned } : s)));
  const remove = (id: string) => savedSearchStore.set(savedSearchStore.all().filter((s) => s.id !== id));

  return (
    <AppShell title="Talent Search" description="Find people across the firm in plain English. Edit the chips to refine.">
      <div className="space-y-6">
        <Card className="shadow-card">
          <CardContent className="space-y-3 pt-6">
            <form className="flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); parse(); }}>
              <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={EXAMPLE} className="flex-1" aria-label="Search in plain English" />
              <div className="flex gap-2">
                <Button type="submit"><Search className="size-4" /> Search</Button>
                {!text && <Button type="button" variant="outline" onClick={() => setText(EXAMPLE)}>Try example</Button>}
                <Button type="button" variant="outline" onClick={save} disabled={!chips.length}><Save className="size-4" /> Save</Button>
              </div>
            </form>
            {notes.length > 0 && <p className="text-xs text-muted-foreground">{notes.join(" ")}</p>}
            <div className="flex flex-wrap gap-2">
              <RfpDateChip filters={filters} onChange={setFilters}/>
              {chips.length === 0 ? (filters.availableFromWeek===null?<span className="text-xs text-muted-foreground">No filters yet — showing everyone.</span>:null) : chips.map((c) => (
                <Badge key={c.key} variant="secondary" className="gap-1 pr-1">
                  {c.label}
                  <button type="button" aria-label={`Remove ${c.label}`} onClick={() => setFilters((f) => c.clear(f))} className="rounded-full p-0.5 hover:bg-background"><X className="size-3" /></button>
                </Badge>
              ))}
              {(chips.length > 0||filters.availableFromWeek!==null) && <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => { setFilters(EMPTY_FILTERS); setText(""); }}>Clear all</Button>}
            </div>

            <details className="rounded-md border p-3">
              <summary className="cursor-pointer text-sm font-medium">Edit filters</summary>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Pick label="Add skill" value={null} options={SEARCH_SKILLS} onChange={(v) => v && !filters.skills.includes(v) && set({ skills: [...filters.skills, v] })} />
                <Pick label="Min proficiency" value={String(filters.minProficiency) as "1"} options={["1", "2", "3", "4"] as const} render={(v) => PROFICIENCY_LABELS[Number(v) as Proficiency]} onChange={(v) => set({ minProficiency: (Number(v ?? 1) as Proficiency) })} />
                <Pick label="Evidence (at least)" value={filters.evidence.length === 1 ? filters.evidence[0]! : filters.evidence.length === 2 ? "manager-validated" : null} options={EVIDENCE.map((e) => e[0])} render={(v) => (v === "manager-validated" ? "Certified or manager-validated" : EVIDENCE.find((e) => e[0] === v)![1] + (v === "certified" ? " only" : " or better"))} onChange={(v) => set({ evidence: !v ? [] : EVIDENCE.slice(0, EVIDENCE.findIndex((e) => e[0] === v) + 1).map((e) => e[0]) })} />
                <Pick label="Industry experience" value={filters.industry} options={INDUSTRIES} onChange={(v) => set({ industry: v as Industry | null })} />
                <div className="space-y-1"><Label className="text-xs">Min years in industry</Label><Input className="h-8" type="number" min={0} max={20} value={filters.minIndustryYears} onChange={(e) => set({ minIndustryYears: Math.max(0, Math.min(20, Number(e.target.value) || 0)) })} /></div>
                <Pick label="Past client type" value={filters.clientType} options={CLIENT_TYPES} onChange={(v) => set({ clientType: v })} />
                <Pick label="Home country" value={filters.homeCountries.length === 1 ? filters.homeCountries[0]! : null} options={COUNTRIES} onChange={(v) => set({ homeCountries: v ? [v] : [] })} />
                <Pick label="Grade" value={filters.grades[0] ?? null} options={GRADES} onChange={(v) => set({ grades: v ? [v as Grade] : [] })} />
                <div className="space-y-1"><Label className="text-xs">Available from week (1–52)</Label><Input className="h-8" type="number" min={1} max={52} value={filters.availableFromWeek === null ? "" : filters.availableFromWeek + 1} onChange={(e) => set({ availableFromWeek: e.target.value ? Math.max(0, Math.min(51, Number(e.target.value) - 1)) : null })} /></div>
                <div className="space-y-1"><Label className="text-xs">For N weeks</Label><Input className="h-8" type="number" min={1} max={52} value={filters.forWeeks} onChange={(e) => set({ forWeeks: Math.max(1, Math.min(52, Number(e.target.value) || 1)) })} /></div>
                <div className="space-y-1"><Label className="text-xs">At % free</Label><Input className="h-8" type="number" min={10} max={100} step={10} value={filters.atPercent} onChange={(e) => set({ atPercent: Math.max(10, Math.min(100, Number(e.target.value) || 50)) })} /></div>
                <Pick label="Interested in role" value={filters.interestRole} options={["Solution architect", "Delivery lead", "Project manager"]} onChange={(v) => set({ interestRole: v })} />
                <Pick label="Interested in industry" value={filters.interestIndustry} options={INDUSTRIES} onChange={(v) => set({ interestIndustry: v as Industry | null })} />
                <Pick label="Clearance requirement" value={filters.clearance} options={["Baseline", "Secret"] as Clearance[]} render={(v) => CLEARANCE_REQUIREMENT_LABEL[v]} onChange={(v) => set({ clearance: v as Clearance | null })} />
                <Pick label="Delivery model experience" value={filters.deliveryModel} options={["project", "operate", "hybrid"] as const} onChange={(v) => set({ deliveryModel: v })} />
                <Pick label="Check independence for client" value={filters.client} options={CLIENTS} onChange={(v) => set({ client: v })} />
                <label className="flex items-center gap-2 self-end text-sm"><input type="checkbox" checked={filters.openToSecondment} onChange={(e) => set({ openToSecondment: e.target.checked })} /> Open to secondment</label>
              </div>
            </details>
          </CardContent>
        </Card>

        {!viewing.isRm && mine.length > 0 && (
          <Card className="shadow-card">
            <CardHeader className="pb-2"><CardTitle className="text-sm">Saved searches</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {mine.map((s) => (
                <div key={s.id} className="flex items-center gap-1 rounded-md border px-2 py-1 text-sm">
                  <button type="button" className="hover:text-primary" onClick={() => { setFilters(s.filters); setText(s.filters.text); }}>{s.name}</button>
                  <Button variant="ghost" size="icon" className="size-6" aria-label={s.pinned ? "Unpin from home" : "Pin to home"} onClick={() => togglePin(s.id)}>{s.pinned ? <PinOff className="size-3" /> : <Pin className="size-3" />}</Button>
                  <Button variant="ghost" size="icon" className="size-6" aria-label="Delete saved search" onClick={() => remove(s.id)}><Trash2 className="size-3" /></Button>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {filters.availableFromWeek!==null&&<section className="space-y-3">
          <p className="text-xs text-muted-foreground">Beyond confirmed bookings: Low confidence — pipeline and expected roll-offs only; no staffing commitment.</p>
          <div className="flex flex-wrap gap-2"><FilterButton variant={group==='All'?'default':'outline'} size="sm" onClick={()=>setGroup('All')}>All ({total})</FilterButton>{RFP_GROUPS.map(g=><FilterButton key={g} size="sm" variant={group===g?'default':'outline'} onClick={()=>setGroup(g)}>{g} ({result.summary.byGroup[g]})</FilterButton>)}</div>
          <SaveRfpTeam ids={selectedIds} filters={filters}/>
        </section>}
        {session?.id==='pursuit-lead'&&<section className="space-y-2"><p className="text-sm font-medium">Counts by level and Offering</p><div className="flex flex-wrap gap-2">{Object.entries(result.summary.byGrade).map(([k,n])=><Badge key={k} variant="secondary">{k}: {n}</Badge>)}{Object.entries(result.summary.byCapability).map(([k,n])=><Badge key={k} variant="outline">{k}: {n}</Badge>)}</div><div className="flex flex-wrap gap-2">{blockedCapabilities.map(c=><Button key={c} size="sm" variant="outline" disabled={drilldowns.all().some(d=>d.capability===c&&d.status==='pending')} onClick={()=>requestDrilldown(c,'RFP-search','RFP availability candidate name drill-down')}>Request names · {c}</Button>)}</div></section>}
        <Tabs value={view} onValueChange={(v) => setView(v as typeof view)}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground"><span className="font-semibold text-foreground">{total}</span> people match{session?.id==='pursuit-lead'?` · ${visibleResults.length} approved names shown`:total > visibleResults.length ? ` · showing ${visibleResults.length}` : ""}</p>
            <ExportMenu rows={permittedResults.filter(r=>group==='All'||r.availabilityGroup===group)} columns={[{label:'Name',value:r=>r.practitioner.name},{label:'Employee ID',value:r=>r.practitioner.id},{label:'Grade',value:r=>r.practitioner.grade},{label:'Country',value:r=>r.practitioner.homeCountry},{label:'Why this person',value:r=>r.why}]} filename="atlas-talent-search"/>
            <TabsList>
              <TabsTrigger value="cards">Cards</TabsTrigger>
              <TabsTrigger value="table">Table</TabsTrigger>
              <TabsTrigger value="summary">Summary</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="cards" className="mt-4 grid gap-4 lg:grid-cols-2">
            {visibleResults.map((r,index) => (
              <Fragment key={r.practitioner.id}>
              {filters.availableFromWeek!==null&&(index===0||visibleResults[index-1]?.availabilityGroup!==r.availabilityGroup)&&<h2 className="col-span-full border-b pb-2 text-sm font-semibold">{r.availabilityGroup} · {result.summary.byGroup[r.availabilityGroup]}</h2>}
              <Card key={r.practitioner.id} className="shadow-card">
                <CardContent className="space-y-3 pt-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      {filters.availableFromWeek!==null&&<label className="mb-1 flex items-center gap-2 text-xs"><Checkbox checked={selectedIds.includes(r.practitioner.id)} onCheckedChange={()=>selectPerson(r.practitioner.id)} aria-label={`Select ${r.practitioner.name} for RFP team`}/>RFP team · {r.availabilityGroup}</label>}
                      <PersonLink id={r.practitioner.id} from="talent" className="text-base font-semibold">{r.practitioner.name}</PersonLink>
                      <p className="text-xs text-muted-foreground">{r.practitioner.grade} · {r.practitioner.capability} · {r.practitioner.city}, {r.practitioner.homeCountry}</p>
                    </div>
                    <Badge variant="outline" className="first-letter:uppercase">{r.confidence} confidence · free {r.availableFromLabel}</Badge>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {r.practitioner.skills.map((s) => <Badge key={s} variant={r.matchedSkills.includes(s) ? "default" : "secondary"} className="text-xs">{s}</Badge>)}
                  </div>
                  <MatchExplanation why={r.why} projects={r.projects} personId={r.practitioner.id}/>
                  <p className="text-xs text-muted-foreground">{r.confidenceReason}</p>
                  <Bars factors={r.factors} />
                </CardContent>
              </Card>
              </Fragment>
            ))}
            {result.results.length === 0 && <p className="text-sm text-muted-foreground">No one matches these filters. Try removing a chip.</p>}
          </TabsContent>

          <TabsContent value="table" className="mt-4">
            <Card className="shadow-card"><CardContent className="overflow-x-auto pt-4">
              <Table>
                <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Grade</TableHead><TableHead>Country</TableHead><TableHead>Capability</TableHead><TableHead>Matched skills</TableHead><TableHead>Free from</TableHead><TableHead>Confidence</TableHead><TableHead>Why this person</TableHead></TableRow></TableHeader>
                <TableBody>
                  {visibleResults.map((r) => (
                    <TableRow key={r.practitioner.id}>
                      <TableCell className="font-medium"><div className="flex items-center gap-2">{filters.availableFromWeek!==null&&<Checkbox checked={selectedIds.includes(r.practitioner.id)} onCheckedChange={()=>selectPerson(r.practitioner.id)} aria-label={`Select ${r.practitioner.name} for RFP team`}/>}<PersonLink id={r.practitioner.id} from="talent">{r.practitioner.name}</PersonLink></div><span className="text-xs text-muted-foreground">{r.availabilityGroup}</span></TableCell>
                      <TableCell>{r.practitioner.grade}</TableCell>
                      <TableCell>{r.practitioner.homeCountry}</TableCell>
                      <TableCell>{r.practitioner.capability}</TableCell>
                      <TableCell>{r.matchedSkills.join(", ") || "—"}</TableCell>
                      <TableCell>{r.availableFromLabel}</TableCell>
                      <TableCell className="first-letter:uppercase">{r.confidence}</TableCell><TableCell className="min-w-72"><MatchExplanation why={r.why} projects={r.projects} personId={r.practitioner.id}/></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent></Card>
          </TabsContent>

          <TabsContent value="summary" className="mt-4 grid gap-4 md:grid-cols-3">
            {([["By country", result.summary.byCountry], ["By grade", result.summary.byGrade], ["By capability", result.summary.byCapability]] as const).map(([title, data]) => {
              const max = Math.max(1, ...Object.values(data));
              const order = title === "By grade" ? [...GRADES].reverse() : title === "By capability" ? ALL_CAPABILITIES : Object.keys(data).sort((a, b) => data[b]! - data[a]!);
              return (
                <Card key={title} className="shadow-card">
                  <CardHeader className="pb-2"><CardTitle className="text-sm">{title}</CardTitle></CardHeader>
                  <CardContent className="space-y-1.5">
                    {order.filter((k) => data[k]).map((k) => (
                      <div key={k} className="grid grid-cols-[1fr_auto] items-center gap-2 text-xs">
                        <div><p>{k}</p><div className="mt-0.5 h-1.5 rounded-full bg-primary" style={{ width: `${(data[k]! / max) * 100}%` }} /></div>
                        <span className="tabular-nums">{data[k]}</span>
                      </div>
                    ))}
                    {Object.keys(data).length === 0 && <p className="text-xs text-muted-foreground">No matches.</p>}
                  </CardContent>
                </Card>
              );
            })}
          </TabsContent>
        </Tabs>

        {result.filteredOut.length > 0 && (
          <Card className="shadow-card">
            <CardHeader><CardTitle className="text-base">Filtered out</CardTitle><CardDescription>Excluded for {filters.client} because of independence.</CardDescription></CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm">
                {result.filteredOut.filter(f=>canViewRfpName(f.practitioner.capability,session?.id??null)).map((f) => (
                  <li key={f.practitioner.id}><PersonLink id={f.practitioner.id} from="talent">{f.practitioner.name}</PersonLink> <span className="text-muted-foreground">— {f.reason}</span></li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
