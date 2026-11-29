// Syndrome Defense — game rules as pure functions (no React), so they can be unit-tested and replayed from a seed.
//
// Loop: the code runs in rounds ("ticks"). Every tick each data qubit suffers a bit flip (and, from wave 5, a phase flip) with a small
// probability. The player only sees the stabilizer lights (the syndrome), never the errors, and fixes qubits by clicking them. After K ticks a
// CHECKPOINT reads the logical qubit out: the Union-Find decoder first cleans whatever syndrome is left, then we check whether the residual is a
// logical operator. If it is, a shield is lost. The frame is then reset (re-encoding), so every checkpoint interval is an independent trial.
//
// Per-interval noise: K independent flips of probability p_t give an odd number of flips with probability p_eff = (1 - (1 - 2 p_t)^K) / 2.
// We fix p_eff per wave (the number the player and the Qiskit data talk about) and derive p_t from it exactly.
import { isLogical, makeLattice, rng, syndrome, unionFind, type Lattice, type Pauli, type UfResult } from "./code";

export const TICKS_PER_CHECKPOINT = 6;
export const CHECKPOINTS_PER_WAVE = 3;
/** effective physical error rate per checkpoint interval, per error type, for waves 1..8 */
export const WAVE_P = [0.035, 0.05, 0.065, 0.08, 0.095, 0.11, 0.13, 0.16] as const;
/** from this wave (0-based) on, phase flips (Z errors) arrive as well */
export const PHASE_FLIP_WAVE = 3;
export const START_SHIELDS = 3;
export const DISTANCES = [3, 5, 7] as const;

export const perTickP = (pEff: number, k = TICKS_PER_CHECKPOINT) => (1 - Math.pow(1 - 2 * pEff, 1 / k)) / 2;
export const activeTypes = (wave: number): Pauli[] => (wave >= PHASE_FLIP_WAVE ? ["X", "Z"] : ["X"]);

export type Phase = "setup" | "running" | "checkpoint" | "over" | "won";
type Frames = Record<Pauli, Uint8Array>;

export interface Verdict {
  wave: number; checkpoint: number; d: number; pEff: number;
  /** per error type: what was left for the decoder, what it did, and the result */
  perType: Partial<Record<Pauli, { leftDefects: number; uf: UfResult; logical: boolean; decoderAloneLogical: boolean; playerCleared: boolean }>>;
  failed: boolean;
  decoderAloneFailed: boolean;
  /** the player had cleared every light before the checkpoint (the decoder had nothing to do) */
  playerCleared: boolean;
  points: number;
}

export interface Stats { checkpoints: number; failures: number; decoderAloneFailures: number; playerClearedCount: number; playerClearedCorrect: number; clicks: number; assistedCheckpoints: number }

export interface DefenseState {
  phase: Phase;
  seed: number;
  draws: number; // random numbers consumed so far (the RNG is re-derived from seed + draws, so the state stays plain data)
  wave: number;
  checkpoint: number;
  tick: number;
  d: number;
  lat: Lattice;
  frame: Frames; // actual Pauli frame: noise + player's corrections (hidden from the player)
  raw: Frames; // noise only since the last checkpoint (what the decoder alone would have faced)
  tool: Pauli;
  assist: boolean; // decoder cleans the syndrome every tick (score halved)
  reveal: boolean; // practice: show the hidden errors (no score)
  shields: number;
  score: number;
  stats: Stats;
  verdicts: Verdict[];
}

const zeros = (n: number): Frames => ({ X: new Uint8Array(n), Z: new Uint8Array(n) });

export function newGame(seed = Date.now() % 2147483647): DefenseState {
  const lat = makeLattice(3);
  return {
    phase: "setup", seed, draws: 0, wave: 0, checkpoint: 0, tick: 0, d: 3, lat, frame: zeros(lat.n), raw: zeros(lat.n), tool: "X", assist: false, reveal: false,
    shields: START_SHIELDS, score: 0, verdicts: [],
    stats: { checkpoints: 0, failures: 0, decoderAloneFailures: 0, playerClearedCount: 0, playerClearedCorrect: 0, clicks: 0, assistedCheckpoints: 0 },
  };
}

/** Start (or continue with) the current wave on a code of distance d. */
export function startWave(s: DefenseState, d: number): DefenseState {
  if (s.phase !== "setup") return s;
  const lat = d === s.lat.d ? s.lat : makeLattice(d);
  return { ...s, phase: "running", d, lat, frame: zeros(lat.n), raw: zeros(lat.n), tick: 0, tool: "X" };
}

export function syndromes(s: DefenseState): Record<Pauli, Uint8Array> {
  return { X: syndrome(s.lat, "X", s.frame.X), Z: syndrome(s.lat, "Z", s.frame.Z) };
}

/** One round of noise. Returns the new state and the qubits that were hit (for effects only — never shown unless reveal is on). */
export function tick(s: DefenseState): { state: DefenseState; hits: { q: number; t: Pauli }[] } {
  if (s.phase !== "running") return { state: s, hits: [] };
  const r = rng(s.seed + s.draws * 7919);
  const pt = perTickP(WAVE_P[s.wave]);
  const frame: Frames = { X: s.frame.X.slice(), Z: s.frame.Z.slice() };
  const raw: Frames = { X: s.raw.X.slice(), Z: s.raw.Z.slice() };
  const hits: { q: number; t: Pauli }[] = [];
  let draws = s.draws + 1;
  for (const t of activeTypes(s.wave)) for (let q = 0; q < s.lat.n; q++) {
    if (r() < pt) { frame[t][q] ^= 1; raw[t][q] ^= 1; hits.push({ q, t }); }
  }
  if (s.assist) for (const t of activeTypes(s.wave)) {
    const { correction } = unionFind(s.lat.graph[t], syndrome(s.lat, t, frame[t]));
    for (let q = 0; q < s.lat.n; q++) frame[t][q] ^= correction[q];
  }
  draws++;
  const t1 = s.tick + 1;
  return { state: { ...s, frame, raw, draws, tick: t1, phase: t1 >= TICKS_PER_CHECKPOINT ? "checkpoint" : "running" }, hits };
}

