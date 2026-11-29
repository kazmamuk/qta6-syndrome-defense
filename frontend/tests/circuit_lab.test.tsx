// The Circuit Lab in the real interface: place gates by click and by drag-and-drop, live simulation results, puzzle verdicts and the saved best.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import App from "../src/App";
import { gridToOps } from "../src/screens/CircuitLab";
import { WARM_TIMEOUT_MS, warmLazyModules } from "./warm";
beforeAll(async () => { await warmLazyModules(); }, WARM_TIMEOUT_MS);
const data = JSON.parse(readFileSync(resolve(process.cwd(), "public/data/campaign.json"), "utf8"));
const openLab = async () => {
  render(<App initialData={data} skipIntro />);
  fireEvent.click(screen.getByRole("button", { name: /Circuit Lab/ }));
  await screen.findByRole("heading", { name: "Circuit Lab" });
};
const cell = (q: number, step: number) => screen.getByRole("button", { name: new RegExp(`^qubit ${q}, step ${step}:`) });
const gate = (g: string) => screen.getByRole("button", { name: g, pressed: false });

describe("Circuit Lab", () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });

  it("opens from the main menu and starts with an empty circuit that does not solve the puzzle", async () => {
    await openLab();
    expect(document.body.textContent).toMatch(/computed live in your browser/);
    expect(screen.getByText(/Not yet: place gates/)).toBeInTheDocument();
    expect(screen.getAllByRole("img", { name: /Bloch sphere/ })).toHaveLength(2);
  });

  it("click-to-place: an H on qubit 0 solves 'Superposition' at par (3 stars), and the Bloch vector turns to +X", async () => {
    await openLab();
    fireEvent.click(screen.getByRole("tab", { name: /Superposition/ }));
    fireEvent.click(gate("H")); fireEvent.click(cell(0, 1));
    expect(screen.getByText(/Solved with 1 gate\. At or under par: 3 stars/)).toBeInTheDocument();
    expect(screen.getAllByRole("img", { name: /Bloch sphere\. Vector: x 1\.00, y 0\.00, z 0\.00/ }).length).toBeGreaterThan(0);
    expect(JSON.parse(localStorage.getItem("qta6.lab")!).plus).toBe(3);
  });

  it("drag-and-drop works too: dropping H and CNOT builds the Bell state, whose qubits are entangled (Bloch vectors of length 0)", async () => {
    await openLab();
    fireEvent.click(screen.getByRole("tab", { name: /^Entangle/ }));
    const drop = (el: HTMLElement, g: string) => fireEvent.drop(el, { dataTransfer: { getData: () => g } });
    drop(cell(0, 1), "H"); drop(cell(1, 2), "CNOT");
    expect(screen.getByText(/Solved with 2 gates/)).toBeInTheDocument();
    expect(cell(0, 2).getAttribute("aria-label")).toMatch(/CNOT control/); expect(cell(1, 2).getAttribute("aria-label")).toMatch(/CNOT target/);
    expect(screen.getAllByRole("img", { name: /Bloch sphere\. Vector: x 0\.00, y 0\.00, z 0\.00/ })).toHaveLength(2);
  });

  it("clicking a placed gate removes it (and a CNOT removes both halves); measuring shots shows scatter around the exact probabilities and never changes the verdict", async () => {
    await openLab();
    fireEvent.click(screen.getByRole("tab", { name: /^Entangle/ }));
    fireEvent.click(gate("H")); fireEvent.click(cell(0, 1));
    fireEvent.click(gate("CNOT")); fireEvent.click(cell(1, 2));
    fireEvent.click(screen.getByRole("button", { name: "Measure 1000 shots" }));
    expect(screen.getByRole("img", { name: /Sampled shots: 00: \d+, 01: 0, 10: 0, 11: \d+ \(1000 shots in total\)/ })).toBeInTheDocument();
    expect(screen.getByText(/Solved with 2 gates/)).toBeInTheDocument();
    fireEvent.click(cell(1, 2));
    expect(cell(0, 2).getAttribute("aria-label")).toMatch(/empty/); expect(screen.getByText(/Not yet/)).toBeInTheDocument();
  });

  it("the grid converts to operations column by column (a CNOT column holds nothing else)", () => {
    const g = Array.from({ length: 2 }, () => Array<string | null>(6).fill(null));
    g[0][0] = "H"; g[1][0] = "X"; g[0][1] = "•"; g[1][1] = "⊕";
    expect(gridToOps(g)).toEqual([{ gate: "H", q: 0 }, { gate: "X", q: 1 }, { gate: "CNOT", control: 0, target: 1 }]);
  });
});
