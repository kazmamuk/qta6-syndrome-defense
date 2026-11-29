import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { SynthAudio } from "../src/audio/synth";
import { BAR_SECONDS, OPENING_DURATION, OPENING_SCENES, STUDIO_SECONDS } from "../src/screens/Opening";
import { DEFAULT_SETTINGS, introSeen, validateSettings } from "../src/settings";
import { midi } from "../src/audio/voices";
import { FakeCtx } from "./webaudio_mock";
import { WARM_TIMEOUT_MS, warmLazyModules } from "./warm";

const data = JSON.parse(readFileSync(resolve(process.cwd(), "public/data/campaign.json"), "utf8"));
const boot = () => render(<App initialData={data} />);
// The opening starts with the 5 s studio logo, which has no buttons. These tests run the animation clock (not the other timers) so that they can move past it.
const pastStudio = async (extra = 0.3) => { await act(async () => { await vi.advanceTimersByTimeAsync((STUDIO_SECONDS + extra) * 1000); }); };
const introDialog = () => screen.queryByRole("dialog", { name: /Opening sequence/ });
beforeAll(async () => { await warmLazyModules(); }, WARM_TIMEOUT_MS);

describe("opening sequence", () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] }); });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); delete (window as unknown as { matchMedia?: unknown }).matchMedia; });

  it("starts at once with no click wall: first the black studio screen without any button, then sound as an opt-in and a visible skip", async () => {
    boot();
    expect(screen.getByRole("dialog", { name: /press any key or tap to skip/ })).toBeInTheDocument();
    expect(document.querySelector(".studio svg[aria-label='GTU QOS GAMES presents']")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Turn sound on|Skip opening/ })).not.toBeInTheDocument(); // no buttons, menus or cards over the studio logo
    await pastStudio();
    expect(document.querySelector(".studio")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Turn sound on/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Skip opening/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Start with sound|Start silent/ })).not.toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("qta6.settings") ?? "{}").muted ?? true).toBe(true); // silent unless the player opts in
  });

  it("the Skip button reaches the menu immediately and the intro is not shown again in the same session", async () => {
    const { unmount } = boot();
    await pastStudio();
    fireEvent.click(screen.getByRole("button", { name: /Skip opening/ }));
    expect(introDialog()).not.toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Main menu" })).toBeInTheDocument();
    expect(introSeen()).toBe(true);
    unmount();
    boot();
    expect(introDialog()).not.toBeInTheDocument();
  });

  it("is skippable with Escape, Enter, Space or a letter key, and by a tap or click", () => {
    for (const k of ["Escape", "Enter", " ", "x"]) {
      sessionStorage.clear();
      const { unmount } = boot();
      fireEvent.keyDown(window, { key: k });
      expect(introDialog(), `key ${JSON.stringify(k)}`).not.toBeInTheDocument();
      unmount();
    }
    sessionStorage.clear();
    boot();
    fireEvent.pointerDown(window);
    expect(introDialog()).not.toBeInTheDocument();
  });

  it("Tab and modifier keys do not skip (they move focus to the intro's buttons); pressing the sound button does not skip either", async () => {
    boot();
    fireEvent.keyDown(window, { key: "Tab" });
    fireEvent.keyDown(window, { key: "Shift" });
    expect(introDialog()).toBeInTheDocument();
    await pastStudio();
    fireEvent.pointerDown(screen.getByRole("button", { name: /Turn sound on/ }));
    expect(introDialog()).toBeInTheDocument();
  });

  it("rapid repeated skipping is harmless: the menu appears once and nothing throws", () => {
    boot();
    const done = vi.spyOn(SynthAudio.prototype, "advanceToLoop");
    const stop = vi.spyOn(SynthAudio.prototype, "stopAll");
    expect(() => { for (let i = 0; i < 30; i++) { fireEvent.keyDown(window, { key: "Escape" }); fireEvent.pointerDown(window); } }).not.toThrow();
    expect(screen.getAllByRole("navigation", { name: "Main menu" })).toHaveLength(1);
    expect(done).toHaveBeenCalledTimes(1); // closing the opening lets the soundtrack continue into the menu loop, exactly once
    expect(stop).not.toHaveBeenCalled(); // and never cuts it
  });

  it("turning sound on unlocks audio, persists the choice and does not close the opening; closing it lets the music continue into the menu", async () => {
    let ctx!: FakeCtx;
    vi.stubGlobal("AudioContext", class extends FakeCtx { constructor() { super(); ctx = this; } });
    const sound = { position: () => lastEngine?.position() ?? null };
    const orig = SynthAudio.prototype.setMusic;
    let lastEngine: SynthAudio | null = null;
    vi.spyOn(SynthAudio.prototype, "setMusic").mockImplementation(function (this: SynthAudio, id, start) { lastEngine = this; return orig.call(this, id, start); });
    boot();
    await pastStudio();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /Turn sound on/ })); });
    await waitFor(() => expect(ctx?.state).toBe("running")); // the sound content is a lazily loaded chunk, so the context appears a moment after the click
    expect(JSON.parse(localStorage.getItem("qta6.settings")!).muted).toBe(false);
    expect(introDialog()).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Mute sound/ })).toBeEnabled(); // the same control now mutes
    expect(screen.getByRole("slider", { name: "Volume" })).toBeInTheDocument();
    await waitFor(() => expect(sound.position()?.id).toBe("menu")); // the opening joined the soundtrack
    fireEvent.keyDown(window, { key: "Escape" });
    expect(introDialog()).not.toBeInTheDocument();
    expect(sound.position()?.id).toBe("menu"); // still playing: skipping does not cut the music
  });

  it("honours reduced motion: static cards instead of animated scenes, still skippable", () => {
    Object.defineProperty(window, "matchMedia", { configurable: true, writable: true, value: (q: string) => ({ matches: q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; }, onchange: null }) });
    boot();
    expect(document.documentElement.dataset.motion).toBe("reduced");
    const dlg = screen.getByRole("dialog", { name: /press any key/ });
    expect(dlg).toHaveAttribute("data-reduced"); // still posters: no camera move, no sweep
    fireEvent.keyDown(window, { key: " " });
    expect(screen.getByRole("navigation", { name: "Main menu" })).toBeInTheDocument();
  });

  it("'Always skip the intro' is honoured and the intro can be replayed from Settings", async () => {
    localStorage.setItem("qta6.settings", JSON.stringify({ ...DEFAULT_SETTINGS, introAuto: "skip" }));
    boot();
    expect(introDialog()).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    fireEvent.click(await screen.findByRole("button", { name: /Replay opening/ }));
    expect(introDialog()).toBeInTheDocument();
  });

  it("navigation behind the intro is inert while it plays (no accidental menu actions)", () => {
    boot();
    expect(document.querySelector("header.topbar")).toHaveAttribute("inert");
    expect(document.querySelector("main")).toHaveAttribute("inert");
  });

  it("releases its animation frame on unmount (no leaked timers)", () => {
    const cancel = vi.spyOn(window, "cancelAnimationFrame");
    const { unmount } = boot();
    unmount();
    expect(cancel).toHaveBeenCalled();
  });

  it("the timeline is the 5 s studio screen, then four posters of one bar each at 90 BPM, in the order Bohr, Feynman, Bell, Shor (about 2.7 s each)", () => {
    expect(BAR_SECONDS).toBeCloseTo(2.6667, 3);
    expect(STUDIO_SECONDS).toBe(5);
    expect(OPENING_DURATION).toBeCloseTo(5 + 4 * BAR_SECONDS, 6);
    expect(OPENING_SCENES.map((s) => s.id)).toEqual(["bohr", "feynman", "bell", "shor"]);
    expect(OPENING_SCENES.map((s) => [+s.from.toFixed(3), +s.to.toFixed(3)])).toEqual([[5, 7.667], [7.667, 10.333], [10.333, 13], [13, 15.667]]);
  });
});

