import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "../art";
import { Metric, Panel } from "../components/common";
import { safeStorage } from "../engine";
import { useSettings } from "../settings";
import { logicalFailureRate, type Lattice, type Pauli, type UfStep } from "../defense/code";
import {
  activeTypes, CHECKPOINTS_PER_WAVE, DISTANCES, flip, newGame, PHASE_FLIP_WAVE, resolveCheckpoint, setAssist, setReveal, setTool, startWave, syndromes, tick,
  TICKS_PER_CHECKPOINT, WAVE_P, type DefenseState, type Verdict,
} from "../defense/game";

/** Syndrome Defense: a real-time surface-code arcade mode. Errors are hidden; the player reads the stabilizer lights and fixes qubits, and a
 *  Union-Find decoder (src/defense/code.ts) cleans up and judges every checkpoint — all computed live in the browser. */

// the board keeps the same pixel size for every distance (the qubit spacing shrinks instead), so dots never get blown up on small codes
const BOARD = 560, PAD = 96;
let U = (BOARD - 2 * PAD) / 2;
const setScale = (d: number) => { U = (BOARD - 2 * PAD) / (d - 1); };
const BEST_KEY = "qta6.defense.best";
type Speed = "relaxed" | "normal" | "fast";
const SPEED: Record<Speed, number> = { relaxed: 1.6, normal: 1, fast: 0.7 };
const pct = (v: number, digits = 1) => `${(100 * v).toFixed(digits)} %`;

interface QiskitPoint { d: number; p: number; rate: number; lo: number; hi: number; shots: number }
interface QiskitData { qiskit?: string; aer?: string; model?: string; points: QiskitPoint[]; crossing?: { lo: number; hi: number } }

const pos = (i: number, j: number) => ({ x: PAD + i * U, y: PAD + j * U });

function plaquettePath(d: number, a: number, b: number): string {
  const p = (i: number, j: number) => pos(i, j);
  const r = U / 2;
  if (a === -1) { const t = p(0, b), u = p(0, b + 1); return `M${t.x},${t.y} A${r},${r} 0 0 0 ${u.x},${u.y} Z`; }
  if (a === d - 1) { const t = p(d - 1, b), u = p(d - 1, b + 1); return `M${t.x},${t.y} A${r},${r} 0 0 1 ${u.x},${u.y} Z`; }
  if (b === -1) { const l = p(a, 0), rr = p(a + 1, 0); return `M${l.x},${l.y} A${r},${r} 0 0 1 ${rr.x},${rr.y} Z`; }
  if (b === d - 1) { const l = p(a, d - 1), rr = p(a + 1, d - 1); return `M${l.x},${l.y} A${r},${r} 0 0 0 ${rr.x},${rr.y} Z`; }
  const c = [p(a, b), p(a + 1, b), p(a + 1, b + 1), p(a, b + 1)];
  return `M${c.map((q) => `${q.x},${q.y}`).join(" L")} Z`;
}
function plaquetteCenter(d: number, a: number, b: number) {
  const x = a === -1 ? -0.28 : a === d - 1 ? d - 1 + 0.28 : a + 0.5;
  const y = b === -1 ? -0.28 : b === d - 1 ? d - 1 + 0.28 : b + 0.5;
  return { x: PAD + x * U, y: PAD + y * U };
}

/** endpoints of matching-graph edge e (= data qubit e) for error type t, in pixels; the boundary node is drawn just outside the lattice */
function edgeEnds(lat: Lattice, t: Pauli, e: number) {
  const g = lat.graph[t], [u, v] = g.edges[e], cs = lat.checks[t], d = lat.d;
  const i = e % d, j = Math.floor(e / d);
  const node = (k: number) => {
    if (k !== g.boundary) return plaquetteCenter(d, cs[k].a, cs[k].b);
    return t === "X" ? pos(i, j === 0 ? -0.75 : d - 0.25) : pos(i === 0 ? -0.75 : d - 0.25, j);
  };
  return [node(u), node(v)] as const;
}

