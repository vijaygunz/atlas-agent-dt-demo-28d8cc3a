import { describe, expect, it } from "vitest";
import { complianceChecks, searchMemberFirms, SEA_MEMBER_FIRMS } from "../cross-border";
import { routeQuestion } from "../ask-router";
import { getHandoverItems, draftSections, handoverEngagements } from "../handover";
import { isRun } from "../operate";
import { practitioners } from "../seed";
import type { ResourceRequest } from "../request";

const req = (o: Partial<ResourceRequest> = {}): ResourceRequest => ({
  id: "r1", title: "t", client: "Bank A", capability: "AI & Data", grade: "Consultant", skills: ["Python"], clearance: "None",
  onsiteDays: 5, startWeek: 0, endWeek: 39, effortPct: 100, effortProfile: "Steady", requestedBy: "Susan", createdAt: 0, source: "Structured", ...o,
} as ResourceRequest);

describe("cross-border brokering", () => {
  const p = practitioners.find((x) => x.homeCountry === "Malaysia")!;
  it("fails tax residency at 183+ days in Singapore", () => {
    expect(complianceChecks(p, req({ onsiteDays: 5, endWeek: 39 })).find((c) => c.id === "tax")!.state).toBe("fail");
  });
  it("passes tax residency under 120 days", () => {
    expect(complianceChecks(p, req({ onsiteDays: 2, endWeek: 11 })).find((c) => c.id === "tax")!.state).toBe("pass");
  });
  it("only returns SEA member-firm people", () => {
    const r = searchMemberFirms(req({ endWeek: 11, onsiteDays: 2 }));
    expect(r.every((c) => (SEA_MEMBER_FIRMS as readonly string[]).includes(c.practitioner.homeCountry))).toBe(true);
  });
});

describe("handover", () => {
  it("operate engagements include supported applications and runbooks", () => {
    const e = handoverEngagements().find(isRun);
    if (!e) return;
    const item = getHandoverItems(e)[0]!;
    const s = draftSections(item);
    expect(s.applications.length).toBeGreaterThan(0);
    expect(s.runbooks.length).toBe(s.applications.length);
  });
});

describe("Ask Atlas routing", () => {
  it("routes utilisation questions to the deterministic selector", () => {
    expect(routeQuestion("What is our utilisation?", "practice-manager")?.intent).toBe("utilisation");
  });
  it("returns null for questions it cannot answer from data", () => {
    expect(routeQuestion("What's the weather tomorrow?", "practice-manager")).toBeNull();
  });
});
