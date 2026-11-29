// Pixel geometry of the Syndrome Defense board. The board keeps the same size for every code distance; the qubit spacing shrinks instead.
import type { Lattice, Pauli } from "../../defense/code";

export const BOARD = 560, PAD = 96;

export interface Geo { d: number; U: number; rDot: number; rHit: number }

export function geometry(d: number): Geo {
  const U = (BOARD - 2 * PAD) / (d - 1);
  return { d, U, rDot: Math.min(16, U * 0.2), rHit: Math.min(30, U * 0.45) };
}

export const pos = (g: Geo, i: number, j: number) => ({ x: PAD + i * g.U, y: PAD + j * g.U });

/** SVG path of the tile on corner (a, b): squares inside, half-discs on the edges. */
/** How far an edge tile may stick out of the qubit grid: leaves a free band at the board edge for the edge labels. */
export const EDGE_DEPTH = PAD - 40;
/** Where the decoder draws the virtual edge node (just outside the grid, inside the label band). */
export const BOUNDARY_OFFSET = PAD - 34;

export function plaquettePath(g: Geo, a: number, b: number): string {
  const { d, U } = g, p = (i: number, j: number) => pos(g, i, j), r = U / 2, h = Math.min(r, EDGE_DEPTH); // half-ellipse, flattened on small boards
  if (a === -1) { const t = p(0, b), u = p(0, b + 1); return `M${t.x},${t.y} A${h},${r} 0 0 0 ${u.x},${u.y} Z`; }
  if (a === d - 1) { const t = p(d - 1, b), u = p(d - 1, b + 1); return `M${t.x},${t.y} A${h},${r} 0 0 1 ${u.x},${u.y} Z`; }
  if (b === -1) { const l = p(a, 0), rr = p(a + 1, 0); return `M${l.x},${l.y} A${r},${h} 0 0 1 ${rr.x},${rr.y} Z`; }
  if (b === d - 1) { const l = p(a, d - 1), rr = p(a + 1, d - 1); return `M${l.x},${l.y} A${r},${h} 0 0 0 ${rr.x},${rr.y} Z`; }
  const c = [p(a, b), p(a + 1, b), p(a + 1, b + 1), p(a, b + 1)];
  return `M${c.map((q) => `${q.x},${q.y}`).join(" L")} Z`;
}

export function plaquetteCenter(g: Geo, a: number, b: number) {
  const { d, U } = g;
  const out = Math.min(0.28 * U, 0.42 * EDGE_DEPTH); // inside the (possibly flattened) edge tile
  const x = a === -1 ? -out : a === d - 1 ? (d - 1) * U + out : (a + 0.5) * U;
  const y = b === -1 ? -out : b === d - 1 ? (d - 1) * U + out : (b + 0.5) * U;
  return { x: PAD + x, y: PAD + y };
}

/** Endpoints of matching-graph edge e (= data qubit e) for error type t. The boundary node is drawn just outside the board. */
export function edgeEnds(g: Geo, lat: Lattice, t: Pauli, e: number) {
  const mg = lat.graph[t], [u, v] = mg.edges[e], cs = lat.checks[t], d = lat.d;
  const i = e % d, j = Math.floor(e / d);
  const node = (k: number) => {
    if (k !== mg.boundary) return plaquetteCenter(g, cs[k].a, cs[k].b);
    const o = Math.min(0.75 * g.U, BOUNDARY_OFFSET), c = pos(g, i, j);
    return t === "X" ? { x: c.x, y: j === 0 ? PAD - o : c.y + o } : { x: i === 0 ? PAD - o : c.x + o, y: c.y };
  };
  return [node(u), node(v)] as const;
}
