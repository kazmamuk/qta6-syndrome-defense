import { describe, expect, it } from "vitest";
import { CAST, DISTRICT_ART, WORLD } from "../src/content/narrative";
import { REGION_TEXT } from "../src/content/regions";
import { REGION_ORDER } from "../src/defense/campaign";

describe("campaign content", () => {
  it("six districts, each with a story, one new idea, a real-world line and a known speaker", () => {
    expect(Object.keys(REGION_TEXT).sort()).toEqual([...REGION_ORDER].sort());
    expect(Object.keys(DISTRICT_ART).sort()).toEqual([...REGION_ORDER].sort());
    for (const id of REGION_ORDER) {
      const t = REGION_TEXT[id];
      for (const k of ["story", "newIdea", "real", "win"] as const) expect(t[k].length, `${id}.${k}`).toBeGreaterThan(20);
      expect(CAST[t.speaker], `${id} speaker`).toBeTruthy();
    }
  });
  it("detection, mitigation and correction each have their own district", () => {
    const pillars = REGION_ORDER.map((id) => REGION_TEXT[id].pillar);
    expect(pillars).toEqual(expect.arrayContaining(["detection", "mitigation", "correction"]));
  });
  it("states that the setting is fiction and claims no real device behaviour", () => {
    expect(WORLD.disclaimer).toMatch(/science fiction/);
    const all = Object.values(REGION_TEXT).flatMap((t) => [t.story, t.newIdea, t.real, t.win]).join(" ");
    expect(all).not.toMatch(/IBM|IQM|Rockstar|Grand Theft|Vice City/i);
  });
});
