import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "../art";
import { Panel } from "../components/common";
import { safeStorage } from "../storage";
import { useUi } from "../ui";
import { useNav } from "../nav";
import { starsFor, TARGETED, type MissionId, type RegionId } from "../defense/campaign";
import { REGION_TEXT } from "../content/regions";
import { Inventory, Shop } from "./defense/Items";
import { Briefing, CampaignResult, campaignTitle } from "./defense/Campaign";
import { useSettings } from "../settings";
import type { Pauli } from "../defense/code";
import { buy, canUse, changeSize, flip, sell, useItem, newGame, resolveCheckpoint, setAssist, setLevel, setReveal, setTool, shownSyndromes, startWave, tick, tickMsOf, typesOf, WAVE_P, type DefenseState, type Level, type Verdict } from "../defense/game";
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
function startingGame(mission: MissionId = "arcade"): DefenseState {
  if (mission === "arcade" && new URLSearchParams(window.location.search).get("demoSummary")) return demoGame();
  const g = newGame(undefined, "normal", mission);
  const w = Number(new URLSearchParams(window.location.search).get("wave"));
  const max = mission === "arcade" ? WAVE_P.length : g.mission.waves.length;
  return Number.isInteger(w) && w >= 1 && w <= max ? { ...g, wave: w - 1 } : g;
}

const readBest = () => Number(safeStorage()?.getItem(BEST_KEY) ?? 0) || 0;

