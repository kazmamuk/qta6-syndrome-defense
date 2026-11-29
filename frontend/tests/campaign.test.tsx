// The campaign: menu → map → district mission, district locks, stars saved in this browser, and the Codex link.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import App from "../src/App";
import { CAMPAIGN_KEY, isOpen, loadCampaign, nextRegion, totalStars, emptyCampaign, NavProvider, useNav, type Screen } from "../src/nav";
import { MISSIONS, REGION_ORDER, starsFor, type RegionId } from "../src/defense/campaign";
import { buy, newGame, sell, type DefenseState } from "../src/defense/game";
import { Shop } from "../src/screens/defense/Items";
import { CampaignResult } from "../src/screens/defense/Campaign";
import { MapScreen } from "../src/screens/MapScreen";
import { SettingsProvider } from "../src/settings";
import { newTools } from "../src/content/items";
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

const unlockAll = (storySeen: Partial<Record<RegionId, boolean>> = {}) => localStorage.setItem(CAMPAIGN_KEY, JSON.stringify({
  regions: { academy: { stars: 3, best: 1 }, neon_labs: { stars: 2, best: 1 }, sunset_bay: { stars: 1, best: 1 }, quantum_core: { stars: 3, best: 1 }, circuit_harbor: { stars: 3, best: 1 } }, storySeen,
}));

describe("campaign polish", () => {
  beforeEach(() => localStorage.clear());

  it("every district adds at least one new tool", () => {
    for (const id of REGION_ORDER) expect(newTools(id).length, id).toBeGreaterThan(0);
    expect(newTools("neon_labs")).toEqual(["sentinel", "discard"]);
  });

  it("the briefing is shown on the first visit, then the Academy help; it is remembered", async () => {
    render(<App skipIntro />);
    fireEvent.click(screen.getByRole("button", { name: /Play campaign/ }));
    fireEvent.click(screen.getByRole("button", { name: /Start mission/ }));
    expect(await screen.findByRole("heading", { name: "Mission briefing" }, { timeout: 10000 })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Let's go" })).toBeNull(); // the help panel waits for the briefing
    fireEvent.click(screen.getByRole("button", { name: /Got it/ }));
    expect(screen.queryByRole("heading", { name: "Mission briefing" })).toBeNull();
    expect(screen.getByRole("button", { name: "Let's go" })).toBeTruthy();
    expect(loadCampaign(localStorage).storySeen.academy).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: /← Map/ }));
    fireEvent.click(screen.getByRole("button", { name: /Start mission/ }));
    expect(await screen.findByRole("button", { name: "Let's go" }, { timeout: 10000 })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Mission briefing" })).toBeNull();
  });

  it("a won mission offers the next district, which opens the map with it selected", () => {
    let screenNow: Screen | null = null;
    const Probe = () => { screenNow = useNav().screen; return null; };
    const won: DefenseState = { ...newGame(1, "normal", "academy"), phase: "won" };
    render(<SettingsProvider><NavProvider initial={{ kind: "play", mission: "academy" }}><CampaignResult region="academy" s={won} onRetry={() => undefined} /><Probe /></NavProvider></SettingsProvider>);
    expect(screen.getByLabelText("3 of 3 stars")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Next district: Neon Labs/ }));
    expect(screenNow).toEqual({ kind: "map", focus: "neon_labs" });
  });

  it("a lost mission offers Try again and Back to map, no next district", () => {
    const lost: DefenseState = { ...newGame(1, "normal", "academy"), phase: "over" };
    let retried = 0;
    render(<SettingsProvider><NavProvider><CampaignResult region="academy" s={lost} onRetry={() => retried++} /></NavProvider></SettingsProvider>);
    expect(screen.queryByRole("button", { name: /Next district/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Try again/ }));
    expect(retried).toBe(1);
    expect(screen.getByRole("button", { name: /Back to map/ })).toBeTruthy();
  });

  it("winning the last district shows the campaign-complete message", () => {
    const won: DefenseState = { ...newGame(1, "normal", "nexus_central"), phase: "won" };
    render(<SettingsProvider><NavProvider><CampaignResult region="nexus_central" s={won} onRetry={() => undefined} /></NavProvider></SettingsProvider>);
    expect(screen.getByText("Campaign complete!")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Next district/ })).toBeNull();
  });

  it("the map opens on the district it is asked to focus", () => {
    unlockAll();
    render(<SettingsProvider><NavProvider initial={{ kind: "map", focus: "sunset_bay" }}><MapScreen /></NavProvider></SettingsProvider>);
    expect(screen.getByRole("tab", { name: /Sunset Bay/ }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("complementary", { name: "Sunset Bay mission" })).toBeTruthy();
  });

  it("shop: buy and sell through the cards and the bag", () => {
    function Harness() {
      const [s, setS] = useState(() => newGame(1, "normal", "neon_labs")); // 30 credits, bag: sentinel + discard
      return <Shop s={s} onBuy={(it) => setS((c) => buy(c, it))} onSell={(k) => setS((c) => sell(c, k))} />;
    }
    render(<Harness />);
    const credits = () => screen.getByText(/You have/).textContent;
    expect(credits()).toMatch(/30/);
    fireEvent.click(screen.getByRole("button", { name: /Buy · 20: Decoder hint/ }));
    expect(credits()).toMatch(/10/);
    const bag = screen.getByRole("group", { name: "Your bag" });
    expect(within(bag).getByText("Hint")).toBeTruthy();
    // bag full: every buy button is disabled, with a reason
    expect((screen.getByRole("button", { name: /Buy · 30: Sentinel/ }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getAllByText("Bag full").length).toBeGreaterThan(0);
    fireEvent.click(within(bag).getByRole("button", { name: /Sell \+15: Sentinel/ }));
    expect(credits()).toMatch(/25/);
    expect(within(bag).queryByText("Sentinel")).toBeNull();
    expect((screen.getByRole("button", { name: /Buy · 20: Decoder hint/ }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("inventory: key 1 arms the sentinel, Esc cancels, key 2 uses Discard & retry", async () => {
    unlockAll({ neon_labs: true });
    render(<App skipIntro />);
    fireEvent.click(screen.getByRole("button", { name: /Continue campaign|Play campaign/ }));
    fireEvent.click(screen.getByRole("tab", { name: /Neon Labs/ }));
    fireEvent.click(screen.getByRole("button", { name: /Play again/ }));
    fireEvent.click(await screen.findByRole("button", { name: /d = 3/ }, { timeout: 10000 }));
    const inv = screen.getByRole("group", { name: /Your tools/ });
    expect(within(inv).getByRole("button", { name: /^1 \S+ Sentinel/ })).toBeTruthy();
    act(() => { fireEvent.keyDown(window, { key: "1" }); });
    expect(screen.getByText(/Click a qubit to place the sentinel/)).toBeTruthy();
    expect(within(inv).getByRole("button", { name: /^1 \S+ Sentinel/ }).getAttribute("aria-pressed")).toBe("true");
    act(() => { fireEvent.keyDown(window, { key: "Escape" }); });
    expect(screen.queryByText(/Click a qubit to place the sentinel/)).toBeNull();
    // some tools need one round of play first: wait for the clock to tick once
    await waitFor(() => expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).not.toBe("0"), { timeout: 5000 });
    act(() => { fireEvent.keyDown(window, { key: "2" }); });
    expect(within(inv).queryByRole("button", { name: /Discard/ })).toBeNull();
    expect(within(inv).getByLabelText("Slot 2: empty")).toBeTruthy();
  });
});
