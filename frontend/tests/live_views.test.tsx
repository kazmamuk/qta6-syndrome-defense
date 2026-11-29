// The live views of the Academy experiments: statistics checked against the engine's own numbers, Bloch geometry, and the real interface.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import App from "../src/App";
import { addCounts, norm, parityExpectation, project, total, wilson } from "../src/stats";
import { WARM_TIMEOUT_MS, warmLazyModules } from "./warm";
beforeAll(async () => { await warmLazyModules(); }, WARM_TIMEOUT_MS);
const data = JSON.parse(readFileSync(resolve(process.cwd(), "public/data/campaign.json"), "utf8"));
const mission = (id: string) => data.missions.find((m: any) => m.id === id);

describe("statistics agree with the Python engine's own results", () => {
  it("Wilson intervals reproduce the interval printed for every A1 outcome", () => {
    let checked = 0;
    for (const o of Object.values<any>(mission("A1").outcomes)) {
      const m = /\[([\d.]+), ([\d.]+)\]/.exec(o.summary); if (!m) continue;
      const w = wilson(o.counts["1"] ?? 0, o.shots);
      expect(w.lo).toBeCloseTo(Number(m[1]), 3); expect(w.hi).toBeCloseTo(Number(m[2]), 3); checked++;
    }
    expect(checked).toBeGreaterThan(5);
  });
  it("parity expectations reproduce the estimate of every A2 and A3 outcome", () => {
    for (const id of ["A2", "A3"]) for (const o of Object.values<any>(mission(id).outcomes)) {
      const e = parityExpectation(o.counts);
      expect(e.value).toBeCloseTo(o.estimate.value, 6);
      expect(e.stderr).toBeCloseTo(o.estimate.stderr, 3);
    }
  });
  it("accumulating runs adds counts and the interval narrows as the shots add up", () => {
    const a = { "0": 90, "1": 10 }, b = { "0": 880, "1": 120 };
    const s = addCounts(a, b); expect(s).toEqual({ "0": 970, "1": 130 }); expect(total(s)).toBe(1100);
    expect(wilson(130, 1100).half).toBeLessThan(wilson(10, 100).half);
  });
});

describe("Bloch sphere geometry", () => {
  it("projects the six cardinal points where a viewer expects them and never leaves the unit disc", () => {
    const up = project({ x: 0, y: 0, z: 1 }, 0, 0.4), right = project({ x: 1, y: 0, z: 0 }, 0, 0.4);
    expect(up.x).toBeCloseTo(0, 9); expect(up.y).toBeGreaterThan(0.9); expect(right.x).toBeCloseTo(1, 9);
    for (let az = 0; az < 6.3; az += 0.5) for (const v of [{ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 0.6, y: 0, z: 0.8 }]) {
      const q = project(v, az, 0.4); expect(Math.hypot(q.x, q.y)).toBeLessThanOrEqual(1 + 1e-9);
    }
    expect(norm({ x: 0.6, y: 0, z: 0.8 })).toBeCloseTo(1, 12);
  });
});

