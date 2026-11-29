// Campaign mechanics of Syndrome Defense (readout errors, items, hot / leaked qubits, cosmic rays, shop) — pure game logic.
import { describe, expect, it } from "vitest";
import { rng, syndrome, unionFind, type Pauli } from "../src/defense/code";
import { COSMIC_WARNING, INVENTORY_SLOTS, ITEM_PRICE, MAX_SENTINELS, MISSIONS, REMEASURE_ROUNDS, SHIELD_FACTOR, SHIELD_ROUNDS, type ItemId, type MissionId, type MissionRules } from "../src/defense/campaign";
import {
  activeTypes, buy, canBuy, canUse, changeSize, flip, newGame, patch, perTickP, resolveCheckpoint, scaleP, sell, shownSyndromes, startWave, syndromes, tick, TICKS_PER_CHECKPOINT, useItem, waveP,
  type DefenseState,
} from "../src/defense/game";

const arr = (a: ArrayLike<number>) => Array.from(a);
const xor = (a: ArrayLike<number>, b: ArrayLike<number>) => Array.from(a, (v, k) => v ^ b[k]);
/** a running game of this mission, with optional rule overrides and a chosen inventory */
function game(mission: MissionId, d = 5, rules: Partial<MissionRules> = {}, items?: ItemId[], seed = 7, wave = 0): DefenseState {
  const g = newGame(seed, "normal", mission);
  const s = startWave({ ...g, wave, mission: { ...g.mission, ...rules } }, d);
  return items ? { ...s, items } : s;
}
/** tick, but stay inside the round forever (for statistics) */
const tickStay = (s: DefenseState) => { const r = tick(s); return { state: { ...r.state, tick: 1, phase: "running" as const }, hits: r.hits }; };
const mask = (n: number, hits: { q: number; t: Pauli }[], t: Pauli) => { const m = new Array(n).fill(0); for (const h of hits) if (h.t === t) m[h.q] ^= 1; return m; };
/** what the "computer alone" frame must be after the tick from `s` to `next` (reference implementation of its rule) */
function expectAloneStep(s: DefenseState, next: DefenseState, hits: { q: number; t: Pauli }[]) {
  for (const t of ["X", "Z"] as Pauli[]) {
    if (!s.mission.waves[Math.min(s.wave, s.mission.waves.length - 1)].types.includes(t)) continue;
    const noised = xor(s.alone[t], mask(s.lat.n, hits, t));
    if (s.mission.readout === 0) { expect(arr(next.alone[t])).toEqual(xor(noised, unionFind(s.lat.graph[t], syndrome(s.lat, t, noised)).correction)); continue; }
    if (next.tick === TICKS_PER_CHECKPOINT) { expect(arr(next.alone[t])).toEqual(noised); continue; } // last round: no decode
    // its own lights through the same readout mask the player gets (never the player's clear view), acting only on lights seen twice in a row
    const view = arr(syndrome(s.lat, t, noised)).map((v, j) => v ^ next.mech.mask[t][j]);
    const act = view.map((v, j) => v & s.mech.alonePrev[t][j]);
    expect(arr(next.alone[t])).toEqual(xor(noised, unionFind(s.lat.graph[t], act).correction));
    expect(arr(next.mech.alonePrev[t])).toEqual(view.map((v, j) => v & (act[j] ^ 1)));
  }
}

