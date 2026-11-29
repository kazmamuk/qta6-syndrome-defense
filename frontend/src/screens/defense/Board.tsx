// The Syndrome Defense board: tiles (stabilizer checks), qubits, and the decoder animation layer.
// Clarity layers: edge labels (which edges must not be joined), hover neighbours (the tiles that watch a qubit), click feedback (+ / new error),
// hint rings (tutorial) and the red chain that broke the data after a failed check.
import { useEffect, useMemo, useRef, useState } from "react";
import { syndrome, type Pauli, type UfStep } from "../../defense/code";
import { shownSyndromes, typesOf, type DefenseState, type Verdict } from "../../defense/game";
import { brokenChain, type BrokenChain } from "./chain";
import { MechChips, MechOver, MechUnder } from "./MechLayer";
import { BOARD, BOUNDARY_OFFSET, edgeEnds, geometry, PAD, plaquetteCenter, plaquettePath, pos, type Geo } from "./geometry";
import { T } from "./text";

export interface BoardAnim { verdict: Verdict; step: number }

export const BOARD_TEXT = {
  good: "+",
  bad: "new error!",
} as const;

interface BoardProps {
  s: DefenseState;
  anim: BoardAnim | null;
  onFlip: (q: number) => void;
  hits: Set<number>;
  /** tutorial: qubits to highlight as a hint */
  hint?: number[];
  /** tutorial: draw this chain in red (otherwise it is derived from a failed checkpoint) */
  chain?: BrokenChain | null;
  /** feedback stays a little longer and does not animate (CSS also honours html[data-motion="reduced"]) */
  reducedMotion?: boolean;
  /** tutorial: decide the click feedback itself (it knows where the errors are); default = did the lit tiles go down or up */
  judge?: (q: number) => "good" | "bad" | null;
}

/** The failing chain of a finished checkpoint animation: residual = frame XOR decoder fix, for the first error type that failed. */
export function failedChain(s: DefenseState, verdict: Verdict): BrokenChain | null {
  if (!verdict.failed) return null;
  for (const t of ["X", "Z"] as Pauli[]) {
    const pt = verdict.perType[t];
    if (!pt?.logical) continue;
    const residual = s.frame[t].map((v, q) => v ^ pt.uf.correction[q]);
    const c = brokenChain(s.lat, t, residual);
    if (c) return c;
  }
  return null;
}

/** Polyline through a chain: from just outside the first edge, straight through each error qubit, to the opposite edge. */
function chainPoints(g: Geo, s: DefenseState, c: BrokenChain): string {
  const { d } = s, o = Math.min(0.6 * g.U, BOUNDARY_OFFSET - 8);
  const pts: { x: number; y: number }[] = [];
  c.qubits.forEach((q, k) => {
    const p = pos(g, q % d, Math.floor(q / d));
    if (k === 0) pts.push(c.t === "X" ? { x: p.x, y: PAD - o } : { x: PAD - o, y: p.y });
    pts.push(p);
    if (k === c.qubits.length - 1) pts.push(c.t === "X" ? { x: p.x, y: BOARD - PAD + o } : { x: BOARD - PAD + o, y: p.y });
  });
  return pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
}

