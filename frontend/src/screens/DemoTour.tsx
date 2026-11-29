// Quick Demo: a ~3-minute guided tour for the jury. Every board is the real Board driven by the real engine (src/defense); no screenshots, no stored numbers.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { flip, useItem as applyItem, type DefenseState } from "../defense/game";
import { Icon } from "../art";
import { useNav } from "../nav";
import { Board } from "./defense/Board";
import { demoGame } from "./defense/demo";
import {
  chainState, cosmicState, CHAIN_QUBITS, demoState, fakeCounts, fakeState, FAKE_ROUNDS, hotState, HIGH_P, LEAK_Q, leakState, litTiles, LOW_P,
  postSelection, riskAt, SENTINEL_Q, sentinelState, ufPrepared,
} from "./defense/demoLogic";
import { pct, useQiskitData } from "./defense/Panels";
import { ThresholdChart } from "./defense/ThresholdChart";
import { isSolved, judgeClick } from "./defense/tutorialSteps";

interface Meta { title: string; lines: string[]; tech: string }
export const DEMO_STEPS: Meta[] = [
  { title: "Hidden errors", lines: ["An error hides on one qubit. You cannot see it, only the lit tiles around it.", "Click the qubit that touches both lit tiles."], tech: "Real hardware: stabilizer measurements (the syndrome)" },
  { title: "A chain lights only its ends", lines: ["Add errors in a row. Many errors, but still only two lit tiles.", "The tiles in the middle see two errors and cancel out."], tech: "Real hardware: error chains and syndrome defects" },
  { title: "Detection", lines: ["A sentinel watches one qubit and flashes when it is hit.", "Discard round throws a bad round away. Fewer rounds, but fewer wrong answers."], tech: "Real hardware: post-selection" },
  { title: "Mitigation: fake lights", lines: ["Sometimes the measurement itself is wrong. A fake light blinks for one round and moves on. A real one stays.", "Re-measure gives a clean view for two rounds."], tech: "Real hardware: readout errors and repeated measurement" },
  { title: "Correction: the computer decides", lines: ["At a check the computer grows a circle around every lit tile. Circles that meet are joined, and the qubits between them are fixed.", "Step through it."], tech: "Real decoder: Union-Find" },
  { title: "The threshold", lines: ["When noise is low, a bigger code is safer. When noise is too high, a bigger code is worse.", "These are real measured chances of losing a heart."], tech: "Real result: Qiskit Aer simulation, the error-correction threshold" },
  { title: "Surprises", lines: ["A cosmic ray hits a whole patch. A hot qubit fails more than the rest. A leaked qubit fails at random.", "Try each fix."], tech: "Real hardware: correlated bursts, calibration, leakage reset" },
  { title: "You against the computer", lines: ["This is a real, seeded game played by a simple bot.", "Each dot is one wave of the bot, each square is the computer fixing every round. Lines are the Qiskit curves."], tech: "Real comparison: same errors, same decoder" },
  { title: "Your turn", lines: ["Six districts, each with a new tool. Or play endless waves."], tech: "QuantumGrad Qiskit Fall Fest 2026" },
];
export const DEMO_TEXT = {
  menu: "← Menu", skip: "Skip to the campaign", back: "Back", next: "Next", campaign: "Play the campaign", endless: "Endless mode",
  counter: (n: number, t: number) => `${n} / ${t}`,
};

const NO_HITS = new Set<number>();
const noop = () => undefined;

/** One step: text on one side, a live board (or wide content) on the other. */
function Stage({ n, board, children, wide }: { n: number; board?: ReactNode; children?: ReactNode; wide?: ReactNode }) {
  const m = DEMO_STEPS[n];
  return (
    <div className={`demo-stage ${board ? "" : "demo-nobd"}`}>
      {board && <div className="demo-board">{board}</div>}
      <section className="demo-side panel">
        <h3 className="demo-title">{m.title}</h3>
        {m.lines.map((l) => <p key={l} className="demo-line">{l}</p>)}
        <p className="demo-tech small muted">{m.tech}</p>
        {children}
      </section>
      {wide && <div className="demo-wide">{wide}</div>}
    </div>
  );
}
const Note = ({ tone = "ok", children }: { tone?: "ok" | "good" | "bad"; children: ReactNode }) => <p className={`demo-note ${tone}`} role="status" aria-live="polite">{children}</p>;
const Actions = ({ children }: { children: ReactNode }) => <div className="demo-actions">{children}</div>;

