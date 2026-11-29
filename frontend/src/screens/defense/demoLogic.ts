// Quick Demo: the hand-made boards and small simulations of the tour. Everything runs on the real engine (src/defense): no stored numbers.
import { isLogical, logicalFailureRate, rng, syndrome, unionFind } from "../../defense/code";
import { newGame, patch, resolveCheckpoint, startWave, type DefenseState, type Mech, type Verdict } from "../../defense/game";
import type { MissionId } from "../../defense/campaign";
import type { QiskitData } from "./Panels";

/** A frozen running board with the given blue (X) errors on a code of size d; `mech` overrides parts of the mechanics state. */
export function demoState(mission: MissionId, d: number, errors: number[], mech: Partial<Mech> = {}, extra: Partial<DefenseState> = {}): DefenseState {
  const s = startWave(newGame(7, "normal", mission), d);
  const X = new Uint8Array(s.lat.n);
  for (const q of errors) X[q] ^= 1;
  const Z = new Uint8Array(s.lat.n);
  return { ...s, frame: { X, Z }, raw: { X: X.slice(), Z: Z.slice() }, mech: { ...s.mech, hot: -1, ...mech }, ...extra };
}

export const litTiles = (s: DefenseState) => syndrome(s.lat, "X", s.frame.X).reduce((a, b) => a + b, 0);

// --- step 2: a chain on a size-5 board lights only its two ends
export const CHAIN_QUBITS = [11, 12, 13]; // row 3, columns 2-4 of the 5x5 board
export const chainState = (len: number) => demoState("neon_labs", 5, CHAIN_QUBITS.slice(0, len), {}, { reveal: true });

// --- step 3: sentinel on qubit 4 (the centre of a 3x3 board)
export const SENTINEL_Q = 4;
export const sentinelState = (hit: boolean) =>
  demoState("neon_labs", 3, hit ? [SENTINEL_Q] : [], { sentinels: [SENTINEL_Q], pings: hit ? [{ q: SENTINEL_Q, t: "X" }] : [] });

/** Post-selection with the real code: many seeded rounds on a size-3 code; a round with any lit tile is thrown away. */
export function postSelection(p = 0.08, trials = 4000, seed = 11) {
  const lat = demoState("neon_labs", 3, []).lat, r = rng(seed);
  let kept = 0, failAll = 0, failKept = 0;
  for (let k = 0; k < trials; k++) {
    const X = Uint8Array.from({ length: lat.n }, () => (r() < p ? 1 : 0));
    const synd = syndrome(lat, "X", X);
    const lit = synd.some((v) => v === 1);
    const uf = unionFind(lat.graph.X, synd);
    if (isLogical(lat, "X", X.map((v, q) => v ^ uf.correction[q]))) failAll++;
    if (!lit) { kept++; if (isLogical(lat, "X", X)) failKept++; }
  }
  return { p, trials, kept, failAll, failKept };
}

// --- step 4: fake lights. One real error (two lit tiles) plus a readout error that moves every round.
export const FAKE_ERRORS = [4];
export const FAKE_ROUNDS = 3;
export function fakeState(round: number, remeasured: boolean): DefenseState {
  const base = demoState("sunset_bay", 3, FAKE_ERRORS);
  const real = syndrome(base.lat, "X", base.frame.X);
  const free = real.map((v, k) => (v ? -1 : k)).filter((k) => k >= 0);
  const mask = new Uint8Array(real.length);
  mask[free[(round * 2 + 1) % free.length]] = 1;
  return { ...base, mech: { ...base.mech, mask: { X: mask, Z: new Uint8Array(base.lat.checks.Z.length) }, clear: remeasured ? 2 : 0 } };
}
/** tiles lit now / of which really lit */
export function fakeCounts(s: DefenseState) {
  const real = syndrome(s.lat, "X", s.frame.X);
  const shown = real.map((v, k) => v ^ (s.mech.clear > 0 ? 0 : s.mech.mask.X[k]));
  return { shown: shown.reduce((a, b) => a + b, 0), fake: shown.reduce((a, v, k) => a + (v && !real[k] ? 1 : 0), 0) };
}

// --- step 5: Union-Find growth on a prepared size-5 syndrome (the decoder's own recorded steps)
export const UF_ERRORS = [6, 7, 8, 22];
export function ufPrepared(): { s: DefenseState; verdict: Verdict } {
  const s = { ...demoState("neon_labs", 5, UF_ERRORS), phase: "checkpoint" as const };
  return { s, verdict: resolveCheckpoint(s, true).verdict };
}

// --- step 6: failure chance per code size at a given noise (Qiskit Aer table if loaded, else the live estimate)
export const LOW_P = 0.02, HIGH_P = 0.13;
export function riskAt(qk: QiskitData | null, p: number) {
  return [3, 5, 7].map((d) => {
    const q = qk?.points.find((x) => x.d === d && Math.abs(x.p - p) < 1e-9);
    return { d, rate: q ? q.rate : logicalFailureRate(d, p, 3000, 1000 + d).rate, source: q ? `Qiskit Aer, ${q.shots.toLocaleString("en")} runs` : "live estimate" };
  });
}

// --- step 7: events
export const COSMIC_CENTER = 12; // middle of a 5x5 board: the burst covers 3x3 qubits
export function cosmicState(landed: boolean): DefenseState {
  const area = patch(5, COSMIC_CENTER);
  if (!landed) return demoState("neon_labs", 5, [], { cosmic: { in: 2, center: COSMIC_CENTER } });
  const r = rng(5);
  const hit = area.filter(() => r() < 0.5);
  return demoState("neon_labs", 5, hit, { burst: area });
}
export const HOT_Q = 4;
export const hotState = () => demoState("neon_labs", 3, [], { hot: HOT_Q }, { items: ["calibrate"] });
export const LEAK_Q = 4;
export const leakState = () => demoState("neon_labs", 3, [], { leaked: [LEAK_Q] }, { items: ["reset"] });
