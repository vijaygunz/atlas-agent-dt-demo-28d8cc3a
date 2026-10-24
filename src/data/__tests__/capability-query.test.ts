import { describe, expect, it } from "vitest";

import { drillToNames, parseCapabilityQuery, runCapabilityQuery } from "../capability-query";

const EX = "How many people do we have with AMS experience, integration management and platform management across SEA, split by country and grade, and how many are available from March?";

describe("capability query", () => {
  it("parses the example into three capabilities, SEA and a March window", () => {
    const { query } = parseCapabilityQuery(EX);
    expect(query.dims.map((d) => d.value)).toEqual(["Application Management Services", "Integration", "Platform Engineering"]);
    expect(query.scope.countries).not.toContain("Australia");
    expect(query.scope.window).not.toBeNull();
  });
  it("strict never exceeds broad", () => {
    const { query } = parseCapabilityQuery(EX);
    const s = runCapabilityQuery(query, true, false);
    const b = runCapabilityQuery(query, false, false);
    s.rows.forEach((r, i) => expect(r.total.count).toBeLessThanOrEqual(b.rows[i]!.total.count));
    expect(b.rows[0]!.total.count).toBeGreaterThan(0);
  });
  it("hides names without approval", () => {
    const { query } = parseCapabilityQuery(EX);
    const cell = runCapabilityQuery(query, false, false).rows[0]!.total;
    expect(drillToNames(cell, ["Application Management Services"], "PU-001")).toBeNull();
  });
});
