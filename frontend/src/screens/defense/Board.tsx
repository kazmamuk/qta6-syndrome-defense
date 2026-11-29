// The Syndrome Defense board: tiles (stabilizer checks), qubits, and the decoder animation layer.
import { useMemo } from "react";
import type { Pauli, UfStep } from "../../defense/code";
import { activeTypes, syndromes, type DefenseState, type Verdict } from "../../defense/game";
import { BOARD, edgeEnds, geometry, plaquetteCenter, plaquettePath, pos } from "./geometry";
import { T } from "./text";

export interface BoardAnim { verdict: Verdict; step: number }

export function Board({ s, anim, onFlip, hits }: { s: DefenseState; anim: BoardAnim | null; onFlip: (q: number) => void; hits: Set<number> }) {
  const { lat, d } = s;
  const g = geometry(d);
  const synd = useMemo(() => syndromes(s), [s]);
  const types = activeTypes(s.wave, s.level);
  const ufLayers: { t: Pauli; step: UfStep | null; correction: Uint8Array | null }[] = [];
  if (anim) for (const t of types) {
    const pt = anim.verdict.perType[t];
    if (!pt) continue;
    const steps = pt.uf.steps;
    const last = anim.step >= steps.length;
    ufLayers.push({ t, step: steps[Math.min(anim.step, steps.length - 1)] ?? null, correction: last ? pt.uf.correction : null });
  }
  const lit = (t: Pauli, k: number) => synd[t][k] === 1 && types.includes(t);
  const litCount = types.map((t) => synd[t].reduce((a, b) => a + b, 0));
  return (
    <svg className="def-lattice" viewBox={`0 0 ${BOARD} ${BOARD}`} role="group"
      aria-label={`${T.board.label(d, lat.n)}. ${T.hud.lights}: ${litCount.reduce((a, b) => a + b, 0)}`}>
      {/* tiles */}
      {lat.plaquettes.map((p) => {
        const t: Pauli = p.type === "Z" ? "X" : "Z"; // a Z tile detects X (blue) errors, an X tile detects Z (pink) errors
        const k = lat.checks[t].indexOf(p);
        const on = lit(t, k);
        const dim = !types.includes(t);
        return (
          <g key={p.id} className={`def-plaq ${p.type === "Z" ? "zc" : "xc"} ${on ? "on" : ""} ${dim ? "dim" : ""}`}>
            <path d={plaquettePath(g, p.a, p.b)} />
            {on && (() => { const c = plaquetteCenter(g, p.a, p.b); return <text x={c.x} y={c.y + 7} textAnchor="middle" className="def-bang" aria-hidden="true">!</text>; })()}
          </g>
        );
      })}
      {/* qubits */}
      {Array.from({ length: lat.n }, (_, q) => {
        const i = q % d, j = Math.floor(q / d), c = pos(g, i, j);
        const fixX = ufLayers.find((l) => l.t === "X")?.correction?.[q], fixZ = ufLayers.find((l) => l.t === "Z")?.correction?.[q];
        // errors are shown in practice mode, and to everyone once the checkpoint animation has finished (so the player can see what was hidden)
        const showErr = s.reveal || (!!anim && ufLayers.some((l) => l.correction));
        const errX = !!showErr && s.frame.X[q] === 1, errZ = !!showErr && s.frame.Z[q] === 1;
        return (
          <g key={q} className={`def-q ${hits.has(q) ? "hit" : ""} ${fixX || fixZ ? "fix" : ""} ${errX || errZ ? "err" : ""}`} role="button" tabIndex={s.phase === "running" ? 0 : -1}
            aria-label={`Qubit row ${j + 1}, column ${i + 1}${errX || errZ ? " (error)" : ""}. Click to fix`} onClick={() => onFlip(q)}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onFlip(q); } }}>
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
    </svg>
  );
}
