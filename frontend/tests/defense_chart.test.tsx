// "You vs the algorithm" chart renders from real per-wave stats.
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { newGame, resolveCheckpoint, startWave, tick, TICKS_PER_CHECKPOINT } from "../src/defense/game";
import { ThresholdChart, takeaway } from "../src/screens/defense/ThresholdChart";

const qk = { points: [3, 5, 7].flatMap((d) => [0.01, 0.05, 0.1, 0.2].map((p) => ({ d, p, rate: Math.min(0.5, p * (d === 3 ? 1.5 : 1)), lo: p / 2, hi: p * 2, shots: 1000 }))) };

describe("ThresholdChart", () => {
  it("draws one dot per played wave with an accessible summary and a table", () => {
    let s = startWave(newGame(5), 5);
    for (let c = 0; c < 4; c++) {
      if (s.phase === "setup") s = startWave(s, 5);
      for (let k = 0; k < TICKS_PER_CHECKPOINT; k++) s = tick(s).state;
      s = resolveCheckpoint(s, false).state;
    }
    const { container } = render(<ThresholdChart s={s} qk={qk} />);
    expect(screen.getByRole("img", { name: /You vs the algorithm/ })).toBeInTheDocument();
    expect(container.querySelectorAll(".def-tc-you")).toHaveLength(s.byWave.length);
    expect(container.querySelectorAll("tbody tr")).toHaveLength(s.byWave.length);
    expect(container.querySelector(".def-tc-take")?.textContent).toBe(takeaway(s.byWave));
  });
  it("says so when nothing was played", () => {
    render(<ThresholdChart s={newGame(1)} qk={null} />);
    expect(screen.getByText(/Play a few checks/)).toBeInTheDocument();
  });
});
