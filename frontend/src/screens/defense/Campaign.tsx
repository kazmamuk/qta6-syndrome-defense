// Campaign pieces of the Syndrome Defense screen: the mission briefing (first visit of a district) and the result block (stars and next steps).
import { Icon, Portrait } from "../../art";
import { Panel } from "../../components/common";
import { ITEM_TEXT } from "../../content/items";
import { CAST } from "../../content/narrative";
import { REGION_TEXT } from "../../content/regions";
import { MISSIONS, REGION_ORDER, starsFor, type RegionId } from "../../defense/campaign";
import { totalStars, useNav } from "../../nav";
import type { DefenseState } from "../../defense/game";

/** Short story panel before the first mission in a district: who speaks, what happens, the one new idea, and what the player gets. */
export function Briefing({ region, onDone }: { region: RegionId; onDone: () => void }) {
  const t = REGION_TEXT[region], who = CAST[t.speaker], rules = MISSIONS[region];
  return (
    <Panel title="Mission briefing" accent="pink" className="def-briefing">
      <div className="def-brief-grid">
        <Portrait who={t.speaker} className="portrait def-brief-portrait" />
        <div className="def-brief-main">
          <p className="def-brief-who"><strong>{who.name}</strong><span className="muted small">{who.title}</span></p>
          <p className="def-brief-story">{t.story}</p>
        </div>
      </div>
      <div className="def-brief-idea">
        <span className="chip hot">New idea</span>
        <p><strong>{t.newIdea}</strong></p>
        <p className="small">{t.how}</p>
      </div>
      <ul className="def-brief-facts">
        <li><Icon name="star" /> <span>Survive {rules.waves.length} waves. You have {rules.shields} hearts.</span></li>
        {rules.gift.length > 0 && (
          <li><span className="def-brief-ico" aria-hidden="true">{ITEM_TEXT[rules.gift[0]].icon}</span>
            <span>You start with: {[...new Set(rules.gift)].map((it) => { const n = rules.gift.filter((g) => g === it).length; return ITEM_TEXT[it].name + (n > 1 ? ` ×${n}` : ""); }).join(", ")}.</span></li>
        )}
      </ul>
      <button className="primary def-brief-ok" onClick={onDone} autoFocus><Icon name="check" /> Got it</button>
    </Panel>
  );
}

export const campaignTitle = (s: DefenseState) => (s.phase === "won" ? "District safe!" : "Mission failed");

/** Stars, the district's win line and the next steps. Shown at the top of the end summary of a campaign mission. */
export function CampaignResult({ region, s, onRetry }: { region: RegionId; s: DefenseState; onRetry: () => void }) {
  const { go, progress } = useNav();
  const won = s.phase === "won", stars = starsFor(won, s.stats.failures);
  const next = REGION_ORDER[REGION_ORDER.indexOf(region) + 1] as RegionId | undefined;
  const kept = s.stats.checkpoints, tossed = s.stats.discarded;
  return (
    <div className={`def-result ${won ? "won" : "lost"}`} role="status">
      <div className="stars big pop def-result-stars" aria-label={`${stars} of 3 stars`}>
        {[0, 1, 2].map((k) => <span key={k} className={k < stars ? "on" : ""} style={{ animationDelay: `${0.2 + k * 0.25}s` }}><Icon name="star" /></span>)}
      </div>
      <p className="def-result-line">{won ? REGION_TEXT[region].win : "The district is not safe yet."}</p>
      {!won && <p className="small">Try again. Your tools and credits start fresh.</p>}
      {won && !next && (
        <div className="def-result-final">
          <strong>Campaign complete!</strong>
          <span>All six districts of Quantum City are safe. You have {totalStars(progress)} of 18 stars. Replay any district to collect more.</span>
        </div>
      )}
      <p className="muted small def-result-rule">3 stars: no heart lost. 2 stars: one heart lost. 1 star: you survived.</p>
      {tossed > 0 && <p className="muted small">You discarded and retried {tossed} time{tossed === 1 ? "" : "s"}; {kept} checks counted.</p>}
      <div className="def-result-actions">
        {won && next && <button className="primary" onClick={() => go({ kind: "map", focus: next })}>Next district: {REGION_TEXT[next].name} →</button>}
        <button className={won && next ? "" : "primary"} onClick={onRetry}><Icon name="reset" /> Try again</button>
        <button className="ghost" onClick={() => go({ kind: "map", focus: region })}><Icon name="map" /> Back to map</button>
      </div>
    </div>
  );
}
