import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "../art";
import { Panel } from "../components/common";
import { safeStorage } from "../engine";
import { useSettings } from "../settings";
import type { Pauli } from "../defense/code";
import { activeTypes, changeSize, flip, newGame, resolveCheckpoint, setAssist, setReveal, setTool, startWave, syndromes, tick, WAVE_P, type DefenseState, type Verdict } from "../defense/game";
import { Board } from "./defense/Board";
import { BEST_KEY, DistanceChooser, Hud, SPEED, Summary, useQiskitData, VsDecoder, type Speed } from "./defense/Panels";
import { T } from "./defense/text";
import { Tutorial } from "./defense/Tutorial";
import { TUT_TEXT } from "./defense/tutorialSteps";

/** Syndrome Defense: a real-time surface-code arcade mode. Errors are hidden; the player reads the lit tiles (the syndrome) and fixes qubits, and a
 *  Union-Find decoder (src/defense/code.ts) cleans up and judges every checkpoint — all computed live in the browser. Layout: Board (./defense/Board),
 *  side panels (./defense/Panels), all text (./defense/text). */

/** `?wave=N` (1-8) starts at that wave: for presentations and for testing the later waves without playing through. */
function startingGame(): DefenseState {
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
  const [hits, setHits] = useState<Set<number>>(new Set());
  const [showHelp, setShowHelp] = useState(true);
  const [tutorial, setTutorial] = useState(false);
  const [undo, setUndo] = useState<{ q: number; t: Pauli }[]>([]); // the player's own fixes since the last checkpoint
  const qk = useQiskitData();
  const sRef = useRef(s); sRef.current = s;

  // the clock
  useEffect(() => {
    if (s.phase !== "running" || paused || pending || showHelp || tutorial) return;
    const ms = 1500 * SPEED[speed] * Math.pow(0.96, s.wave);
    const id = window.setInterval(() => {
      const { state, hits: h } = tick(sRef.current);
      setS(state);
      setHits(new Set(h.map((x) => x.q)));
      if (h.length) sfx("tick");
    }, ms);
    return () => window.clearInterval(id);
  }, [s.phase, s.wave, paused, pending, speed, showHelp, tutorial, sfx]);

  // checkpoint: resolve, then animate the decoder
  useEffect(() => {
    if (s.phase !== "checkpoint" || pending) return;
    const r = resolveCheckpoint(s);
    setPending({ next: r.state, verdict: r.verdict });
    const steps = Math.max(0, ...Object.values(r.verdict.perType).map((x) => x!.uf.steps.length));
    setAnimStep(reducedMotion ? steps : 0);
    sfx("syndrome");
  }, [s, pending, reducedMotion, sfx]);

  const steps = pending ? Math.max(0, ...Object.values(pending.verdict.perType).map((x) => x!.uf.steps.length)) : 0;
  const animDone = pending ? animStep >= steps : false;
  useEffect(() => {
    if (!pending) return;
    if (animStep < steps) { const id = window.setTimeout(() => setAnimStep((k) => k + 1), 420); return () => window.clearTimeout(id); }
    sfx(pending.verdict.failed ? "failure" : "success");
  }, [pending, animStep, steps, sfx]);

  const continueOn = useCallback(() => {
    if (!pending) return;
    const next = pending.next;
    if ((next.phase === "over" || next.phase === "won") && next.score > readBest()) try { safeStorage()?.setItem(BEST_KEY, String(next.score)); } catch { /* storage blocked */ }
    setS(next); setPending(null); setHits(new Set()); setUndo([]);
  }, [pending]);

  const onFlip = useCallback((q: number) => {
    if (pending || sRef.current.phase !== "running") return;
    const t = sRef.current.tool;
    setS((cur) => flip(cur, q));
    setUndo((u) => [...u, { q, t }]);
    sfx("click");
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
      else if (k === "enter" && pending && animDone) continueOn();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pending, animDone, continueOn, onUndo]);

  const restart = () => { setS(startingGame()); setPending(null); setPaused(false); setHits(new Set()); setUndo([]); };
  const synd = syndromes(s);
  const lit = activeTypes(s.wave).reduce((a, t) => a + synd[t].reduce((x, y) => x + y, 0), 0);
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

      {tutorial ? <Tutorial onDone={() => setTutorial(false)} reducedMotion={reducedMotion} sfx={sfx} /> : (s.phase === "over" || s.phase === "won") && !pending ? <Summary s={s} best={readBest()} onRestart={restart} /> : (
        <div className="def-layout">
          <div className="def-board">
            <Board s={view} anim={pending ? { verdict: pending.verdict, step: animStep } : null} onFlip={onFlip} hits={reducedMotion ? new Set() : hits} reducedMotion={reducedMotion} />
            {pending && animDone && pending.verdict.failed && <p className="def-legend small"><span className="def-legend-line" aria-hidden="true" /> {TUT_TEXT.legend}</p>}
            {pending && (
              <div className={`def-verdict ${animDone ? (pending.verdict.failed ? "bad" : "good") : ""}`} role="status" aria-live="polite">
                {!animDone ? <p>{left ? T.verdict.working(left) : T.verdict.nothingLeft}</p> : (
                  <>
                    <p className="def-verdict-title">{pending.verdict.failed ? T.verdict.lost : pending.verdict.playerCleared ? T.verdict.perfect : T.verdict.safe}</p>
                    <p className="small">{pending.verdict.failed ? T.verdict.lostWhy : T.verdict.points(pending.verdict.points)} {T.verdict.alone(pending.verdict.decoderAloneFailed)}</p>
                    <p className="small muted">{T.verdict.showErrors}</p>
                    <button className="primary" onClick={continueOn} autoFocus>{T.verdict.continue} <kbd>Enter</kbd></button>
                  </>
                )}
              </div>
            )}
          </div>
          <div className="def-side">
            {s.phase === "setup" && !pending ? <DistanceChooser s={s} qk={qk} onStart={(d) => { sfx("confirm"); setS((cur) => startWave(cur, d)); setUndo([]); }} /> : (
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