function Lattice2D({ s, anim, onFlip, hits }: { s: DefenseState; anim: { verdict: Verdict; step: number } | null; onFlip: (q: number) => void; hits: Set<number> }) {
  const { lat, d } = s;
  const synd = useMemo(() => syndromes(s), [s]);
  setScale(d);
  const W = BOARD, rDot = Math.min(16, U * 0.2), rHit = Math.min(30, U * 0.45);
  const types = activeTypes(s.wave);
  const ufLayers: { t: Pauli; step: UfStep | null; correction: Uint8Array | null }[] = [];
  if (anim) for (const t of types) {
    const pt = anim.verdict.perType[t];
    if (!pt) continue;
    const steps = pt.uf.steps;
    const last = anim.step >= steps.length;
    ufLayers.push({ t, step: steps[Math.min(anim.step, steps.length - 1)] ?? null, correction: last ? pt.uf.correction : null });
  }
  const lit = (t: Pauli, k: number) => synd[t][k] === 1 && types.includes(t);
  return (
    <svg className="def-lattice" viewBox={`0 0 ${W} ${W}`} role="group" aria-label={`Surface code, distance ${d}: ${lat.n} data qubits. Lit checks: ${types.map((t) => `${synd[t].reduce((a, b) => a + b, 0)} ${t === "X" ? "bit-flip" : "phase-flip"}`).join(", ")}`}>
      {/* plaquettes */}
      {lat.plaquettes.map((p) => {
        const t: Pauli = p.type === "Z" ? "X" : "Z"; // a Z plaquette detects X errors
        const k = lat.checks[t].indexOf(p);
        const on = lit(t, k);
        const dim = !types.includes(t);
        return (
          <g key={p.id} className={`def-plaq ${p.type === "Z" ? "zc" : "xc"} ${on ? "on" : ""} ${dim ? "dim" : ""}`}>
            <path d={plaquettePath(d, p.a, p.b)} />
            {on && (() => { const c = plaquetteCenter(d, p.a, p.b); return <text x={c.x} y={c.y + 6} textAnchor="middle" className="def-bang" aria-hidden="true">!</text>; })()}
          </g>
        );
      })}
      {/* Union-Find growth (checkpoint animation) */}
      {ufLayers.map(({ t, step }) => step && Array.from(step.support).map((sup, e) => {
        if (!sup) return null;
        const [a, b] = edgeEnds(lat, t, e);
        return <line key={`${t}${e}`} className={`def-grow ${t === "X" ? "gx" : "gz"} ${sup >= 2 ? "full" : "half"}`} x1={a.x} y1={a.y} x2={sup >= 2 ? b.x : (a.x + b.x) / 2} y2={sup >= 2 ? b.y : (a.y + b.y) / 2} />;
      }))}
      {/* data qubits */}
      {Array.from({ length: lat.n }, (_, q) => {
        const i = q % d, j = Math.floor(q / d), c = pos(i, j);
        const fixX = ufLayers.find((l) => l.t === "X")?.correction?.[q], fixZ = ufLayers.find((l) => l.t === "Z")?.correction?.[q];
        const errX = s.reveal && s.frame.X[q] === 1, errZ = s.reveal && s.frame.Z[q] === 1;
        return (
          <g key={q} className={`def-q ${hits.has(q) ? "hit" : ""} ${fixX || fixZ ? "fix" : ""}`} role="button" tabIndex={s.phase === "running" ? 0 : -1}
            aria-label={`Data qubit row ${j + 1}, column ${i + 1}. Apply ${s.tool}`} onClick={() => onFlip(q)}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onFlip(q); } }}>
            <circle cx={c.x} cy={c.y} r={rHit} className="hit-area" />
            <circle cx={c.x} cy={c.y} r={rDot} className="dot" />
            {errX && <text x={c.x - 7} y={c.y - 14} className="def-err ex">X</text>}
            {errZ && <text x={c.x + 3} y={c.y - 14} className="def-err ez">Z</text>}
            {(fixX || fixZ) && <circle cx={c.x} cy={c.y} r={rDot + 7} className="fix-ring" />}
          </g>
        );
      })}
    </svg>
  );
}

