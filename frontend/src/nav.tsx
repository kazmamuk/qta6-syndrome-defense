// Navigation and campaign progress. The game is Syndrome Defense: a six-district campaign (src/defense/campaign.ts), an Endless arcade mode and a
// guided Quick Demo. Progress (stars and best score per district) is stored in this browser only.
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { REGION_ORDER, type MissionId, type RegionId } from "./defense/campaign";
import { safeStorage } from "./storage";

export type Screen = { kind: "menu" } | { kind: "map"; /** district to select when the map opens */ focus?: RegionId } | { kind: "play"; mission: MissionId } | { kind: "demo" };

export interface RegionRecord { stars: number; best: number }
export interface CampaignProgress { regions: Partial<Record<RegionId, RegionRecord>>; storySeen: Partial<Record<RegionId, boolean>> }

export const CAMPAIGN_KEY = "qta6.campaign.v2";
export const emptyCampaign = (): CampaignProgress => ({ regions: {}, storySeen: {} });

export function loadCampaign(storage: Pick<Storage, "getItem"> | null = safeStorage()): CampaignProgress {
  try {
    const raw = storage?.getItem(CAMPAIGN_KEY);
    if (!raw) return emptyCampaign();
    const j = JSON.parse(raw);
    const out = emptyCampaign();
    for (const id of REGION_ORDER) {
      const r = j?.regions?.[id];
      if (r && Number.isFinite(r.stars) && Number.isFinite(r.best)) out.regions[id] = { stars: Math.max(0, Math.min(3, Math.round(r.stars))), best: Math.max(0, Math.round(r.best)) };
      if (j?.storySeen?.[id] === true) out.storySeen[id] = true;
    }
    return out;
  } catch {
    return emptyCampaign();
  }
}
function saveCampaign(p: CampaignProgress) { try { safeStorage()?.setItem(CAMPAIGN_KEY, JSON.stringify(p)); } catch { /* storage blocked: progress lives for this session */ } }

/** a district is open when it is the first one or the previous one has at least one star */
export const isOpen = (p: CampaignProgress, id: RegionId) => { const i = REGION_ORDER.indexOf(id); return i <= 0 || (p.regions[REGION_ORDER[i - 1]]?.stars ?? 0) > 0; };
export const totalStars = (p: CampaignProgress) => REGION_ORDER.reduce((a, id) => a + (p.regions[id]?.stars ?? 0), 0);
export const nextRegion = (p: CampaignProgress): RegionId | null => REGION_ORDER.find((id) => isOpen(p, id) && !(p.regions[id]?.stars)) ?? null;

interface NavCtx {
  screen: Screen;
  go: (s: Screen) => void;
  progress: CampaignProgress;
  /** record a finished mission (keeps the best stars and score) */
  record: (id: RegionId, stars: number, score: number) => void;
  markStory: (id: RegionId) => void;
  resetCampaign: () => void;
}
const Ctx = createContext<NavCtx | null>(null);
export const useNav = (): NavCtx => { const c = useContext(Ctx); if (!c) throw new Error("useNav outside NavProvider"); return c; };

export function NavProvider({ children, initial }: { children: ReactNode; initial?: Screen }) {
  const [screen, setScreen] = useState<Screen>(initial ?? { kind: "menu" });
  const [progress, setProgress] = useState<CampaignProgress>(() => loadCampaign());
  const update = useCallback((fn: (p: CampaignProgress) => CampaignProgress) => setProgress((p) => { const n = fn(p); saveCampaign(n); return n; }), []);
  const record = useCallback((id: RegionId, stars: number, score: number) => update((p) => {
    const old = p.regions[id];
    return { ...p, regions: { ...p.regions, [id]: { stars: Math.max(old?.stars ?? 0, stars), best: Math.max(old?.best ?? 0, score) } } };
  }), [update]);
  const markStory = useCallback((id: RegionId) => update((p) => (p.storySeen[id] ? p : { ...p, storySeen: { ...p.storySeen, [id]: true } })), [update]);
  const resetCampaign = useCallback(() => update(() => emptyCampaign()), [update]);
  const go = useCallback((s: Screen) => { setScreen(s); requestAnimationFrame(() => window.scrollTo?.(0, 0)); }, []);
  const value = useMemo(() => ({ screen, go, progress, record, markStory, resetCampaign }), [screen, go, progress, record, markStory, resetCampaign]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
