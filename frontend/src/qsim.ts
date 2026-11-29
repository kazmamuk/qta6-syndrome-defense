// A small exact state-vector simulator for the Circuit Lab (up to 3 qubits). Everything the Lab shows is computed here, live, from the gates the player places:
// there is no precomputed table and no randomness in the physics (only the optional shot sampling uses a seeded generator, and it never decides success).
// Convention (Qiskit): qubit 0 is the least significant bit; a basis state is written as the bit string q(n-1)...q1 q0.
import type { Vec3 } from "./stats";

export interface State { n: number; re: Float64Array; im: Float64Array }
export type Gate1 = "H" | "X" | "Y" | "Z" | "S" | "T";
export type Op = { gate: Gate1; q: number } | { gate: "CNOT"; control: number; target: number };
export const GATES1: Gate1[] = ["H", "X", "Y", "Z", "S", "T"];

export const zeroState = (n: number): State => { const re = new Float64Array(1 << n), im = new Float64Array(1 << n); re[0] = 1; return { n, re, im }; };
const S2 = Math.SQRT1_2;
/** The 2 x 2 matrices as [re00, im00, re01, im01, re10, im10, re11, im11]. */
const M: Record<Gate1, number[]> = {
  H: [S2, 0, S2, 0, S2, 0, -S2, 0], X: [0, 0, 1, 0, 1, 0, 0, 0], Y: [0, 0, 0, -1, 0, 1, 0, 0], Z: [1, 0, 0, 0, 0, 0, -1, 0],
  S: [1, 0, 0, 0, 0, 0, 0, 1], T: [1, 0, 0, 0, 0, 0, S2, S2],
};