describe("readout errors (fake lights)", () => {
  it("change only the displayed syndrome, never the frame nor the checkpoint verdict", () => {
    let noisy = game("sunset_bay", 5, { readout: 0.3 }), clean = game("sunset_bay", 5, { readout: 0 });
    let differed = false;
    for (let k = 0; k < TICKS_PER_CHECKPOINT; k++) {
      noisy = tick(noisy).state; clean = tick(clean).state;
      expect(arr(noisy.frame.X)).toEqual(arr(clean.frame.X));
      expect(arr(noisy.raw.X)).toEqual(arr(clean.raw.X));
      expect(arr(syndromes(noisy).X)).toEqual(arr(syndromes(clean).X));
      if (arr(shownSyndromes(noisy).X).join() !== arr(syndromes(noisy).X).join()) differed = true;
      expect(arr(shownSyndromes(clean).X)).toEqual(arr(syndromes(clean).X));
    }
    expect(differed).toBe(true);
    const a = resolveCheckpoint(noisy, false).verdict, b = resolveCheckpoint(clean, false).verdict;
    expect(a.failed).toBe(b.failed);
    expect(a.perType.X!.logical).toBe(b.perType.X!.logical);
    expect(a.perType.X!.leftDefects).toBe(b.perType.X!.leftDefects);
  });

  it("the computer alone sees the same mask, filters lights over two rounds and skips the last round", () => {
    let s = game("sunset_bay", 5, { readout: 0.3, waves: [{ p: 0.15, types: ["X"] }] });
    let acted = 0;
    for (let k = 0; k < 4 * TICKS_PER_CHECKPOINT; k++) {
      const { state, hits } = tick(s);
      expect(xor(shownSyndromes(state).X, syndromes(state).X)).toEqual(arr(state.mech.mask.X)); // the player's lights carry this mask
      expectAloneStep(s, state, hits);
      acted += xor(state.alone.X, xor(s.alone.X, mask(s.lat.n, hits, "X"))).reduce((a, b) => a + b, 0);
      s = state.phase === "running" ? state : resolveCheckpoint(state, false).state;
    }
    expect(acted).toBeGreaterThan(0);
  });
  it("the computer alone does not use the player's Re-measure", () => {
    const s = game("sunset_bay", 5, { readout: 0.3, waves: [{ p: 0.15, types: ["X"] }] });
    let a = s, b = { ...s, mech: { ...s.mech, clear: 99 } };
    for (let k = 0; k < TICKS_PER_CHECKPOINT; k++) { a = tick(a).state; b = { ...tick(b).state, mech: { ...tick(b).state.mech, clear: 99 } }; expect(arr(a.alone.X)).toEqual(arr(b.alone.X)); }
  });
  it("without readout errors the computer alone decodes every round, last one included", () => {
    let s = game("neon_labs", 5, { waves: [{ p: 0.15, types: ["X"] }] });
    for (let k = 0; k < TICKS_PER_CHECKPOINT; k++) { const { state, hits } = tick(s); expectAloneStep(s, state, hits); expect(arr(syndrome(s.lat, "X", state.alone.X)).every((v) => v === 0)).toBe(true); s = state; }
  });
  it("the computer helper (assist) decodes the noisy view the player sees", () => {
    const base = { ...game("sunset_bay", 5, { readout: 0.4, waves: [{ p: 0.15, types: ["X"] }] }), assist: true };
    for (const clear of [0, 99]) {
      let s = { ...base, mech: { ...base.mech, clear } };
      for (let k = 0; k < 4; k++) {
        const { state, hits } = tick(s);
        const noised = xor(s.frame.X, mask(s.lat.n, hits, "X"));
        const y = arr(syndrome(s.lat, "X", noised)).map((v, j) => v ^ (clear ? 0 : state.mech.mask.X[j]));
        expect(arr(state.frame.X)).toEqual(xor(noised, unionFind(s.lat.graph.X, y).correction));
        s = state;
      }
    }
  });

  it("Re-measure gives a clean view for REMEASURE_ROUNDS rounds, the current one included", () => {
    let s = game("sunset_bay", 5, { readout: 0.5 }, ["remeasure", "remeasure"]);
    s = tick(s).state; // a noisy round
    expect(canUse(s, "remeasure")).toBe(true);
    s = useItem(s, 0);
    expect(s.mech.clear).toBe(REMEASURE_ROUNDS);
    expect(s.items).toEqual(["remeasure"]);
    expect(canUse(s, "remeasure")).toBe(false);
    for (let k = 0; k < REMEASURE_ROUNDS; k++) {
      expect(arr(shownSyndromes(s).X)).toEqual(arr(syndromes(s).X));
      if (k < REMEASURE_ROUNDS - 1) s = tick(s).state;
    }
    s = tick(s).state;
    expect(s.mech.clear).toBe(0);
    expect(s.mech.mask.X.some((v) => v)).toBe(true); // with readout 0.5 the mask is back (seeded)
  });

  it("Re-measure is useless (and refused) where there are no fake lights", () => {
    const s = game("neon_labs", 3, {}, ["remeasure"]);
    expect(useItem(s, 0)).toBe(s);
  });
});