describe("sound toggle", () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
  it("unmuting leaves the engine unmuted (regression: a stale settings closure used to re-apply muted=true after the unlock)", async () => {
    let ctx!: FakeCtx;
    vi.stubGlobal("AudioContext", class extends FakeCtx { constructor() { super(); ctx = this; } });
    const applied: boolean[] = [];
    const orig = SynthAudio.prototype.apply;
    vi.spyOn(SynthAudio.prototype, "apply").mockImplementation(function (this: SynthAudio, s) { applied.push(s.muted); return orig.call(this, s); });
    render(<App initialData={data} skipIntro />);
    await act(async () => { fireEvent.click(screen.getByRole("switch", { name: "Sound effects and music" })); });
    await waitFor(() => expect(ctx?.state).toBe("running")); // the unlock has finished (event, not a sleep) ...
    await act(async () => { await Promise.resolve(); }); // ... and the continuation that re-applies the settings has run
    expect(JSON.parse(localStorage.getItem("qta6.settings")!).muted).toBe(false);
    expect(applied.at(-1)).toBe(false);
    await act(async () => { fireEvent.click(screen.getByRole("switch", { name: "Sound effects and music" })); });
    expect(applied.at(-1)).toBe(true);
  });
});

describe("settings and helpers", () => {
  it("midi() maps A4 to 440 Hz and settings validation clamps values, including the new ambience channel", () => {
    expect(midi(69)).toBeCloseTo(440, 6);
    expect(validateSettings({ master: -3, music: 2, sfx: "x", ambience: 5 })).toMatchObject({ master: 0, music: 1, sfx: DEFAULT_SETTINGS.sfx, ambience: 1, muted: true });
    expect(validateSettings({})).toMatchObject({ ambience: DEFAULT_SETTINGS.ambience });
  });
});

describe("failure fallbacks", () => {
  it("a crash inside the intro never blocks the game (the intro is dropped and the menu stays usable)", async () => {
    const { ErrorBoundary } = await import("../src/components/ErrorBoundary");
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const onError = vi.fn();
    const Boom = () => { throw new Error("intro asset failed"); };
    const { container } = render(<div><ErrorBoundary fallback={null} onError={onError}><Boom /></ErrorBoundary><nav aria-label="after">still here</nav></div>);
    expect(onError).toHaveBeenCalled();
    expect(container.textContent).toContain("still here");
    spy.mockRestore();
  });

  it("a crash in a screen shows a recoverable message instead of a blank page", async () => {
    const { ErrorBoundary } = await import("../src/components/ErrorBoundary");
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const Boom = () => { throw new Error("boom"); };
    render(<ErrorBoundary><Boom /></ErrorBoundary>);
    expect(screen.getByRole("alert")).toHaveTextContent(/saved progress is safe/);
    spy.mockRestore();
  });
});
