import { describe, expect, it } from "vitest";

import { canSeeRestricted } from "../people-page";
import { COACH_NAME, coachProfile, getCoacheeCards, getCoachPractitioners } from "../coach";
import { getProfile } from "../profile";
import { DEMO_PERSONAS } from "../session";

describe("coach persona", () => {
  it("has 8 coachees of mixed grades and capabilities", () => {
    const ps = getCoachPractitioners();
    expect(ps).toHaveLength(8);
    expect(new Set(ps.map((p) => p.grade)).size).toBeGreaterThanOrEqual(5);
    expect(new Set(ps.map((p) => p.capability)).size).toBeGreaterThanOrEqual(4);
  });
  it("sees interests even when not shared with staffing", () => {
    for (const p of getCoachPractitioners()) {
      expect(coachProfile(p.id)!.interests).not.toBeNull();
      expect(getProfile(p.id, COACH_NAME)!.interests).not.toBeNull();
    }
  });
  it("cannot see performance rating or compensation band", () => {
    expect(canSeeRestricted(DEMO_PERSONAS.find((x) => x.id === "coach")!)).toBe(false);
  });
  it("prints", () => {
    console.log(getCoacheeCards().map((c) => `${c.practitioner.grade} ${c.practitioner.capability} ${c.flags.join(",")} bench${c.benchDaysQuarter} share${coachProfile(c.practitioner.id)!.interests!.shareWithStaffing}`).join("\n"));
  });
});
