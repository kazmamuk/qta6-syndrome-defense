// Syndrome Defense — scientific core. Everything here runs live in the browser; nothing is precomputed.
//
// Model: rotated surface code of odd distance d under CODE-CAPACITY noise (independent Pauli errors on data qubits, perfect stabilizer
// measurements). This is the model used by the base game's hand-decoding puzzles (C2–C5) and it is stated in the UI. Measurement errors
// (phenomenological / circuit-level noise) are NOT modelled here: code.ts is a 2D code-capacity decoder. The campaign's readout errors
// ("fake lights") are a mask on the DISPLAYED syndrome that lives in game.ts; the decoder in this file always gets a syndrome as input.
//
// Layout (x = column i, y = row j, data qubit q = j*d + i). A plaquette sits on the corner (a, b), a, b ∈ {-1 … d-1}, and touches the data
// qubits (a,b) (a+1,b) (a,b+1) (a+1,b+1) that exist. Checkerboard type: Z if a+b is even, X if odd. Interior plaquettes are all kept; on the
// left/right edges only Z-type weight-2 plaquettes are kept, on the top/bottom edges only X-type ones. Hence:
//   * X errors are seen by Z plaquettes; an X chain can end silently only on the TOP/BOTTOM edges → logical X̄ = a column of X.
//   * Z errors are seen by X plaquettes; a Z chain can end silently only on the LEFT/RIGHT edges → logical Z̄ = a row of Z.
// A residual X-frame with zero syndrome is a logical failure iff it overlaps Z̄ (any row) an odd number of times; for Z-frames use a column.

export type Pauli = "X" | "Z";

export interface Plaquette { id: number; type: Pauli; a: number; b: number; qubits: number[] }

export interface Lattice {
  d: number;
  n: number; // data qubits
  plaquettes: Plaquette[];
  /** per error type: the plaquettes that detect it (Z plaquettes detect X errors and vice versa) */
  checks: Record<Pauli, Plaquette[]>;
  /** per error type: the matching graph. Node k < checks.length is checks[k]; node checks.length is the virtual boundary. Edge e = data qubit e. */
  graph: Record<Pauli, MatchingGraph>;
}

export interface MatchingGraph {
  nodes: number; // including the boundary node (last index)
  boundary: number;
  edges: [number, number][]; // edge index = data qubit index
  incident: number[][]; // node -> edge indices
}

const mod2 = (v: number) => ((v % 2) + 2) % 2;

export function makeLattice(d: number): Lattice {
  if (d < 3 || d % 2 === 0) throw new Error(`distance must be odd and ≥ 3, got ${d}`);
  const plaquettes: Plaquette[] = [];
  for (let b = -1; b <= d - 1; b++) {
    for (let a = -1; a <= d - 1; a++) {
      const type: Pauli = mod2(a + b) === 0 ? "Z" : "X";
      const interior = a >= 0 && a <= d - 2 && b >= 0 && b <= d - 2;
      const side = (a === -1 || a === d - 1) && b >= 0 && b <= d - 2;
      const topBottom = (b === -1 || b === d - 1) && a >= 0 && a <= d - 2;
      if (!(interior || (side && type === "Z") || (topBottom && type === "X"))) continue;
      const qubits: number[] = [];
      for (const [x, y] of [[a, b], [a + 1, b], [a, b + 1], [a + 1, b + 1]]) if (x >= 0 && x < d && y >= 0 && y < d) qubits.push(y * d + x);
      plaquettes.push({ id: plaquettes.length, type, a, b, qubits });
    }
  }
  const checks: Record<Pauli, Plaquette[]> = { X: plaquettes.filter((p) => p.type === "Z"), Z: plaquettes.filter((p) => p.type === "X") };
  const n = d * d;
  const graphFor = (cs: Plaquette[]): MatchingGraph => {
    const boundary = cs.length;
    const touch: number[][] = Array.from({ length: n }, () => []);
    cs.forEach((p, k) => p.qubits.forEach((q) => touch[q].push(k)));
    const edges: [number, number][] = touch.map((t) => {
      if (t.length === 2) return [t[0], t[1]];
      if (t.length === 1) return [t[0], boundary];
      throw new Error(`data qubit touches ${t.length} checks of one type`);
    });
    const incident: number[][] = Array.from({ length: boundary + 1 }, () => []);
    edges.forEach(([u, v], e) => { incident[u].push(e); incident[v].push(e); });
    return { nodes: boundary + 1, boundary, edges, incident };
  };
  return { d, n, plaquettes, checks, graph: { X: graphFor(checks.X), Z: graphFor(checks.Z) } };
}

/** Syndrome of an error frame (1 = this data qubit carries the error) for the checks that detect error type t. */
export function syndrome(lat: Lattice, t: Pauli, frame: ArrayLike<number>): Uint8Array {
  const cs = lat.checks[t];
  const s = new Uint8Array(cs.length);
  cs.forEach((p, k) => { let v = 0; for (const q of p.qubits) v ^= frame[q] & 1; s[k] = v; });
  return s;
}

