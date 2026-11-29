import { useEffect, useState } from "react";
import { Icon } from "../art";
import { CRISIS, OPERATIONS, WINGS, miniGame } from "../content/crisis";
import type { Json } from "../engine";
import { BADGES, EFFICIENCY_LIMIT, challengeSeconds, earnedBadges, levelInfo, starsOf, totalXp, CHALLENGE_BONUS_XP } from "../progression";
import { useGame, type Reward } from "../store";
import { Panel } from "./common";

/** Three stars (accessible: the count is in the label, not only in the colour). */
export function Stars({ n, max = 3, big = false, pop = false }: { n: number; max?: number; big?: boolean; pop?: boolean }) {
  return (
    <span className={`stars ${big ? "big" : ""} ${pop ? "pop" : ""}`} role="img" aria-label={`${n} of ${max} stars`}>
      {Array.from({ length: max }, (_, i) => <span key={i} className={i < n ? "on" : ""} style={{ animationDelay: pop ? `${0.25 + i * 0.22}s` : undefined }} aria-hidden="true"><Icon name="star" /></span>)}
    </span>
  );
}

const mmss = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, "0")}`;

/** The story frame of a mission: wing, code name, operational objective and beat, and which mini-game it is. */
export function OperationCard({ mission }: { mission: Json }) {
  const op = OPERATIONS[mission.id], wing = WINGS[mission.district], mg = miniGame(mission);
  if (!op) return null;
  return (
    <Panel title={`Operation ${op.code}`} accent="purple">
      <div className="row tight"><span className="chip hot">{mg.name}</span>{wing && <span className="chip">{wing.name}</span>}<span className="muted small">{mg.verb}</span></div>
      <p><strong>Operational objective.</strong> {op.goal}</p>
      <p className="muted">{op.beat}</p>
    </Panel>
  );
}

/** Opt-in timed challenge: a countdown that never ends the mission. */
export function ChallengeToggle({ mission }: { mission: Json }) {
  const { challenge, setChallenge } = useGame();
  const limit = challengeSeconds(mission.difficulty);
  return (
    <Panel title="Challenge mode (optional)">
      <label className="radio"><input type="checkbox" checked={challenge} onChange={(e) => setChallenge(e.target.checked)} />
        Timed challenge: finish within {mmss(limit)} for +{CHALLENGE_BONUS_XP} Quantum XP</label>
      <p className="muted small">Off by default. There is no time pressure in training mode, the clock never stops the mission and missing it costs nothing: the same simulation, the same score and the same stars.</p>
    </Panel>
  );
}

/** The challenge countdown in the mission HUD. */
export function ChallengeClock({ mission }: { mission: Json }) {
  const { challenge, challengeStartedAt } = useGame();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { if (!challenge || !challengeStartedAt) return; const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, [challenge, challengeStartedAt]);
  if (!challenge || !challengeStartedAt) return null;
  const left = challengeSeconds(mission.difficulty) - (now - challengeStartedAt) / 1000;
  return <span className={`chip ${left > 0 ? "hot" : ""}`} role="timer" aria-label={left > 0 ? `Challenge time left ${mmss(left)}` : "Challenge time is over; keep playing, nothing is lost"}>{left > 0 ? `Challenge ${mmss(left)}` : "Challenge time over — no penalty"}</span>;
}

/** The three-axis performance summary, the stars, Quantum XP and anything newly earned. */
export function PerformancePanel({ reward }: { reward: Reward }) {
  const { data } = useGame();
  const gained = reward.xpAfter - reward.xpBefore;
  const lv = levelInfo(reward.xpAfter), lvBefore = levelInfo(reward.xpBefore);
  const newBadges = BADGES.filter((b) => reward.newBadges.includes(b.id));
  const wing = (id: string) => WINGS[id]?.name ?? id;
  return (
    <Panel title="Performance summary" accent="success">
      <div className="reward-head"><Stars n={reward.stars} big pop /><div><strong>{reward.stars} of 3 stars</strong><div className="muted small">one star per axis below</div></div></div>
      <ul className="axes">
        <li className={reward.accuracy.met ? "on" : ""}><Icon name={reward.accuracy.met ? "check" : "cross"} /> <strong>Scientific accuracy</strong> — every goal verified ({reward.accuracy.conditionsMet}/{reward.accuracy.conditionsTotal} conditions, score {reward.accuracy.score.toFixed(1)}).</li>
        <li className={reward.efficiency.met ? "on" : ""}><Icon name={reward.efficiency.met ? "check" : "cross"} /> <strong>Resource efficiency</strong> — {reward.efficiency.ratio === null ? "no credit budget in this mission" : `used ${reward.efficiency.usedCredits.toFixed(1)} of ${reward.efficiency.credits} credits (${Math.round(100 * reward.efficiency.ratio)} %; the star needs at most ${Math.round(100 * EFFICIENCY_LIMIT)} %)`}.</li>
        <li className={reward.solving.met ? "on" : ""}><Icon name={reward.solving.met ? "check" : "cross"} /> <strong>Problem solving</strong> — solved in {reward.solving.runs} executed run{reward.solving.runs === 1 ? "" : "s"} (the star needs at most {reward.solving.limit}).</li>
      </ul>
      <div className="xpline" role="status"><span className="xp-gain">+{gained} Quantum XP</span>
        <span className="muted small">Level {lv.level} · {lv.title}{lv.span ? ` · ${lv.into}/${lv.span} to ${lv.next}` : " · top level"}{lv.level > lvBefore.level ? " — LEVEL UP!" : ""}</span>
        {lv.span && <div className="bar" aria-hidden="true"><i style={{ width: `${Math.round((100 * lv.into) / lv.span)}%` }} /></div>}
      </div>
      {reward.challenge.on && <p className="small">{reward.challenge.done ? <><Icon name="check" /> Timed challenge finished in {mmss(reward.challenge.seconds)} of {mmss(reward.challenge.limit)}: +{CHALLENGE_BONUS_XP} XP.</> : <>Timed challenge: {mmss(reward.challenge.seconds)} against {mmss(reward.challenge.limit)}. No penalty; try again for the bonus.</>}</p>}
      {newBadges.length > 0 && <div className="badge-row" role="status">{newBadges.map((b) => <div key={b.id} className="badge-card new"><Icon name="star" /> <div><strong>New badge: {b.name}</strong><div className="small muted">{b.text}</div></div></div>)}</div>}
      {reward.newRegions.length > 0 && <p className="region-open" role="status"><Icon name="map" /> New wing open: <strong>{reward.newRegions.map(wing).join(", ")}</strong></p>}
      {data && <p className="muted small">Stars and XP are computed from this executed result and your saved progress (nothing is random); replaying can raise a star but never counts XP twice.</p>}
    </Panel>
  );
}

/** Operator profile: level, XP and the scientific badges. */
export function OperatorPanel() {
  const { data, progress } = useGame();
  if (!data) return null;
  const xp = totalXp(data, progress), lv = levelInfo(xp);
  const earned = new Set(earnedBadges(data, progress).map((b) => b.id));
  const stars = (data.missions as Json[]).reduce((a, m) => a + starsOf(progress, m.id), 0);
  return (
    <Panel title="Operator profile" accent="cyan">
      <div className="row spread"><strong>Level {lv.level} · {lv.title}</strong><span className="mono small">{xp} Quantum XP · {stars}/{3 * data.missions.length} stars</span></div>
      {lv.span && <div className="bar" role="progressbar" aria-label="Progress to the next level" aria-valuemin={0} aria-valuemax={lv.span} aria-valuenow={lv.into}><i style={{ width: `${Math.round((100 * lv.into) / lv.span)}%` }} /></div>}
      <details className="sci-details"><summary>Scientific badges ({earned.size}/{BADGES.length})</summary>
        <div className="badge-row">{BADGES.map((b) => <div key={b.id} className={`badge-card ${earned.has(b.id) ? "got" : "locked"}`}><Icon name={earned.has(b.id) ? "star" : "lock"} /> <div><strong>{b.name}</strong><div className="small muted">{b.text}</div></div></div>)}</div>
      </details>
      <p className="muted small">{CRISIS.title}: {CRISIS.finale}</p>
    </Panel>
  );
}
