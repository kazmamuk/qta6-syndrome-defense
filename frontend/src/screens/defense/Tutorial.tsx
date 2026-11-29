// Syndrome Defense tutorial screen: the real Board on hand-made size-3 states (see ./tutorial.ts). No clock, no random noise.
import { useEffect, useMemo, useState } from "react";
import { Icon } from "../../art";
import { flip } from "../../defense/game";
import { Board } from "./Board";
import { brokenChain } from "./chain";
import { judgeClick, TUT_STEPS, TUT_TEXT, tutorialState, type ClickResult } from "./tutorialSteps";

const HINT_AFTER_MS = 6000;

export function Tutorial({ onDone, reducedMotion = false, sfx }: { onDone: () => void; reducedMotion?: boolean; sfx?: (n: "click" | "success" | "failure" | "confirm") => void }) {
  const [step, setStep] = useState(0);
  const st = TUT_STEPS[step];
  const [s, setS] = useState(() => tutorialState(st.errors));
  const [last, setLast] = useState<ClickResult | null>(null);
  const [hint, setHint] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const solved = last === "solved";

  useEffect(() => {
    setS({ ...tutorialState(st.errors), phase: st.kind === "fix" ? "running" : "checkpoint" });
    setLast(null); setHint(false); setRevealed(false);
  }, [step, st]);
  useEffect(() => {
    if (st.kind !== "fix" || solved || hint) return;
    const id = window.setTimeout(() => setHint(true), HINT_AFTER_MS);
    return () => window.clearTimeout(id);
  }, [st, solved, hint, step]);

  const onFlip = (q: number) => {
    if (st.kind !== "fix" || solved) return;
    const next = flip(s, q);
    const r = judgeClick(s, next, q);
    setS(r === "solved" ? { ...next, phase: "checkpoint" } : next);
    setLast(r);
    if (r === "wrong") setHint(true);
    sfx?.(r === "solved" ? "success" : "click");
  };

  const shown = revealed ? { ...s, reveal: true } : s;
  const chain = useMemo(() => (revealed ? brokenChain(s.lat, "X", s.frame.X) : null), [revealed, s]);
  const hintQs = st.kind === "fix" && hint && !solved ? st.hint.filter((q) => s.frame.X[q] === 1) : [];
  const next = () => { sfx?.("confirm"); if (step + 1 < TUT_STEPS.length) setStep(step + 1); else onDone(); };

  let feedback: string | null = null;
  if (solved) feedback = st.done;
  else if (last === "wrong") feedback = TUT_TEXT.wrong;
  else if (last === "progress") feedback = TUT_TEXT.progress;

  return (
    <div className="def-tut" role="region" aria-label={TUT_TEXT.open}>
      <div className="def-layout">
        <div className="def-board">
          {st.kind === "play"
            ? <div className="def-tut-play"><Icon name="play" /><p>{st.title.replace(/^Step 5 of 5: /, "")}</p></div>
            : <Board key={step} s={shown} judge={(q) => (judgeClick(s, flip(s, q), q) === "wrong" ? "bad" : "good")} anim={null} onFlip={onFlip} hits={new Set()} hint={hintQs} chain={chain} reducedMotion={reducedMotion} />}
          {revealed && <p className="def-legend small"><span className="def-legend-line" aria-hidden="true" /> {TUT_TEXT.legend}</p>}
        </div>
        <div className="def-side">
          <section className="panel def-tut-card">
            <h3 className="def-tut-title">{st.title}</h3>
            <ol className="def-tut-dots" aria-hidden="true">{TUT_STEPS.map((_, k) => <li key={k} className={k < step ? "done" : k === step ? "now" : ""} />)}</ol>
            {st.lines.map((l) => <p key={l} className="def-tut-line">{l}</p>)}
            {st.kind === "watch" && !revealed && <button className="primary" onClick={() => { setRevealed(true); sfx?.("failure"); }}>{TUT_TEXT.reveal}</button>}
            {st.kind === "watch" && revealed && <p className="def-tut-feedback bad" role="status">{st.done}</p>}
            {feedback && <p className={`def-tut-feedback ${solved ? "good" : last === "wrong" ? "bad" : "ok"}`} role="status" aria-live="polite">{feedback}</p>}
            {hintQs.length > 0 && last !== "wrong" && <p className="small muted">{TUT_TEXT.hintTip}</p>}
            <div className="row def-tut-actions">
              {(solved || (st.kind === "watch" && revealed) || st.kind === "play") &&
                <button className="primary" onClick={next} autoFocus>{st.kind === "play" ? TUT_TEXT.play : TUT_TEXT.next}</button>}
              {st.kind !== "play" && <button className="ghost" onClick={onDone}>{TUT_TEXT.skip}</button>}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