function useQiskitData(): QiskitData | null {
  const [data, setData] = useState<QiskitData | null>(null);
  useEffect(() => {
    let live = true;
    fetch("data/defense_qiskit.json").then((r) => (r.ok ? r.json() : null)).then((j) => { if (live && j?.points) setData(j); }).catch(() => undefined);
    return () => { live = false; };
  }, []);
  return data;
}

function DistanceChooser({ s, onStart, qk }: { s: DefenseState; onStart: (d: number) => void; qk: QiskitData | null }) {
  const p = WAVE_P[s.wave];
  const two = activeTypes(s.wave).length === 2;
  // Qiskit Aer measurement at exactly this p if it exists, otherwise a live Union-Find Monte Carlo in the browser
  const rows = useMemo(() => DISTANCES.map((d) => {
    const q = qk?.points.find((x) => x.d === d && Math.abs(x.p - p) < 1e-9);
    const one = q ? q.rate : logicalFailureRate(d, p, 3000, 1000 + d).rate;
    return { d, one, both: 1 - (1 - one) * (1 - one), src: q ? `Qiskit Aer, ${q.shots} shots` : "live estimate, 3000 trials" };
  }), [qk, p]);
  const best = rows.reduce((a, b) => ((two ? b.both : b.one) < (two ? a.both : a.one) ? b : a));
  const rate = (r: (typeof rows)[number]) => (two ? r.both : r.one);
  return (
    <Panel title={`Wave ${s.wave + 1} of ${WAVE_P.length}`} accent="purple">
      <p>Noise this wave: each qubit is hit with probability <strong>{pct(p)}</strong> per checkpoint{two ? " — for bit flips AND phase flips" : " (bit flips)"}.</p>
      {s.wave === PHASE_FLIP_WAVE && <p className="def-alert"><Icon name="warn" /> Phase flips arrive! Pink checks light up for Z errors. Switch your tool with <kbd>Z</kbd> / <kbd>X</kbd>.</p>}
      <p className="muted small">Pick the size of your code. More qubits = more places for errors, but a longer error chain is needed to fool you. Logical failure per checkpoint if the decoder alone does all the work:</p>
      <div className="def-cards">
        {rows.map((r) => (
          <button key={r.d} className={`def-card ${r.d === s.d ? "on" : ""}`} onClick={() => onStart(r.d)}>
            <span className="def-card-d">d = {r.d}</span>
            <span className="small">{r.d * r.d} data qubits</span>
            <span className="mono">{pct(rate(r), 2)}</span>
            <span className="muted small">{r.src}</span>
            {r === best && <span className="def-tag">lowest risk</span>}
          </button>
        ))}
      </div>
      <p className="small">For comparison, an <strong>unprotected qubit</strong> fails with {pct(two ? 1 - (1 - p) * (1 - p) : p, 2)} per checkpoint.{rate(best) >= (two ? 1 - (1 - p) * (1 - p) : p) ? " At this noise level no code size beats doing nothing: the decoder makes as many mistakes as it fixes." : ""}</p>
      {rows[2] && rate(rows[2]) > rate(rows[0]) && <p className="def-alert"><Icon name="warn" /> Above the threshold: a bigger code is now <strong>worse</strong>. Errors pile up faster than distance can protect.</p>}
    </Panel>
  );
}

function Summary({ s, onRestart }: { s: DefenseState; onRestart: () => void }) {
  const st = s.stats;
  const best = Number(safeStorage()?.getItem(BEST_KEY) ?? 0) || 0;
  return (
    <Panel title={s.phase === "won" ? "Network held! All 8 waves survived" : "Logical qubit lost"} accent={s.phase === "won" ? "success" : "failure"}>
      <div className="metrics four">
        <Metric label="score" value={s.score} />
        <Metric label="best score" value={Math.max(best, s.score)} />
        <Metric label="waves reached" value={`${s.wave + 1} / ${WAVE_P.length}`} />
        <Metric label="checkpoints" value={st.checkpoints} />
      </div>
      <VsDecoder s={s} />
      <div className="row"><button className="primary" onClick={onRestart}><Icon name="reset" /> Play again</button></div>
    </Panel>
  );
}

