import { useMemo, useState } from "react";
import { Icon } from "../art";
import { BlochSphere } from "../components/BlochSphere";
import { LiveHistogram } from "../components/LiveHistogram";
import { Panel } from "../components/common";
import { PUZZLES, GATES1, bloch, bits, fidelity, probabilities, run, sample, type Op } from "../qsim";
import { safeStorage } from "../storage";

/** Circuit Lab: the Quantum Circuit Puzzle as a practice mini-game. The player drags (or clicks) gates onto two qubit wires; everything shown is computed LIVE by
 *  an exact state-vector simulation (src/qsim.ts): the Bloch spheres, the probabilities and the fidelity with the target. Nothing is precomputed and no hardware is
 *  involved. Shots are sampled from the exact distribution with a seeded generator and never decide success. */
const COLS = 6, ROWS = 2, LAB_KEY = "qta6.lab";
type Cell = string | null; // a gate letter, "•" (CNOT control) or "⊕" (CNOT target)
const empty = (): Cell[][] => Array.from({ length: ROWS }, () => Array<Cell>(COLS).fill(null));

export function gridToOps(grid: Cell[][]): Op[] {
  const ops: Op[] = [];
  for (let c = 0; c < COLS; c++) {
    const col = grid.map((r) => r[c]);
    if (col.includes("•")) ops.push({ gate: "CNOT", control: col.indexOf("•"), target: col.indexOf("⊕") });
    else col.forEach((g, q) => { if (g && (GATES1 as string[]).includes(g)) ops.push({ gate: g as never, q }); });
  }
  return ops;
}
const loadLab = (): Record<string, number> => { try { return JSON.parse(safeStorage()?.getItem(LAB_KEY) ?? "{}"); } catch { return {}; } };
const saveLab = (v: Record<string, number>) => { try { safeStorage()?.setItem(LAB_KEY, JSON.stringify(v)); } catch { /* storage may be blocked */ } };

