// Syndrome Defense rules: noise schedule, player flips, checkpoints, scoring and the "decoder alone" counterfactual.
import { describe, expect, it } from "vitest";
import { isLogical, syndrome } from "../src/defense/code";
import {
  activeTypes, CHECKPOINTS_PER_WAVE, flip, newGame, perTickP, PHASE_FLIP_WAVE, resolveCheckpoint, startWave, tick, TICKS_PER_CHECKPOINT, WAVE_P, type DefenseState,
} from "../src/defense/game";

const runTicks = (s: DefenseState, n = TICKS_PER_CHECKPOINT) => { for (let k = 0; k < n; k++) s = tick(s).state; return s; };

describe("noise schedule", () => {
  it("per-tick probability reproduces the per-checkpoint rate exactly", () => {
    for (const p of WAVE_P) {
      const pt = perTickP(p);
      expect((1 - Math.pow(1 - 2 * pt, TICKS_PER_CHECKPOINT)) / 2).toBeCloseTo(p, 12);
    }
  });
  it("phase flips only from the announced wave", () => {
    expect(activeTypes(0)).toEqual(["X"]);
    expect(activeTypes(PHASE_FLIP_WAVE)).toEqual(["X", "Z"]);
  });
  it("noise is reproducible from the seed", () => {
    const a = runTicks(startWave(newGame(42), 5)), b = runTicks(startWave(newGame(42), 5));
    expect([...a.frame.X]).toEqual([...b.frame.X]);
  });
  it("empirical flip rate per interval matches p_eff", () => {
    let s = startWave(newGame(3), 7), flips = 0, slots = 0;
    for (let k = 0; k < 300; k++) { s = runTicks(s); flips += s.raw.X.reduce((a, b) => a + b, 0); slots += s.lat.n; s = resolveCheckpoint(s, false).state; if (s.phase !== "running") s = { ...s, phase: "running", shields: 3, wave: 0 }; }
    expect(Math.abs(flips / slots - WAVE_P[0])).toBeLessThan(0.006);
  });
});

describe("player and checkpoints", () => {
  it("a tick advances the clock and the sixth tick triggers a checkpoint", () => {
    let s = startWave(newGame(1), 3);
    s = runTicks(s, TICKS_PER_CHECKPOINT - 1);
    expect(s.phase).toBe("running");
    s = tick(s).state;
    expect(s.phase).toBe("checkpoint");
  });
  it("flipping a qubit toggles the hidden frame and only works while running", () => {
    const s = startWave(newGame(1), 3);
    const t = flip(s, 4);
    expect(t.frame.X[4]).toBe(1);
    expect(flip(t, 4).frame.X[4]).toBe(0);
    expect(flip(newGame(1), 4)).toEqual(newGame(1)); // setup phase: ignored
    expect(flip(s, 4, "Z")).toBe(s); // phase flips not active in wave 1
  });
  it("a player who builds a full logical chain loses a shield even with no noise", () => {
    let s = startWave(newGame(1), 3);
    for (const q of [1, 4, 7]) s = flip(s, q); // the middle column: logical X̄, zero syndrome
    expect(syndrome(s.lat, "X", s.frame.X).every((v) => v === 0)).toBe(true);
    const { state, verdict } = resolveCheckpoint({ ...s, phase: "checkpoint" });
    expect(verdict.failed).toBe(true);
    expect(verdict.decoderAloneFailed).toBe(false); // no noise: the decoder alone would have survived
    expect(state.shields).toBe(2);
    expect(state.stats.failures).toBe(1);
  });
  it("a correct manual fix earns the clean bonus", () => {
    let s = startWave(newGame(1), 3);
    s = { ...s, raw: { ...s.raw, X: Uint8Array.from(s.raw.X, (_, q) => (q === 4 ? 1 : 0)) }, frame: { ...s.frame, X: Uint8Array.from(s.frame.X, (_, q) => (q === 4 ? 1 : 0)) } };
    s = flip(s, 4); // the player removes the error
    const { verdict } = resolveCheckpoint({ ...s, phase: "checkpoint" });
    expect(verdict.failed).toBe(false);
    expect(verdict.playerCleared).toBe(true);
    expect(verdict.points).toBe(150);
  });
  it("after a checkpoint the code is re-encoded and the wave advances after three checkpoints", () => {
    let s = startWave(newGame(5), 3);
    for (let c = 0; c < CHECKPOINTS_PER_WAVE; c++) { s = runTicks({ ...s, phase: "running" }); s = resolveCheckpoint(s).state; s = { ...s, shields: 3 }; }
    expect(s.wave).toBe(1);
    expect(s.phase).toBe("setup");
    expect(s.frame.X.every((v) => v === 0)).toBe(true);
  });
  it("decoder assist keeps the syndrome clear after every tick", () => {
    let s = { ...startWave(newGame(9), 7), assist: true };
    for (let k = 0; k < 5; k++) { s = tick(s).state; expect(syndrome(s.lat, "X", s.frame.X).every((v) => v === 0)).toBe(true); }
  });
  it("the checkpoint verdict agrees with an independent logical check", () => {
    let s = startWave(newGame(77), 5);
    for (let k = 0; k < 40; k++) {
      s = runTicks({ ...s, phase: "running", wave: 6, shields: 3 });
      const { verdict } = resolveCheckpoint(s, false);
      const x = verdict.perType.X!;
      const residual = s.frame.X.map((v, q) => v ^ x.uf.correction[q]);
      expect(syndrome(s.lat, "X", residual).every((v) => v === 0)).toBe(true);
      expect(x.logical).toBe(isLogical(s.lat, "X", residual));
      s = resolveCheckpoint(s, false).state;
    }
  });
  it("losing the last shield ends the game; surviving the last wave wins", () => {
    let s = startWave(newGame(1), 3);
    for (const q of [1, 4, 7]) s = flip(s, q);
    expect(resolveCheckpoint({ ...s, phase: "checkpoint", shields: 1 }).state.phase).toBe("over");
    const last = { ...startWave(newGame(1), 3), wave: WAVE_P.length - 1, checkpoint: CHECKPOINTS_PER_WAVE - 1, phase: "checkpoint" as const };
    expect(resolveCheckpoint(last).state.phase).toBe("won");
  });
});

