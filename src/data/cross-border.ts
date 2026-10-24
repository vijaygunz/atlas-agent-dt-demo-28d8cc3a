/**
 * Cross-border brokering: when a request can't be filled locally, search the SEA
 * member firms and show the compliance checks each candidate would need.
 * Checks are deterministic rules; the home-country sync is a mock status only.
 */
import { createLocalList } from "./local-store";
import { allocations, countryProfiles, engagements, independenceFlags, practitioners } from "./seed";
import type { ResourceRequest } from "./request";
import { GRADES, type Practitioner } from "./types";

export const SEA_MEMBER_FIRMS = ["Malaysia", "Indonesia", "Thailand", "Vietnam", "Philippines"] as const;
/** Fewer than this many local candidates counts as "cannot be filled locally". */
export const LOCAL_FILL_MIN = 3;
/** Singapore tax residency threshold (days physically present in a calendar year). */
export const TAX_RESIDENCY_DAYS = 183;

export type CheckState = "pass" | "watch" | "fail";
export interface ComplianceCheck { id: "secondment" | "tax" | "consent" | "data"; label: string; state: CheckState; detail: string }
export interface CrossBorderCandidate {
  practitioner: Practitioner;
  freePct: number;
  matchedSkills: string[];
  checks: ComplianceCheck[];
  blocked: boolean;
}

const rank = (g: Practitioner["grade"]) => GRADES.indexOf(g);

function freePct(p: Practitioner, from: number, to: number): number {
  let worst = 100;
  for (let w = from; w <= to; w++) {
    const booked = allocations
      .filter((a) => a.practitionerId === p.id && w >= a.startWeek && w <= a.endWeek)
      .reduce((s, a) => s + a.percent, 0);
    worst = Math.min(worst, Math.max(0, 100 - booked));
  }
  return worst;
}

export function complianceChecks(p: Practitioner, req: ResourceRequest): ComplianceCheck[] {
  const eng = engagements.find((e) => e.client === req.client);
  const weeks = req.endWeek - req.startWeek + 1;
  const onsiteDays = req.onsiteDays * weeks;
  const checks: ComplianceCheck[] = [];
  checks.push(
    p.grade === "Analyst" && weeks > 12
      ? { id: "secondment", label: "Secondment policy", state: "watch", detail: `Analysts are limited to 12-week secondments; this request runs ${weeks} weeks.` }
      : { id: "secondment", label: "Secondment policy", state: "pass", detail: `${weeks}-week secondment is within ${p.homeCountry} member-firm policy for ${p.grade}.` },
  );
  checks.push({
    id: "tax",
    label: `Tax residency ${onsiteDays}d`,
    state: onsiteDays >= TAX_RESIDENCY_DAYS ? "fail" : onsiteDays >= 120 ? "watch" : "pass",
    detail: `${req.onsiteDays} on-site day(s) a week × ${weeks} weeks = ${onsiteDays} days in Singapore (threshold ${TAX_RESIDENCY_DAYS}).`,
  });
  checks.push(
    eng?.clientConstraints.namedTeam
      ? { id: "consent", label: "Client consent", state: "watch", detail: `${req.client} requires a named team: written consent needed for cross-border delivery.` }
      : { id: "consent", label: "Client consent", state: "pass", detail: `${req.client} contract allows cross-border delivery without named-team consent.` },
  );
  checks.push(
    eng?.clientConstraints.noOffshoreData
      ? req.onsiteDays >= 5
        ? { id: "data", label: "Offshore data", state: "watch", detail: "Client data must stay onshore; fully on-site delivery keeps it in Singapore." }
        : { id: "data", label: "Offshore data", state: "fail", detail: `Client data can't leave Singapore, but only ${req.onsiteDays} on-site day(s) a week are planned.` }
      : { id: "data", label: "Offshore data", state: "pass", detail: "No offshore data restriction on this client." },
  );
  return checks;
}

export function searchMemberFirms(req: ResourceRequest, limit = 8): CrossBorderCandidate[] {
  const target = rank(req.grade);
  const want = req.skills.map((s) => s.toLowerCase());
  return practitioners
    .filter((p) => (SEA_MEMBER_FIRMS as readonly string[]).includes(p.homeCountry))
    .filter((p) => Math.abs(rank(p.grade) - target) <= 1)
    .filter((p) => !independenceFlags.some((f) => f.practitionerId === p.id && f.client === req.client && f.status === "red"))
    .map((p) => {
      const matchedSkills = p.skills.filter((s) => want.includes(s.toLowerCase()));
      return { p, matchedSkills, free: freePct(p, req.startWeek, req.endWeek) };
    })
    .filter((x) => x.free >= Math.min(req.effortPct, 50) && (x.matchedSkills.length > 0 || x.p.capability === req.capability))
    .sort((a, b) => b.matchedSkills.length - a.matchedSkills.length || b.free - a.free || (a.p.grade === req.grade ? -1 : 1))
    .slice(0, limit)
    .map(({ p, matchedSkills, free }) => {
      const checks = complianceChecks(p, req);
      return { practitioner: p, freePct: free, matchedSkills, checks, blocked: checks.some((c) => c.state === "fail") };
    });
}

export const homeOfferingLead = (country: string) =>
  countryProfiles.find((c) => c.country === country)?.offeringLead ?? `${country} Offering Lead`;

/** Home-country system sync (mock). */
export interface SyncRecord { holdId: string; practitionerId: string; country: string; at: number }
export const syncRecords = createLocalList<SyncRecord>("atlas-cross-border-sync");
export const SYNC_DELAY_MS = 3000;

export function recordSync(holdId: string, p: Practitioner) {
  if (syncRecords.all().some((s) => s.holdId === holdId)) return;
  syncRecords.set([...syncRecords.all(), { holdId, practitionerId: p.id, country: p.homeCountry, at: Date.now() }]);
}

export function syncStatus(holdId: string, now = Date.now()): { country: string; state: "pending" | "synced" } | null {
  const r = syncRecords.all().find((s) => s.holdId === holdId);
  if (!r) return null;
  return { country: r.country, state: now - r.at >= SYNC_DELAY_MS ? "synced" : "pending" };
}

export const isCrossBorder = (p: Practitioner, hostCountry = "Singapore") => p.homeCountry !== hostCountry;
