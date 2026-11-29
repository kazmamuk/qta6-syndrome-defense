import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "../art";
import { Panel } from "../components/common";
import { safeStorage } from "../engine";
import { useSettings } from "../settings";
import type { Pauli } from "../defense/code";
import { activeTypes, changeSize, flip, newGame, resolveCheckpoint, setAssist, setLevel, setReveal, setTool, startWave, syndromes, tick, tickMs, WAVE_P, type DefenseState, type Level, type Verdict } from "../defense/game";
import { Board } from "./defense/Board";
import { BEST_KEY, DistanceChooser, Hud, SPEED, Summary, useQiskitData, VsDecoder, type Speed } from "./defense/Panels";
import { T } from "./defense/text";
import { Tutorial } from "./defense/Tutorial";
import { TUT_TEXT } from "./defense/tutorialSteps";
import { T2 } from "./defense/text2";
import { ThresholdChart } from "./defense/ThresholdChart";
import { demoGame } from "./defense/demo";

/** Syndrome Defense: a real-time surface-code arcade mode. Errors are hidden; the player reads the lit tiles (the syndrome) and fixes qubits, and a
 *  Union-Find decoder (src/defense/code.ts) cleans up and judges every checkpoint — all computed live in the browser. Layout: Board (./defense/Board),
 *  side panels (./defense/Panels), all text (./defense/text). */

/** `?demoSummary=1` shows the end screen after a real, seeded, simulated playthrough (see ./defense/demo.ts). */
/** `?wave=N` (1-8) starts at that wave: for presentations and for testing the later waves without playing through. */
function startingGame(): DefenseState {
  if (new URLSearchParams(window.location.search).get("demoSummary")) return demoGame();
  const g = newGame();
  const w = Number(new URLSearchParams(window.location.search).get("wave"));
  return Number.isInteger(w) && w >= 1 && w <= WAVE_P.length ? { ...g, wave: w - 1 } : g;
}

const readBest = () => Number(safeStorage()?.getItem(BEST_KEY) ?? 0) || 0;

