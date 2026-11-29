// Finds the chain of errors that broke the data: a path through the residual errors (frame XOR decoder fix) from one dangerous edge to the
// opposite one. Blue (X) chains run top -> bottom, pink (Z) chains run left -> right. Pure function, so it is unit-tested.
import type { Lattice, Pauli } from "../../defense/code";

export interface BrokenChain {
  t: Pauli;
  /** the residual error qubits along the path, in order (X: from the top edge, Z: from the left edge) */
  qubits: number[];
  /** checks[k] = index into lat.checks[t] of the tile between qubits[k] and qubits[k+1] */
  checks: number[];
}

/** Returns the edge-to-edge path in `residual` (1 = error on that qubit), or null if there is none. */
export function brokenChain(lat: Lattice, t: Pauli, residual: ArrayLike<number>): BrokenChain | null {
  const { d } = lat, g = lat.graph[t];
  const C = g.boundary; // check nodes 0..C-1, START = C, END = C+1
  const START = C, END = C + 1;
  const side = (q: number) => { // which virtual edge node a boundary qubit belongs to
    const i = q % d, j = Math.floor(q / d);
    const first = t === "X" ? j === 0 : i === 0;
    return first ? START : END;
  };
  const adj: { to: number; q: number }[][] = Array.from({ length: C + 2 }, () => []);
  g.edges.forEach(([u, v], q) => {
    if (!(residual[q] & 1)) return;
    const a = u === g.boundary ? side(q) : u, b = v === g.boundary ? side(q) : v;
    adj[a].push({ to: b, q }); adj[b].push({ to: a, q });
  });
  // BFS from START to END; prefer the shortest path so loops of harmless errors are left out
  const prev: ({ from: number; q: number } | null)[] = Array(C + 2).fill(null);
  const seen = new Uint8Array(C + 2); seen[START] = 1;
  const queue = [START];
  while (queue.length) {
    const v = queue.shift()!;
    if (v === END) break;
    for (const { to, q } of adj[v]) if (!seen[to]) { seen[to] = 1; prev[to] = { from: v, q }; queue.push(to); }
  }
  if (!seen[END]) return null;
  const qubits: number[] = [], nodes: number[] = [];
  for (let v = END; v !== START; v = prev[v]!.from) { qubits.push(prev[v]!.q); nodes.push(prev[v]!.from); }
  qubits.reverse(); nodes.reverse(); // nodes[0] = START, nodes[k] (k>0) = check before qubits[k]
  return { t, qubits, checks: nodes.slice(1) };
}