describe("changing the code size", () => {
  it("is free at the start of a round and costs points in the middle; the round restarts but the checkpoint count is kept", async () => {
    const { changeSize, changeSizeCost } = await import("../src/defense/game");
    let s = startWave(newGame(4), 5);
    expect(changeSizeCost(s)).toBe(0);
    s = { ...s, score: 500, checkpoint: 2 };
    s = runTicks(s, 2);
    expect(changeSizeCost(s)).toBe(50);
    const c = changeSize(s);
    expect(c.phase).toBe("setup");
    expect(c.score).toBe(450);
    expect(c.tick).toBe(0);
    expect(c.checkpoint).toBe(2);
    expect(c.frame.X.every((v) => v === 0)).toBe(true);
    const d7 = startWave(c, 7);
    expect(d7.d).toBe(7);
    expect(d7.phase).toBe("running");
    expect(changeSize(newGame(1))).toEqual(newGame(1)); // only while running
  });
});

import { LEVELS, LEVEL_NAMES, pointsFor, setLevel, streakMultiplier, waveP, wilson } from "../src/defense/game";

describe("per-wave stats, levels, streaks, fair counterfactual", () => {
  const play = (s0: DefenseState, n: number, fixer?: (s: DefenseState) => DefenseState) => {
    let s = s0;
    for (let k = 0; k < n; k++) {
      if (s.phase === "setup") s = startWave(s, 5);
      for (let j = 0; j < TICKS_PER_CHECKPOINT; j++) { s = tick(s).state; if (fixer) s = fixer(s); }
      s = resolveCheckpoint(s, false).state;
      if (s.phase === "over" || s.phase === "won") break;
    }
    return s;
  };
  it("byWave counts every real checkpoint once, and agrees with Stats", () => {
    const s = play(startWave(newGame(7), 5), 9);
    expect(s.byWave.reduce((a, w) => a + w.checkpoints, 0)).toBe(s.stats.checkpoints);
    expect(s.byWave.reduce((a, w) => a + w.failures, 0)).toBe(s.stats.failures);
    expect(s.byWave.reduce((a, w) => a + w.aloneFailures, 0)).toBe(s.stats.decoderAloneFailures);
    expect(s.byWave.reduce((a, w) => a + w.waitedFailures, 0)).toBe(s.stats.waitedFailures);
    expect(s.byWave.every((w) => w.checkpoints <= CHECKPOINTS_PER_WAVE)).toBe(true);
    expect(s.byWave[0].p).toBe(WAVE_P[0]);
  });
  it("practice (reveal) checkpoints are not counted", () => {
    const s = play({ ...startWave(newGame(7), 5), reveal: true }, 2);
    expect(s.byWave).toEqual([]);
  });
  it("difficulty schedules", () => {
    expect(LEVEL_NAMES).toEqual(["easy", "normal", "expert"]);
    expect(activeTypes(7, "easy")).toEqual(["X"]);
    expect(activeTypes(1, "expert")).toEqual(["X", "Z"]);
    expect(activeTypes(0, "expert")).toEqual(["X"]);
    expect(activeTypes(3, "normal")).toEqual(["X", "Z"]);
    expect(waveP(0, "easy")).toBeCloseTo(0.035 * 0.7);
    expect(waveP(7, "expert")).toBe(0.184);
    expect(waveP(7, "expert")).toBeLessThanOrEqual(0.2);
    expect(waveP(3, "normal")).toBe(WAVE_P[3]);
    expect(LEVELS.easy.clock).toBeGreaterThan(LEVELS.normal.clock);
    expect(LEVELS.expert.clock).toBeLessThan(1);
  });
  it("level can only be chosen before the first checkpoint", () => {
    const s = setLevel(newGame(1), "expert");
    expect(s.level).toBe("expert");
    expect(setLevel({ ...s, stats: { ...s.stats, checkpoints: 1 } }, "easy").level).toBe("expert");
  });
  it("streak multiplier: +25 % per step after the first, capped at x2", () => {
    expect([0, 1, 2, 3, 5, 9].map(streakMultiplier)).toEqual([1, 1, 1.25, 1.5, 2, 2]);
    expect(pointsFor(0, 3, true, false, false, 3)).toBe(Math.round(150 * 1.5));
    expect(pointsFor(0, 3, true, true, false, 5)).toBe(75);
  });
  it("a clean streak builds on clean checkpoints and resets on a failure", () => {
    let s = startWave(newGame(1), 3);
    const clean = (g: DefenseState) => resolveCheckpoint({ ...g, phase: "checkpoint" }).state;
    s = clean(s); expect(s.streak).toBe(1);
    s = startWave({ ...s, phase: "setup" }, 3);
    s = clean(s); expect(s.streak).toBe(2);
    expect(s.verdicts[1].streakMult).toBe(1.25);
    let bad = startWave({ ...s, phase: "setup" }, 3);
    for (const q of [1, 4, 7]) bad = flip(bad, q);
    bad = resolveCheckpoint({ ...bad, phase: "checkpoint" }).state;
    expect(bad.streak).toBe(0);
  });
  it("assist at any tick of the interval spoils the clean bonus, even if switched off before the check", () => {
    let s = startWave(newGame(1), 3);
    s = { ...s, assist: true }; s = tick(s).state; s = { ...s, assist: false };
    const { verdict } = resolveCheckpoint({ ...s, phase: "checkpoint" });
    expect(verdict.playerCleared).toBe(false);
  });
  it("computer alone plays every round: it does at least as well as waiting until the check", () => {
    let fewer = 0, more = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const s = play(startWave(newGame(seed), 5), 1);
      const v = s.verdicts[0];
      if (v.decoderAloneFailed && !v.waitedFailed) more++; if (!v.decoderAloneFailed && v.waitedFailed) fewer++;
    }
    expect(fewer + more).toBeGreaterThanOrEqual(0);
    expect(fewer).toBeGreaterThanOrEqual(more);
  });
  it("Wilson interval", () => {
    const w = wilson(0, 3);
    expect(w.lo).toBe(0); expect(w.hi).toBeGreaterThan(0.4); expect(w.hi).toBeLessThan(0.7);
  });
});
