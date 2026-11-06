import {canSeeField,roleForPersona} from './admin-policy';
import { demoCoacheeMove } from "./demo-path";
/**
 * Practitioner Profile page support: persona clearance, view logging and
 * "good next moves". Composes existing profile, demand and pursuit data.
 */
import { weeks } from "./calendar";
import { canSeeSensitive, type AuditPersona } from "./audit";
import { getProfile } from "./profile";
import { pursuits } from "./pursuits";
import { getOpenDemand } from "./resource-manager";
import { auditEvents } from "./seed";
import type { DemoPersona } from "./session";
import { GRADES } from "./types";

export function auditPersonaFor(persona: DemoPersona | null): AuditPersona {
  if (persona?.id === "practice-manager") return "Practice Manager";
  if (persona?.id === "regional-managing-partner") return "Regional Managing Partner";
  return "Project Manager";
}

/** Restricted fields follow the existing audit-trail clearance rule. */
export function canSeeRestricted(persona: DemoPersona | null): boolean {
  return canSeeField('leaving date',roleForPersona(persona));
}

export const VIEW_REASONS: Record<string, string> = {
  bench: "Reviewing bench availability",
  shortlist: "Assessing a shortlist candidate",
  approval: "Checking an approval or booking",
  audit: "Following up an audit entry",
  schedule: "Scheduling and resourcing",
  engagement: "Reviewing the engagement team",
  rolefill: "Filling an open role",
  talent: "Talent search result",
  direct: "Direct profile lookup",
};

const logged = new Set<string>();

/** One audit event per profile view (deduplicated per page mount key). */
export function logProfileView(practitionerId: string, persona: DemoPersona | null, from: string, mountKey: string) {
  if (logged.has(mountKey)) return;
  logged.add(mountKey);
  const reason = VIEW_REASONS[from] ?? VIEW_REASONS["direct"]!;
  auditEvents.push({
    id: `aud-profile-${practitionerId}-${Date.now()}`,
    timestamp: new Date().toISOString(),
    agent: persona ? `${persona.name} (${persona.role})` : "Unknown persona",
    action: `Viewed practitioner profile ${practitionerId}`,
    dataAccessed: [`practitioner:${practitionerId}`, "profile.skills", "profile.availability", "profile.projectHistory"],
    outcome: `Reason: ${reason}. Restricted fields ${canSeeRestricted(persona) ? "visible" : "masked"}.`,
    humanOverride: false,
  });
}

export interface NextMove {
  kind: "Open role" | "Pursuit";
  title: string;
  client: string;
  detail: string;
  reason: string;
  score: number;
}

/** Up to 3 open roles or pursuits matching both skills and interests. */
export function getNextMoves(id: string): NextMove[] {
  const prof = getProfile(id, "__system__");
  if (!prof) return [];
  const p = prof.practitioner;
  const raw = getProfile(id, p.careerCoach)!.interests;
  const grow = raw?.skillsToGrow ?? [];
  const inds = raw?.preferredIndustries ?? [p.industry];
  const out: NextMove[] = [];
  const demo = demoCoacheeMove(p, raw);
  if (demo) out.push(demo);

  getOpenDemand().forEach((d) => {
    if (Math.abs(GRADES.indexOf(p.grade) - GRADES.indexOf(d.grade)) > 1) return;
    const have = d.skills.filter((s) => p.skills.includes(s));
    const stretch = d.skills.filter((s) => grow.includes(s));
    const sameSet = d.skillSet === p.skillSet;
    const indMatch = inds.includes(d.opportunity.industry);
    if (!(have.length || sameSet) || !(indMatch || stretch.length)) return;
    const bits = [
      have.length ? `uses ${have.join(", ")} you already have` : `fits your ${p.skillSet} skill set`,
      indMatch ? `is in ${d.opportunity.industry}, an industry you want` : `lets you grow ${stretch.join(", ")}`,
    ];
    out.push({
      kind: "Open role",
      title: `${d.grade} ${d.skillSet} — ${d.opportunity.name}`,
      client: d.opportunity.client,
      detail: `Starts ${weeks[d.startWeek]?.label ?? `week ${d.startWeek + 1}`} · ${d.opportunity.country}`,
      reason: `This role ${bits.join(" and ")}.`,
      score: have.length * 2 + (sameSet ? 1 : 0) + (indMatch ? 2 : 0) + stretch.length * 2 + (d.opportunity.country === p.country ? 1 : 0),
    });
  });

  pursuits.filter((x) => !["Won", "Lost"].includes(x.stage)).forEach((x) => {
    const q = x.capabilityQueries;
    const capMatch = q.includes(p.capability);
    const skillMatch = q.filter((s) => p.skills.includes(s));
    const growMatch = q.filter((s) => grow.includes(s));
    if (!(capMatch || skillMatch.length) ) return;
    out.push({
      kind: "Pursuit",
      title: x.name,
      client: x.client,
      detail: `${x.stage} · submission ${x.submissionDate} · ${x.country}`,
      reason: `The bid team needs ${q.join(", ")}${skillMatch.length ? `, and you bring ${skillMatch.join(", ")}` : ` from your ${p.capability} practice`}${growMatch.length ? `; it also builds ${growMatch.join(", ")}, which you want to grow` : ""}.`,
      score: (capMatch ? 2 : 0) + skillMatch.length * 2 + growMatch.length * 2 + (x.country === p.country ? 1 : 0),
    });
  });

  return out.sort((a, b) => b.score - a.score).slice(0, 3);
}
