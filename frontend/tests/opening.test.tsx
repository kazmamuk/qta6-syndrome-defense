// The opening sequence: the black studio screen, the four physicist posters, the four-segment loading bar, the real readiness check, immediate skip,
// reduced motion and the hand-off to the menu.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { BAR_SECONDS, OPENING_DURATION, REDUCED_CARD_S, STUDIO_REDUCED_S, STUDIO_SECONDS } from "../src/screens/Opening";
import { PHYSICISTS } from "../src/art/physicists";
import { DEFAULT_SETTINGS } from "../src/settings";
import { WARM_TIMEOUT_MS, warmLazyModules } from "./warm";

beforeAll(async () => { await warmLazyModules(); }, WARM_TIMEOUT_MS);
const data = JSON.parse(readFileSync(resolve(process.cwd(), "public/data/campaign.json"), "utf8"));
const dialog = () => screen.queryByRole("dialog", { name: /Opening sequence/ });
const poster = () => document.querySelector('.poster[data-state="active"]');
const bar = () => screen.getByRole("progressbar", { name: "Loading the game" });
const percent = () => Number(bar().getAttribute("aria-valuenow"));
// advances the fake clock in quarter-second acts: React batches every update inside one act, so a single long act would never re-render in between
const tick = async (seconds: number) => { for (let left = seconds; left > 1e-9; left -= 0.25) { const dt = Math.min(0.25, left); await act(async () => { await vi.advanceTimersByTimeAsync(dt * 1000); }); } };

beforeEach(() => {
  localStorage.clear(); sessionStorage.clear();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "requestAnimationFrame", "cancelAnimationFrame", "performance"] });
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); delete (window as unknown as { matchMedia?: unknown }).matchMedia; });

describe("opening: black screen, studio logo, then four posters", () => {
  it("starts with the studio screen: only the GTU QOS GAMES logo, no button, no menu, no loading bar", async () => {
    render(<App initialData={data} />);
    await tick(1);
    const d = dialog()!;
    expect(d).toHaveAttribute("data-scene", "studio");
    expect(d.querySelector(".studio svg[aria-label='GTU QOS GAMES presents']")).toBeInTheDocument();
    expect(within(d).queryAllByRole("button")).toHaveLength(0);
    expect(within(d).queryByRole("progressbar")).not.toBeInTheDocument();
    expect(document.querySelector("main")).toHaveAttribute("inert"); // the menu behind it is inert and not painted
  });

  it("the studio screen lasts 5 s (fade-in and fade-out included), then Bohr appears", async () => {
    render(<App initialData={data} />);
    await tick(STUDIO_SECONDS - 0.3); expect(dialog()).toHaveAttribute("data-scene", "studio");
    await tick(0.6); expect(dialog()).toHaveAttribute("data-scene", "bohr");
    expect(document.querySelector(".studio")).not.toBeInTheDocument();
  });

  it("shows Bohr, Feynman, Bell and Shor in order, each for one bar (about 2.7 s), with their titles", async () => {
    render(<App initialData={data} />);
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) {
      await tick(i === 0 ? STUDIO_SECONDS + 0.3 : BAR_SECONDS);
      const p = poster() as HTMLElement;
      seen.push(p.dataset.id!);
      expect(p).toHaveTextContent(PHYSICISTS[i].name); expect(p).toHaveTextContent(PHYSICISTS[i].subtitle);
    }
    expect(seen).toEqual(["bohr", "feynman", "bell", "shor"]);
  });

  it("holds each poster for a full bar: still Bohr just before 2.667 s into the posters, Feynman just after", async () => {
    render(<App initialData={data} />);
    await tick(STUDIO_SECONDS + 2.5); expect((poster() as HTMLElement).dataset.id).toBe("bohr");
    await tick(0.35); expect((poster() as HTMLElement).dataset.id).toBe("feynman");
  });

  it("goes to the playable main menu by itself after the last poster (once the game is ready), without a key press", async () => {
    render(<App initialData={data} />);
    await tick(OPENING_DURATION + 0.4);
    expect(dialog()).not.toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Main menu" })).toBeInTheDocument();
  });

  it("has the four posters' illustrations, typeset formulas and one small QTA6 logo", async () => {
    render(<App initialData={data} />);
    await tick(STUDIO_SECONDS + 0.3);
    const d = dialog()!;
    expect(d.querySelectorAll("svg[aria-label='QTA6']")).toHaveLength(1);
    expect(d.querySelector(".poster-fig svg")).toHaveAttribute("aria-label", expect.stringMatching(/portrait of Niels Bohr/));
    await tick(1);
    expect(d.querySelectorAll(".poster-math .ml .katex").length).toBeGreaterThan(5); // the formulas are LaTeX rendered by KaTeX, not SVG text
    expect(d.querySelector(".poster-bg svg text")).toBeNull();
  });

  it("is skippable at once at any moment: during the studio logo, on every poster and at the end", async () => {
    for (const at of [0, 1.2, 4.5, 7, 12, 15]) {
      sessionStorage.clear();
      const { unmount } = render(<App initialData={data} />);
      if (at) await tick(at);
      fireEvent.keyDown(window, { key: "Escape" });
      expect(dialog(), `skip at ${at}`).not.toBeInTheDocument();
      unmount();
    }
  });

  it("with reduced motion the sequence keeps its order with still screens: studio card 2.2 s, then 1.3 s per physicist, no camera move", async () => {
    Object.defineProperty(window, "matchMedia", { configurable: true, writable: true, value: (q: string) => ({ matches: q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false }) });
    render(<App initialData={data} />);
    await tick(1.2);
    expect(dialog()).toHaveAttribute("data-scene", "studio");
    expect(dialog()).toHaveAttribute("data-reduced");
    expect(document.querySelector(".poster")).toHaveAttribute("data-reduced"); // the posters are mounted (still hidden) during the studio card
    await tick(STUDIO_REDUCED_S); expect((poster() as HTMLElement).dataset.id).toBe("bohr");
    await tick(REDUCED_CARD_S); expect((poster() as HTMLElement).dataset.id).toBe("feynman");
    await tick(3 * REDUCED_CARD_S + 0.4);
    expect(dialog()).not.toBeInTheDocument();
  });
});