/** For a frame with ZERO syndrome: does it implement the logical operator (a failure)? X frames: parity on row 0; Z frames: parity on column 0. */
export function isLogical(lat: Lattice, t: Pauli, frame: ArrayLike<number>): boolean {
  const { d } = lat;
  let v = 0;
  for (let k = 0; k < d; k++) v ^= frame[t === "X" ? k : k * d] & 1;
  return v === 1;
}

// ---------------------------------------------------------------- Union-Find decoder (Delfosse & Nickerson, Quantum 5, 595 (2021))
// Unweighted variant for code-capacity noise: clusters grow by half-edges from every defect, odd clusters keep growing, a cluster that reaches
// the boundary becomes neutral; then the grown region (an erasure) is decoded exactly by the peeling decoder on a spanning forest.

export interface UfStep { support: Uint8Array; clusterOf: Int32Array; odd: boolean[] }
export interface UfResult { correction: Uint8Array; rounds: number; grown: Uint8Array; steps: UfStep[] }

export function unionFind(g: MatchingGraph, synd: ArrayLike<number>, recordSteps = false): UfResult {
  const N = g.nodes, B = g.boundary, E = g.edges.length;
  const parent = Int32Array.from({ length: N }, (_, i) => i);
  const parity = new Uint8Array(N);
  const hasB = new Uint8Array(N);
  const members: number[][] = Array.from({ length: N }, (_, i) => [i]);
  for (let k = 0; k < B; k++) parity[k] = synd[k] & 1;
  hasB[B] = 1;
  const find = (x: number): number => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  const union = (a: number, b: number) => {
    let ra = find(a), rb = find(b);
    if (ra === rb) return;
    if (members[ra].length < members[rb].length) [ra, rb] = [rb, ra];
    parent[rb] = ra; parity[ra] ^= parity[rb]; hasB[ra] |= hasB[rb];
    for (const m of members[rb]) members[ra].push(m);
    members[rb] = [];
  };
  const active = (r: number) => parity[r] === 1 && hasB[r] === 0;
  const support = new Uint8Array(E);
  const steps: UfStep[] = [];
  const snapshot = () => {
    if (!recordSteps) return;
    const clusterOf = Int32Array.from({ length: N }, (_, i) => find(i));
    const odd = Array.from({ length: N }, (_, i) => active(find(i)));
    steps.push({ support: support.slice(), clusterOf, odd });
  };
  snapshot();
  let rounds = 0;
  for (;;) {
    const roots = [...new Set(Array.from({ length: N }, (_, i) => find(i)))].filter(active);
    if (roots.length === 0) break;
    rounds++;
    const fused: number[] = [];
    for (const r of roots) {
      const seen = new Set<number>();
      for (const v of members[r]) for (const e of g.incident[v]) {
        if (seen.has(e) || support[e] >= 2) continue;
        seen.add(e);
        support[e]++;
        if (support[e] === 2) fused.push(e);
      }
    }
    for (const e of fused) union(g.edges[e][0], g.edges[e][1]);
    snapshot();
    if (rounds > 4 * N) throw new Error("union-find did not converge");
  }
  // peeling: spanning forest of the grown edges; trees that contain the boundary are rooted at it
  const grown = Uint8Array.from(support, (s) => (s >= 2 ? 1 : 0));
  const correction = new Uint8Array(E);
  const mark = new Uint8Array(N);
  for (let k = 0; k < B; k++) mark[k] = synd[k] & 1;
  const visited = new Uint8Array(N);
  const parentEdge = new Int32Array(N).fill(-1);
  const order: number[] = [];
  const bfs = (root: number) => {
    const queue = [root]; visited[root] = 1;
    while (queue.length) {
      const v = queue.shift()!;
      order.push(v);
      for (const e of g.incident[v]) {
        if (!grown[e]) continue;
        const [a, b] = g.edges[e];
        const w = a === v ? b : a;
        if (visited[w]) continue;
        visited[w] = 1; parentEdge[w] = e; queue.push(w);
      }
    }
  };
  bfs(B);
  for (let v = 0; v < N; v++) if (!visited[v]) bfs(v);
  for (let i = order.length - 1; i >= 0; i--) {
    const v = order[i], e = parentEdge[v];
    if (e < 0 || !mark[v]) continue; // tree root (or the boundary): nothing to push further
    correction[e] ^= 1;
    mark[v] = 0;
    const [a, b] = g.edges[e];
    const u = a === v ? b : a;
    if (u !== B) mark[u] ^= 1;
  }
  return { correction, rounds, grown, steps };
}

// ---------------------------------------------------------------- deterministic RNG (mulberry32) so runs and tests are reproducible
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Monte-Carlo logical failure rate of Union-Find under i.i.d. X errors with probability p (code capacity). */
export function logicalFailureRate(d: number, p: number, trials: number, seed = 1): { failures: number; trials: number; rate: number } {
  const lat = makeLattice(d), g = lat.graph.X, r = rng(seed);
  let failures = 0;
  const frame = new Uint8Array(lat.n);
  for (let t = 0; t < trials; t++) {
    for (let q = 0; q < lat.n; q++) frame[q] = r() < p ? 1 : 0;
    const { correction } = unionFind(g, syndrome(lat, "X", frame));
    for (let q = 0; q < lat.n; q++) frame[q] ^= correction[q];
    if (isLogical(lat, "X", frame)) failures++;
  }
  return { failures, trials, rate: failures / trials };
}
