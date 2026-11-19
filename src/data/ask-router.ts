/**
 * Deterministic Ask Atlas router: sends a question through the same parsers and
 * selectors the pages use (talent search, capability query, availability,
 * utilisation, scenario). Returns numbers, a link to the full view and the
 * provenance. Returns null when no intent matches, so the caller can say so.
 */
import { parseCapabilityQuery, runCapabilityQuery } from "./capability-query";
import { getSelf } from "./practitioner-self";
import { partnerMetrics, PARTNER } from './partner';
import { getAvailabilityForecast } from "./profile";
import { explain, type Provenance } from "./provenance";
import { defaultAssumptions, resolveOpportunity, runScenario } from "./scenarios";
import { getCountryComparison, getOverallUtilisation, getUtilisationByWeek } from "./selectors";
import { practitioners } from "./seed";
import type { PersonaId } from "./session";
import { EMPTY_FILTERS, parseTalentQuery, runTalentSearch, TOTAL_MATCHES } from "./talent-search";
import type { TalentFilters } from './talent-search';
import { parseRelativeWindow } from './relative-dates';
import { canViewRfpName, auditRfpNames } from './rfp-teams';

export type AskLinkTo = "/talent-search" | "/capability-query" | "/scenarios" | "/capacity" | "/people/$id" | "/dashboard" | "/";
export interface AskLink { to: AskLinkTo; label: string; params?: { id: string }; search?: { q: string } }
export type AskIntent = "scenario" | "capability" | "availability" | "utilisation" | "talent";
export interface RoutedAnswer {
  intent: AskIntent;
  text: string;
  numbers: { label: string; value: string }[];
  link: AskLink;
  provenance: Provenance;
  talentFilters?: TalentFilters;
}

const COUNTRIES = ["Singapore", "Malaysia", "Indonesia", "Thailand", "Philippines", "Vietnam", "Australia"];
const countryIn = (q: string) => COUNTRIES.find((c) => q.toLowerCase().includes(c.toLowerCase()));

function prov(base: string, label: string, sources: string[], filters: string[], method: string): Provenance {
  const b = explain(base);
  return { ...b, label, sourceEntities: sources, filtersApplied: filters, method };
}

function scenario(q: string): RoutedAnswer | null {
  if (!/\b(what happens|what if|scenario|if we win|lands? .*early|without going to market)\b/i.test(q)) return null;
  const opp = resolveOpportunity(q);
  if (!opp) return null;
  const r = runScenario(defaultAssumptions(opp));
  return {
    intent: "scenario",
    text: `${r.narrative}`,
    numbers: [
      { label: "Utilisation before", value: `${r.beforeAvgPct}%` },
      { label: "Utilisation after", value: `${r.afterAvgPct}%` },
      { label: `Peak (${r.peakWeekLabel})`, value: `${r.peakAfterPct}%` },
      { label: "Extra FTE at peak", value: `${r.extraFteAtPeak}` },
      { label: "Roles not fillable internally", value: `${r.unfillable.length}` },
    ],
    link: { to: "/scenarios", label: "Open Scenarios" },
    provenance: prov("practice.utilisation", "Scenario impact", ["Opportunity", "Allocation", "Practitioner"], [`opportunity = ${opp.name}`, "default ramp and probability assumptions", "country = Singapore"], "runScenario(): adds the opportunity's required roles to current bookings week by week and recomputes utilisation; unfilled roles are those with no free matching person."),
  };
}