describe("Discard round", () => {
  it("resets the round, counts it, judges nothing and keeps the hearts", () => {
    let s = game("neon_labs", 5, { waves: [{ p: 0.2, types: ["X"] }] }, ["discard"]);
    s = { ...s, shields: 2 };
    for (let k = 0; k < 3; k++) s = tick(s).state;
    expect(s.frame.X.some((v) => v)).toBe(true);
    const before = s;
    s = useItem(s, 0);
    expect(s.tick).toBe(0);
    expect(s.phase).toBe("running");
    expect(s.frame.X.some((v) => v) || s.raw.X.some((v) => v) || s.alone.X.some((v) => v)).toBe(false);
    expect(s.stats.discarded).toBe(1);
    expect(s.stats.checkpoints).toBe(before.stats.checkpoints);
    expect(s.verdicts.length).toBe(before.verdicts.length);
    expect(s.checkpoint).toBe(before.checkpoint);
    expect(s.shields).toBe(2);
    expect(s.score).toBe(before.score);
    expect(s.items).toEqual([]);
  });
});

describe("sentinels", () => {
  it("need a target, at most MAX_SENTINELS, never two on one qubit", () => {
    let s = game("neon_labs", 5, {}, ["sentinel", "sentinel", "sentinel"]);
    expect(useItem(s, 0)).toBe(s);
    expect(useItem(s, 0, -1)).toBe(s);
    expect(useItem(s, 0, s.lat.n)).toBe(s);
    s = useItem(s, 0, 4);
    expect(s.mech.sentinels).toEqual([4]);
    expect(useItem(s, 0, 4)).toBe(s);
    s = useItem(useItem(s, 0, 7), 0, 12);
    expect(s.mech.sentinels).toEqual([4, 7, 12]);
    s = { ...s, items: ["sentinel"] };
    expect(canUse(s, "sentinel")).toBe(false);
    expect(useItem(s, 0, 1)).toBe(s);
    expect(MAX_SENTINELS).toBe(3);
  });
  it("ping exactly when their qubit is hit", () => {
    let s = game("neon_labs", 5, { waves: [{ p: 0.2, types: ["X"] }] });
    s = { ...s, mech: { ...s.mech, sentinels: [0, 6, 12] } };
    let pinged = 0;
    for (let k = 0; k < 200; k++) {
      const { state, hits } = tickStay(s);
      expect(state.mech.pings).toEqual(hits.filter((h) => [0, 6, 12].includes(h.q)));
      pinged += state.mech.pings.length;
      s = state;
    }
    expect(pinged).toBeGreaterThan(0);
  });
  it("stay for the whole wave, across checkpoints", () => {
    let s = game("neon_labs", 5, {}, ["sentinel"]);
    s = useItem(s, 0, 3);
    for (let k = 0; k < TICKS_PER_CHECKPOINT; k++) s = tick(s).state;
    s = resolveCheckpoint(s, false).state;
    expect(s.mech.sentinels).toEqual([3]);
  });
});

