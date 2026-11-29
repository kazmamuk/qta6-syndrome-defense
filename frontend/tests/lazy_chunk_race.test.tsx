// Regression test for the Windows CI flake (intro_audio: "expected undefined to be 'running'" / "Unable to find role=button"). Cause: the first
// test needing each lazily imported chunk raced its first load against the default 1 s waitFor/findBy window. Without the warm-up below, these two
// assertions FAIL when the chunks need 1.5 s to load (verified when the cause was found); with it, they pass however slow the first load is.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { WARM_TIMEOUT_MS, warmLazyModules } from "./warm";
import App from "../src/App";
import { DEFAULT_SETTINGS } from "../src/settings";
import { FakeCtx } from "./webaudio_mock";

vi.mock("../src/audio/sfx", async (orig) => { await new Promise((r) => setTimeout(r, 1500)); return await orig(); });
vi.mock("../src/screens/Settings", async (orig) => { await new Promise((r) => setTimeout(r, 1500)); return await orig(); });

const data = JSON.parse(readFileSync(resolve(process.cwd(), "public/data/campaign.json"), "utf8"));
describe("lazily loaded chunks never race the assertions, however slow their first load is", () => {
  beforeAll(async () => { await warmLazyModules(); }, WARM_TIMEOUT_MS);
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
  it("A: sound on", async () => {
    let ctx!: FakeCtx;
    vi.stubGlobal("AudioContext", class extends FakeCtx { constructor() { super(); ctx = this; } });
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] }); // the studio logo (5 s) has no buttons: run the animation clock past it
    try {
      render(<App initialData={data} />);
      await act(async () => { await vi.advanceTimersByTimeAsync(5300); });
      await act(async () => { fireEvent.click(screen.getByRole("button", { name: /Turn sound on/ })); });
      await waitFor(() => expect(ctx?.state).toBe("running"));
    } finally { vi.useRealTimers(); }
  });
  it("B: replay intro from Settings", async () => {
    localStorage.setItem("qta6.settings", JSON.stringify({ ...DEFAULT_SETTINGS, introAuto: "skip" }));
    render(<App initialData={data} />);
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    fireEvent.click(await screen.findByRole("button", { name: /Replay opening/ }));
  });
});