function capability(q: string, persona: PersonaId): RoutedAnswer | null {
  if (!/\b(how many|headcount|count|number of)\b/i.test(q)) return null;
  const { query } = parseCapabilityQuery(q);
  if (!query.dims.length) return null;
  const res = runCapabilityQuery(query, false, false);
  const all = res.allMatch;
  const top = [...res.byCountry].sort((a, b) => b.total - a.total).slice(0, 3);
  return {
    intent: "capability",
    text: `${all.count} people match all of: ${query.dims.map((d) => d.value).join(", ")}. ${all.strictCount} on certified or manager-validated evidence; ${all.availableCount} available in the window. Confidence ${all.confidence.toLowerCase()}.${persona === "pursuit-lead" ? " Names stay hidden until the Practice Manager approves a drill-down." : ""}`,
    numbers: [
      { label: "Match all", value: `${all.count}` },
      { label: "Strict evidence", value: `${all.strictCount}` },
      { label: "Available", value: `${all.availableCount}` },
      ...top.map((c) => ({ label: c.country, value: `${c.total}` })),
    ],
    link: { to: "/capability-query", label: "Open Capability Query" },
    provenance: prov("region.headcount", "Capability count", all.sources.length ? all.sources : ["Practitioner", "Profile"], query.dims.map((d) => `${d.kind}: ${d.value}`), all.method.join(" ") || "Counts people meeting every dimension; strict counts only certified or manager-validated evidence."),
  };
}

function availability(q: string, persona: PersonaId): RoutedAnswer | null {
  if (!/\b(available|availability|free|next free|roll(s|ing)? off)\b/i.test(q)) return null;
  const lower = q.toLowerCase();
  const named = practitioners.find((p) => lower.includes(p.name.toLowerCase()));
  const self = /\b(i|me|my)\b/i.test(q) && persona === "practitioner" ? getSelf() : undefined;
  const p = named ?? self;
  if (!p) return null;
  if (!canViewRfpName(p.capability,persona)) return null;
  const f = getAvailabilityForecast(p.id);
  const firstFree = f.find((w) => w.availablePct >= 50 && !w.onLeave);
  const free13 = f.slice(0, 13).reduce((s, w) => s + (w.availablePct / 100) * 5, 0);
  return {
    intent: "availability",
    text: firstFree
      ? `${p.name} is next at least 50% free from ${firstFree.label} (${firstFree.availablePct}% free, ${firstFree.confidence.toLowerCase()} confidence).`
      : `${p.name} is not 50% free at any point in the next 52 weeks.`,
    numbers: [
      { label: "Free days, next 13 weeks", value: `${Math.round(free13)}` },
      { label: "Booked this week", value: `${f[0]?.allocatedPct ?? 0}%` },
    ],
    link: { to: "/people/$id", label: `Open ${p.name}'s profile`, params: { id: p.id } },
    provenance: explain("availability.forecast"),
  };
}

function utilisation(q: string, persona: PersonaId): RoutedAnswer | null {
  if (!/\b(utili[sz]ation|utili[sz]ed|chargeab|capacity)\b/i.test(q)) return null;
  const c = countryIn(q);
  if ((persona === "regional-managing-partner" && !c) || (c && c !== "Singapore")) {
    const rows = getCountryComparison();
    const row = c ? rows.find((r) => r.country === c) : undefined;
    if (c && !row) return null;
    const lowest = [...rows].sort((a, b) => a.utilisationPct - b.utilisationPct)[0]!;
    return {
      intent: "utilisation",
      text: row
        ? `${row.country} utilisation is ${row.utilisationPct}% over the next 13 weeks (status: ${row.status}).`
        : `Across Core AP, ${lowest.country} is lowest at ${lowest.utilisationPct}%. ${rows.map((r) => `${r.country} ${r.utilisationPct}%`).join(", ")}.`,
      numbers: (row ? [row] : rows).map((r) => ({ label: r.country, value: `${r.utilisationPct}%` })),
      link: { to: "/", label: "Open regional dashboard" },
      provenance: explain("region.utilisation"),
    };
  }
  const pts = getUtilisationByWeek();
  const peak = [...pts].sort((a, b) => b.utilisationPct - a.utilisationPct)[0]!;
  const low = [...pts].sort((a, b) => a.utilisationPct - b.utilisationPct)[0]!;
  const overall = getOverallUtilisation();
  return {
    intent: "utilisation",
    text: `Singapore utilisation averages ${overall}% over the next 13 weeks against a 75% target. Peak ${peak.utilisationPct}% in ${peak.label}; lowest ${low.utilisationPct}% in ${low.label}.`,
    numbers: [
      { label: "13-week average", value: `${overall}%` },
      { label: "Target", value: "75%" },
      { label: `Peak (${peak.label})`, value: `${peak.utilisationPct}%` },
      { label: `Lowest (${low.label})`, value: `${low.utilisationPct}%` },
    ],
    link: { to: "/capacity", label: "Open Capacity" },
    provenance: explain("practice.utilisation"),
  };
}