describe("decoupling shield", () => {
  const rate = (shield: boolean) => {
    let s = game("quantum_core", 7, {}, [], 11, 2); // wave 3: X and Z, p = 0.08
    let x = 0, z = 0, ticks = 0;
    for (let k = 0; k < 3000; k++) {
      if (shield) s = { ...s, mech: { ...s.mech, shield: 99 } };
      const { state, hits } = tickStay(s);
      x += hits.filter((h) => h.t === "X").length; z += hits.filter((h) => h.t === "Z").length; ticks++;
      s = state;
    }
    const slots = ticks * 49;
    return { x: x / slots, z: z / slots, p: s.mission.waves[2].p };
  };
  it("halves the phase-flip (Z) rate and leaves bit flips (X) alone", () => {
    const off = rate(false), on = rate(true);
    const pt = perTickP(off.p), ptHalf = perTickP(off.p * SHIELD_FACTOR);
    expect(Math.abs(off.x / pt - 1)).toBeLessThan(0.12);
    expect(Math.abs(off.z / pt - 1)).toBeLessThan(0.12);
    expect(Math.abs(on.x / pt - 1)).toBeLessThan(0.12);
    expect(Math.abs(on.z / ptHalf - 1)).toBeLessThan(0.15);
    expect(on.z / on.x).toBeGreaterThan(0.35);
    expect(on.z / on.x).toBeLessThan(0.65);
  });
  it("lasts SHIELD_ROUNDS rounds and needs phase flips", () => {
    let s = game("quantum_core", 5, {}, ["shield"], 3, 0); // wave 1: X only
    expect(canUse(s, "shield")).toBe(false);
    s = game("quantum_core", 5, {}, ["shield"], 3, 1);
    s = useItem(s, 0);
    expect(s.mech.shield).toBe(SHIELD_ROUNDS);
    s = tick(s).state;
    expect(s.mech.shield).toBe(SHIELD_ROUNDS - 1);
  });
  it("is not cut short by a checkpoint inside the wave (bug fix)", () => {
    let s = game("quantum_core", 5, {}, ["shield"], 3, 1);
    for (let k = 0; k < TICKS_PER_CHECKPOINT - 2; k++) s = tick(s).state;
    s = useItem(s, 0);
    for (let k = 0; k < 2; k++) s = tick(s).state;
    s = resolveCheckpoint(s, false).state;
    expect(s.phase).toBe("running");
    expect(s.mech.shield).toBe(SHIELD_ROUNDS - 2);
  });
});

describe("hot qubit and Calibrate", () => {
  it("one hidden qubit per wave is hit far more often than the others", () => {
    let s = game("circuit_harbor", 5, { cosmic: 0 }, [], 5);
    const hot = s.mech.hot;
    expect(hot).toBeGreaterThanOrEqual(0);
    expect(hot).toBeLessThan(s.lat.n);
    const count = new Array(s.lat.n).fill(0);
    for (let k = 0; k < 2000; k++) { const { state, hits } = tickStay(s); for (const h of hits) count[h.q]++; s = state; }
    const others = count.filter((_, q) => q !== hot), mean = others.reduce((a, b) => a + b, 0) / others.length;
    expect(count[hot]).toBeGreaterThan(3 * mean);
    expect(count[hot]).toBeGreaterThan(Math.max(...others));
  });
  it("Calibrate finds and repairs it for the rest of the wave", () => {
    let s = game("circuit_harbor", 5, { cosmic: 0 }, ["calibrate"], 5);
    const hot = s.mech.hot;
    s = useItem(s, 0);
    expect(s.mech.scanned).toBe(hot);
    expect(s.mech.hot).toBe(-1);
    expect(canUse(s, "calibrate")).toBe(false);
    const count = new Array(s.lat.n).fill(0);
    for (let k = 0; k < 2000; k++) { const { state, hits } = tickStay(s); for (const h of hits) count[h.q]++; s = state; }
    const mean = count.reduce((a, b) => a + b, 0) / count.length;
    expect(count[hot]).toBeLessThan(2 * mean);
    // changing size back to the same code inside the wave does not bring the hot qubit back
    const again = startWave(changeSize(s), 5);
    expect(again.mech.hot).toBe(-1);
    expect(again.mech.scanned).toBe(hot);
  });
  it("cannot be used where there is no hot qubit", () => {
    const s = game("quantum_core", 5, {}, ["calibrate"]);
    expect(canUse(s, "calibrate")).toBe(false);
    expect(useItem(s, 0)).toBe(s);
  });
  it("the hot qubit's rate scales per interval: hot = the channel applied `hot` times", () => {
    const rules = { ...MISSIONS.circuit_harbor, hot: 5, cosmic: 0, readout: 0, waves: [{ p: 0.06, types: ["X"] as Pauli[] }] };
    let s = game("circuit_harbor", 3, rules, [], 21);
    const hot = s.mech.hot;
    let n = 0, k = 0;
    for (; k < 6000; k++) { const { state, hits } = tickStay(s); n += hits.filter((h) => h.q === hot).length; s = state; }
    const expected = perTickP(scaleP(0.06, 5));
    expect(Math.abs(n / k / expected - 1)).toBeLessThan(0.15);
    expect(scaleP(0.06, 1)).toBeCloseTo(0.06, 12);
    expect(scaleP(0.06, 0.5)).toBeLessThan(0.031);
    expect(scaleP(0.3, 5)).toBeLessThan(0.5);
  });
});

