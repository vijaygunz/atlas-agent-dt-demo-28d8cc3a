import { describe, expect, it } from "vitest";
import "../firm-pool";
import { COVERAGE_MIN_FTE, getServiceTowers, towerDemand, whatIfImpact, raiseChangeProposal, getForecastAccuracy } from "../operate";
import { allocations, engagements } from "../seed";

const e = engagements.find((x) => x.id === "E-005")!;
describe("operate demand model", () => {
  it("required = run + change + coverage uplift, never below the coverage minimum", () => {
    for (const t of getServiceTowers(e)) for (const w of towerDemand(e, t)) {
      expect(w.requiredFte).toBeGreaterThanOrEqual(COVERAGE_MIN_FTE[t.coverage] - 0.05);
      expect(Math.abs(w.requiredFte - (w.baselineFte + w.changeFte + w.coverageUpliftFte))).toBeLessThan(0.15);
      expect(w.gapFte).toBeCloseTo(w.requiredFte - w.bookedFte, 0);
    }
  });
  it("24x7 towers need at least a 4 FTE rota", () => expect(COVERAGE_MIN_FTE["24x7"]).toBe(4));
  it("more tickets means more FTE; proposals never change allocations", () => {
    expect(whatIfImpact(e, { ticketDeltaPct: 30 }).deltaFte).toBeGreaterThan(0);
    const n = allocations.length;
    raiseChangeProposal(e, { ticketDeltaPct: 30 }, "test");
    expect(allocations.length).toBe(n);
  });
  it("operate model beats booked = need in the backtest", () => {
    const a = getForecastAccuracy();
    expect(a.modelMape).toBeLessThan(a.oldMape);
  });
});