export function Defense({ onClose }: { onClose: () => void }) {
  const { sfx, reducedMotion } = useSettings();
  const [s, setS] = useState<DefenseState>(() => startingGame());
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState<Speed>("normal");
  const [pending, setPending] = useState<{ next: DefenseState; verdict: Verdict } | null>(null);
  const [animStep, setAnimStep] = useState(0);
  const [autoplay, setAutoplay] = useState(true);
  const sounded = useRef<Verdict | null>(null);
  const litOf = (g: DefenseState) => { const y = syndromes(g); return activeTypes(g.wave, g.level).reduce((a, ty) => a + y[ty].reduce((x, z) => x + z, 0), 0); };
  const [hits, setHits] = useState<Set<number>>(new Set());
  const [showHelp, setShowHelp] = useState(() => !new URLSearchParams(window.location.search).get("demoSummary"));
  const [tutorial, setTutorial] = useState(false);
  const [undo, setUndo] = useState<{ q: number; t: Pauli }[]>([]); // the player's own fixes since the last checkpoint
  const qk = useQiskitData();
  const sRef = useRef(s); sRef.current = s;

  // the clock
  useEffect(() => {
    if (s.phase !== "running" || paused || pending || showHelp || tutorial) return;
    const ms = tickMs(s.wave, s.level) * SPEED[speed];
    const id = window.setInterval(() => {
      const before = litOf(sRef.current);
      const { state, hits: h } = tick(sRef.current);
      setS(state);
      setHits(new Set(h.map((x) => x.q)));
      if (state.phase === "running" && litOf(state) > before) sfx("checkOn"); else if (h.length) sfx("tick");
    }, ms);
    return () => window.clearInterval(id);
  }, [s.phase, s.wave, s.level, paused, pending, speed, showHelp, tutorial, sfx]);

  // checkpoint: resolve, then animate the decoder
  useEffect(() => {
    if (s.phase !== "checkpoint" || pending) return;
    const r = resolveCheckpoint(s);
    setPending({ next: r.state, verdict: r.verdict });
    const steps = Math.max(0, ...Object.values(r.verdict.perType).map((x) => x!.uf.steps.length));
    setAnimStep(reducedMotion ? steps : 0);
    setAutoplay(true);
    sfx("syndrome");
  }, [s, pending, reducedMotion, sfx]);

  const steps = pending ? Math.max(0, ...Object.values(pending.verdict.perType).map((x) => x!.uf.steps.length)) : 0;
  const animDone = pending ? animStep >= steps : false;
  useEffect(() => {
    if (!pending) return;
    if (animStep < steps) {
      if (!autoplay) return;
      const id = window.setTimeout(() => setAnimStep((k) => k + 1), 420); return () => window.clearTimeout(id);
    }
    if (sounded.current !== pending.verdict) { sounded.current = pending.verdict; sfx(pending.verdict.failed ? "failure" : "success"); }
  }, [pending, animStep, steps, sfx, autoplay]);
  const stepBack = useCallback(() => { setAutoplay(false); setAnimStep((k) => Math.max(0, k - 1)); }, []);
  const stepNext = useCallback(() => { setAutoplay(false); setAnimStep((k) => Math.min(steps, k + 1)); }, [steps]);
  const replay = useCallback(() => { setAnimStep(0); setAutoplay(true); }, []);

  const continueOn = useCallback(() => {
    if (!pending) return;
    const next = pending.next;
    if ((next.phase === "over" || next.phase === "won") && next.score > readBest()) try { safeStorage()?.setItem(BEST_KEY, String(next.score)); } catch { /* storage blocked */ }
    setS(next); setPending(null); setHits(new Set()); setUndo([]);
  }, [pending]);

  const onFlip = useCallback((q: number) => {
    if (pending || sRef.current.phase !== "running") return;
    const t = sRef.current.tool;
    const before = litOf(sRef.current), after = flip(sRef.current, q);
    setS(after);
    setUndo((u) => [...u, { q, t }]);
    sfx(litOf(after) < before ? "calibrated" : "click");
  }, [pending, sfx]);
  const onUndo = useCallback(() => {
    if (pending || sRef.current.phase !== "running") return;
    const last = undo[undo.length - 1];
    if (!last) return;
    setS((cur) => { const f = flip(cur, last.q, last.t); return { ...f, stats: { ...f.stats, clicks: cur.stats.clicks } }; });
    setUndo(undo.slice(0, -1));
    sfx("undo");
  }, [pending, sfx, undo]);
  const onChangeSize = () => { setS((cur) => changeSize(cur)); setUndo([]); sfx("back"); };

  // keyboard: X / Z fix type, P pause, U undo, Enter continue
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLInputElement | null;
      if (el?.tagName === "SELECT" || (el?.tagName === "INPUT" && el.type !== "checkbox")) return;
      const k = e.key.toLowerCase();
      if (k === "x" || k === "z") setS((cur) => setTool(cur, k.toUpperCase() as Pauli));
      else if (k === "p") setPaused((v) => !v);
      else if (k === "u") onUndo();
      else if (pending && e.key === "ArrowLeft") { e.preventDefault(); stepBack(); }
      else if (pending && e.key === "ArrowRight") { e.preventDefault(); stepNext(); }
      else if (k === "enter" && pending && animDone) continueOn();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pending, animDone, continueOn, onUndo, stepBack, stepNext]);

  const restart = () => { setS(startingGame()); setPending(null); setPaused(false); setHits(new Set()); setUndo([]); };
  const synd = syndromes(s);
  const lit = activeTypes(s.wave, s.level).reduce((a, t) => a + synd[t].reduce((x, y) => x + y, 0), 0);
  const view = pending ? { ...s, phase: "checkpoint" as const } : s;
  const left = pending ? Object.values(pending.verdict.perType).reduce((a, x) => a + x!.leftDefects, 0) : 0;

  return (
    <div className="defense">
      <div className="row def-head"><button onClick={onClose}>← Back</button><h2>{T.title}</h2>
        <span className="spacer" />
        <button className="small ghost" onClick={() => setShowHelp(true)} aria-label={T.help.title}><Icon name="help" /></button>
      </div>
      <p className="muted small">{T.subtitle}</p>

      {showHelp && (
        <Panel title={T.help.title} accent="cyan" className="def-help">
          <div className="def-tut-offer"><span>{TUT_TEXT.offer}</span>
            <button className="primary" onClick={() => { setShowHelp(false); setTutorial(true); sfx("confirm"); }}><Icon name="help" /> {TUT_TEXT.open}</button></div>
          <ol>{T.help.steps.map((x) => <li key={x}>{x}</li>)}</ol>
          <p className="small">{T.help.tip}</p>
          <p className="small muted">{T.help.keys}</p>
          <button className="primary" onClick={() => setShowHelp(false)}><Icon name="play" /> {T.help.ok}</button>
        </Panel>
      )}

      {tutorial ? <Tutorial onDone={() => setTutorial(false)} reducedMotion={reducedMotion} sfx={sfx} /> : (s.phase === "over" || s.phase === "won") && !pending ? <Summary s={s} best={readBest()} onRestart={restart}><ThresholdChart s={s} qk={qk} /></Summary> : (
        <div className="def-layout">
          <div className="def-board">
            <Board s={view} anim={pending ? { verdict: pending.verdict, step: animStep } : null} onFlip={onFlip} hits={reducedMotion ? new Set() : hits} reducedMotion={reducedMotion} />
            {pending && animDone && pending.verdict.failed && <p className="def-legend small"><span className="def-legend-line" aria-hidden="true" /> {TUT_TEXT.legend}</p>}
            {pending && (
              <div className={`def-verdict ${animDone ? (pending.verdict.failed ? "bad" : "good") : ""}`} role="status" aria-live="polite">
                {steps > 0 && (
                  <div className="def-stepper" role="group" aria-label={T.verdict.step}>
                    <span className="def-step-count">{T2.step.of(animStep, steps)}</span>
                    <button className="small" onClick={stepBack} disabled={animStep <= 0}>◀ {T.verdict.back}</button>
                    <button className="small" onClick={stepNext} disabled={animStep >= steps}>{T.verdict.forward} ▶</button>
                    <button className="small" onClick={replay}>⟲ {T.verdict.replay}</button>
                    <button className="small" onClick={() => setAutoplay((v) => !v)} aria-pressed={!autoplay} disabled={animStep >= steps}>{autoplay ? <>❚❚ {T2.step.pause}</> : <>▶ {T2.step.play}</>}</button>
                  </div>
                )}
                {!animDone ? <p>{left ? T.verdict.working(left) : T.verdict.nothingLeft}</p> : (
                  <>
                    <p className="def-verdict-title">{pending.verdict.failed ? T.verdict.lost : pending.verdict.playerCleared ? T.verdict.perfect : T.verdict.safe}</p>
                    <p className="small">{pending.verdict.failed ? T.verdict.lostWhy : T.verdict.points(pending.verdict.points)} {T.verdict.alone(pending.verdict.decoderAloneFailed)}</p>
                    {pending.verdict.streak >= 2 && !pending.verdict.failed && <p className="small def-streak-msg">★ {T2.streak.verdict(pending.verdict.streak, Math.round((pending.verdict.streakMult - 1) * 100))}</p>}
                    {pending.verdict.streak === 0 && s.streak > 0 && <p className="small muted">{T2.streak.broken(s.streak)}</p>}
                    <p className="small muted">{T.verdict.showErrors}</p>
                    <button className="primary" onClick={continueOn} autoFocus>{T.verdict.continue} <kbd>Enter</kbd></button>
                  </>
                )}
              </div>
            )}
          </div>
          <div className="def-side">
            {s.phase === "setup" && !pending ? <DistanceChooser s={s} qk={qk} onLevel={(l: Level) => { sfx("select"); setS((cur) => setLevel(cur, l)); }} onStart={(d) => { sfx("confirm"); setS((cur) => startWave(cur, d)); setUndo([]); }} /> : (
              <Hud s={s} wave={pending?.verdict.wave ?? s.wave} checkpoint={pending?.verdict.checkpoint ?? s.checkpoint} lit={lit} paused={paused} speed={speed} canUndo={undo.length > 0}
                onPause={() => setPaused((v) => !v)} onUndo={onUndo} onChangeSize={onChangeSize} onTool={(t) => setS((cur) => setTool(cur, t))}
                onAssist={(v) => setS((cur) => setAssist(cur, v))} onReveal={(v) => setS((cur) => setReveal(cur, v))} onSpeed={setSpeed} />
            )}
            <VsDecoder s={pending?.next ?? s} />
          </div>
        </div>
      )}
    </div>
  );
}