describe("leakage and Reset", () => {
  it("a leaked qubit flips about half the rounds; Reset brings it back", () => {
    let s = game("nexus_central", 5, { leak: 0, cosmic: 0 }, ["reset"]);
    expect(canUse(s, "reset")).toBe(false);
    s = { ...s, mech: { ...s.mech, leaked: [8], hot: -1 } };
    let flips = 0, rounds = 0;
    for (let k = 0; k < 1000; k++) {
      const { state, hits } = tickStay(s);
      flips += hits.filter((h) => h.q === 8 && h.t === "X").length; rounds++;
      s = state;
    }
    expect(Math.abs(flips / rounds - 0.5)).toBeLessThan(0.06);
    expect(canUse(s, "reset")).toBe(true);
    s = useItem(s, 0);
    expect(s.mech.leaked).toEqual([]);
  });
  it("a qubit that leaks acts leaked in that same round", () => {
    let onLeaked = 0;
    const N = 300;
    for (let seed = 1; seed <= N; seed++) {
      const s = game("nexus_central", 5, { leak: 1, cosmic: 0, hot: 0, readout: 0, waves: [{ p: 0, types: ["X"] }] }, [], seed);
      const { state, hits } = tick(s);
      expect(state.mech.leaked.length).toBe(1);
      onLeaked += hits.filter((h) => h.q === state.mech.leaked[0]).length;
    }
    expect(Math.abs(onLeaked / N - 0.5)).toBeLessThan(0.1);
  });
  it("leaks happen at the mission rate, one qubit at a time", () => {
    let s = game("nexus_central", 5, { leak: 0.5 });
    for (let k = 0; k < 20 && !s.mech.leaked.length; k++) s = tickStay(s).state;
    expect(s.mech.leaked.length).toBe(1);
    for (let k = 0; k < 20; k++) { s = tickStay(s).state; expect(s.mech.leaked.length).toBe(1); }
  });
});

describe("cosmic rays", () => {
  const quiet = { waves: [{ p: 0, types: ["X", "Z"] as Pauli[] }], cosmic: 1, hot: 0, leak: 0, readout: 0 };
  it("are scheduled only at the first round of a checkpoint interval", () => {
    let s = game("circuit_harbor", 5, quiet);
    s = tick(s).state;
    expect(s.mech.cosmic).not.toBeNull();
    expect(s.mech.cosmic!.in).toBe(COSMIC_WARNING);
    // cancel it: no new one may appear at later rounds of the interval
    s = { ...s, mech: { ...s.mech, cosmic: null } };
    while (s.phase === "running") { s = tick(s).state; expect(s.mech.cosmic).toBeNull(); }
  });
  it("land exactly COSMIC_WARNING rounds after the warning round, inside the 3×3 patch, identically in every frame", () => {
    let total = 0;
    for (let seed = 1; seed <= 20; seed++) {
      let s = game("circuit_harbor", 5, quiet, [], seed);
      s = tick(s).state;
      const center = s.mech.cosmic!.center, area = patch(5, center);
      for (let k = 0; k < COSMIC_WARNING - 1; k++) {
        const r = tick(s); s = r.state;
        expect(r.hits).toEqual([]);
        expect(s.mech.cosmic).not.toBeNull();
      }
      const { state, hits } = tick(s);
      expect(state.mech.cosmic).toBeNull();
      expect(state.mech.burst).toEqual(area);
      for (const h of hits) expect(area).toContain(h.q);
      for (const t of ["X", "Z"] as Pauli[]) {
        expect(xor(state.frame[t], s.frame[t])).toEqual(mask(s.lat.n, hits, t));
        expect(xor(state.raw[t], s.raw[t])).toEqual(mask(s.lat.n, hits, t));
      }
      total += hits.length;
      expect(tick(state).state.mech.burst).toEqual([]);
    }
    expect(total).toBeGreaterThan(20);
  });
  it("patch is the clipped 3×3 neighbourhood", () => {
    expect(patch(5, 12)).toEqual([6, 7, 8, 11, 12, 13, 16, 17, 18]);
    expect(patch(5, 0)).toEqual([0, 1, 5, 6]);
    expect(patch(3, 8)).toEqual([4, 5, 7, 8]);
  });
});

