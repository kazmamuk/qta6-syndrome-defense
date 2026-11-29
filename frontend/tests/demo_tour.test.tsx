import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import App from "../src/App";
import { DEMO_STEPS } from "../src/screens/DemoTour";
import { postSelection, ufPrepared, fakeState, fakeCounts, cosmicState, chainState, litTiles } from "../src/screens/defense/demoLogic";
import { syndrome } from "../src/defense/code";

const open = async () => { render(<App skipIntro initial={{ kind: "demo" }} />); await screen.findByRole("heading", { name: DEMO_STEPS[0].title }); };
const counter = () => screen.getByLabelText(/^Step \d+ of 9$/).textContent;

describe("demo tour data", () => {
  it("chains light two tiles however long", () => { for (const l of [1, 2, 3]) expect(litTiles(chainState(l))).toBe(2); });
  it("post-selection keeps fewer rounds and fewer wrong answers", () => {
    const p = postSelection();
    expect(p.kept).toBeGreaterThan(0); expect(p.kept).toBeLessThan(p.trials);
    expect(p.failKept / p.kept).toBeLessThan(p.failAll / p.trials);
  });
  it("fake light is shown, then gone after re-measure", () => {
    expect(fakeCounts(fakeState(0, false)).fake).toBe(1);
    expect(fakeCounts(fakeState(0, true))).toEqual({ shown: 2, fake: 0 });
  });
  it("the recorded decoder steps end with a correction that clears the syndrome", () => {
    const { s, verdict } = ufPrepared();
    const uf = verdict.perType.X!.uf;
    expect(uf.steps.length).toBeGreaterThan(1);
    const f = s.frame.X.map((v, q) => v ^ uf.correction[q]);
    expect(syndrome(s.lat, "X", f).every((v) => v === 0)).toBe(true);
  });
  it("a cosmic burst only touches the 3x3 patch", () => {
    const s = cosmicState(true);
    s.frame.X.forEach((v, q) => { if (v) expect(s.mech.burst).toContain(q); });
  });
});

describe("Quick Demo tour", () => {
  it("walks all nine steps with Next, Back and the arrow keys", async () => {
    await open();
    expect(counter()).toBe("1 / 9");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(counter()).toBe("2 / 9");
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(counter()).toBe("3 / 9");
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(counter()).toBe("1 / 9");
    expect(screen.getByRole("button", { name: "Back" })).toBeDisabled();
    for (let i = 1; i < 9; i++) {
      fireEvent.keyDown(window, { key: "ArrowRight" });
      expect(await screen.findByRole("heading", { name: DEMO_STEPS[i].title })).toBeTruthy();
    }
    expect(counter()).toBe("9 / 9");
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  }, 30000);

  it("step 1: clicking the shared qubit fixes the error", async () => {
    await open();
    expect(screen.getByRole("status").textContent).toMatch(/Lit tiles: 2/);
    fireEvent.click(screen.getByLabelText(/Qubit row 2, column 2/));
    await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/Lights out/));
  });

  it("step 5 steps the decoder forward and back", async () => {
    await open();
    for (let i = 0; i < 4; i++) fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByRole("heading", { name: DEMO_STEPS[4].title });
    const prev = screen.getByRole("button", { name: "Previous growth step" });
    expect(prev).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Next growth step" }));
    expect(prev).not.toBeDisabled();
  });

  it("Skip to the campaign and the finish buttons navigate", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Skip to the campaign" }));
    await waitFor(() => expect(screen.queryByRole("heading", { name: DEMO_STEPS[0].title })).toBeNull());
  });
  it("finish: Play the campaign leaves the tour", async () => {
    await open();
    for (let i = 0; i < 8; i++) fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(await screen.findByRole("button", { name: /Play the campaign/ }));
    await waitFor(() => expect(screen.queryByRole("button", { name: /Play the campaign/ })).toBeNull());
  }, 30000);
  it("← Menu returns to the menu", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: "← Menu" }));
    await screen.findByRole("button", { name: /Quick Demo/ });
  });
});