export function apply(state: State, op: Op): State {
  const re = Float64Array.from(state.re), im = Float64Array.from(state.im), dim = 1 << state.n;
  if (op.gate === "CNOT") {
    const c = 1 << op.control, t = 1 << op.target;
    for (let i = 0; i < dim; i++) if ((i & c) && !(i & t)) { const j = i | t; [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
    return { n: state.n, re, im };
  }
  const m = M[op.gate], b = 1 << op.q;
  for (let i = 0; i < dim; i++) if (!(i & b)) {
    const j = i | b, a0r = state.re[i], a0i = state.im[i], a1r = state.re[j], a1i = state.im[j];
    re[i] = m[0] * a0r - m[1] * a0i + m[2] * a1r - m[3] * a1i; im[i] = m[0] * a0i + m[1] * a0r + m[2] * a1i + m[3] * a1r;
    re[j] = m[4] * a0r - m[5] * a0i + m[6] * a1r - m[7] * a1i; im[j] = m[4] * a0i + m[5] * a0r + m[6] * a1i + m[7] * a1r;
  }
  return { n: state.n, re, im };
}
export const run = (n: number, ops: Op[]): State => ops.reduce(apply, zeroState(n));
export const probabilities = (s: State): number[] => Array.from(s.re, (r, i) => r * r + s.im[i] * s.im[i]);
export const bits = (i: number, n: number): string => i.toString(2).padStart(n, "0");

/** The Bloch vector of one qubit of the (possibly entangled) state, from its reduced density matrix. Its length is 1 for a pure single-qubit state and
 *  shrinks towards 0 as the qubit becomes entangled with the others. */
export function bloch(s: State, q: number): Vec3 {
  const b = 1 << q; let r00 = 0, r11 = 0, r01r = 0, r01i = 0;
  for (let i = 0; i < 1 << s.n; i++) if (!(i & b)) {
    const j = i | b;
    r00 += s.re[i] ** 2 + s.im[i] ** 2; r11 += s.re[j] ** 2 + s.im[j] ** 2;
    r01r += s.re[i] * s.re[j] + s.im[i] * s.im[j]; r01i += s.im[i] * s.re[j] - s.re[i] * s.im[j]; // psi0 * conj(psi1)
  }
  return { x: 2 * r01r, y: -2 * r01i, z: r00 - r11 };
}

/** |<target|state>|^2 */
export function fidelity(s: State, target: { re: number[]; im: number[] }): number {
  let re = 0, im = 0;
  for (let i = 0; i < s.re.length; i++) { re += target.re[i] * s.re[i] + target.im[i] * s.im[i]; im += target.re[i] * s.im[i] - target.im[i] * s.re[i]; }
  return re * re + im * im;
}

/** Seeded generator (mulberry32) for the optional shot sampling. */
export const rng = (seed: number) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export function sample(probs: number[], shots: number, n: number, seed: number): Record<string, number> {
  const r = rng(seed), counts: Record<string, number> = {}, cum: number[] = []; let a = 0;
  for (const p of probs) { a += p; cum.push(a); }
  for (let k = 0; k < shots; k++) { const u = r() * a; let i = cum.findIndex((c) => u < c); if (i < 0) i = cum.length - 1; const key = bits(i, n); counts[key] = (counts[key] ?? 0) + 1; }
  return counts;
}

export interface Puzzle { id: string; title: string; goal: string; why: string; par: number; target: { re: number[]; im: number[] } }
const amp = (list: [number, number, number][]): { re: number[]; im: number[] } => { const re = [0, 0, 0, 0], im = [0, 0, 0, 0]; for (const [i, r, m] of list) { re[i] = r; im[i] = m; } return { re, im }; };
/** Two-qubit puzzles; every target state is an exact vector, success is |<target|state>|^2 >= 0.9999 (no sampling involved). */
export const PUZZLES: Puzzle[] = [
  { id: "flip", title: "Flip it", goal: "Put qubit 0 into |1⟩.", why: "X is the quantum NOT: it swaps |0⟩ and |1⟩, a half turn about the X axis of the Bloch sphere.", par: 1, target: amp([[1, 1, 0]]) },
  { id: "plus", title: "Superposition", goal: "Put qubit 0 into |+⟩ = (|0⟩ + |1⟩)/√2.", why: "H turns a definite state into an equal superposition: measuring it gives 0 or 1 with probability ½ each.", par: 1, target: amp([[0, S2, 0], [1, S2, 0]]) },
  { id: "minus", title: "Minus sign", goal: "Put qubit 0 into |−⟩ = (|0⟩ − |1⟩)/√2.", why: "|+⟩ and |−⟩ give the same Z statistics; only the relative sign (a phase) differs. Z flips that sign.", par: 2, target: amp([[0, S2, 0], [1, -S2, 0]]) },
  { id: "quarter", title: "Quarter turn", goal: "Put qubit 0 into |+i⟩ = (|0⟩ + i|1⟩)/√2.", why: "S is a quarter turn about the Z axis: it turns the phase by 90°, moving the vector from X to Y.", par: 2, target: amp([[0, S2, 0], [1, 0, S2]]) },
  { id: "eighth", title: "Eighth turn", goal: "Put qubit 0 into (|0⟩ + e^{iπ/4}|1⟩)/√2.", why: "T is an eighth of a turn about Z; T and H together are universal for single-qubit rotations.", par: 2, target: amp([[0, S2, 0], [1, 0.5, 0.5]]) },
  { id: "bell", title: "Entangle", goal: "Make the Bell state (|00⟩ + |11⟩)/√2.", why: "H then CNOT entangles the qubits: neither is predictable alone, yet they always agree. Their Bloch vectors shrink to the centre.", par: 2, target: amp([[0, S2, 0], [3, S2, 0]]) },
  { id: "bell2", title: "The other Bell state", goal: "Make (|01⟩ + |10⟩)/√2.", why: "Same entanglement, but the qubits always DISAGREE. Start from the first Bell state and flip one qubit.", par: 3, target: amp([[1, S2, 0], [2, S2, 0]]) },
];
