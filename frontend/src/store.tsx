import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { defaultApiBase } from "./config";
import { useOptionalSettings } from "./settings";
import { axesOfPerformance, challengeSeconds, earnedBadges, evaluatePerformance, totalXp, type Performance } from "./progression";
import {
  canAfford, canGo, charge, creditCost, DEMO_IDS, DEMO_KEY, emptyProgress, evaluateCorrection, isUnlocked, loadProgress, newWallet, outcomeUnits,
  safeStorage, saveProgress, SAVE_KEY, validateProgress, type GameState, type Json, type Progress, type Wallet,
} from "./engine";

export interface Run { key: string; outcome: Json; n: number }
/** What the player gets for a finished mission: the three-axis performance, the stars, Quantum XP and anything newly earned or opened. */
export interface Reward extends Performance {
  xpBefore: number; xpAfter: number; newBadges: string[]; newRegions: string[];
  challenge: { on: boolean; done: boolean; seconds: number; limit: number };
}
export type ApiState = "unknown" | "online" | "offline" | "disabled";

interface Ctx {
  data: Json | null;
  error: string | null;
  apiBase: string | null;
  apiState: ApiState;
  apiAvailable: boolean;
  recheckApi: (base?: string | null) => Promise<boolean>;
  state: GameState;
  /** "campaign" or the curated Quick Demo. `progress` below is always the progress of the CURRENT mode; the other one is never touched. */
  mode: "campaign" | "demo";
  progress: Progress;
  campaignProgress: Progress;
  demoProgress: Progress;
  mission: Json | null;
  wallet: Wallet | null;
  history: Run[];
  last: Json | null;
  solved: Record<string, boolean>;
  notice: string | null;
  setNoticeText: (s: string | null) => void;
  lastSpend: { n: number; credits: number; units: Record<string, number> } | null;
  go: (to: GameState) => void;
  selectMission: (id: string) => void;
  begin: () => void;
  run: (key: string) => Json | null;
  submitCorrection: (instanceId: string, chosen: number[]) => Json | null;
  submitDiagnosis: (selected: string[]) => Json | null;
  continuePlaying: () => void;
  finish: () => void;
  restart: () => void;
  leaveMission: () => void;
  resetCampaign: () => void;
  resetDemo: () => void;
  startDemo: () => void;
  setDifficulty: (d: Progress["difficulty"]) => void;
  isUnlocked: (m: Json) => boolean;
  /** Optional timed challenge for the current mission (off by default; never required, no time pressure in training mode). */
  challenge: boolean;
  challengeStartedAt: number | null;
  setChallenge: (on: boolean) => void;
  /** The reward of the mission that was just completed (null until then). */
  reward: Reward | null;
}

const GameContext = createContext<Ctx | null>(null);
export const useGame = (): Ctx => {
  const c = useContext(GameContext);
  if (!c) throw new Error("useGame outside GameProvider");
  return c;
};

export function correctionFeedback(res: Json): Json {
  const refs = ["research/05_error_correction.md", "research/06_surface_code_decoders.md"];
  if (!res.valid) return { plain: "Some chosen edges are not allowed in this code.", scientific: "Only edges of the decoding graph are valid.", math: "", refs };
  const plain = res.logically_correct
    ? "Success: the syndrome is cleared and the logical qubit is preserved."
    : res.clears_syndrome
      ? "The syndrome is cleared but the logical state is damaged: your correction differs from the true error by a logical operator, which no stabilizer can detect."
      : "The correction leaves defects, so the syndrome is not cleared.";
  return {
    plain,
    scientific: `Path cost ${res.path_cost.toFixed(2)} vs MWPM reference ${res.mwpm_cost.toFixed(2)}; MWPM was ${res.mwpm_logical_correct ? "right" : "wrong"} on this instance. Corrections equivalent up to stabilizers are all accepted.`,
    math: String.raw`Edge weight $w_e=\ln\frac{1-p_e}{p_e}$. The correction $C$ preserves the logical qubit iff $\bigoplus_{e\in C}o_e=o_{\mathrm{true}}$ (the parity of observable flips along the chosen edges matches the true flip).`,
    refs,
  };
}