function Step1() {
  const fresh = () => demoState("academy", 3, [4]);
  const [s, setS] = useState<DefenseState>(fresh);
  const [wrong, setWrong] = useState(false);
  const [hint, setHint] = useState(false);
  const solved = isSolved(s);
  const onFlip = (q: number) => {
    if (solved) return;
    const next = flip(s, q), r = judgeClick(s, next, q);
    setS(r === "solved" ? { ...next, phase: "checkpoint" } : next);
    setWrong(r === "wrong");
  };
  return (
    <Stage n={0} board={<Board s={s} anim={null} onFlip={onFlip} hits={NO_HITS} hint={hint && !solved ? [4] : []} judge={(q) => (judgeClick(s, flip(s, q), q) === "wrong" ? "bad" : "good")} />}>
      <Note tone={solved ? "good" : wrong ? "bad" : "ok"}>
        {solved ? "Lights out. The error is gone." : wrong ? "That added a new error. Click it again to undo." : `Lit tiles: ${litTiles(s)}`}
      </Note>
      <Actions>
        <button className="ghost small" onClick={() => setHint(true)} disabled={solved || hint}>Show hint</button>
        <button className="ghost small" onClick={() => { setS(fresh()); setWrong(false); setHint(false); }}>Try again</button>
      </Actions>
    </Stage>
  );
}

function Step2() {
  const [len, setLen] = useState(1);
  const s = useMemo(() => chainState(len), [len]);
  return (
    <Stage n={1} board={<Board s={s} anim={null} onFlip={noop} hits={NO_HITS} />}>
      <p className="demo-stat"><b>{len}</b> hidden {len === 1 ? "error" : "errors"} · <b>{litTiles(s)}</b> lit tiles</p>
      <Actions>
        <button className="primary small" onClick={() => setLen(len + 1)} disabled={len >= CHAIN_QUBITS.length}>Add an error</button>
        <button className="ghost small" onClick={() => setLen(1)} disabled={len === 1}>Start over</button>
      </Actions>
    </Stage>
  );
}

function Bar({ label, value, max, text, tone }: { label: string; value: number; max: number; text: string; tone?: string }) {
  return (
    <div className="demo-bar">
      <span className="demo-bar-label">{label}</span>
      <span className="demo-bar-track"><span className={`demo-bar-fill ${tone ?? ""}`} style={{ width: `${Math.max(1.5, (100 * value) / max)}%` }} /></span>
      <span className="demo-bar-val">{text}</span>
    </div>
  );
}

function Step3() {
  const [hit, setHit] = useState(false);
  const s = useMemo(() => sentinelState(hit), [hit]);
  const ps = useMemo(() => postSelection(), []);
  const keptPct = ps.kept / ps.trials, wrongAll = ps.failAll / ps.trials, wrongKept = ps.kept ? ps.failKept / ps.kept : 0;
  return (
    <Stage n={2} board={<Board s={s} anim={null} onFlip={noop} hits={NO_HITS} />}>
      <Note tone={hit ? "bad" : "ok"}>{hit ? `The sentinel on qubit ${SENTINEL_Q + 1} (the centre) was hit!` : `The sentinel on qubit ${SENTINEL_Q + 1} (the centre) is quiet.`}</Note>
      <Actions><button className="primary small" onClick={() => setHit(!hit)}>{hit ? "Clear it" : "Hit the sentinel"}</button></Actions>
      <div className="demo-accept" aria-label="Discard round results">
        <p className="demo-stat"><b>Kept {ps.kept.toLocaleString("en")}</b> of {ps.trials.toLocaleString("en")} rounds ({pct(keptPct, 0)}). Every round with a lit tile is discarded.</p>
        <div className="demo-bars">
          <Bar label="Wrong answers, all rounds" value={wrongAll} max={Math.max(wrongAll, 0.001)} text={pct(wrongAll)} />
          <Bar label="Wrong answers, kept rounds" value={wrongKept} max={Math.max(wrongAll, 0.001)} text={pct(wrongKept)} tone="good" />
        </div>
        <p className="small muted">Real simulation: size 3, {pct(ps.p, 0)} chance of an error per qubit.</p>
      </div>
    </Stage>
  );
}