/** The player applies the current tool (X or Z) to data qubit q. */
export function flip(s: DefenseState, q: number, t: Pauli = s.tool): DefenseState {
  if (s.phase !== "running" || q < 0 || q >= s.lat.n || !activeTypes(s.wave).includes(t)) return s;
  const frame: Frames = { ...s.frame, [t]: s.frame[t].slice() };
  frame[t][q] ^= 1;
  return { ...s, frame, stats: { ...s.stats, clicks: s.stats.clicks + 1 } };
}

/** Points it costs to change the code size in the middle of a checkpoint round (free at the start of a round). */
export const changeSizeCost = (s: DefenseState): number => (s.phase === "running" && s.tick > 0 ? 50 * (s.wave + 1) : 0);

/** Go back to the code-size choice for the current wave. The current checkpoint round restarts with a fresh code, so changing size in the
 *  middle of a round costs points (otherwise it would be a free way to wipe the errors before a checkpoint). */
export function changeSize(s: DefenseState): DefenseState {
  if (s.phase !== "running") return s;
  const n = s.lat.n;
  return { ...s, phase: "setup", tick: 0, frame: zeros(n), raw: zeros(n), score: Math.max(0, s.score - changeSizeCost(s)) };
}

export const setTool = (s: DefenseState, tool: Pauli): DefenseState => (activeTypes(s.wave).includes(tool) ? { ...s, tool } : s);
export const setAssist = (s: DefenseState, assist: boolean): DefenseState => ({ ...s, assist });
export const setReveal = (s: DefenseState, reveal: boolean): DefenseState => ({ ...s, reveal });

export function pointsFor(wave: number, d: number, playerCleared: boolean, assist: boolean, reveal: boolean): number {
  if (reveal) return 0;
  const base = 100 * (wave + 1) + 20 * (d - 3);
  const bonus = playerCleared ? 50 * (wave + 1) : 0;
  return Math.round((base + bonus) * (assist ? 0.5 : 1));
}

/** Read the logical qubit out: decoder on what is left, logical check, scoring, then reset for the next interval. */
export function resolveCheckpoint(s: DefenseState, recordSteps = true): { state: DefenseState; verdict: Verdict } {
  const perType: Verdict["perType"] = {};
  let failed = false, decoderAloneFailed = false, playerCleared = true;
  for (const t of activeTypes(s.wave)) {
    const synd = syndrome(s.lat, t, s.frame[t]);
    const leftDefects = synd.reduce((a, b) => a + b, 0);
    const uf = unionFind(s.lat.graph[t], synd, recordSteps);
    const residual = s.frame[t].map((v, q) => v ^ uf.correction[q]);
    const logical = isLogical(s.lat, t, residual);
    const alone = unionFind(s.lat.graph[t], syndrome(s.lat, t, s.raw[t]));
    const decoderAloneLogical = isLogical(s.lat, t, s.raw[t].map((v, q) => v ^ alone.correction[q]));
    perType[t] = { leftDefects, uf, logical, decoderAloneLogical, playerCleared: leftDefects === 0 };
    failed ||= logical; decoderAloneFailed ||= decoderAloneLogical; playerCleared &&= leftDefects === 0;
  }
  const points = failed ? 0 : pointsFor(s.wave, s.d, playerCleared && !s.assist, s.assist, s.reveal);
  const verdict: Verdict = { wave: s.wave, checkpoint: s.checkpoint, d: s.d, pEff: WAVE_P[s.wave], perType, failed, decoderAloneFailed, playerCleared, points };
  const counted = !s.reveal;
  const stats: Stats = counted ? {
    ...s.stats,
    checkpoints: s.stats.checkpoints + 1,
    failures: s.stats.failures + (failed ? 1 : 0),
    decoderAloneFailures: s.stats.decoderAloneFailures + (decoderAloneFailed ? 1 : 0),
    playerClearedCount: s.stats.playerClearedCount + (playerCleared && !s.assist ? 1 : 0),
    playerClearedCorrect: s.stats.playerClearedCorrect + (playerCleared && !s.assist && !failed ? 1 : 0),
    assistedCheckpoints: s.stats.assistedCheckpoints + (s.assist ? 1 : 0),
  } : s.stats;
  let shields = s.shields - (failed && counted ? 1 : 0);
  let { wave, checkpoint } = s;
  checkpoint++;
  let phase: Phase = "running";
  if (shields <= 0) phase = "over";
  else if (checkpoint >= CHECKPOINTS_PER_WAVE) {
    checkpoint = 0; wave++; phase = "setup";
    shields = Math.min(START_SHIELDS, shields + 1); // surviving a wave repairs one shield
    if (wave >= WAVE_P.length) { phase = "won"; wave = WAVE_P.length - 1; }
  }
  const n = s.lat.n;
  return {
    verdict,
    state: { ...s, phase, wave, checkpoint, tick: 0, shields, score: s.score + points, stats, frame: zeros(n), raw: zeros(n), tool: "X", verdicts: [...s.verdicts, verdict] },
  };
}
