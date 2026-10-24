import { describe, expect, it } from "vitest";
import { getEmEngagements, getStaffingRisks, getSkillCollisions, getEmKpis, getPortfolioLines, getEmApprovals, decideEmApproval } from "../em";

describe("engagement manager portfolio", () => {
  it("covers the five named clients", () => {
    expect(getEmEngagements().map((e) => e.client).sort()).toEqual(["Bank A", "Insurer D", "Retailer E", "Statutory Board B", "Telco C"]);
  });
  it("mixes project and operate delivery", () => {
    const m = new Set(getEmEngagements().map((e) => e.deliveryModel));
    expect(m.has("project") && m.has("operate")).toBe(true);
  });
  it("flags Telco C single SAP PI cover", () => {
    expect(getStaffingRisks().some((r) => r.title.includes("Telco C") && r.title.includes("single person covering SAP PI"))).toBe(true);
  });
  it("flags Insurer D margin floor on the Senior Manager", () => {
    expect(getStaffingRisks().some((r) => r.title === "Insurer D margin falls below floor if the requested Senior Manager is confirmed")).toBe(true);
  });
  it("finds a scarce-skill collision", () => {
    expect(getSkillCollisions().length).toBeGreaterThan(0);
  });
  it("only allows deciding in-authority items with rationale", () => {
    const a = getEmApprovals().find((x) => x.authority === "em")!;
    expect(decideEmApproval(a.id, "approved", "")).toBe(false);
  });
  it("prints", () => {
    console.log(JSON.stringify(getEmKpis()), getPortfolioLines().map((l) => `${l.engagement.client} ${l.engagement.deliveryModel} team${l.teamSize} ${JSON.stringify(l.rag)} ${l.projectedMarginPct}/${l.floorPct}`).join("\n"), getStaffingRisks().map((r) => r.title).join("\n"));
  });
});
