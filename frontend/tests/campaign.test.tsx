// The campaign: menu → map → district mission, district locks, stars saved in this browser, and the Codex link.
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import App from "../src/App";
import { CAMPAIGN_KEY, isOpen, loadCampaign, nextRegion, totalStars, emptyCampaign } from "../src/nav";
import { MISSIONS, REGION_ORDER, starsFor } from "../src/defense/campaign";
import { WARM_TIMEOUT_MS, warmLazyModules } from "./warm";
beforeAll(async () => { await warmLazyModules(); }, WARM_TIMEOUT_MS);

describe("campaign progress", () => {
  beforeEach(() => localStorage.clear());
  it("districts open in order, one star opens the next one", () => {
    const p = emptyCampaign();
    expect(isOpen(p, "academy")).toBe(true);
    expect(isOpen(p, "neon_labs")).toBe(false);
    p.regions.academy = { stars: 1, best: 100 };
    expect(isOpen(p, "neon_labs")).toBe(true);
    expect(nextRegion(p)).toBe("neon_labs");
    expect(totalStars(p)).toBe(1);
  });
  it("a corrupted save is ignored, values are clamped", () => {
    localStorage.setItem(CAMPAIGN_KEY, "{not json");
    expect(loadCampaign(localStorage)).toEqual(emptyCampaign());
    localStorage.setItem(CAMPAIGN_KEY, JSON.stringify({ regions: { academy: { stars: 9, best: -5 }, bogus: { stars: 3, best: 1 } } }));
    expect(loadCampaign(localStorage).regions).toEqual({ academy: { stars: 3, best: 0 } });
  });
  it("stars: 3 with no heart lost, 2 with one, 1 otherwise, 0 when lost", () => {
    expect([starsFor(true, 0), starsFor(true, 1), starsFor(true, 4), starsFor(false, 0)]).toEqual([3, 2, 1, 0]);
  });
  it("every district adds something and the missions get harder", () => {
    expect(REGION_ORDER).toHaveLength(6);
    for (const id of REGION_ORDER) expect(MISSIONS[id].waves.length).toBeGreaterThanOrEqual(2);
    expect(MISSIONS.sunset_bay.readout).toBeGreaterThan(0);
    expect(MISSIONS.circuit_harbor.cosmic).toBeGreaterThan(0);
    expect(MISSIONS.circuit_harbor.hot).toBeGreaterThan(0);
    expect(MISSIONS.nexus_central.leak).toBeGreaterThan(0);
    expect(MISSIONS.neon_labs.shop).toEqual(expect.arrayContaining(["sentinel", "discard"]));
  });
});

describe("campaign screens", () => {
  beforeEach(() => localStorage.clear());
  it("menu → map → Academy mission, locked districts say what opens them", async () => {
    render(<App skipIntro />);
    expect(screen.queryByRole("button", { name: /Sandbox/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Play campaign/ }));
    expect(screen.getByRole("heading", { name: "Quantum City" })).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: /Neon Labs/ }));
    expect(screen.getByText(/Finish Quantum Academy to open this district/)).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: /Quantum Academy/ }));
    fireEvent.click(screen.getByRole("button", { name: /Start mission/ }));
    expect(await screen.findByRole("heading", { name: "Quantum Academy" }, { timeout: 10000 })).toBeTruthy();
  });
  it("Endless mode opens the arcade game", async () => {
    render(<App skipIntro />);
    fireEvent.click(screen.getByRole("button", { name: /Endless mode/ }));
    expect(await screen.findByRole("heading", { name: "Syndrome Defense" }, { timeout: 10000 })).toBeTruthy();
  });
  it("Codex shows the Union-Find section with a play button", () => {
    render(<App skipIntro />);
    fireEvent.click(screen.getAllByRole("button", { name: /Codex/ })[0]);
    expect(screen.getByText("Union-Find decoder and Syndrome Defense")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Play Syndrome Defense/ })).toBeTruthy();
  });
});