function VsDecoder({ s }: { s: DefenseState }) {
  const st = s.stats;
  if (!st.checkpoints) return null;
  const you = st.failures / st.checkpoints, uf = st.decoderAloneFailures / st.checkpoints;
  return (
    <div className="def-vs" aria-label="You versus the Union-Find decoder">
      <h4>You vs Union-Find</h4>
      <div className="metrics three">
        <Metric label="your logical failures" value={`${st.failures} / ${st.checkpoints}`} tone={you <= uf ? "good" : "warn"} />
        <Metric label="decoder alone, same noise" value={`${st.decoderAloneFailures} / ${st.checkpoints}`} />
        <Metric label="checkpoints you cleared yourself" value={`${st.playerClearedCorrect} / ${st.playerClearedCount} correct`} />
      </div>
      <p className="muted small">"Decoder alone" replays exactly the same noise with no help from you. Fewer failures than it means your corrections beat the algorithm; more means your fixes sometimes completed an error chain.{st.assistedCheckpoints ? ` ${st.assistedCheckpoints} checkpoint(s) were played with the decoder assist on.` : ""}</p>
    </div>
  );
}

/** `?wave=N` (1-8) starts at that wave: for presentations and for testing the later waves without playing through. */
function startingGame(): DefenseState {
  const g = newGame();
  const w = Number(new URLSearchParams(window.location.search).get("wave"));
  return Number.isInteger(w) && w >= 1 && w <= WAVE_P.length ? { ...g, wave: w - 1 } : g;
}