function Step4() {
  const [round, setRound] = useState(0);
  const [clean, setClean] = useState(false);
  const s = useMemo(() => fakeState(round, clean), [round, clean]);
  const c = fakeCounts(s);
  return (
    <Stage n={3} board={<Board s={s} anim={null} onFlip={noop} hits={NO_HITS} />}>
      <p className="demo-stat">Round <b>{round + 1}</b> of {FAKE_ROUNDS} · lit tiles: <b>{c.shown}</b>{c.fake > 0 ? <> (<b>{c.fake}</b> fake)</> : null}</p>
      <Note tone={clean ? "good" : c.fake ? "bad" : "ok"}>{clean ? "Clean view: only the two real lights are left." : c.fake ? "One light is fake. It moves every round. The two real lights stay in place." : "Only real lights."}</Note>
      <Actions>
        <button className="primary small" onClick={() => setRound((round + 1) % FAKE_ROUNDS)}>Next round</button>
        <button className="small" onClick={() => setClean(!clean)}>{clean ? "Stop re-measuring" : "Re-measure"}</button>
      </Actions>
    </Stage>
  );
}

function Step5() {
  const { s, verdict } = useMemo(ufPrepared, []);
  const total = verdict.perType.X?.uf.steps.length ?? 0;
  const [step, setStep] = useState(0);
  const done = step >= total;
  return (
    <Stage n={4} board={<Board s={s} anim={{ verdict, step }} onFlip={noop} hits={NO_HITS} />}>
      <p className="demo-stat">Growth step <b>{Math.min(step + 1, total)}</b> of {total}</p>
      <Note tone={done ? "good" : "ok"}>{done ? "Done. The ringed qubits are fixed." : step === 0 ? "Each lit tile starts a small circle." : "The circles grow. Circles that meet join into one."}</Note>
      <Actions>
        <button className="small" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0} aria-label="Previous growth step">◀ Undo</button>
        <button className="primary small" onClick={() => setStep(Math.min(total, step + 1))} disabled={done} aria-label="Next growth step">Grow ▶</button>
        <button className="ghost small" onClick={() => setStep(0)} disabled={step === 0}>Restart</button>
      </Actions>
    </Stage>
  );
}

function Step6() {
  const qk = useQiskitData();
  const groups = useMemo(() => [{ p: LOW_P, rows: riskAt(qk, LOW_P), verdict: "Bigger code, safer." }, { p: HIGH_P, rows: riskAt(qk, HIGH_P), verdict: "Bigger code, worse." }], [qk]);
  return (
    <Stage n={5} wide={
      <div className="demo-groups">
        {groups.map((g) => {
          const max = Math.max(...g.rows.map((r) => r.rate));
          return (
            <section key={g.p} className="panel demo-group" aria-label={`Noise ${pct(g.p, 0)}`}>
              <h4>{g.p === LOW_P ? "Low noise" : "High noise"}: {pct(g.p, 0)} chance per qubit</h4>
              <div className="demo-bars">{g.rows.map((r) => <Bar key={r.d} label={`Size ${r.d}`} value={r.rate} max={max} text={pct(r.rate, r.rate < 0.01 ? 2 : 1)} tone={`d${r.d}`} />)}</div>
              <p className="demo-verdict">{g.verdict}</p>
              <p className="small muted">{g.rows[0].source}</p>
            </section>
          );
        })}
      </div>
    } />
  );
}