describe("opening: the four-segment loading bar", () => {
  it("has four equal segments, one per physicist, and fills 0-25-50-75-100 % across the posters", async () => {
    render(<App initialData={data} />);
    await tick(STUDIO_SECONDS + 0.2);
    expect(bar().querySelectorAll(".seg")).toHaveLength(4);
    expect(bar()).toHaveAttribute("aria-valuemax", "100");
    expect(percent()).toBeLessThanOrEqual(4);
    const marks: number[] = [];
    for (let i = 1; i <= 4; i++) { await tick(i === 1 ? BAR_SECONDS - 0.2 - 0.03 : BAR_SECONDS); marks.push(percent()); } // read just before each poster ends (and before the menu opens)
    // the state updates 15 times a second, so a reading just before a poster ends can lag by about one percent
    marks.forEach((m, i) => { expect(m).toBeGreaterThanOrEqual(25 * (i + 1) - 3); expect(m).toBeLessThanOrEqual(25 * (i + 1)); });
    expect(marks).toEqual([...marks].sort((x, y) => x - y)); // it only ever goes up
  });

  it("a finished segment stays full and the next one fills while its physicist is on screen", async () => {
    render(<App initialData={data} />);
    await tick(STUDIO_SECONDS + BAR_SECONDS + 1.3); // half way through the second poster
    const segs = [...bar().querySelectorAll<HTMLElement>(".seg")];
    expect(segs[0]).toHaveAttribute("data-full");
    expect(segs[0].querySelector("i")!.style.transform).toBe("scaleX(1)");
    const s2 = Number(/scaleX\(([\d.]+)\)/.exec(segs[1].querySelector("i")!.style.transform)![1]);
    expect(s2).toBeGreaterThan(0.3); expect(s2).toBeLessThan(0.7);
    expect(segs[2].querySelector("i")!.style.transform).toBe("scaleX(0)");
  });

  it("shows the animated percentage and the LOADING... label next to the bar", async () => {
    render(<App initialData={data} />);
    await tick(STUDIO_SECONDS + 4);
    const d = dialog()!;
    expect(d.querySelector(".loadtext")).toHaveTextContent("Loading...");
    expect(d.querySelector(".loadpct")!.textContent).toBe(`${percent()}%`);
  });

  it("the real loading runs in parallel: when the sequence ends and everything is loaded the menu opens (4 of 4 tasks)", async () => {
    render(<App initialData={data} />);
    await tick(STUDIO_SECONDS + 0.5);
    expect(bar()).toHaveAttribute("data-tasks", "4/4");
    expect(bar()).toHaveAttribute("data-state", "ready");
  });

  it("at 100 % with a real task still pending, the opening does not open the menu: it says it is preparing and shows the real count, then gives up after a bounded wait", async () => {
    const math = await import("../src/math");
    vi.spyOn(math, "whenMathReady").mockReturnValue(new Promise<void>(() => undefined)); // never finishes
    render(<App initialData={data} />);
    await tick(OPENING_DURATION + 3);
    expect(dialog()).toBeInTheDocument(); // still here: not ready
    expect(bar()).toHaveAttribute("data-state", "waiting");
    expect(dialog()!.querySelector(".loadtext")).toHaveTextContent("Preparing the game");
    expect(bar().getAttribute("aria-valuetext")).toMatch(/Preparing the game: \d of 4 resources ready/);
    expect(Number(/^(\d)\/4$/.exec(dialog()!.querySelector(".loadpct")!.textContent!)![1])).toBeLessThan(4); // the real count, not a percentage
    await tick(12); // the wait is bounded: a stuck chunk never traps the player
    expect(dialog()).not.toBeInTheDocument();
  });
});

describe("opening: audio controls", () => {
  it("sound is off until the player asks; the controls appear with the first poster and the volume slider only when sound is on", async () => {
    render(<App initialData={data} />);
    await tick(0.3);
    expect(screen.queryByRole("button", { name: /Turn sound on/ })).not.toBeInTheDocument(); // nothing but the logo during the studio screen
    await tick(STUDIO_SECONDS);
    expect(screen.getByRole("button", { name: /Turn sound on/ })).toBeInTheDocument();
    expect(screen.queryByRole("slider", { name: "Volume" })).not.toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("qta6.settings") ?? JSON.stringify(DEFAULT_SETTINGS)).muted).toBe(true);
  });
});