export function Board({ s, anim, onFlip, hits, hint, chain, reducedMotion = false, judge }: BoardProps) {
  const { lat, d } = s;
  const g = geometry(d);
  const synd = useMemo(() => shownSyndromes(s), [s]);
  const types = typesOf(s);
  const [hover, setHover] = useState<number | null>(null);
  const [fx, setFx] = useState<{ q: number; kind: "good" | "bad"; id: number } | null>(null);
  const fxTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(fxTimer.current), []);

  const ufLayers: { t: Pauli; step: UfStep | null; correction: Uint8Array | null }[] = [];
  if (anim) for (const t of types) {
    const pt = anim.verdict.perType[t];
    if (!pt) continue;
    const steps = pt.uf.steps;
    const last = anim.step >= steps.length;
    ufLayers.push({ t, step: steps[Math.min(anim.step, steps.length - 1)] ?? null, correction: last ? pt.uf.correction : null });
  }
  const animDone = !!anim && ufLayers.length > 0 && ufLayers.every((l) => l.correction);
  const red = chain ?? (animDone && anim ? failedChain(s, anim.verdict) : null);
  const lit = (t: Pauli, k: number) => synd[t][k] === 1 && types.includes(t);
  const litCount = types.map((t) => synd[t].reduce((a, b) => a + b, 0));
  const playing = s.phase === "running" && !anim;
  // tiles that show a "!" right now (mechanic labels keep clear of them); the "!" marks are drawn above every other layer
  const litTiles = lat.plaquettes.filter((p) => { const t: Pauli = p.type === "Z" ? "X" : "Z"; return lit(t, lat.checks[t].indexOf(p)); });
  const litAt = new Set(litTiles.map((p) => `${p.a},${p.b}`));
  const leaked = new Set(s.mech.leaked);

  // which tiles watch the hovered / focused qubit (for every active error type; the current fix type is stressed)
  const near = new Map<number, "tool" | "other">();
  if (hover !== null && playing) for (const t of types) for (const p of lat.checks[t]) if (p.qubits.includes(hover)) near.set(p.id, t === s.tool ? "tool" : "other");

  const click = (q: number) => {
    if (playing && types.includes(s.tool)) {
      const before = synd[s.tool].reduce((a, b) => a + b, 0);
      const f = s.frame[s.tool].slice(); f[q] ^= 1;
      const noisy = !!s.mission.readout && s.mech.clear === 0;
      const after = syndrome(lat, s.tool, f).reduce((a, b, k) => a + (b ^ (noisy ? s.mech.mask[s.tool][k] : 0)), 0);
      const kind = judge ? judge(q) : after < before ? "good" : after > before ? "bad" : null;
      window.clearTimeout(fxTimer.current);
      if (kind) { setFx({ q, kind, id: Date.now() }); fxTimer.current = window.setTimeout(() => setFx(null), reducedMotion ? 1400 : 900); }
      else setFx(null);
    }
    onFlip(q);
  };

  const edgeLabels = [
    { show: types.includes("X"), cls: "ex", x: BOARD / 2, y: 22, rot: 0, text: T.board.edgeX },
    { show: types.includes("X"), cls: "ex", x: BOARD / 2, y: BOARD - 12, rot: 0, text: T.board.edgeX },
    { show: types.includes("Z"), cls: "ez", x: 18, y: BOARD / 2, rot: -90, text: T.board.edgeZ },
    { show: types.includes("Z"), cls: "ez", x: BOARD - 18, y: BOARD / 2, rot: 90, text: T.board.edgeZ },
  ];

  return (<>
    <svg className={`def-lattice ${red ? "has-chain" : ""}`} viewBox={`0 0 ${BOARD} ${BOARD}`} role="group"
      aria-label={`${T.board.label(d, lat.n)}. ${T.hud.lights}: ${litCount.reduce((a, b) => a + b, 0)}`}>
      {/* edge labels: the edges an error line must not join */}
      <g className="def-edge-labels" aria-hidden="true">
        {edgeLabels.map((l, k) => l.show && (
          <text key={k} className={`def-edge ${l.cls}`} x={l.x} y={l.y} textAnchor="middle" dominantBaseline={l.rot ? "middle" : undefined}
            transform={l.rot ? `rotate(${l.rot} ${l.x} ${l.y})` : undefined}>{l.text}</text>
        ))}
      </g>
      {/* tiles */}
      {lat.plaquettes.map((p) => {
        const t: Pauli = p.type === "Z" ? "X" : "Z"; // a Z tile detects X (blue) errors, an X tile detects Z (pink) errors
        const k = lat.checks[t].indexOf(p);
        const on = lit(t, k);
        const dim = !types.includes(t);
        const n = near.get(p.id);
        return (
          <g key={p.id} className={`def-plaq ${p.type === "Z" ? "zc" : "xc"} ${on ? "on" : ""} ${dim ? "dim" : ""} ${n ? `near near-${n}` : ""}`}>
            <path d={plaquettePath(g, p.a, p.b)} />
          </g>
        );
      })}
      <MechUnder s={s} g={g} anim={!!anim} litAt={litAt} still={reducedMotion} />
      {/* the chain that broke the data (under the qubits, so the red error dots stay visible on top) */}
      {red && <polyline className="def-chain" points={chainPoints(g, s, red)} aria-hidden="true" />}
      {/* hint rings */}
      {hint?.map((q) => { const c = pos(g, q % d, Math.floor(q / d)); return <circle key={`h${q}`} className="def-hint" cx={c.x} cy={c.y} r={g.rDot + 9} aria-hidden="true" />; })}
      {/* qubits */}
      {Array.from({ length: lat.n }, (_, q) => {
        const i = q % d, j = Math.floor(q / d), c = pos(g, i, j);
        const fixX = ufLayers.find((l) => l.t === "X")?.correction?.[q], fixZ = ufLayers.find((l) => l.t === "Z")?.correction?.[q];
        // errors are shown in practice mode, and to everyone once the checkpoint animation has finished (so the player can see what was hidden)
        const showErr = s.reveal || animDone;
        const errX = !!showErr && s.frame.X[q] === 1, errZ = !!showErr && s.frame.Z[q] === 1;
        return (
          <g key={q} className={`def-q ${hits.has(q) ? "hit" : ""} ${leaked.has(q) ? "leak" : ""} ${fixX || fixZ ? "fix" : ""} ${errX || errZ ? "err" : ""}`} role="button" tabIndex={s.phase === "running" ? 0 : -1}
            aria-label={`Qubit row ${j + 1}, column ${i + 1}${errX || errZ ? " (error)" : ""}${leaked.has(q) ? " (leaked)" : ""}${s.mech.sentinels.includes(q) ? " (sentinel)" : ""}. Click to fix`} onClick={() => click(q)}
            onPointerEnter={() => setHover(q)} onPointerLeave={() => setHover((h) => (h === q ? null : h))}
            onFocus={() => setHover(q)} onBlur={() => setHover((h) => (h === q ? null : h))}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); click(q); } }}>
            <circle cx={c.x} cy={c.y} r={g.rHit} className="hit-area" />
            <circle cx={c.x} cy={c.y} r={g.rDot} className="dot" />
            {errX && <text x={c.x} y={c.y + g.rDot * 0.45} textAnchor="middle" className="def-err" style={{ fontSize: g.rDot * 1.3 }}>X</text>}
            {errZ && <text x={c.x + (errX ? g.rDot * 1.3 : 0)} y={c.y + g.rDot * 0.45 - (errX ? g.rDot * 1.3 : 0)} textAnchor="middle" className="def-err" style={{ fontSize: g.rDot * 1.3 }}>Z</text>}
          </g>
        );
      })}
      {/* decoder growth: drawn ABOVE the qubits as solid lines, so no segment is hidden behind a qubit */}
      <g className="def-grow-layer" aria-hidden="true">
        {ufLayers.map(({ t, step }) => step && Array.from(step.support).map((sup, e) => {
          if (!sup) return null;
          const [a, b] = edgeEnds(g, lat, t, e);
          const half = sup < 2;
          return <line key={`${t}${e}`} className={`def-grow ${t === "X" ? "gx" : "gz"} ${half ? "half" : "full"}`} x1={a.x} y1={a.y} x2={half ? (a.x + b.x) / 2 : b.x} y2={half ? (a.y + b.y) / 2 : b.y} />;
        }))}
        {ufLayers.map(({ t, correction }) => correction && Array.from(correction).map((v, q) => {
          if (!v) return null;
          const c = pos(g, q % d, Math.floor(q / d));
          return <circle key={`fix${t}${q}`} cx={c.x} cy={c.y} r={g.rDot + 7} className="fix-ring" />;
        }))}
      </g>
      <MechOver s={s} g={g} anim={!!anim} litAt={litAt} />
      {/* click feedback */}
      {fx && (() => {
        const c = pos(g, fx.q % d, Math.floor(fx.q / d));
        const above = c.y - g.rDot - 30 > 34; // keep the label inside the board, clear of the edge labels
        const ty = above ? c.y - g.rDot - 12 : c.y + g.rDot + 28;
        const tx = Math.min(BOARD - 70, Math.max(70, c.x));
        return (
          <g key={fx.id} className={`def-fx ${fx.kind}`} aria-hidden="true">
            {fx.kind === "good" && <circle className="def-fx-ring" cx={c.x} cy={c.y} r={g.rDot + 4} />}
            {fx.kind === "good"
              ? <text className="def-fx-text" x={c.x} y={ty} textAnchor="middle">{BOARD_TEXT.good}</text>
              : <g className="def-fx-text"><rect x={tx - 58} y={ty - 19} width={116} height={26} rx={13} /><text x={tx} y={ty} textAnchor="middle">{BOARD_TEXT.bad}</text></g>}
          </g>
        );
      })()}
      {/* the "!" of every lit tile, on top so no marker or label ever hides it */}
      <g className="def-bangs" aria-hidden="true">
        {litTiles.map((p) => { const c = plaquetteCenter(g, p.a, p.b); return <text key={p.id} x={c.x} y={c.y + 7} textAnchor="middle" className="def-bang">!</text>; })}
      </g>
    </svg>
    <MechChips s={s} className="def-mech-strip" hidden />
  </>);
}
