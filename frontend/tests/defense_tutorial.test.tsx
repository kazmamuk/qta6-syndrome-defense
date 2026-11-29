import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { isLogical, makeLattice, syndrome } from "../src/defense/code";
import { flip } from "../src/defense/game";
import { brokenChain } from "../src/screens/defense/chain";
import { Tutorial } from "../src/screens/defense/Tutorial";
import { isSolved, judgeClick, litCount, TUT_STEPS, TUT_TEXT, tutorialState } from "../src/screens/defense/tutorialSteps";

const fixSteps = TUT_STEPS.filter((s) => s.kind === "fix");

describe("Syndrome Defense tutorial logic", () => {
  it("steps 1-3 light the promised number of tiles", () => {
    expect(fixSteps.map((st) => litCount(tutorialState(st.errors)))).toEqual([2, 2, 1]);
  });
  it("clicking every hint qubit of a step clears the lights and solves it", () => {
    for (const st of fixSteps) {
      let s = tutorialState(st.errors);
      expect(isSolved(s)).toBe(false);
      st.hint.forEach((q, k) => {
        const next = flip(s, q);
        expect(judgeClick(s, next, q)).toBe(k === st.hint.length - 1 ? "solved" : "progress");
        s = next;
      });
      expect(litCount(s)).toBe(0);
      expect(isSolved(s)).toBe(true);
    }
  });
  it("a wrong click adds an error, and lights a new tile", () => {
    const s = tutorialState(TUT_STEPS[0].errors); // error on the centre qubit 4
    const next = flip(s, 2); // top-right corner, no error there
    expect(judgeClick(s, next, 2)).toBe("wrong");
    expect(next.frame.X[2]).toBe(1);
    expect(litCount(next)).toBe(3);
    expect(isSolved(flip(next, 2))).toBe(false); // undo brings back the original puzzle
    expect(litCount(flip(next, 2))).toBe(2);
  });
  it("step 3: the other qubit of the lit edge tile also fixes it (the two errors together are harmless)", () => {
    const s = tutorialState(TUT_STEPS[2].errors);
    expect(judgeClick(s, flip(s, 0), 0)).toBe("solved");
  });
  it("step 4 is a full top-to-bottom line: zero lights, but a logical failure", () => {
    const st = TUT_STEPS.find((x) => x.kind === "watch")!;
    const s = tutorialState(st.errors);
    expect(litCount(s)).toBe(0);
    expect(isLogical(s.lat, "X", s.frame.X)).toBe(true);
    expect(isSolved(s)).toBe(false);
    expect(brokenChain(s.lat, "X", s.frame.X)?.qubits).toEqual([1, 4, 7]);
  });
});

describe("broken chain extraction", () => {
  it("finds a bent X chain from top to bottom and skips a harmless loop", () => {
    const lat = makeLattice(5);
    const r = new Uint8Array(lat.n);
    for (const q of [2, 7, 11, 16, 21]) r[q] = 1; // column 2, then a diagonal step to column 1: still silent, still top to bottom
    for (const q of [13, 14, 18, 19]) r[q] = 1; // plus a harmless closed loop (the corners of one pink tile)
    expect(Array.from(syndrome(lat, "X", r)).every((v) => v === 0)).toBe(true);
    expect(isLogical(lat, "X", r)).toBe(true);
    expect(brokenChain(lat, "X", r)?.qubits).toEqual([2, 7, 11, 16, 21]);
    const col = new Uint8Array(lat.n); for (let j = 0; j < 5; j++) col[j * 5 + 3] = 1;
    expect(brokenChain(lat, "X", col)?.qubits).toEqual([3, 8, 13, 18, 23]);
  });
  it("Z chains run left to right along a row", () => {
    const lat = makeLattice(3);
    const row = new Uint8Array(lat.n); for (const q of [3, 4, 5]) row[q] = 1;
    expect(Array.from(syndrome(lat, "Z", row)).every((v) => v === 0)).toBe(true);
    expect(isLogical(lat, "Z", row)).toBe(true);
    const c = brokenChain(lat, "Z", row)!;
    expect(c.qubits).toEqual([3, 4, 5]);
    expect(c.checks).toHaveLength(2);
  });
  it("returns null when nothing connects the two edges", () => {
    const lat = makeLattice(5);
    const r = new Uint8Array(lat.n); r[0] = 1; r[12] = 1;
    expect(brokenChain(lat, "X", r)).toBeNull();
    expect(brokenChain(lat, "X", new Uint8Array(lat.n))).toBeNull();
  });
});

describe("Tutorial screen", () => {
  const qubit = (r: number, c: number) => screen.getByRole("button", { name: new RegExp(`^Qubit row ${r}, column ${c}[ .]`) });
  it("walks through all five steps", () => {
    let done = false;
    render(<Tutorial onDone={() => { done = true; }} />);
    expect(screen.getByText(/Two tiles are lit/)).toBeTruthy();
    fireEvent.click(qubit(1, 1));
    expect(screen.getByText(TUT_TEXT.wrong)).toBeTruthy();
    fireEvent.click(qubit(1, 1));
    fireEvent.click(qubit(2, 2));
    expect(screen.getByText(/Well done!/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: TUT_TEXT.next }));
    expect(screen.getByText(/only lights its two ends/)).toBeTruthy();
    fireEvent.click(qubit(2, 1)); fireEvent.click(qubit(2, 2));
    fireEvent.click(screen.getByRole("button", { name: TUT_TEXT.next }));
    fireEvent.click(qubit(1, 2));
    fireEvent.click(screen.getByRole("button", { name: TUT_TEXT.next }));
    fireEvent.click(screen.getByRole("button", { name: TUT_TEXT.reveal }));
    expect(screen.getByText(/This line goes from top to bottom/)).toBeTruthy();
    expect(document.querySelector(".def-chain")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: TUT_TEXT.next }));
    fireEvent.click(screen.getByRole("button", { name: TUT_TEXT.play }));
    expect(done).toBe(true);
  });
  it("can be skipped", () => {
    let done = false;
    render(<Tutorial onDone={() => { done = true; }} />);
    fireEvent.click(screen.getByRole("button", { name: TUT_TEXT.skip }));
    expect(done).toBe(true);
  });
});