export function GameProvider({ children, dataUrl = "data/campaign.json", initialData }: { children: ReactNode; dataUrl?: string; initialData?: Json }) {
  const sfx = useOptionalSettings()?.sfx ?? (() => undefined);
  const sfxTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => { sfxTimers.current.forEach(clearTimeout); }, []); // no sound is scheduled after the provider is gone
  const later = (ms: number, fn: () => void) => { sfxTimers.current.push(setTimeout(fn, ms)); };
  const [data, setData] = useState<Json | null>(initialData ?? null);
  const [error, setError] = useState<string | null>(null);
  const [apiBase, setApiBase] = useState<string | null>(() => defaultApiBase());
  const [apiState, setApiState] = useState<ApiState>(() => (defaultApiBase() === null ? "disabled" : "unknown"));
  const [state, setState] = useState<GameState>("main_menu");
  const [campaignProgress, setCampaign] = useState<Progress>(() => loadProgress());
  const [demoProgress, setDemo] = useState<Progress>(() => loadProgress(safeStorage(), DEMO_KEY));
  const [mode, setMode] = useState<"campaign" | "demo">("campaign");
  const [mission, setMission] = useState<Json | null>(null);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [history, setHistory] = useState<Run[]>([]);
  const [last, setLast] = useState<Json | null>(null);
  const [solved, setSolved] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [lastSpend, setLastSpend] = useState<Ctx["lastSpend"]>(null);
  const [challenge, setChallengeState] = useState(false);
  const [challengeStartedAt, setChallengeStartedAt] = useState<number | null>(null);
  const challengeRef = useRef<{ on: boolean; startedAt: number | null }>({ on: false, startedAt: null });
  const [reward, setReward] = useState<Reward | null>(null);

  // Synchronous mirrors of the authoritative game state. React state updates are batched, so two calls in the same tick
  // (double click, key repeat, an animation callback firing twice) would otherwise both read the stale snapshot and
  // both execute / both charge. All guards read these refs, which are updated before anything else happens.
  const stateRef = useRef<GameState>("main_menu");
  const modeRef = useRef<"campaign" | "demo">("campaign");
  const progress = mode === "demo" ? demoProgress : campaignProgress;
  /** Writes go to the progress of the mode the player is in *right now* (read from the ref, so a late callback can never write to the other save). */
  const setProgress = (fn: (p: Progress) => Progress) => (modeRef.current === "demo" ? setDemo(fn) : setCampaign(fn));
  const setModeBoth = (m: "campaign" | "demo") => { modeRef.current = m; setMode(m); };
  const walletRef = useRef<Wallet | null>(null);
  const missionRef = useRef<Json | null>(null);
  const solvedRef = useRef<Record<string, boolean>>({});
  const nRef = useRef(0);
  const setS = (s: GameState) => { stateRef.current = s; setState(s); };
  const setW = (w: Wallet | null) => { walletRef.current = w; setWallet(w); };
  const setSolvedBoth = (v: Record<string, boolean>) => { solvedRef.current = v; setSolved(v); };

  useEffect(() => {
    if (initialData) return;
    let live = true;
    fetch(dataUrl).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`campaign data HTTP ${r.status}`))))
      .then((j) => { if (live) setData(j); }).catch((e) => { if (live) setError(String(e)); });
    return () => { live = false; };
  }, [dataUrl, initialData]);

  const recheckApi = useCallback(async (base: string | null = apiBase): Promise<boolean> => {
    if (base === null) { setApiBase(null); setApiState("disabled"); return false; }
    setApiBase(base);
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 2000);
    try {
      const r = await fetch(`${base}/api/health`, { signal: ctl.signal });
      const ok = r.ok && !!(await r.json())?.status;
      setApiState(ok ? "online" : "offline");
      return ok;
    } catch {
      setApiState("offline"); // one quiet probe; no retry loop
      return false;
    } finally { clearTimeout(timer); }
  }, [apiBase]);
  // No probe at startup: only the Sandbox needs the optional API, and it probes once when it opens (a failed probe on a plain static server would
  // otherwise put a network error into the console of every game session).

  useEffect(() => saveProgress(campaignProgress), [campaignProgress]);
  useEffect(() => saveProgress(demoProgress, safeStorage(), false, DEMO_KEY), [demoProgress]);
  useEffect(() => { // multi-tab: adopt a valid save written by another tab (a reset in one tab wins everywhere)
    const onStorage = (e: StorageEvent) => {
      if (e.key !== SAVE_KEY && e.key !== null) return;
      try { const raw = safeStorage()?.getItem(SAVE_KEY); setCampaign(raw ? validateProgress(JSON.parse(raw)) : emptyProgress()); } catch { /* ignore corrupt writes */ }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const go = useCallback((to: GameState) => {
    if (!canGo(stateRef.current, to)) { console.error(`illegal transition ${stateRef.current} -> ${to}`); return; }
    if (to === "main_menu") { modeRef.current = "campaign"; setMode("campaign"); } // leaving the demo hub for the menu always ends the demo mode
    setS(to);
  }, []);
  /** The Quick Demo has no unlock chain: its six curated missions are all open. The campaign keeps its own prerequisites. */
  const isOpen = (m: Json) => (modeRef.current === "demo" ? DEMO_IDS.includes(m.id) : isUnlocked(campaignProgress, m));

  const resetAttempt = (m: Json | null) => {
    setW(m ? newWallet(m) : null); setHistory([]); setLast(null); setSolvedBoth({}); setNotice(null); setLastSpend(null); nRef.current = 0;
    setReward(null);
  };
  const restartChallengeClock = () => { const t = challengeRef.current.on ? Date.now() : null; challengeRef.current.startedAt = t; setChallengeStartedAt(t); };
  const setChallenge = (on: boolean) => { challengeRef.current = { on, startedAt: null }; setChallengeState(on); setChallengeStartedAt(null); };

  const selectMission = (id: string) => {
    const m = data?.missions.find((x: Json) => x.id === id);
    if (!m || !isOpen(m)) { setNotice(`Mission ${id} is locked`); return; }
    if (!canGo(stateRef.current, "mission_briefing")) return;
    setS("mission_briefing");
    missionRef.current = m; setMission(m); resetAttempt(m);
    setChallenge(false); // the timed challenge is opt-in for every mission
  };
  const begin = () => { if (walletRef.current) { restartChallengeClock(); go("strategy_configuration"); } };

  const reject = (msg: string): null => { setNotice(msg); sfx("invalid"); return null; };

  /** Atomically (a) validate (b) charge (c) record. Re-entrancy safe: the state flips before any other work. */
  const execute = (key: string, build: () => { out: Json; units: Record<string, number> } | string): Json | null => {
    const m = missionRef.current, w = walletRef.current;
    if (!m || !w || stateRef.current !== "strategy_configuration") return reject("Start the mission first.");
    const built = build();
    if (typeof built === "string") return reject(built);
    let credits: number;
    try { credits = creditCost(built.units); } catch (e) { return reject(String(e instanceof Error ? e.message : e)); }
    const err = canAfford(w, built.units, credits);
    if (err) return reject(err);
    setS("experiment_execution"); // lock: any second call in this tick is refused above
    setW(charge(w, built.units, credits));
    setNotice(null);
    nRef.current += 1;
    const n = nRef.current;
    setLastSpend({ n, credits, units: built.units });
    setHistory((h) => [...h, { key, outcome: built.out, n }]);
    setLast(built.out);
    setS("scientific_analysis");
    sfx("execute"); later(140, () => sfx("spend")); later(420, () => sfx(built.out.success ? "expSuccess" : "expFail"));
    return built.out;
  };

  const run = (key: string): Json | null => {
    const m = missionRef.current;
    if (!m) return reject("Start the mission first.");
    return execute(key, () => {
      const out = m.outcomes[key];
      if (!out) return `Action '${key}' is not part of this mission's executed action space`;
      if (out.feasible === false) return out.reason ?? "infeasible action";
      let result = out;
      if (m.kind === "repetition") {
        const s: Record<string, boolean> = { ...solvedRef.current, [out.instance]: !!out.success || !!solvedRef.current[out.instance] };
        setSolvedBoth(s);
        const req = m.ui.instances.filter((i: Json) => i.required).map((i: Json) => i.id);
        result = { ...out, mission_success: req.every((i: string) => s[i]) };
      }
      return { out: result, units: outcomeUnits(m, out) };
    });
  };

  const submitCorrection = (instanceId: string, chosen: number[]): Json | null => {
    const m = missionRef.current;
    if (!m) return null;
    return execute(`decode:${instanceId}`, () => {
      const inst = m.ui.instances.find((i: Json) => i.id === instanceId);
      const ref = m.reference.instances.find((i: Json) => i.id === instanceId);
      if (!inst || !ref) return `unknown instance ${instanceId}`;
      const ev = evaluateCorrection(inst.edges, inst.events, chosen, ref.hidden_logical_flip);
      const mode = m.ui.mode;
      const res: Json = { ...ev, mwpm_cost: ref.mwpm_cost, mwpm_logical_correct: ref.mwpm_logical === ref.hidden_logical_flip, instance: instanceId };
      res.success = mode === "reproduce" ? ev.valid && ev.clears_syndrome && (ev.path_cost ?? 1e9) <= ref.mwpm_cost + 1e-9 : ev.valid && !!ev.logically_correct;
      res.score = ev.valid
        ? Math.round(10 * 100 * (0.6 * (ev.logically_correct ? 1 : 0) + 0.2 * (ev.clears_syndrome ? 1 : 0) + 0.2 * Math.max(0, 1 - Math.max(0, (ev.path_cost ?? 0) - ref.mwpm_cost) / 3))) / 10
        : 0;
      res.explanation = correctionFeedback(res);
      res.reference_revealed = { hidden_logical_flip: ref.hidden_logical_flip, mwpm_edges: ref.mwpm_edges, equivalent: ref.equivalent_correct_example,
                                 logical_trap: ref.syndrome_clearing_but_logically_wrong_example, class_probabilities: ref.class_probabilities };
      const s: Record<string, boolean> = { ...solvedRef.current, [instanceId]: !!res.success || !!solvedRef.current[instanceId] };
      setSolvedBoth(s);
      res.mission_success = m.ui.instances.map((i: Json) => i.id).every((i: string) => s[i]);
      return { out: res, units: {} };
    });
  };

  const submitDiagnosis = (selected: string[]): Json | null => {
    const m = missionRef.current;
    if (!m) return null;
    return execute("diagnose", () => {
      const cons: Record<string, boolean> = m.reference.consistent;
      const truth = Object.keys(cons).filter((k) => cons[k]);
      const tp = selected.filter((s) => cons[s]).length;
      const precision = selected.length ? tp / selected.length : 0;
      const recall = truth.length ? tp / truth.length : 1;
      const ok = selected.length === truth.length && tp === truth.length;
      return {
        units: {}, out: {
          precision, recall, success: ok, score: Math.round(10 * 100 * (precision + recall) / 2) / 10,
          revealed: { hidden_fault: m.reference.hidden_fault_id, hidden_outcome: m.reference.hidden_outcome, syndromes: m.reference.syndromes },
          explanation: {
            plain: ok ? "Every location whose fault flips exactly the fired checks is consistent with the alarm." : "Some selected locations do not produce this syndrome, or some consistent locations were missed.",
            scientific: "A fault flips a check iff it anticommutes with that check's flow at that spacetime location.",
            math: String.raw`Syndrome bit $s_j=1$ iff the propagated fault has an $X$ or $Y$ component on ancilla $j$ (it flips that ancilla's $Z$-basis readout).`, refs: ["research/03_error_detection.md"],
          },
        },
      };
    });
  };

  const continuePlaying = () => { if (stateRef.current === "scientific_analysis") go("strategy_configuration"); };

  const finish = () => {
    const m = missionRef.current;
    if (stateRef.current !== "scientific_analysis" || !m) return;
    const lastOut = last;
    if (!lastOut) return;
    const multi = m.kind === "decoding" || m.kind === "repetition";
    const ok = multi ? !!lastOut.mission_success : !!lastOut.success;
    if (multi && !ok) { go("strategy_configuration"); return; }
    const perf = evaluatePerformance(m, lastOut, walletRef.current, history.length, ok);
    const limit = challengeSeconds(m.difficulty);
    const seconds = challengeRef.current.startedAt ? (Date.now() - challengeRef.current.startedAt) / 1000 : 0;
    const challengeDone = ok && challengeRef.current.on && seconds <= limit;
    if (ok && data) {
      const rec0 = progress.completed[m.id];
      const axes = (rec0?.axes ?? 0) | axesOfPerformance(perf);
      const after: Progress = { ...progress, completed: { ...progress.completed, [m.id]: { best_score: Math.max(rec0?.best_score ?? 0, lastOut.score ?? 0), attempts: (rec0?.attempts ?? 0) + 1, axes, ...(rec0?.challenge || challengeDone ? { challenge: true } : {}) } } };
      const had = new Set(earnedBadges(data, progress).map((b) => b.id));
      const openRegion = (pr: Progress) => new Set((data.missions as Json[]).filter((x) => (mode === "demo" ? DEMO_IDS.includes(x.id) : isUnlocked(pr, x))).map((x) => x.district));
      const regionsBefore = openRegion(progress);
      setReward({
        ...perf, xpBefore: totalXp(data, progress), xpAfter: totalXp(data, after), challenge: { on: challengeRef.current.on, done: challengeDone, seconds, limit },
        newBadges: earnedBadges(data, after).map((b) => b.id).filter((id) => !had.has(id)),
        newRegions: mode === "demo" ? [] : [...openRegion(after)].filter((d) => !regionsBefore.has(d)),
      });
    }
    setProgress((p) => {
      const rec = p.completed[m.id] ?? { best_score: 0, attempts: 0 };
      const next = { ...rec, attempts: rec.attempts + 1, best_score: ok ? Math.max(rec.best_score, lastOut.score ?? 0) : rec.best_score, ...(ok ? { axes: (rec.axes ?? 0) | axesOfPerformance(perf) } : {}), ...(rec.challenge || challengeDone ? { challenge: true } : {}) };
      if (!ok) return { ...p, failures: { ...p.failures, [m.id]: (p.failures[m.id] ?? 0) + 1 } };
      return { ...p, completed: { ...p.completed, [m.id]: next }, tutorial_done: p.tutorial_done || m.id === "A4" };
    });
    go(ok ? "mission_success" : "mission_failure");
  };

  const restart = () => {
    const m = missionRef.current;
    if (!m) return;
    resetAttempt(m);
    const cur = stateRef.current;
    if (cur === "mission_success" || cur === "mission_failure" || cur === "scientific_analysis") { restartChallengeClock(); setS("strategy_configuration"); }
  };

  /** Leave the current mission for the map (confirmation is the UI's job); attempt state is dropped. */
  const leaveMission = () => {
    const cur = stateRef.current;
    if (cur === "mission_briefing" || cur === "mission_success" || cur === "mission_failure" || cur === "replay") setS("district_selection");
    else if (cur === "strategy_configuration") { setS("mission_briefing"); setS("district_selection"); }
    else if (cur === "scientific_analysis") { setS("strategy_configuration"); setS("mission_briefing"); setS("district_selection"); }
    missionRef.current = null; setMission(null); resetAttempt(null);
  };

  const resetCampaign = () => {
    const fresh = emptyProgress();
    setCampaign(fresh);
    saveProgress(fresh, safeStorage(), true); // an explicit reset replaces the stored save instead of merging
    setModeBoth("campaign");
    missionRef.current = null; setMission(null); resetAttempt(null); setS("main_menu");
  };
  /** Clears only the Quick Demo progress; the campaign save is untouched. */
  const resetDemo = () => { const fresh = emptyProgress(); setDemo(fresh); saveProgress(fresh, safeStorage(), true, DEMO_KEY); };
  const startDemo = () => {
    if (stateRef.current !== "main_menu") return;
    setModeBoth("demo");
    go("district_selection");
  };
  const setDifficulty = (d: Progress["difficulty"]) => setCampaign((p) => ({ ...p, difficulty: d }));
  const unlocked = useCallback((m: Json) => (mode === "demo" ? DEMO_IDS.includes(m.id) : isUnlocked(campaignProgress, m)), [mode, campaignProgress]);

  const value = useMemo<Ctx>(() => ({
    data, error, apiBase, apiState, apiAvailable: apiState === "online", recheckApi, state, mode, progress, campaignProgress, demoProgress, mission, wallet, history, last, solved, notice, setNoticeText: setNotice, lastSpend,
    go, selectMission, begin, run, submitCorrection, submitDiagnosis, continuePlaying, finish, restart, leaveMission, resetCampaign, resetDemo, startDemo, setDifficulty, isUnlocked: unlocked,
    challenge, challengeStartedAt, setChallenge, reward,
  }), [challenge, challengeStartedAt, reward, data, error, apiBase, apiState, recheckApi, state, mode, progress, campaignProgress, demoProgress, mission, wallet, history, last, solved, notice, lastSpend, go, unlocked]); // eslint-disable-line react-hooks/exhaustive-deps

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}