export function CircuitLab({ onClose }: { onClose: () => void }) {
  const [pi, setPi] = useState(0);
  const [grid, setGrid] = useState<Cell[][]>(empty);
  const [armed, setArmed] = useState<string | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [seed, setSeed] = useState(1);
  const [saved, setSaved] = useState<Record<string, number>>(loadLab);
  const puzzle = PUZZLES[pi];
  const ops = useMemo(() => gridToOps(grid), [grid]);
  const state = useMemo(() => run(2, ops), [ops]);
  const probs = useMemo(() => probabilities(state), [state]);
  const fid = fidelity(state, puzzle.target);
  const gates = ops.length;
  const solved = fid > 0.9999;
  const stars = solved ? (gates <= puzzle.par ? 3 : gates <= puzzle.par + 1 ? 2 : 1) : 0;
  const best = Math.max(saved[puzzle.id] ?? 0, stars);
  if (solved && stars > (saved[puzzle.id] ?? 0)) { const next = { ...saved, [puzzle.id]: stars }; setSaved(next); saveLab(next); }
  const change = (g: Cell[][]) => { setGrid(g); setCounts({}); };
  const place = (r: number, c: number, gate: string) => {
    const g = grid.map((row) => [...row]);
    if (gate === "CNOT") { if (g[0][c] || g[1][c]) return; g[r][c] = "⊕"; g[1 - r][c] = "•"; }
    else { if (g[r][c] || g[0][c] === "•" || g[1][c] === "•") return; g[r][c] = gate; }
    change(g);
  };
  const remove = (r: number, c: number) => { const g = grid.map((row) => [...row]); if (g[r][c] === "•" || g[r][c] === "⊕") { g[0][c] = null; g[1][c] = null; } else g[r][c] = null; change(g); };
  const onCell = (r: number, c: number) => { if (grid[r][c]) remove(r, c); else if (armed) place(r, c, armed); };
  const exact: Record<string, number> = Object.fromEntries(probs.map((p, i) => [bits(i, 2), Math.round(p * 10000)]));
  const exactP: Record<string, number> = Object.fromEntries(probs.map((p, i) => [bits(i, 2), p]));
  const shotsRun = (n: number) => { const s = sample(probs, n, 2, seed); setSeed(seed + 1); setCounts((c) => { const o = { ...c }; for (const [k, v] of Object.entries(s)) o[k] = (o[k] ?? 0) + v; return o; }); };
  const cellLabel = (r: number, c: number) => `qubit ${r}, step ${c + 1}: ${grid[r][c] === "•" ? "CNOT control" : grid[r][c] === "⊕" ? "CNOT target" : grid[r][c] ?? "empty"}`;
  return (
    <div>
      <div className="row"><button onClick={onClose}>← Back</button><h2 style={{ margin: 0 }}>Circuit Lab</h2></div>
      <p className="muted small">Quantum Circuit Puzzle · practice mini-game. Everything on this screen is computed live in your browser by an exact state-vector simulation: no precomputed results, no quantum hardware. Bit strings read q1 q0 (Qiskit order).</p>
      <div role="tablist" aria-label="Puzzles" className="district-tabs">
        {PUZZLES.map((p, i) => <button key={p.id} role="tab" aria-selected={pi === i} className={`tab ${pi === i ? "on" : ""}`} onClick={() => { setPi(i); change(empty()); }}>{p.title}{(saved[p.id] ?? 0) > 0 ? ` ${"★".repeat(saved[p.id])}` : ""}</button>)}
      </div>
      <div className="grid2">
        <div>
          <Panel title={puzzle.title} accent="purple">
            <p><strong>Goal.</strong> {puzzle.goal}</p>
            <p className="muted small">{puzzle.why}</p>
            <div className="metrics">
              <div className="metric"><div className="mv">{(100 * fid).toFixed(2)} %</div><div className="ml">fidelity with the target</div></div>
              <div className="metric"><div className="mv">{gates} / {puzzle.par}</div><div className="ml">gates / par</div></div>
            </div>
            <div className="bar" role="progressbar" aria-label="Fidelity with the target" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(100 * fid)}><i style={{ width: `${100 * fid}%` }} /></div>
            <p role="status" className={solved ? "ok" : "muted"}>{solved ? `Solved with ${gates} gate${gates === 1 ? "" : "s"}. ${stars === 3 ? "At or under par: 3 stars." : stars === 2 ? "One over par: 2 stars. Can you do it in " + puzzle.par + "?" : "Solved: 1 star. Par is " + puzzle.par + "."}` : "Not yet: place gates until the fidelity reaches 100 %."}</p>
            {best > 0 && <p className="small">Best so far: {"★".repeat(best)}{"☆".repeat(3 - best)}</p>}
          </Panel>
          <Panel title="Gates" accent="cyan">
            <div className="row" role="group" aria-label="Gate palette">
              {[...GATES1, "CNOT"].map((g) => (
                <button key={g} className={`tab ${armed === g ? "on" : ""}`} aria-pressed={armed === g} draggable onDragStart={(e) => { e.dataTransfer.setData("text/plain", g); setArmed(g); }}
                  onClick={() => setArmed(armed === g ? null : g)}>{g}</button>))}
            </div>
            <p className="muted small">Drag a gate onto a wire, or click a gate and then an empty spot (this also works with the keyboard and on touch screens). Click a placed gate to remove it. CNOT: place it on the target wire; the control appears on the other wire.</p>
            <div className="lab-grid" role="group" aria-label="Circuit: two qubit wires, six steps from left to right">
              {Array.from({ length: ROWS }, (_, r) => (
                <div key={r} className="lab-wire"><span className="mono lab-q">q{r}</span>
                  {Array.from({ length: COLS }, (_, c) => (
                    <button key={c} className={`lab-cell ${grid[r][c] ? "full" : ""}`} aria-label={cellLabel(r, c)} onClick={() => onCell(r, c)}
                      onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const g = e.dataTransfer.getData("text/plain"); if (g) place(r, c, g); }}>{grid[r][c] ?? ""}</button>))}
                </div>))}
            </div>
            <div className="row"><button onClick={() => change(empty())}><Icon name="reset" /> Clear circuit</button></div>
          </Panel>
        </div>
        <div>
          <Panel title="The qubits" accent="cyan">
            <div className="row" style={{ justifyContent: "space-around", alignItems: "flex-start" }}>
              {[0, 1].map((q) => <div key={q} style={{ flex: "1 1 200px", maxWidth: 260 }}><BlochSphere label={`Qubit ${q}`} vec={bloch(state, q)} /></div>)}
            </div>
            <p className="muted small">An entangled qubit has no state of its own: its Bloch vector shrinks towards the centre (length 0).</p>
          </Panel>
          <Panel title="Measurement" accent="pink">
            <LiveHistogram counts={exact} order={["00", "01", "10", "11"]} caption="Exact probabilities (per 10000)" note="exact probabilities from the state vector (bars show 10000 × P)" />
            <div className="row"><button onClick={() => shotsRun(100)}>Measure 100 shots</button><button onClick={() => shotsRun(1000)}>Measure 1000 shots</button></div>
            {Object.keys(counts).length > 0 && <LiveHistogram counts={counts} order={["00", "01", "10", "11"]} ideal={exactP} caption="Sampled shots" />}
            <p className="muted small">Shots are sampled from the exact probabilities (a seeded generator, so the same press gives the same result). They show statistical scatter; they never decide whether you solved the puzzle.</p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
