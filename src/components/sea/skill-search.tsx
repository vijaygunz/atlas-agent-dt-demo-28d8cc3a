import { MatchExplanation } from '@/components/people/match-explanation';
import { EXPERIENCE_INDUSTRIES } from '@/data/search-experience';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useEffect, useMemo, useState } from 'react';
import { useSearch, Link } from '@tanstack/react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { X, Search, Save, Play, Trash2 } from 'lucide-react';
import { formatNumber } from '@/locales/i18n';
import { SEA_COUNTRIES } from '@/config/regions';
import { SEA_LEVELS, seaLevel } from '@/data/sea-levels';
import { workforceOfferings } from '@/data/workforce-org';
import { emptySeaSkillFilters, parseSkillList, runSeaSkillSearch, SEA_LANGUAGES, SEA_SKILL_CATALOGUE, saveSeaSkillSearch, seaSkillSearches, type SeaSkillFilters, type SeaSkillResult } from '@/data/sea-skill-search';
import { EmptyState, ExportMenu, LoadingState, type ExportColumn } from './standards';
import { cn } from '@/lib/utils';

const LEVELS = SEA_LEVELS;
const EXPORT: ExportColumn<SeaSkillResult>[] = [
  { label: 'Name', value: r => r.person.name }, { label: 'Employee ID', value: r => r.person.employeeId }, { label: 'Level', value: r => r.person.levelBand ?? r.person.grade },
  { label: 'Country', value: r => r.person.country }, { label: 'Offering', value: r => r.offering }, { label: 'Languages', value: r => r.languages.join(', ') },
  { label: 'Matched skills (years)', value: r => r.matched.map(m => `${m.skill} (${m.years})`).join('; ') }, { label: 'Skills not matched', value: r => r.missing.join('; ') },
  { label: 'Free hours in range', value: r => Math.round(r.freeHours * 10) / 10 }, { label: 'Why this person', value: r => r.why },
];
function Toggle({ items, value, onChange, label }: { items: { id: string; name: string }[]; value: string[]; onChange: (v: string[]) => void; label: string }) {
  return <fieldset className="min-w-0"><legend className="mb-1 text-xs font-medium">{label}</legend><div className="flex flex-wrap gap-1">{items.map(i => { const on = value.includes(i.id); return <button key={i.id} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter(x => x !== i.id) : [...value, i.id])} className={cn('rounded border px-2 py-0.5 text-xs', on ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-muted')}>{i.name}</button>; })}</div></fieldset>;
}
export function SeaSkillSearch() {
  const {skillQuery}=useSearch({from:'/sea/skill-search'});
  const [f, setF] = useState<SeaSkillFilters>(emptySeaSkillFilters), [draft, setDraft] = useState(''), [paste, setPaste] = useState(''), [name, setName] = useState('');
  const [ran, setRan] = useState<SeaSkillFilters | null>(null), [ready, setReady] = useState(false);
  seaSkillSearches.useVersion();
  useEffect(()=>{if(skillQuery){const next={...emptySeaSkillFilters(),...skillQuery};setF(next);setRan(next);}},[JSON.stringify(skillQuery)]);
  useEffect(() => { const t = setTimeout(() => setReady(true), 30); return () => clearTimeout(t); }, []);
  const out = useMemo(() => ready && ran ? runSeaSkillSearch(ran) : null, [ran, ready]);
  const set = (p: Partial<SeaSkillFilters>) => setF(x => ({ ...x, ...p }));
  const addTerms = (text: string) => { const add = parseSkillList(text).filter(t => !f.terms.some(x => x.skill.toLowerCase() === t.skill.toLowerCase())); if (add.length) set({ terms: [...f.terms, ...add] }); };
  const saved = seaSkillSearches.all();
  const suggestions = draft.trim() ? SEA_SKILL_CATALOGUE.filter(s => s.toLowerCase().includes(draft.toLowerCase()) && !f.terms.some(t => t.skill === s)).slice(0, 6) : [];
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-muted-foreground">Find people for proposals and BD credentials by many skills at once, with minimum years, languages and free hours.</p>{out && <ExportMenu rows={out.results} columns={EXPORT} filename="atlas-sea-skill-search"/>}</div>
    <section className="grid gap-4 lg:grid-cols-[1fr_280px]">
      <div className="space-y-3 rounded-md border border-border bg-card p-3">
        <div className="flex flex-wrap items-end gap-2"><div className="relative min-w-48 flex-1"><Label htmlFor="sk-add" className="text-xs">Add skill</Label><Input id="sk-add" value={draft} placeholder="Type a skill and press Enter (e.g. Python 3)" onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addTerms(draft); setDraft(''); } }}/>
          {suggestions.length > 0 && <div role="listbox" className="absolute z-10 mt-1 w-full rounded-md border border-border bg-popover p-1 shadow-md">{suggestions.map(s => <button key={s} type="button" role="option" aria-selected={false} className="block w-full rounded px-2 py-1 text-left text-xs hover:bg-muted" onClick={() => { addTerms(s); setDraft(''); }}>{s}</button>)}</div>}</div></div>
        <details><summary className="cursor-pointer text-xs font-medium">Paste a list of skills</summary><Textarea className="mt-2 text-xs" rows={4} value={paste} onChange={e => setPaste(e.target.value)} placeholder={'One per line or comma separated. Add years after a skill: "Kafka 3", "SAP: 5y"'}/><Button size="sm" variant="outline" className="mt-2" onClick={() => { addTerms(paste); setPaste(''); }} disabled={!paste.trim()}>Add pasted skills</Button></details>
        <div aria-label="Skills searched" className="flex flex-wrap gap-1.5">{f.terms.map((t, i) => <span key={t.skill} className="inline-flex items-center gap-1 rounded border border-border bg-muted px-2 py-0.5 text-xs">{t.skill}<label className="sr-only" htmlFor={`yrs-${i}`}>Minimum years for {t.skill}</label><input id={`yrs-${i}`} type="number" min={0} max={30} step={0.5} value={t.minYears} onChange={e => set({ terms: f.terms.map((x, j) => j === i ? { ...x, minYears: Math.max(0, Number(e.target.value) || 0) } : x) })} className="w-10 rounded border border-border bg-background px-1 text-right tabular-nums"/>yrs<button type="button" aria-label={`Remove ${t.skill}`} onClick={() => set({ terms: f.terms.filter((_, j) => j !== i) })}><X className="size-3"/></button></span>)}{!f.terms.length && <p className="text-xs text-muted-foreground">No skills yet. Add up to as many as you need.</p>}{f.terms.length > 0 && <button type="button" className="text-xs underline" onClick={() => set({ terms: [] })}>Clear all ({f.terms.length})</button>}</div>
        <fieldset className="flex flex-wrap items-center gap-3 text-xs"><legend className="sr-only">Match</legend><span className="font-medium">Match</span>{(['all', 'any', 'atLeast'] as const).map(m => <label key={m} className="flex items-center gap-1"><input type="radio" name="mode" checked={f.mode === m} onChange={() => set({ mode: m })}/>{m === 'all' ? 'All skills' : m === 'any' ? 'Any skill' : 'At least'}</label>)}{f.mode === 'atLeast' && <Input aria-label="Minimum number of skills" type="number" min={1} className="h-7 w-16" value={f.atLeast} onChange={e => set({ atLeast: Math.max(1, Number(e.target.value) || 1) })}/>}</fieldset>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1"><Label className="text-xs">Industry experience</Label><Select value={f.industry || 'any'} onValueChange={industry => set({industry:industry === 'any' ? '' : industry})}><SelectTrigger aria-label="Industry experience"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="any">Any industry</SelectItem>{EXPERIENCE_INDUSTRIES.map(i => <SelectItem key={i} value={i}>{i}</SelectItem>)}</SelectContent></Select></div>
          <div><Label htmlFor="sk-industry-years" className="text-xs">Minimum years in industry</Label><Input id="sk-industry-years" type="number" min={0} max={40} step={0.5} value={f.minIndustryYears ?? 0} onChange={e => set({minIndustryYears:Math.max(0,Number(e.target.value)||0)})}/></div>
          <Toggle label="Level" items={LEVELS.map(x => ({ id: x, name: x }))} value={f.levels} onChange={levels => set({ levels })}/>
          <Toggle label="Spoken language (must speak all selected)" items={SEA_LANGUAGES.map(x => ({ id: x, name: x }))} value={f.languages} onChange={languages => set({ languages })}/>
          <Toggle label="Country" items={SEA_COUNTRIES.map(x => ({ id: x, name: x }))} value={f.countries} onChange={countries => set({ countries })}/>
          <Toggle label="Offering" items={workforceOfferings.map(o => ({ id: o.id, name: o.name }))} value={f.offerings} onChange={offerings => set({ offerings })}/>
        </div>
        <div className="flex flex-wrap items-end gap-2 text-xs"><div><Label htmlFor="sk-from" className="text-xs">Free from</Label><Input id="sk-from" type="date" className="h-8" value={f.from} onChange={e => set({ from: e.target.value })}/></div><div><Label htmlFor="sk-to" className="text-xs">to</Label><Input id="sk-to" type="date" className="h-8" value={f.to} onChange={e => set({ to: e.target.value })}/></div><div><Label htmlFor="sk-hrs" className="text-xs">Minimum free hours in range</Label><Input id="sk-hrs" type="number" min={0} step={4} className="h-8 w-28" value={f.minFreeHours} onChange={e => set({ minFreeHours: Math.max(0, Number(e.target.value) || 0) })}/></div>
          {f.minWeeklyFreeHours!==undefined&&<div><Label htmlFor="sk-weekly" className="text-xs">Minimum free hours every week</Label><Input id="sk-weekly" type="number" min={0} step={0.5} className="h-8 w-28" value={f.minWeeklyFreeHours} onChange={e=>set({minWeeklyFreeHours:Math.max(0,Number(e.target.value)||0)})}/></div>}<Button className="ml-auto" onClick={() => setRan(structuredClone(f))}><Search className="size-4"/>Search</Button><Button variant="outline" onClick={() => { setF(emptySeaSkillFilters()); setRan(null); }}>Reset</Button></div>
      </div>
      <aside className="space-y-2 rounded-md border border-border bg-card p-3"><h2 className="text-sm font-semibold">Saved searches</h2><div className="flex gap-1"><Input aria-label="Search name" placeholder="Name this search" className="h-8 text-xs" value={name} onChange={e => setName(e.target.value)}/><Button size="sm" disabled={!f.terms.length} onClick={() => { saveSeaSkillSearch(name, f); setName(''); toast.success('Search saved'); }}><Save className="size-4"/>Save</Button></div>
        {!saved.length ? <p className="text-xs text-muted-foreground">Saved searches appear here so you can re-run them.</p> : <ul className="space-y-1">{saved.map(s => <li key={s.id} className="flex items-center gap-1 text-xs"><span className="min-w-0 flex-1 truncate" title={s.name}>{s.name} <span className="text-muted-foreground">· {s.filters.terms.length} skills</span></span><Button size="icon" variant="ghost" className="size-7" aria-label={`Re-run ${s.name}`} onClick={() => { setF({...structuredClone(s.filters),levels:s.filters.levels.map(seaLevel)}); setRan({...structuredClone(s.filters),levels:s.filters.levels.map(seaLevel)}); }}><Play className="size-3.5"/></Button><Button size="icon" variant="ghost" className="size-7" aria-label={`Delete ${s.name}`} onClick={() => seaSkillSearches.set(saved.filter(x => x.id !== s.id))}><Trash2 className="size-3.5"/></Button></li>)}</ul>}</aside>
    </section>
    {!ran ? <EmptyState title="Start a search" message="Add skills, choose filters, then select Search."/> : !out ? <LoadingState/> : !out.results.length ? <EmptyState message="No one matches. Try Any skill, lower minimum years, or widen the date range."/> : <section aria-label="Skill search results">
      <p role="status" className="mb-2 text-xs text-muted-foreground">{formatNumber(out.results.length)} people of {formatNumber(out.scanned)} · searched in {formatNumber(Math.round(out.ms))} ms{out.results.length > 200 ? ' · showing the top 200 (export includes all)' : ''}</p>
      <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-xs"><thead><tr className="border-y border-border text-left"><th className="p-2">Name</th><th className="p-2">Level</th><th className="p-2">Country</th><th className="p-2">Languages</th><th className="p-2">Matched skills (years)</th><th className="p-2 text-right">Free hours</th><th className="p-2">Why this person</th></tr></thead>
        <tbody>{out.results.slice(0, 200).map(r => <tr key={r.person.id} className="border-b border-border align-top"><td className="p-2 font-medium"><Link to="/sea/people/$id" params={{id:r.person.id}} className="text-primary hover:underline">{r.person.name}</Link><div className="font-normal text-muted-foreground">{r.offering}</div></td><td className="p-2">{r.person.levelBand ?? r.person.grade}</td><td className="p-2">{r.person.country}</td><td className="p-2">{r.languages.join(', ')}</td><td className="p-2"><div className="flex flex-wrap gap-1">{r.matched.map(m => <Badge key={m.skill} variant="secondary" className="font-normal">{m.skill} · {formatNumber(m.years)} yrs</Badge>)}</div>{r.missing.length > 0 && <div className="mt-1 text-muted-foreground">Not matched: {r.missing.length}</div>}</td><td className="p-2 text-right tabular-nums">{formatNumber(r.freeHours, { maximumFractionDigits: 1 })} h<div className="text-muted-foreground">over {r.capacityWeeks} wk</div></td><td className="w-96 min-w-72 p-2"><MatchExplanation why={r.why} projects={r.projects} personId={r.person.id} sea/></td></tr>)}</tbody></table></div>
    </section>}
  </div>;
}