describe("fairness: every error lands identically in frame, raw and computer-alone", () => {
  it("with every mechanic on", () => {
    let s = game("nexus_central", 5, { cosmic: 1, leak: 0.2, readout: 0.1, waves: [{ p: 0.3, types: ["X", "Z"] }] }, [], 9, 0);
    for (let k = 0; k < 120; k++) {
      const { state, hits } = tick(s);
      for (const t of ["X", "Z"] as Pauli[]) {
        const m = mask(s.lat.n, hits, t);
        expect(xor(state.frame[t], s.frame[t])).toEqual(m);
        expect(xor(state.raw[t], s.raw[t])).toEqual(m);
      }
      expectAloneStep(s, state, hits); // alone = (alone + the same errors) + its own correction
      expect(new Set(hits.map((h) => `${h.t}${h.q}`)).size).toBe(hits.length); // a hit is a net change: never listed twice
      s = state.phase === "running" ? state : resolveCheckpoint(state, false).state;
      if (s.phase !== "running") s = startWave({ ...s, phase: "setup", shields: 3, wave: 0 }, 5);
    }
  });
});

describe("arcade mode is unchanged", () => {
  /** the arcade tick as it was before the campaign mechanics */
  function oldTick(s: DefenseState): DefenseState {
    const r = rng(s.seed + s.draws * 7919), pt = perTickP(waveP(s.wave, s.level));
    const frame = { X: s.frame.X.slice(), Z: s.frame.Z.slice() }, raw = { X: s.raw.X.slice(), Z: s.raw.Z.slice() }, alone = { X: s.alone.X.slice(), Z: s.alone.Z.slice() };
    for (const t of activeTypes(s.wave, s.level)) for (let q = 0; q < s.lat.n; q++) if (r() < pt) { frame[t][q] ^= 1; raw[t][q] ^= 1; alone[t][q] ^= 1; }
    for (const t of activeTypes(s.wave, s.level)) { const c = unionFind(s.lat.graph[t], syndrome(s.lat, t, alone[t])).correction; for (let q = 0; q < s.lat.n; q++) alone[t][q] ^= c[q]; }
    return { ...s, frame, raw, alone, draws: s.draws + 1, tick: s.tick + 1 };
  }
  it("produces the same errors as the original rules for a fixed seed", () => {
    for (const wave of [0, 4]) {
      let a = startWave({ ...newGame(1234), wave }, 5), b = a;
      for (let k = 0; k < 60; k++) {
        a = { ...tick(a).state, tick: 0, phase: "running" };
        b = { ...oldTick(b), tick: 0 };
        expect(arr(a.frame.X)).toEqual(arr(b.frame.X));
        expect(arr(a.frame.Z)).toEqual(arr(b.frame.Z));
        expect(arr(a.alone.X)).toEqual(arr(b.alone.X));
        expect(arr(a.alone.Z)).toEqual(arr(b.alone.Z));
      }
      expect(a.mech.hot).toBe(-1);
      expect(a.mech.cosmic).toBeNull();
      expect(a.mech.leaked).toEqual([]);
      expect(arr(shownSyndromes(a).X)).toEqual(arr(syndromes(a).X));
    }
  });
});