type EventKind = "cosmic" | "hot" | "leak";
function Step7() {
  const [kind, setKind] = useState<EventKind>("cosmic");
  const [landed, setLanded] = useState(false);
  const [hot, setHot] = useState(hotState);
  const [leak, setLeak] = useState(leakState);
  const s = kind === "cosmic" ? cosmicState(landed) : kind === "hot" ? hot : leak;
  const tabs: [EventKind, string][] = [["cosmic", "Cosmic ray"], ["hot", "Hot qubit"], ["leak", "Leaked qubit"]];
  return (
    <Stage n={6} board={<Board s={s} anim={null} onFlip={noop} hits={NO_HITS} />}>
      <div className="demo-tabs" role="group" aria-label="Event">
        {tabs.map(([k, l]) => <button key={k} className={`small ${kind === k ? "primary" : ""}`} aria-pressed={kind === k} onClick={() => setKind(k)}>{l}</button>)}
      </div>
      {kind === "cosmic" && <>
        <Note tone={landed ? "bad" : "ok"}>{landed ? `The burst hit the middle 3×3 patch. Lit tiles: ${litTiles(s)}.` : "Warning: a burst lands in 2 rounds on the middle 3×3 qubits."}</Note>
        <Actions><button className="primary small" onClick={() => setLanded(!landed)}>{landed ? "Warn again" : "Let it land"}</button></Actions>
      </>}
      {kind === "hot" && <>
        <Note tone={hot.mech.scanned >= 0 ? "good" : "bad"}>{hot.mech.scanned >= 0 ? `Found it: qubit ${hot.mech.scanned + 1}. It is fixed now.` : "One qubit fails about 6 times more often. Which one? Nobody tells you."}</Note>
        <Actions>
          <button className="primary small" onClick={() => setHot(applyItem(hot, 0))} disabled={hot.items.length === 0}>Calibrate</button>
          <button className="ghost small" onClick={() => setHot(hotState())} disabled={hot.items.length > 0}>Again</button>
        </Actions>
      </>}
      {kind === "leak" && <>
        <Note tone={leak.mech.leaked.length ? "bad" : "good"}>{leak.mech.leaked.length ? `Qubit ${LEAK_Q + 1} leaked out of its states. It now flips at random.` : "Reset done. The qubit is back to normal."}</Note>
        <Actions>
          <button className="primary small" onClick={() => setLeak(applyItem(leak, 0))} disabled={leak.items.length === 0}>Reset the qubit</button>
          <button className="ghost small" onClick={() => setLeak(leakState())} disabled={leak.items.length > 0}>Again</button>
        </Actions>
      </>}
    </Stage>
  );
}

function Step8() {
  const qk = useQiskitData();
  const s = useMemo(() => demoGame(), []);
  return <Stage n={7} wide={<div className="panel demo-chart"><ThresholdChart s={s} qk={qk} /></div>} />;
}

function Step9() {
  const { go } = useNav();
  return (
    <Stage n={8}>
      <Actions>
        <button className="primary" onClick={() => go({ kind: "map" })}><Icon name="play" /> {DEMO_TEXT.campaign}</button>
        <button onClick={() => go({ kind: "play", mission: "arcade" })}><Icon name="chip" /> {DEMO_TEXT.endless}</button>
      </Actions>
    </Stage>
  );
}

const STEP_VIEWS = [Step1, Step2, Step3, Step4, Step5, Step6, Step7, Step8, Step9];

export function DemoTour({ onExit }: { onExit: () => void }) {
  const { go } = useNav();
  const [n, setN] = useState(0);
  const last = STEP_VIEWS.length - 1;
  const move = useCallback((d: number) => setN((i) => Math.max(0, Math.min(last, i + d))), [last]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.altKey || e.ctrlKey || e.metaKey || (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (e.key === "ArrowRight") move(1); else if (e.key === "ArrowLeft") move(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [move]);
  const View = STEP_VIEWS[n];
  return (
    <div className="demo-tour">
      <div className="demo-top">
        <button className="small ghost" onClick={onExit}>{DEMO_TEXT.menu}</button>
        <h2 className="demo-h">Quick Demo</h2>
        <span className="demo-count" aria-live="polite" aria-label={`Step ${n + 1} of ${STEP_VIEWS.length}`}>{DEMO_TEXT.counter(n + 1, STEP_VIEWS.length)}</span>
        <button className="small ghost demo-skip" onClick={() => go({ kind: "map" })}>{DEMO_TEXT.skip}</button>
      </div>
      <ol className="demo-dots" aria-hidden="true">{STEP_VIEWS.map((_, k) => <li key={k} className={k < n ? "done" : k === n ? "now" : ""} />)}</ol>
      <View key={n} />
      <div className="demo-nav">
        <button onClick={() => move(-1)} disabled={n === 0}>{DEMO_TEXT.back}</button>
        <button className="primary" onClick={() => move(1)} disabled={n === last}>{DEMO_TEXT.next}</button>
      </div>
    </div>
  );
}
