import { describe, expect, it } from "vitest";

import { parseTalentQuery, runTalentSearch, SEA, EMPTY_FILTERS } from "../talent-search";
import { independenceFlags } from "../seed";
import { buildShortlist } from "../shortlist";
import { defaultDraft } from "../request";

describe("talent search", () => {
  it("parses the example sentence into chips", () => {
    const { filters } = parseTalentQuery("Integration architects with MuleSoft and banking experience, available from January, based in SEA, open to Singapore secondment");
    expect(filters.skills).toContain("MuleSoft");
    expect(filters.industry).toBe("Banking");
    expect(filters.homeCountries).toEqual(SEA);
    expect(filters.openToSecondment).toBe(true);
    expect(filters.availableFromWeek).not.toBeNull();
  });
  it("reads 'certified or manager-validated only'", () => {
    expect(parseTalentQuery("python, certified or manager-validated only").filters.evidence).toEqual(["certified", "manager-validated"]);
  });
  it("excludes independence-conflicted people for the selected client", () => {
    const flag = independenceFlags.find((f) => f.status === "red")!;
    const r = runTalentSearch({ ...EMPTY_FILTERS, client: flag.client }, undefined, 2000);
    expect(r.results.some((x) => x.practitioner.id === flag.practitionerId)).toBe(false);
    expect(r.filteredOut.some((x) => x.practitioner.id === flag.practitionerId)).toBe(true);
  });
  it("shortlist shows project experience and interest alignment factors", () => {
    const c = buildShortlist({ ...defaultDraft(), id: "t", createdAt: "" } as never).candidates[0]!;
    expect(c.factors.map((f) => f.label)).toEqual(expect.arrayContaining(["Project experience", "Interest alignment"]));
  });
});
