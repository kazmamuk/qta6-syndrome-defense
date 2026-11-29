// Side panels of Syndrome Defense: code-size chooser, in-game HUD, "you vs the computer", end summary.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Icon } from "../../art";
import { Metric, Panel } from "../../components/common";
import { logicalFailureRate, type Pauli } from "../../defense/code";
import { activeTypes, CHECKPOINTS_PER_WAVE, changeSizeCost, DISTANCES, PHASE_FLIP_WAVE, START_SHIELDS, TICKS_PER_CHECKPOINT, WAVE_P, type DefenseState } from "../../defense/game";
import { T } from "./text";

export const pct = (v: number, digits = 1) => `${(100 * v).toFixed(digits)} %`;
export const BEST_KEY = "qta6.defense.best";
export type Speed = "relaxed" | "normal" | "fast";
export const SPEED: Record<Speed, number> = { relaxed: 1.6, normal: 1, fast: 0.7 };

export interface QiskitPoint { d: number; p: number; rate: number; lo: number; hi: number; shots: number }
export interface QiskitData { qiskit?: string; aer?: string; model?: string; points: QiskitPoint[]; crossing?: { lo: number; hi: number } }

export function useQiskitData(): QiskitData | null {
  const [data, setData] = useState<QiskitData | null>(null);
  useEffect(() => {
    let live = true;
    fetch("data/defense_qiskit.json").then((r) => (r.ok ? r.json() : null)).then((j) => { if (live && j?.points) setData(j); }).catch(() => undefined);
    return () => { live = false; };
  }, []);
  return data;
}

/** failure chance of one checkpoint for distance d at the wave's noise: Qiskit Aer measurement if available, else a live estimate */
export function riskRows(qk: QiskitData | null, wave: number) {
  const p = WAVE_P[wave], two = activeTypes(wave).length === 2;
  return DISTANCES.map((d) => {
    const q = qk?.points.find((x) => x.d === d && Math.abs(x.p - p) < 1e-9);
    const one = q ? q.rate : logicalFailureRate(d, p, 3000, 1000 + d).rate;
    return { d, risk: two ? 1 - (1 - one) * (1 - one) : one, src: q ? T.chooser.srcQiskit(q.shots) : T.chooser.srcLive };
  });
}

export function DistanceChooser({ s, onStart, qk }: { s: DefenseState; onStart: (d: number) => void; qk: QiskitData | null }) {
  const p = WAVE_P[s.wave];
  const two = activeTypes(s.wave).length === 2;
  const rows = useMemo(() => riskRows(qk, s.wave), [qk, s.wave]);
  const best = rows.reduce((a, b) => (b.risk < a.risk ? b : a));
  const bare = two ? 1 - (1 - p) * (1 - p) : p;
  return (
    <Panel title={T.hud.wave(s.wave + 1, WAVE_P.length)} accent="purple">
      <p>{T.chooser.noise(pct(p), two)}</p>
      {s.wave === PHASE_FLIP_WAVE && <p className="def-alert"><Icon name="warn" /> {T.chooser.phaseArrive}</p>}
      <p className="small">{T.chooser.pick}</p>
      <p className="muted small">{T.chooser.riskHead}</p>
      <div className="def-cards">
        {rows.map((r) => (
          <button key={r.d} className={`def-card ${r.d === s.d ? "on" : ""}`} onClick={() => onStart(r.d)} aria-label={`Size ${r.d}: ${r.d * r.d} qubits, ${pct(r.risk, 1)} chance to lose a heart`}>
            {r === best && <span className="def-tag">{T.chooser.best}</span>}
            <span className="def-card-d">d = {r.d}</span>
            <span className="small">{T.chooser.qubits(r.d * r.d)}</span>
            <span className="def-card-risk">{pct(r.risk, 1)}</span>
            <span className="muted def-card-src">{r.src}</span>
          </button>
        ))}
      </div>
      <p className="small">{T.chooser.unprotected(pct(bare, 1))}{best.risk >= bare ? ` ${T.chooser.noCodeHelps}` : ""}</p>
      {rows[2].risk > rows[0].risk && <p className="def-alert"><Icon name="warn" /> {T.chooser.worse}</p>}
    </Panel>
  );
}

export function Hearts({ n }: { n: number }) {
  return <span aria-label={`${n} ${T.hud.hearts}`}>{"♥".repeat(Math.max(0, n))}<span className="muted">{"♡".repeat(Math.max(0, START_SHIELDS - n))}</span></span>;
}

