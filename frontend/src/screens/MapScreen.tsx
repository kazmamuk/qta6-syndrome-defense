import { useState, type KeyboardEvent } from "react";
import { DistrictScene, Icon, MAP_DISTRICTS, MapBlocks, MapSea, Portrait } from "../art";
import { CAST, DISTRICT_ART } from "../content/narrative";
import { REGION_TEXT } from "../content/regions";
import { MISSIONS, REGION_ORDER, type RegionId } from "../defense/campaign";
import { isOpen, nextRegion, totalStars, useNav } from "../nav";
import { useSettings } from "../settings";

export const Stars = ({ n, max = 3 }: { n: number; max?: number }) => (
  <span className="stars" aria-label={`${n} of ${max} stars`}>{"★".repeat(n)}<span className="muted">{"☆".repeat(Math.max(0, max - n))}</span></span>
);

/** The campaign: six districts of Quantum City, one Syndrome Defense mission each, opened in order. */
export function MapScreen() {
  const { progress, go } = useNav();
  const { sfx } = useSettings();
  const next = nextRegion(progress);
  const [sel, setSel] = useState<RegionId>(() => next ?? "academy");
  const pick = (id: RegionId) => { sfx("select"); setSel(id); };
  const onKey = (id: RegionId) => (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(id); } };
  const t = REGION_TEXT[sel], art = DISTRICT_ART[sel], rec = progress.regions[sel], open = isOpen(progress, sel), rules = MISSIONS[sel];
  const prev = REGION_ORDER[REGION_ORDER.indexOf(sel) - 1];
  const start = () => { sfx("confirm"); go({ kind: "play", mission: sel }); };
  return (
    <div className="campaign">
      <div className="row spread">
        <div className="row"><button onClick={() => go({ kind: "menu" })}>← Menu</button><h2 style={{ margin: 0 }}>Quantum City</h2></div>
        <span className="chip"><Icon name="star" /> {totalStars(progress)} / 18 stars</span>
      </div>
      <div role="tablist" aria-label="Districts" className="district-tabs">
        {REGION_ORDER.map((id, i) => {
          const o = isOpen(progress, id), r = progress.regions[id];
          return (
            <button key={id} role="tab" aria-selected={sel === id} className={`tab district-tab ${sel === id ? "on" : ""}`} style={{ borderColor: DISTRICT_ART[id].color }} onClick={() => pick(id)}>
              {i + 1}. {REGION_TEXT[id].name} <span className="muted small">{o ? (r ? `${"★".repeat(r.stars)}` : "new") : "locked"}</span>
            </button>
          );
        })}
      </div>
      <div className="map-layout">
        <div className="map-art" role="group" aria-label="Map of Quantum City. Use Tab to move between districts and Enter to select.">
          <svg viewBox="0 0 1200 680" role="presentation">
            <MapSea />
            {MAP_DISTRICTS.map((m) => {
              const id = m.id as RegionId, o = isOpen(progress, id), r = progress.regions[id], selected = sel === id;
              const label = `${m.name}: ${o ? (r ? `${r.stars} of 3 stars` : "open") : "locked"}${selected ? ", selected" : ""}`;
              return (
                <g key={m.id} className="district-hit" role="button" tabIndex={0} aria-label={label} aria-pressed={selected} onClick={() => pick(id)} onKeyDown={onKey(id)} style={{ color: m.color }}>
                  <polygon className="shape" points={m.points} fill={m.color} fillOpacity={!o ? 0.06 : selected ? 0.3 : 0.17} stroke={m.color} strokeWidth={selected ? 4 : 2} strokeDasharray={!o ? "8 6" : undefined} />
                  <g opacity={!o ? 0.35 : 1}><MapBlocks d={m} /></g>
                  <polygon className="focus-ring" points={m.points} />
                  <text x={m.label[0]} y={m.label[1]} textAnchor="middle" fontFamily="Rajdhani, sans-serif" fontWeight="700" fontSize="26" fill="#1B1446" stroke="#FFFFFF" strokeWidth="5" paintOrder="stroke">{REGION_ORDER.indexOf(id) + 1}. {m.name}</text>
                  <text x={m.label[0]} y={m.label[1] + 26} textAnchor="middle" fontSize="22" fill={r ? "#E07A1F" : "#8E84BD"} stroke="#FFFFFF" strokeWidth="4" paintOrder="stroke">{"★".repeat(r?.stars ?? 0)}{"☆".repeat(3 - (r?.stars ?? 0))}</text>
                  {!o && <g transform={`translate(${m.cx - 14} ${m.cy - 14})`} color="#FFFFFF"><rect width="28" height="28" rx="6" fill="#1B1446" opacity=".9" /><g transform="translate(2 2) scale(.96)" stroke="#FFFFFF" fill="none" strokeWidth="2"><path d="M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z" /></g></g>}
                </g>
              );
            })}
          </svg>
        </div>
        <aside aria-label={`${t.name} mission`}>
          <div className="briefing district-head">
            <div className="bg"><DistrictScene id={sel} /></div><div className="shade" />
            <div className="content" style={{ display: "block" }}>
              <h3 style={{ margin: 0, color: "var(--ink)", borderBottom: `4px solid ${art.color}`, display: "inline-block" }}>{t.name}</h3>
              <p className="small"><strong>{t.chapter}</strong></p>
              <p className="small">{t.story}</p>
            </div>
          </div>
          <section className="region-card" aria-label="Mission">
            <div className="row region-speaker"><Portrait who={t.speaker} className="portrait" /><div><strong>{CAST[t.speaker].name}</strong><br /><span className="muted small">{CAST[t.speaker].title}</span></div></div>
            <p><span className="chip hot">New</span> {t.newIdea}</p>
            <p className="muted small">{t.real}</p>
            <ul className="region-facts small">
              <li>{rules.waves.length} waves · {rules.checkpointsPerWave} checks per wave · code size {rules.sizes.join(" / ")}</li>
              {rules.shop.length > 0 && <li>Shop: {rules.shop.length} tools · start with {rules.credits} credits</li>}
            </ul>
            {rec && <p className="small">Best: <Stars n={rec.stars} /> · {rec.best} points</p>}
            {open
              ? <button className="primary" onClick={start}><Icon name="play" /> {rec ? "Play again" : "Start mission"}</button>
              : <p className="muted small"><Icon name="lock" label="locked" /> Finish {REGION_TEXT[prev].name} to open this district.</p>}
          </section>
        </aside>
      </div>
    </div>
  );
}