function talent(q: string, persona: PersonaId): RoutedAnswer | null {
  if (!/\b(who|find|anyone|people|someone|bench|search|available|rfp)\b/i.test(q)) return null;
  const { filters, notes } = parseTalentQuery(q);
  const used = Object.entries(filters).filter(([k, v]) => k !== "text" && JSON.stringify(v) !== JSON.stringify((EMPTY_FILTERS as unknown as Record<string, unknown>)[k]));
  if (!used.length) return null;
  const r = runTalentSearch(filters);
  const total = TOTAL_MATCHES(r);
  const top = r.results.filter(t=>canViewRfpName(t.practitioner.capability,persona)).slice(0, 3);
  const countsOnly = persona === "regional-managing-partner" || (persona === 'pursuit-lead' && !top.length);
  if(persona==='pursuit-lead'&&top.length)auditRfpNames(top.map(t=>t.practitioner.id));
  const conversion = filters.dateWindow ? ` ${filters.dateWindow.source} → w/c ${filters.dateWindow.startDate} to w/c ${filters.dateWindow.endDate}, ${filters.forWeeks} weeks at ${filters.atPercent}%. Low confidence beyond confirmed bookings: pipeline and expected roll-offs only.` : '';
  const byCountry = Object.entries(r.summary.byCountry).sort((a, b) => b[1] - a[1]).slice(0, 3);
  return {
    intent: "talent",
    text: total === 0
      ? "Nobody matches those filters. Try loosening the skill, grade or availability."
      : countsOnly
        ? `${total} people match.${conversion} Counts by level: ${Object.entries(r.summary.byGrade).map(([k,n])=>`${k} ${n}`).join(', ')}. By Offering: ${Object.entries(r.summary.byCapability).map(([k,n])=>`${k} ${n}`).join(', ')}. Names need approved drill-down.`
        : `${total} people match.${conversion} Best fits: ${top.map((t) => `${t.practitioner.name} (${t.practitioner.grade}, ${t.availabilityGroup}, ${t.confidence} confidence): ${t.why}`).join("; ")}.`,
    numbers: [
      { label: "Matches", value: `${total}` },
      ...Object.entries(r.summary.byGroup).map(([label,n])=>({label,value:String(n)})),
      { label: "Filtered out (independence)", value: `${r.filteredOut.length}` },
      ...byCountry.map(([c, n]) => ({ label: c, value: `${n}` })),
    ],
    link: { to: "/talent-search", label: "Open Talent Search", search: {q} },
    talentFilters: filters,
    provenance: prov("practice.bench", "Talent search matches", ["Practitioner", "Profile", "Allocation", "Independence register"], notes.length ? notes : used.map(([k]) => k), "parseTalentQuery() turns the question into filters; runTalentSearch() keeps people meeting every filter and ranks by the visible fit factors."),
  };
}

const ROUTES = [scenario, capability, availability, utilisation, talent];

export function routeQuestion(question: string, persona: PersonaId): RoutedAnswer | null {
  if(parseRelativeWindow(question)&&/available|availability|rfp|people|who|find/i.test(question))return talent(question,persona);
  if(persona==='partner'){
    if(!/bench|available|offering|people|bid|pursuit|approval/i.test(question))return null;
    const m=partnerMetrics();return {intent:'availability',text:`${PARTNER.offering}: ${m.people} people, ${m.benchNow} on bench now, ${m.benchNext} average weekly bench people over the next two weeks. ${m.pending} pursuit-support requests await owning RM approval.`,numbers:[{label:'Bench now',value:String(m.benchNow)},{label:'Next 2 weeks',value:String(m.benchNext)}],link:{to:'/dashboard',label:'Open My Pods'},provenance:prov('practice.bench','Offering bench',['Practitioner','Allocation'],['Singapore','Finance Transformation'],'Shared weeklyAvailability and bench selectors; only approved pursuit support consumes capacity.')};
  }
  for (const r of ROUTES) {
    const a = r(question, persona);
    if (a) return a;
  }
  return null;
}