export function Defense({ onClose }: { onClose: () => void }) {
  const { sfx, reducedMotion } = useSettings();
  const [s, setS] = useState<DefenseState>(() => startingGame());
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState<Speed>("normal");
  const [pending, setPending] = useState<{ next: DefenseState; verdict: Verdict } | null>(null);
  const [animStep, setAnimStep] = useState(0);
  const [hits, setHits] = useState<Set<number>>(new Set());
  const [showHelp, setShowHelp] = useState(true);
  const qk = useQiskitData();
  const sRef = useRef(s); sRef.current = s;

  // the clock
  useEffect(() => {
    if (s.phase !== "running" || paused || pending || showHelp) return;
    const ms = 1500 * SPEED[speed] * Math.pow(0.96, s.wave);
    const id = window.setInterval(() => {
      const { state, hits: h } = tick(sRef.current);
      setS(state);
      setHits(new Set(h.map((x) => x.q)));
      if (h.length) sfx("tick");
    }, ms);
    return () => window.clearInterval(id);
  }, [s.phase, s.wave, paused, pending, speed, showHelp, sfx]);

  // checkpoint: resolve, then animate the decoder
  useEffect(() => {
    if (s.phase !== "checkpoint" || pending) return;
    const r = resolveCheckpoint(s);
    setPending({ next: r.state, verdict: r.verdict });
    const steps = Math.max(0, ...Object.values(r.verdict.perType).map((x) => x!.uf.steps.length));
    setAnimStep(reducedMotion ? steps : 0);
    sfx("syndrome");
  }, [s, pending, reducedMotion, sfx]);

  useEffect(() => {
    if (!pending) return;
    const steps = Math.max(0, ...Object.values(pending.verdict.perType).map((x) => x!.uf.steps.length));
    if (animStep < steps) { const id = window.setTimeout(() => setAnimStep((k) => k + 1), 380); return () => window.clearTimeout(id); }
    sfx(pending.verdict.failed ? "failure" : "success");
  }, [pending, animStep, sfx]);

  const continueOn = useCallback(() => {
    if (!pending) return;
    const next = pending.next;
    if (next.phase === "over" || next.phase === "won") {
      const best = Number(safeStorage()?.getItem(BEST_KEY) ?? 0) || 0;
      if (next.score > best) try { safeStorage()?.setItem(BEST_KEY, String(next.score)); } catch { /* storage blocked */ }
    }
    setS(next); setPending(null); setHits(new Set());
  }, [pending]);

  const onFlip = useCallback((q: number) => { if (pending) return; setS((cur) => flip(cur, q)); sfx("click"); }, [pending, sfx]);

  // keyboard: X / Z tool, P or Escape pause, Enter continue
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLInputElement | null;
      if (el?.tagName === "SELECT" || (el?.tagName === "INPUT" && el.type !== "checkbox")) return;
      const k = e.key.toLowerCase();
      if (k === "x" || k === "z") setS((cur) => setTool(cur, k.toUpperCase() as Pauli));
      else if (k === "p") setPaused((v) => !v);
      else if (k === "enter" && pending) continueOn();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pending, continueOn]);

  const restart = () => { setS(startingGame()); setPending(null); setPaused(false); setHits(new Set()); };
  const synd = syndromes(s);
  const types = activeTypes(s.wave);
  const lit = types.reduce((a, t) => a + synd[t].reduce((x, y) => x + y, 0), 0);
  const view = pending ? { ...s, phase: "checkpoint" as const } : s;
  const steps = pending ? Math.max(0, ...Object.values(pending.verdict.perType).map((x) => x!.uf.steps.length)) : 0;
  const animDone = pending ? animStep >= steps : false;

  return (
    <div className="defense">
      <div className="row"><button onClick={onClose}>← Back</button><h2 style={{ margin: 0 }}>Syndrome Defense</h2>
        <span className="spacer" />
        <button className="small ghost" onClick={() => setShowHelp(true)} aria-label="How to play"><Icon name="help" /></button>
      </div>
      <p className="muted small">Real-time surface-code decoding. Everything is simulated live in your browser (rotated surface code, code-capacity noise, Union-Find decoder); the noise model is checked against Qiskit Aer circuit simulations{qk?.qiskit ? ` (Qiskit ${qk.qiskit})` : ""}.</p>

      {showHelp && (
        <Panel title="How to play" accent="cyan" className="def-help">
          <ol>
            <li>Errors hit the data qubits (the dots) but stay <strong>invisible</strong>. You only see the <strong>checks</strong> (tiles) that light up with <strong>!</strong> when they touch an odd number of errors.</li>
            <li>Click a dot to apply a fix to it. A single error lights its neighbouring checks; a chain of errors lights only its two ends. Fix the chain and both lights go out.</li>
            <li>Every {TICKS_PER_CHECKPOINT} rounds a <strong>checkpoint</strong> reads the logical qubit: the Union-Find decoder grows clusters from the lights you left and fixes them. If the remaining errors form a chain from one edge to the opposite edge, the logical qubit flips and you lose a shield.</li>
            <li>Before each wave choose the code distance d. Noise grows every wave; past the threshold, a bigger code stops helping.</li>
          </ol>
          <p className="small muted">Cyan tiles watch for bit flips (X errors, chains run top↔bottom). From wave {PHASE_FLIP_WAVE + 1}, pink tiles watch for phase flips (Z errors, chains run left↔right): press <kbd>Z</kbd> to switch your tool. <kbd>P</kbd> pauses.</p>
          <button className="primary" onClick={() => setShowHelp(false)}><Icon name="play" /> Got it</button>
        </Panel>
      )}

      {(s.phase === "over" || s.phase === "won") && !pending ? <Summary s={s} onRestart={restart} /> : (
        <div className="def-layout">
          <div className="def-board">
            <Lattice2D s={view} anim={pending ? { verdict: pending.verdict, step: animStep } : null} onFlip={onFlip} hits={reducedMotion ? new Set() : hits} />
            {pending && (
              <div className={`def-verdict ${animDone ? (pending.verdict.failed ? "bad" : "good") : ""}`} role="status" aria-live="polite">
                {!animDone ? <p><strong>Checkpoint:</strong> Union-Find is growing clusters from the {Object.values(pending.verdict.perType).reduce((a, x) => a + x!.leftDefects, 0)} light(s) you left…</p> : (
                  <>
                    <p className="def-verdict-title">{pending.verdict.failed ? "Logical error! Shield lost." : pending.verdict.playerCleared ? "Perfect: you cleared every light yourself." : "Logical qubit intact."}</p>
                    <p className="small">{pending.verdict.failed
                      ? "The remaining errors plus the corrections formed a chain across the code: undetectable, and it flips the stored bit."
                      : `+${pending.verdict.points} points.`}{" "}
                      Decoder alone on the same noise: {pending.verdict.decoderAloneFailed ? "would have failed" : "would have survived"}.</p>
                    <button className="primary" onClick={continueOn} autoFocus>Continue <kbd>Enter</kbd></button>
                  </>
                )}
              </div>
            )}
          </div>
          <div className="def-side">
            {s.phase === "setup" && !pending ? <DistanceChooser s={s} qk={qk} onStart={(d) => { sfx("confirm"); setS((cur) => startWave(cur, d)); }} /> : (
              <Panel title={`Wave ${(pending?.verdict.wave ?? s.wave) + 1} · checkpoint ${(pending?.verdict.checkpoint ?? s.checkpoint) + 1}/${CHECKPOINTS_PER_WAVE}`} accent="purple">
                <div className="metrics two">
                  <Metric label="shields" value={<span aria-label={`${s.shields} shields`}>{"♥".repeat(Math.max(0, s.shields))}<span className="muted">{"♡".repeat(Math.max(0, 3 - s.shields))}</span></span>} tone={s.shields <= 1 ? "bad" : undefined} />
                  <Metric label="score" value={s.score} />
                  <Metric label="noise per checkpoint" value={pct(WAVE_P[s.wave])} />
                  <Metric label="lit checks" value={lit} tone={lit > 0 ? "warn" : "good"} />
                </div>
                <div className="def-ticks" role="progressbar" aria-label="Rounds until the checkpoint" aria-valuemin={0} aria-valuemax={TICKS_PER_CHECKPOINT} aria-valuenow={s.tick}>
                  {Array.from({ length: TICKS_PER_CHECKPOINT }, (_, k) => <i key={k} className={k < s.tick ? "on" : ""} />)}
                </div>
                {types.length === 2 && (
                  <div className="row" role="radiogroup" aria-label="Correction tool">
                    {(["X", "Z"] as Pauli[]).map((t) => <button key={t} role="radio" aria-checked={s.tool === t} className={`tab ${s.tool === t ? "on" : ""} def-tool-${t}`} onClick={() => setS((cur) => setTool(cur, t))}>Fix {t === "X" ? "bit flip (X)" : "phase flip (Z)"}</button>)}
                  </div>
                )}
                <div className="row">
                  <button onClick={() => setPaused((v) => !v)} aria-pressed={paused}>{paused ? <><Icon name="play" /> Resume</> : "❚❚ Pause"}</button>
                  <label className="small"><input type="checkbox" checked={s.assist} onChange={(e) => setS((cur) => setAssist(cur, e.target.checked))} /> Decoder assist (½ points)</label>
                  <label className="small"><input type="checkbox" checked={s.reveal} onChange={(e) => setS((cur) => setReveal(cur, e.target.checked))} /> Practice: show errors (no points)</label>
                </div>
                <label className="small">Speed{" "}
                  <select value={speed} onChange={(e) => setSpeed(e.target.value as Speed)}>
                    <option value="relaxed">Relaxed</option><option value="normal">Normal</option><option value="fast">Fast</option>
                  </select>
                </label>
              </Panel>
            )}
            <VsDecoder s={pending?.next ?? s} />
          </div>
        </div>
      )}
    </div>
  );
}