describe("decoder hint", () => {
  it("rings the decoder's fix, survives a quiet round, and loses only the ring that was clicked", () => {
    let s = game("academy", 3, { waves: [{ p: 0, types: ["X"] }] }, ["hint"]);
    expect(canUse(s, "hint")).toBe(false); // nothing to suggest before the first round
    s = tick(s).state;
    s = { ...s, frame: { ...s.frame, X: Uint8Array.from([0, 0, 0, 1, 0, 0, 0, 0, 1]) } };
    s = useItem(s, 0);
    const h = s.mech.hint!;
    expect(arr(h.X)).toEqual(arr(unionFind(s.lat.graph.X, syndromes(s).X).correction));
    const ringed = arr(h.X).flatMap((v, q) => (v ? [q] : []));
    expect(ringed.length).toBeGreaterThan(0);
    s = tick(s).state; // p = 0: no new errors
    expect(s.mech.hint).not.toBeNull();
    const after = flip(s, ringed[0]);
    if (ringed.length > 1) expect(arr(after.mech.hint!.X)).toEqual(arr(h.X).map((v, q) => (q === ringed[0] ? 0 : v)));
    else expect(after.mech.hint).toBeNull();
    const other = flip(s, arr(h.X).findIndex((v) => !v));
    expect(other.mech.hint).toBeNull();
  });
});

describe("shop", () => {
  it("buy and sell follow the slot and credit rules", () => {
    let s = newGame(1, "normal", "neon_labs"); // 30 credits, gift: sentinel + discard
    expect(s.items.length).toBe(2);
    expect(s.credits).toBe(30);
    expect(canBuy(s, "shield")).toBe(false); // not sold here
    expect(canBuy(s, "sentinel")).toBe(true);
    s = buy(s, "hint");
    expect(s.items).toEqual(["sentinel", "discard", "hint"]);
    expect(s.credits).toBe(30 - ITEM_PRICE.hint);
    expect(s.items.length).toBe(INVENTORY_SLOTS);
    const rich = { ...s, credits: 999 };
    expect(canBuy(rich, "hint")).toBe(false); // bag full
    expect(buy(rich, "hint")).toBe(rich);
    s = sell(s, 0);
    expect(s.items).toEqual(["discard", "hint"]);
    expect(s.credits).toBe(30 - ITEM_PRICE.hint + Math.floor(ITEM_PRICE.sentinel / 2));
    expect(canBuy(s, "discard")).toBe(false); // 25 credits < 40
    expect(buy(s, "discard")).toBe(s);
    const running = startWave(s, 3);
    expect(canBuy({ ...running, credits: 999 }, "hint")).toBe(false);
    expect(sell(running, 0)).toBe(running);
    expect(sell(s, 5)).toBe(s);
  });
  it("credits are earned at a survived checkpoint in shop missions only", () => {
    let s = game("neon_labs", 3, { waves: [{ p: 0, types: ["X"] }] });
    const c = s.credits;
    for (let k = 0; k < TICKS_PER_CHECKPOINT; k++) s = tick(s).state;
    const r = resolveCheckpoint(s, false);
    expect(r.verdict.credits).toBeGreaterThan(0);
    expect(r.state.credits).toBe(c + r.verdict.credits);
    let a = startWave(newGame(1), 3);
    for (let k = 0; k < TICKS_PER_CHECKPOINT; k++) a = tick(a).state;
    expect(resolveCheckpoint(a, false).verdict.credits).toBe(0);
  });
  it("items cannot be used outside a round", () => {
    const s = newGame(1, "normal", "neon_labs");
    expect(useItem(s, 1)).toBe(s);
  });
});

describe("cosmic bursts and pings use the net change", () => {
  it("hits and sentinel pings are the net change of the frame in a burst round (never a qubit twice)", () => {
    for (let seed = 1; seed <= 60; seed++) {
      let s = game("circuit_harbor", 3, { cosmic: 1, hot: 0, readout: 0, waves: [{ p: 0.45, types: ["X"] }] }, [], seed);
      s = { ...s, mech: { ...s.mech, sentinels: [0, 4, 8] } };
      s = tick(s).state;
      for (let k = 0; k < COSMIC_WARNING - 1; k++) s = tick(s).state;
      const { state, hits } = tick(s); // the landing round
      expect(state.mech.burst.length).toBeGreaterThan(0);
      expect(mask(s.lat.n, hits, "X")).toEqual(xor(state.frame.X, s.frame.X));
      expect(new Set(hits.map((h) => h.q)).size).toBe(hits.length);
      expect(state.mech.pings).toEqual(hits.filter((h) => [0, 4, 8].includes(h.q)));
    }
  });
});

