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