export function Hud({ s, wave, checkpoint, lit, paused, speed, canUndo, children, onPause, onUndo, onChangeSize, onTool, onAssist, onReveal, onSpeed }: {
  s: DefenseState; wave: number; checkpoint: number; lit: number; paused: boolean; speed: Speed; canUndo: boolean; children?: ReactNode;
  onPause: () => void; onUndo: () => void; onChangeSize: () => void; onTool: (t: Pauli) => void; onAssist: (v: boolean) => void; onReveal: (v: boolean) => void; onSpeed: (v: Speed) => void;
}) {
  const types = activeTypes(s.wave);
  const cost = changeSizeCost(s);
  const running = s.phase === "running";
  return (
    <Panel title={`${T.hud.wave(wave + 1, WAVE_P.length)} · ${T.hud.round(checkpoint + 1, CHECKPOINTS_PER_WAVE)}`} accent="purple">
      <div className="metrics two">
        <Metric label={T.hud.hearts} value={<Hearts n={s.shields} />} tone={s.shields <= 1 ? "bad" : undefined} />
        <Metric label={T.hud.score} value={s.score} />
        <Metric label={T.hud.noise} value={pct(WAVE_P[s.wave])} />
        <Metric label={T.hud.lights} value={lit} tone={lit > 0 ? "warn" : "good"} />
      </div>
      {children}
      <div className="def-ticks" role="progressbar" aria-label={T.hud.untilCheck} aria-valuemin={0} aria-valuemax={TICKS_PER_CHECKPOINT} aria-valuenow={s.tick}>
        {Array.from({ length: TICKS_PER_CHECKPOINT }, (_, k) => <i key={k} className={k < s.tick ? "on" : ""} />)}
      </div>
      <p className="muted small def-ticks-label">{T.hud.untilCheck}: {TICKS_PER_CHECKPOINT - s.tick}</p>
      {types.length === 2 && (
        <div className="row" role="radiogroup" aria-label="Fix type">
          {(["X", "Z"] as Pauli[]).map((t) => <button key={t} role="radio" aria-checked={s.tool === t} className={`tab ${s.tool === t ? "on" : ""} def-tool-${t}`} onClick={() => onTool(t)}>{t === "X" ? T.hud.fixBit : T.hud.fixPhase}</button>)}
        </div>
      )}
      <div className="row">
        <button onClick={onPause} aria-pressed={paused} disabled={!running}>{paused ? <><Icon name="play" /> {T.hud.resume}</> : <>❚❚ {T.hud.pause}</>}</button>
        <button onClick={onUndo} disabled={!canUndo || !running}><Icon name="undo" /> {T.hud.undo}</button>
        <button onClick={onChangeSize} disabled={!running}><Icon name="reset" /> {T.hud.changeSize}{T.hud.changeSizeCost(cost)}</button>
      </div>
      <div className="def-checks">
        <label className="def-check"><input type="checkbox" checked={s.reveal} onChange={(e) => onReveal(e.target.checked)} /> <span>{T.hud.reveal}</span></label>
        <label className="def-check"><input type="checkbox" checked={s.assist} onChange={(e) => onAssist(e.target.checked)} /> <span>{T.hud.assist}</span></label>
        <label className="def-check def-speed"><span>{T.hud.speed}</span>
          <select value={speed} onChange={(e) => onSpeed(e.target.value as Speed)}>
            {(Object.keys(T.hud.speeds) as Speed[]).map((k) => <option key={k} value={k}>{T.hud.speeds[k]}</option>)}
          </select>
        </label>
      </div>
    </Panel>
  );
}

export function VsDecoder({ s }: { s: DefenseState }) {
  const st = s.stats;
  if (!st.checkpoints) return null;
  const you = st.failures / st.checkpoints, uf = st.decoderAloneFailures / st.checkpoints;
  return (
    <div className="def-vs" aria-label={T.vs.head}>
      <h4>{T.vs.head}</h4>
      <div className="metrics three">
        <Metric label={T.vs.yours} value={`${st.failures} / ${st.checkpoints}`} tone={you <= uf ? "good" : "warn"} />
        <Metric label={T.vs.alone} value={`${st.decoderAloneFailures} / ${st.checkpoints}`} />
        <Metric label={T.vs.cleared} value={`${st.playerClearedCorrect} / ${st.playerClearedCount}`} />
      </div>
      <p className="muted small">{T.vs.explain}{st.assistedCheckpoints ? T.vs.assisted(st.assistedCheckpoints) : ""}</p>
    </div>
  );
}

export function Summary({ s, best, onRestart, children }: { s: DefenseState; best: number; onRestart: () => void; children?: ReactNode }) {
  const won = s.phase === "won";
  return (
    <Panel title={won ? T.summary.won : T.summary.lost} accent={won ? "success" : "failure"}>
      <div className="metrics four">
        <Metric label={T.summary.score} value={s.score} />
        <Metric label={T.summary.best} value={Math.max(best, s.score)} />
        <Metric label={T.summary.waves} value={`${s.wave + 1} / ${WAVE_P.length}`} />
        <Metric label={T.summary.checks} value={s.stats.checkpoints} />
      </div>
      {children}
      <VsDecoder s={s} />
      <div className="row"><button className="primary" onClick={onRestart}><Icon name="reset" /> {T.summary.again}</button></div>
    </Panel>
  );
}
