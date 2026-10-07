/**
 * Clearance display policy: raw clearance levels (practitioner held or client
 * required) are NEVER rendered. Screens only show a computed yes/no eligibility
 * signal for a specific practitioner/requirement pairing. Matching logic still
 * uses the underlying levels.
 */
import type { Clearance } from "./types";

export const CLEARANCE_RANK: Record<Clearance, number> = { None: 0, Baseline: 1, Secret: 2 };

export function meetsClearance(held: Clearance, required: Clearance): boolean {
  return CLEARANCE_RANK[held] >= CLEARANCE_RANK[required];
}

export const CLEARANCE_MEETS = "Meets clearance requirement";
export const CLEARANCE_FAILS = "Does not meet clearance requirement";

export function clearanceSignal(held: Clearance, required: Clearance): string {
  return meetsClearance(held, required) ? CLEARANCE_MEETS : CLEARANCE_FAILS;
}

export const CLEARANCE_DISCLAIMER =
  "Clearance eligibility shown here is indicative; verification happens through official channels.";

/** Neutral labels for the requirement input on request forms (never the level name). */
export const CLEARANCE_REQUIREMENT_LABEL: Record<Clearance, string> = {
  None: "No requirement",
  Baseline: "Requirement tier 1",
  Secret: "Requirement tier 2",
};
