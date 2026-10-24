import { describe, expect, it } from "vitest";
import { STAGE_PROBABILITY, setHold, setPursuitStage, teamFor, pursuitHoldsFor, pmNotifications } from "../pursuit-holds";
import { pursuits } from "../pursuits";
import { allocations, approvals } from "../seed";

describe("pursuit holds", () => {
  it("hold probability comes from stage", () => {
    expect(STAGE_PROBABILITY).toMatchObject({ Qualify: 20, Respond: 40, Orals: 60, Won: 100, Lost: 0 });
  });
  it("a hold is not a booking and Won raises allocation requests only", () => {
    const p = pursuits.find((x) => x.id === "PU-004")!;
    const before = allocations.length;
    setHold(p.id, "P-002", true);
    expect(pursuitHoldsFor("P-002")[0]?.probability).toBe(40);
    expect(allocations.length).toBe(before);
    const n = approvals.length;
    setPursuitStage(p, "Won");
    expect(approvals.length).toBe(n + teamFor(p.id).length);
    expect(allocations.length).toBe(before);
  });
  it("Lost releases holds and notifies Practice Managers", () => {
    const p = pursuits.find((x) => x.id === "PU-009")!;
    setHold(p.id, "P-061", true);
    setPursuitStage(p, "Lost");
    expect(pursuitHoldsFor("P-061")).toHaveLength(0);
    expect(pmNotifications.all()[0]?.pursuitId).toBe("PU-009");
  });
});
