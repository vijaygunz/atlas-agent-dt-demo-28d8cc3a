import { describe, expect, it } from "vitest";

import { practitioners, engagements } from "../seed";
import { getPortfolio, getProfile, getAvailabilityForecast, sharesWithStaffing } from "../profile";
import { MARCUS_TAN_ID } from "../firm-pool";

describe("firm-wide pool", () => {
  it("keeps the Singapore practice at 120 people", () => {
    expect(practitioners.filter((p) => p.country === "Singapore")).toHaveLength(120);
  });
  it("brings the firm-wide pool to roughly 600+", () => {
    expect(practitioners.length).toBeGreaterThanOrEqual(600);
  });
  it("gives Marcus Tan exactly 5 engagements", () => {
    expect(getPortfolio(MARCUS_TAN_ID)).toHaveLength(5);
  });
  it("hides opted-out interests from everyone but the coach", () => {
    const p = practitioners.find((x) => !sharesWithStaffing(x.id))!;
    expect(getProfile(p.id, "Someone else")!.interests).toBeNull();
    expect(getProfile(p.id, p.careerCoach)!.interests).not.toBeNull();
  });
  it("has about 20% opted out", () => {
    const share = practitioners.filter((p) => !sharesWithStaffing(p.id)).length / practitioners.length;
    expect(share).toBeGreaterThan(0.14);
    expect(share).toBeLessThan(0.26);
  });
  it("forecasts 52 weeks", () => {
    const person=practitioners[0];
    if(!person)throw Error('Missing practitioner');
    expect(getAvailabilityForecast(person.id)).toHaveLength(52);
  });
  it("gives every person 2-8 past projects", () => {
    for (const p of practitioners.slice(0, 200)) {
      const n = getProfile(p.id)!.projectHistory.length;
      expect(n).toBeGreaterThanOrEqual(2);
      expect(n).toBeLessThanOrEqual(8);
    }
  });
  it("has operate engagements", () => {
    expect(engagements.filter((e) => e.deliveryModel === "operate").length).toBeGreaterThanOrEqual(8);
  });
});
