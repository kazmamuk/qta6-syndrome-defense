import { useState, type CSSProperties, type KeyboardEvent } from "react";
import { DistrictScene, Icon, MAP_DISTRICTS, MapBlocks, MapSea, Portrait } from "../art";
import { CAST, DISTRICT_ART } from "../content/narrative";
import { REGION_TEXT } from "../content/regions";
import { ITEM_TEXT, newTools } from "../content/items";
import { MISSIONS, REGION_ORDER, type RegionId } from "../defense/campaign";
import { isOpen, nextRegion, totalStars, useNav } from "../nav";
import { useSettings } from "../settings";

export const Stars = ({ n, max = 3 }: { n: number; max?: number }) => (
  <span className="stars" aria-label={`${n} of ${max} stars`}>{"★".repeat(n)}<span className="muted">{"☆".repeat(Math.max(0, max - n))}</span></span>
);

const tint = (color: string) => ({ "--d": color }) as CSSProperties;

/** The campaign: six districts of Quantum City, one Syndrome Defense mission each, opened in order. */
export function MapScreen() {
  const { progress, go, screen } = useNav();
  const { sfx } = useSettings();
  const next = nextRegion(progress);
  const focus = screen.kind === "map" ? screen.focus : undefined;
  const [sel, setSel] = useState<RegionId>(() => focus ?? next ?? "academy");
  const pick = (id: RegionId) => { sfx("select"); setSel(id); };
  const onKey = (id: RegionId) => (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(id); } };
  const t = REGION_TEXT[sel], art = DISTRICT_ART[sel], rec = progress.regions[sel], open = isOpen(progress, sel), rules = MISSIONS[sel];
  const prev = REGION_ORDER[REGION_ORDER.indexOf(sel) - 1];
  const play = (id: RegionId) => { sfx("confirm"); go({ kind: "play", mission: id }); };
  const tools = newTools(sel);
  const stars = totalStars(progress);
  return (
    <div className="campaign">
      <div className="camp-top">
        <button onClick={() => go({ kind: "menu" })}>← Menu</button>
        <h2>Quantum City</h2>
        <span className="chip camp-total"><Icon name="star" /> {stars} / 18 stars</span>
      </div>

      {next ? (
        <div className="camp-next">
          <span className="camp-next-text"><span className="muted small">Next mission</span><strong>{REGION_ORDER.indexOf(next) + 1}. {REGION_TEXT[next].name}</strong></span>
          <button className="primary" onClick={() => play(next)}><Icon name="play" /> Play next</button>
        </div>
      ) : (
        <div className="camp-next done" role="status">
          <span className="camp-next-text"><strong>All six districts are safe!</strong><span className="small">Replay any district to earn more stars ({stars} / 18).</span></span>
        </div>
      )}

      <div role="tablist" aria-label="Districts, in order" className="camp-track">
        {REGION_ORDER.map((id, i) => {
          const o = isOpen(progress, id), r = progress.regions[id];
          const state = !o ? "locked" : r?.stars ? "done" : "open";
          return (
            <button key={id} role="tab" aria-selected={sel === id} className={`camp-step ${state} ${sel === id ? "on" : ""}`} style={tint(DISTRICT_ART[id].color)} onClick={() => pick(id)}>
              <span className="camp-step-n" aria-hidden="true">{!o ? <Icon name="lock" /> : i + 1}</span>
              <span className="camp-step-body">
                <span className="camp-step-name">{REGION_TEXT[id].name}</span>
                <span className="camp-step-state">{state === "locked" ? "Locked" : state === "done" ? <Stars n={r!.stars} /> : id === next ? "Next" : "Open"}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="map-layout camp-layout">
        <div className="map-art" role="group" aria-label="Map of Quantum City. Use Tab to move between districts and Enter to select.">
          <svg viewBox="0 0 1200 680" role="presentation">
            <MapSea />
            {MAP_DISTRICTS.map((m) => {
              const id = m.id as RegionId, o = isOpen(progress, id), r = progress.regions[id], selected = sel === id;
              const label = `${REGION_ORDER.indexOf(id) + 1}. ${m.name} ${"★".repeat(r?.stars ?? 0)}${"☆".repeat(3 - (r?.stars ?? 0))}: ${o ? (r ? `${r.stars} of 3 stars` : "open") : "locked"}${selected ? ", selected" : ""}`;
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

        <aside className="camp-card" aria-label={`${t.name} mission`} style={tint(art.color)}>
          <div className="camp-card-head">
            <div className="bg" aria-hidden="true"><DistrictScene id={sel} /></div>
            <div className="shade" aria-hidden="true" />
            <div className="camp-card-title">
              <span className="camp-card-n">District {REGION_ORDER.indexOf(sel) + 1} of 6</span>
              <h3>{t.name}</h3>
              <p className="small">{t.chapter.replace(/^Chapter \d+ · /, "")}</p>
            </div>
          </div>

          <div className="camp-card-body">
            <div className="camp-speaker">
              <Portrait who={t.speaker} className="portrait camp-portrait" />
              <div className="camp-speech">
                <span className="camp-who">{CAST[t.speaker].name}</span>
                <p>{t.story}</p>
              </div>
            </div>

            <div className="camp-idea">
              <span className="chip hot">New idea</span>
              <p>{t.newIdea}</p>
            </div>

            {tools.length > 0 && (
              <div className="camp-tools">
                <span className="camp-label">{tools.length > 1 ? "New tools" : "New tool"}</span>
                <ul>
                  {tools.map((it) => (
                    <li key={it}><span className="camp-ico" aria-hidden="true">{ITEM_TEXT[it].icon}</span><span className="camp-tool-text"><strong>{ITEM_TEXT[it].name}</strong><span className="muted small">{ITEM_TEXT[it].what}</span></span></li>
                  ))}
                </ul>
              </div>
            )}

            <ul className="camp-facts" aria-label="Mission facts">
              <li>{rules.waves.length} waves</li>
              <li>Code size {rules.sizes.join(" / ")}</li>
              <li>{rules.shields} hearts</li>
              {rules.shop.length > 0 && <li>{rules.credits} credits</li>}
            </ul>

            <details className="camp-real">
              <summary>Is this real?</summary>
              <p className="small">{t.real}</p>
            </details>

            {rec && <p className="small camp-best">Your best: <Stars n={rec.stars} /> · {rec.best} points</p>}
            {open
              ? <button className="primary camp-start" onClick={() => play(sel)}><Icon name="play" /> {rec ? "Play again" : "Start mission"}</button>
              : <p className="camp-locked small"><Icon name="lock" label="locked" /><span>Finish {REGION_TEXT[prev].name} to open this district.</span></p>}
          </div>
        </aside>
      </div>
    </div>
  );
}