describe("the experiment workspaces in the interface", () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
  const open = async (id: string) => {
    const others = data.missions.filter((m: any) => m.id !== id).map((m: any) => m.id); // every other mission solved, so the one under test is open
    localStorage.setItem("qta6.save", JSON.stringify({ schema: "qta6.save/2", failures: {}, difficulty: "beginner", tutorial_done: true, completed: Object.fromEntries(others.map((i: string) => [i, { best_score: 50, attempts: 1 }])) }));
    render(<App initialData={data} skipIntro />);
    fireEvent.click(screen.getByRole("button", { name: /^(Continue|Play)$/ }));
    fireEvent.click(document.querySelector(`button[data-mission="${id}"]`)!);
    fireEvent.click(screen.getByRole("button", { name: /Begin mission/ }));
    await screen.findByRole("region", { name: "Mission status" });
  };
  it("A1: the histogram accumulates both runs, the Bloch vector comes from the real counts and the interval gauge appears", async () => {
    await open("A1");
    expect(screen.getByRole("img", { name: /Bloch sphere\. Vector: x 0\.00, y 0\.00, z unknown/ })).toBeInTheDocument(); // nothing is measured yet: no guess
    fireEvent.click(await screen.findByRole("button", { name: "1000" }));
    fireEvent.click(screen.getByRole("button", { name: /Measure/ }));
    fireEvent.click(screen.getByRole("button", { name: "Adjust strategy" })); // back to the bench for a second run of the same setting
    fireEvent.click(screen.getByRole("button", { name: /Measure/ }));
    expect(screen.getByRole("img", { name: /Accumulated counts for basis Z: .*\(2000 shots in total\)/ })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /Bloch sphere\. Vector: x 0\.00, y 0\.00, z 0\.\d\d/ })).toBeInTheDocument();
    expect(screen.getByLabelText(/95 percent interval for P\(read 1\)/)).toBeInTheDocument();
    expect(document.body.textContent).toMatch(/target ± 0\.02/);
  });
  it("A2: the sphere shows the X component after an X measurement and keeps Z unknown until it is measured", async () => {
    await open("A2");
    fireEvent.click(screen.getByRole("radio", { name: "X" }));
    fireEvent.click(await screen.findByRole("button", { name: "1000" }));
    fireEvent.click(screen.getByRole("button", { name: /Measure/ }));
    const sphere = screen.getByRole("img", { name: /Bloch sphere\./ });
    expect(sphere.getAttribute("aria-label")).toMatch(/x 0\.\d\d, y 0\.00, z unknown/);
    expect(sphere.getAttribute("aria-label")).toMatch(/Noiseless state: x 1, y 0, z 0/);
  });
  it("A4 Error Hunter: the processor strip shows the injected error, the syndrome, the chosen recovery and the real logical fidelity", async () => {
    await open("A4");
    const inst = mission("A4").ui.instances[0];
    const win = Object.entries<any>(mission("A4").outcomes).find(([k, o]) => k.startsWith(inst.id + "|") && o.success)!;
    fireEvent.click(screen.getAllByRole("button", { name: /^flip q\d$/ })[Number(win[1].recovery)]);
    const strip = screen.getByRole("img", { name: /^Processor: error / });
    expect(strip.getAttribute("aria-label")).toContain(`error ${win[1].injected_error}`);
    expect(strip.getAttribute("aria-label")).toContain(`recovery flip q${win[1].recovery}`);
    expect(screen.getByRole("meter", { name: /Logical qubit health/ })).toHaveAttribute("aria-valuenow", "1");
    expect(document.querySelector(".err-pulse")).toBeInTheDocument(); expect(document.querySelector(".fix-ring")).toBeInTheDocument();
  });
  it("D1 Quantum Circuit Puzzle: a sentinel check can be dragged onto a qubit wire (and the click/Enter way still works)", async () => {
    await open("D1");
    expect(screen.getByText(/Sentinel check — drag me onto a wire/)).toBeInTheDocument();
    const zone = document.querySelector('[data-drop="sentinel"][data-q="1"]')!;
    fireEvent.drop(zone, { dataTransfer: { getData: () => "sentinel" } });
    expect(screen.getByRole("button", { name: /toggle sentinel on qubit 1/ })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: /toggle sentinel on qubit 2/ }));
    expect(screen.getByRole("button", { name: /toggle sentinel on qubit 2/ })).toHaveAttribute("aria-pressed", "true");
  });
  it("A3: three correlation meters instead of a single-qubit sphere", async () => {
    await open("A3");
    expect(screen.getByRole("group", { name: "Measured correlations of the two qubits" })).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /Bloch sphere/ })).not.toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "1000" }));
    fireEvent.click(screen.getByRole("button", { name: /Measure/ }));
    expect(screen.getByRole("img", { name: /ZZ correlation \+?0?\.\d\d|ZZ correlation [01]\.\d\d/ })).toBeInTheDocument();
  });
});
