import { describe, expect, it } from "vitest";
import { parseMentions } from "../collab";
import { IN_PLATFORM_TARGET } from "../collab-steps";

describe("collaboration", () => {
  it("@mentions resolve to personas by first name", () => {
    expect(parseMentions("@Kevin and @lisa please check")).toEqual(expect.arrayContaining(["practice-manager", "resource-manager"]));
    expect(parseMentions("no mentions")).toEqual([]);
  });
  it("in-platform target is 90%", () => expect(IN_PLATFORM_TARGET).toBe(90));
});