describe("rounds carry over inside a wave, reset at its end", () => {
  const until = (s: DefenseState) => { while (s.phase === "running") s = tick(s).state; return s; };
  it("Discard resets the round like a new interval but keeps a running shield", () => {
    let s = game("nexus_central", 5, { readout: 0.3, cosmic: 1 }, ["discard"], 4);
    s = tick(s).state;
    s = { ...s, mech: { ...s.mech, shield: 3, clear: 2, sentinels: [2], hint: { X: new Uint8Array(25).fill(1), Z: new Uint8Array(25) } } };
    expect(s.mech.cosmic).not.toBeNull();
    s = useItem(s, 0);
    expect(s.mech.shield).toBe(3);
    expect(s.mech.clear).toBe(0);
    expect(s.mech.cosmic).toBeNull();
    expect(s.mech.hint).toBeNull();
    expect(s.mech.pings).toEqual([]);
    expect(s.mech.burst).toEqual([]);
    expect(s.mech.mask.X.some((v) => v) || s.mech.alonePrev.X.some((v) => v)).toBe(false);
    expect(s.mech.sentinels).toEqual([2]);
  });
  it("shield and clear view survive a checkpoint inside the wave and end with the wave", () => {
    let s = game("quantum_core", 5, { readout: 0.2 }, [], 3, 1);
    s = until(s);
    s = { ...s, mech: { ...s.mech, shield: 4, clear: 2 } };
    let r = resolveCheckpoint(s, false).state;
    expect(r.phase).toBe("running");
    expect(r.mech.shield).toBe(4);
    expect(r.mech.clear).toBe(2);
    s = { ...r, checkpoint: r.mission.checkpointsPerWave - 1 };
    s = until(s);
    s = { ...s, mech: { ...s.mech, shield: 4, clear: 2 } };
    r = resolveCheckpoint(s, false).state;
    expect(r.phase).toBe("setup");
    expect(r.mech.shield).toBe(0);
    expect(r.mech.clear).toBe(0);
  });
});

describe("hearts at the end of a wave", () => {
  const lastCheck = (s: DefenseState) => { s = { ...s, checkpoint: s.mission.checkpointsPerWave - 1, shields: 2 }; while (s.phase === "running") s = tick(s).state; return s; };
  const quiet = { waves: [{ p: 0, types: ["X"] as Pauli[] }, { p: 0, types: ["X"] as Pauli[] }] };
  it("a surviving wave repairs a heart", () => {
    const r = resolveCheckpoint(lastCheck(game("neon_labs", 3, quiet)), false).state;
    expect(r.phase).toBe("setup");
    expect(r.shields).toBe(3);
  });
  it("no heart is repaired on the winning checkpoint", () => {
    const r = resolveCheckpoint(lastCheck(game("neon_labs", 3, quiet, [], 7, 1)), false).state;
    expect(r.phase).toBe("won");
    expect(r.shields).toBe(2);
  });
  it("a practice (show errors) checkpoint does not repair a heart", () => {
    const r = resolveCheckpoint({ ...lastCheck(game("academy", 3, quiet)), reveal: true }, false).state;
    expect(r.phase).toBe("setup");
    expect(r.shields).toBe(2);
  });
});

describe("items need a round in progress", () => {
  it("hint, re-measure and discard wait for the first round of noise", () => {
    const s = game("sunset_bay", 3, {}, ["hint", "remeasure", "discard"]);
    for (const it of ["hint", "remeasure", "discard"] as ItemId[]) expect(canUse(s, it)).toBe(false);
    const t = tick(s).state;
    for (const it of ["hint", "remeasure", "discard"] as ItemId[]) expect(canUse(t, it)).toBe(true);
  });
});