export function Defense({ mission = "arcade", onExit }: { mission?: MissionId; onExit: () => void }) {
  const { sfx, reducedMotion } = useSettings();
  const { overlay } = useUi();
  const { record, progress, markStory } = useNav();
  const onClose = onExit;
  const region = mission === "arcade" ? null : (mission as RegionId);
  const [s, setS] = useState<DefenseState>(() => startingGame(mission));
  const [armed, setArmed] = useState<number | null>(null);
  const recorded = useRef(false);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState<Speed>("normal");
  const [pending, setPending] = useState<{ next: DefenseState; verdict: Verdict } | null>(null);
  const [animStep, setAnimStep] = useState(0);
  const [autoplay, setAutoplay] = useState(true);
  const sounded = useRef<Verdict | null>(null);
  const litOf = (g: DefenseState) => { const y = shownSyndromes(g); return typesOf(g).reduce((a, ty) => a + y[ty].reduce((x, z) => x + z, 0), 0); };
  const [hits, setHits] = useState<Set<number>>(new Set());
  const [showHelp, setShowHelp] = useState(() => (mission === "arcade" || mission === "academy") && !new URLSearchParams(window.location.search).get("demoSummary"));
  // first visit of a district: a short story briefing comes before everything else (also before the Academy help panel)
  const [briefing, setBriefing] = useState(() => !!region && !progress.storySeen[region]);
  const closeBriefing = () => { if (region) markStory(region); setBriefing(false); sfx("confirm"); };
  const [tutorial, setTutorial] = useState(false);
  const [undo, setUndo] = useState<{ q: number; t: Pauli }[]>([]); // the player's own fixes since the last checkpoint
  const qk = useQiskitData();
  const sRef = useRef(s); sRef.current = s;

  // the clock
  useEffect(() => {
    if (s.phase !== "running" || paused || pending || showHelp || tutorial || briefing || overlay) return;
    const ms = tickMsOf(s) * SPEED[speed];
    const id = window.setInterval(() => {
      const before = litOf(sRef.current);
      const { state, hits: h } = tick(sRef.current);
      setS(state);
      setHits(new Set(h.map((x) => x.q)));
      if (state.phase === "running" && litOf(state) > before) sfx("checkOn"); else if (h.length) sfx("tick");
    }, ms);
    return () => window.clearInterval(id);
  }, [s.phase, s.wave, s.level, s.mission, paused, pending, speed, showHelp, tutorial, briefing, overlay, sfx]);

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
    if ((next.phase === "over" || next.phase === "won") && region && !recorded.current) { recorded.current = true; record(region, starsFor(next.phase === "won", next.stats.failures), next.score); }
    setS(next); setPending(null); setHits(new Set()); setUndo([]); setArmed(null);
  }, [pending, region, record]);

  const onFlip = useCallback((q: number) => {
    if (pending || sRef.current.phase !== "running") return;
    if (armed !== null) { const n = useItem(sRef.current, armed, q); if (n !== sRef.current) { setS(n); sfx("confirm"); } setArmed(null); return; }
    const t = sRef.current.tool;
    const before = litOf(sRef.current), after = flip(sRef.current, q);
    setS(after);
    setUndo((u) => [...u, { q, t }]);
    sfx(litOf(after) < before ? "calibrated" : "click");
  }, [pending, sfx, armed]);
  const onUseItem = useCallback((slot: number) => {
    const cur = sRef.current, it = cur.items[slot];
    if (!it || pending || !canUse(cur, it)) return;
    if (TARGETED.includes(it)) { setArmed((a) => (a === slot ? null : slot)); sfx("select"); return; }
    const n = useItem(cur, slot);
    if (n !== cur) { setS(n); setArmed(null); sfx(it === "discard" ? "back" : "confirm"); if (it === "discard") setUndo([]); }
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
      else if (k === "1" || k === "2" || k === "3") onUseItem(Number(k) - 1);
      else if (k === "escape") setArmed(null);
      else if (k === "p") setPaused((v) => !v);
      else if (k === "u") onUndo();
      else if (pending && e.key === "ArrowLeft") { e.preventDefault(); stepBack(); }
      else if (pending && e.key === "ArrowRight") { e.preventDefault(); stepNext(); }
      else if (k === "enter" && pending && animDone) continueOn();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pending, animDone, continueOn, onUndo, onUseItem, stepBack, stepNext]);

  const restart = () => { recorded.current = false; setS(startingGame(mission)); setPending(null); setPaused(false); setHits(new Set()); setUndo([]); setArmed(null); };
  const synd = shownSyndromes(s);
  const lit = typesOf(s).reduce((a, t) => a + synd[t].reduce((x, y) => x + y, 0), 0);
  const view = pending ? { ...s, phase: "checkpoint" as const } : s;
  const left = pending ? Object.values(pending.verdict.perType).reduce((a, x) => a + x!.leftDefects, 0) : 0;

  return (
    <div className="defense">
      <div className="row def-head"><button onClick={onClose}>← {region ? "Map" : "Back"}</button><h2>{region ? REGION_TEXT[region].name : T.title}</h2>
        <span className="spacer" />
        {region && !briefing && <button className="small ghost" onClick={() => setBriefing(true)} aria-label="Show the mission briefing again"><Icon name="info" /></button>}
        <button className="small ghost" onClick={() => { setBriefing(false); setShowHelp(true); }} aria-label={T.help.title}><Icon name="help" /></button>
      </div>
      <p className="muted small">{region ? REGION_TEXT[region].chapter : T.subtitle}</p>

      {showHelp && !briefing && (
        <Panel title={T.help.title} accent="cyan" className="def-help">
          <div className="def-tut-offer"><span>{TUT_TEXT.offer}</span>
            <button className="primary" onClick={() => { setShowHelp(false); setTutorial(true); sfx("confirm"); }}><Icon name="help" /> {TUT_TEXT.open}</button></div>
          <ol>{T.help.steps.map((x) => <li key={x}>{x}</li>)}</ol>
          <p className="small">{T.help.tip}</p>
          <p className="small muted">{T.help.keys}</p>
          <button className="primary" onClick={() => setShowHelp(false)}><Icon name="play" /> {T.help.ok}</button>
        </Panel>
      )}

      {briefing && region ? <Briefing region={region} onDone={closeBriefing} /> : tutorial ? <Tutorial onDone={() => setTutorial(false)} reducedMotion={reducedMotion} sfx={sfx} /> : (s.phase === "over" || s.phase === "won") && !pending ? <Summary s={s} best={readBest()} onRestart={restart} {...(region ? { title: campaignTitle(s), showRestart: false, head: <CampaignResult region={region} s={s} onRetry={restart} /> } : {})}>
          <ThresholdChart s={s} qk={qk} />
        </Summary> : (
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
            {s.phase === "setup" && !pending ? <>
              {region && s.wave === 0 && s.stats.checkpoints === 0 && <div className="def-newidea"><span className="chip hot">New here</span> <span>{REGION_TEXT[region].newIdea}</span></div>}
              <DistanceChooser s={s} qk={qk} onLevel={(l: Level) => { sfx("select"); setS((cur) => setLevel(cur, l)); }} onStart={(d) => { sfx("confirm"); setS((cur) => startWave(cur, d)); setUndo([]); }} />
              <Shop s={s} onBuy={(it) => { sfx("confirm"); setS((cur) => buy(cur, it)); }} onSell={(k) => { sfx("back"); setS((cur) => sell(cur, k)); }} />
            </> : (
              <Hud s={s} wave={pending?.verdict.wave ?? s.wave} checkpoint={pending?.verdict.checkpoint ?? s.checkpoint} lit={lit} paused={paused} speed={speed} canUndo={undo.length > 0}
                onPause={() => setPaused((v) => !v)} onUndo={onUndo} onChangeSize={onChangeSize} onTool={(t) => setS((cur) => setTool(cur, t))}
                onAssist={(v) => setS((cur) => setAssist(cur, v))} onReveal={(v) => setS((cur) => setReveal(cur, v))} onSpeed={setSpeed}>
                <Inventory s={s} armed={armed} onUse={onUseItem} />
              </Hud>
            )}
            <VsDecoder s={pending?.next ?? s} />
          </div>
        </div>
      )}
    </div>
  );
}
